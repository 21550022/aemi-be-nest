import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT_DIR = path.resolve(import.meta.dirname, '..');
const CHECKER_SCRIPT = path.join(ROOT_DIR, 'scripts', 'check-conventions.py');
const PRE_TOOL_HOOK = path.join(
  ROOT_DIR,
  '.agents',
  'hooks',
  'conventions',
  'pre_tool_use_gate.py',
);
const STOP_HOOK = path.join(ROOT_DIR, '.agents', 'hooks', 'conventions', 'stop_quality_gate.py');

interface HookResponse {
  decision: string;
  reason?: string;
}

function runPython(scriptPath: string, args: string[], stdinText: string) {
  return spawnSync('python3', [scriptPath, ...args], {
    cwd: ROOT_DIR,
    input: stdinText,
    encoding: 'utf-8',
  });
}

function runPreToolHook(payload: Record<string, unknown>): HookResponse {
  const res = runPython(PRE_TOOL_HOOK, [], JSON.stringify(payload));
  expect(res.status).toBe(0);
  return JSON.parse(res.stdout.trim()) as HookResponse;
}

function runStopHook(payload: Record<string, unknown>): HookResponse {
  const res = runPython(STOP_HOOK, [], JSON.stringify(payload));
  expect(res.status).toBe(0);
  return JSON.parse(res.stdout.trim()) as HookResponse;
}

describe('NestJS Convention Checker & Lifecycle Hooks', () => {
  describe('Workspace Mode', () => {
    it('passes on the current repository', () => {
      const res = runPython(CHECKER_SCRIPT, ['--workspace'], '');
      expect(res.status).toBe(0);
      expect(res.stdout).toContain('All NestJS convention checks passed');
    });
  });

  describe('Plan Phase Gate (PreToolUse)', () => {
    it('denies exit_plan_mode when proposing technical-layer folders or src/shared', () => {
      const badPlan = [
        '## Proposed Changes',
        '- src/controllers/users.controller.ts',
        '- src/shared/pipes/trim.pipe.ts',
        '- pnpm run verify',
      ].join('\n');

      const out = runPreToolHook({
        workspacePaths: [ROOT_DIR],
        toolCall: { name: 'exit_plan_mode', args: { plan: badPlan } },
      });

      expect(out.decision).toBe('deny');
      expect(out.reason).toContain('src/controllers/');
      expect(out.reason).toContain('src/common/');
    });

    it('denies plan proposing *.service.ts without paired *.service.spec.ts', () => {
      const badPlan = [
        '## Proposed Changes',
        '- src/modules/orders/orders.module.ts',
        '- src/modules/orders/orders.service.ts',
        '- pnpm run verify',
      ].join('\n');

      const out = runPreToolHook({
        workspacePaths: [ROOT_DIR],
        toolCall: { name: 'exit_plan_mode', args: { plan: badPlan } },
      });

      expect(out.decision).toBe('deny');
      expect(out.reason).toContain('orders.service.spec.ts');
    });

    it('denies single controller inside controllers/ subfolder and allows >= 2 controllers', () => {
      const singleCtrlPlan = [
        '## Proposed Changes',
        '- src/modules/orders/controllers/orders.controller.ts',
        '- pnpm run verify',
      ].join('\n');

      const denied = runPreToolHook({
        workspacePaths: [ROOT_DIR],
        toolCall: { name: 'exit_plan_mode', args: { plan: singleCtrlPlan } },
      });
      expect(denied.decision).toBe('deny');

      const multiCtrlPlan = [
        '## Proposed Changes',
        '- src/modules/orders/controllers/orders-public.controller.ts',
        '- src/modules/orders/controllers/orders-admin.controller.ts',
        '- pnpm run verify',
      ].join('\n');

      const allowed = runPreToolHook({
        workspacePaths: [ROOT_DIR],
        toolCall: { name: 'exit_plan_mode', args: { plan: multiCtrlPlan } },
      });
      expect(allowed.decision).toBe('allow');
    });

    it('denies forbidden TypeScript snippets in plan and ignores negative examples', () => {
      const planWithBadSnippet = [
        '## Proposed Changes',
        'Không đặt file trong src/controllers/users.controller.ts.',
        '- src/modules/users/users.service.ts',
        '- src/modules/users/users.service.spec.ts',
        '```ts',
        'export interface IUser { id: string; }',
        '```',
        '- pnpm run verify',
      ].join('\n');

      const out = runPreToolHook({
        workspacePaths: [ROOT_DIR],
        toolCall: { name: 'exit_plan_mode', args: { plan: planWithBadSnippet } },
      });

      expect(out.decision).toBe('deny');
      expect(out.reason).toContain('IUser');
      expect(out.reason).not.toContain('src/controllers/users.controller.ts');
    });

    it('denies plan artifact write_file with invalid NestJS paths', () => {
      const artifactDir = '/tmp/agy-artifacts-test';
      const out = runPreToolHook({
        workspacePaths: [ROOT_DIR],
        artifactDirectoryPath: artifactDir,
        toolCall: {
          name: 'write_file',
          args: {
            Path: `${artifactDir}/auth_oauth_plan.md`,
            Content: '## Proposed Changes\n- src/users/users.service.ts\n- pnpm run verify\n',
          },
        },
      });

      expect(out.decision).toBe('deny');
      expect(out.reason).toContain('Plan Artifact');
    });

    it('skips plan validation for scoped walkthrough artifacts (<scope>_walkthrough.md)', () => {
      const artifactDir = '/tmp/agy-artifacts-test';
      const out = runPreToolHook({
        workspacePaths: [ROOT_DIR],
        artifactDirectoryPath: artifactDir,
        toolCall: {
          name: 'write_file',
          args: {
            Path: `${artifactDir}/billing_plan_walkthrough.md`,
            Content: '## Kế hoạch đã thực hiện\n- src/users/users.service.ts\n',
          },
        },
      });

      expect(out.decision).toBe('allow');
    });

    it('allows a compliant feature plan', () => {
      const goodPlan = [
        '## Proposed Changes',
        '- src/modules/orders/orders.module.ts',
        '- src/modules/orders/orders.controller.ts',
        '- src/modules/orders/orders.service.ts',
        '- src/modules/orders/orders.service.spec.ts',
        '- src/modules/orders/dto/create-order.dto.ts',
        '- src/modules/orders/entities/order.entity.ts',
        '- test/orders.e2e-spec.ts',
        '## Verification',
        '- pnpm run verify',
      ].join('\n');

      const out = runPreToolHook({
        workspacePaths: [ROOT_DIR],
        toolCall: { name: 'exit_plan_mode', args: { plan: goodPlan } },
      });

      expect(out.decision).toBe('allow');
    });
  });

  describe('Execute Phase Gate (PreToolUse write_file)', () => {
    it('denies missing .js extension in relative imports', () => {
      const out = runPreToolHook({
        workspacePaths: [ROOT_DIR],
        toolCall: {
          name: 'write_file',
          args: {
            Path: path.join(ROOT_DIR, 'src/modules/orders/orders.service.ts'),
            Content: [
              "import { Injectable } from '@nestjs/common';",
              "import { CreateOrderDto } from './dto/create-order.dto';",
              '@Injectable()',
              'export class OrdersService {}',
            ].join('\n'),
          },
        },
      });

      expect(out.decision).toBe('deny');
      expect(out.reason).toContain('.js');
    });

    it('denies I-prefixed interface, *Enum suffix, and non-Abstract abstract class', () => {
      const badInterface = runPreToolHook({
        workspacePaths: [ROOT_DIR],
        toolCall: {
          name: 'write_file',
          args: {
            Path: path.join(ROOT_DIR, 'src/modules/orders/interfaces/order.interface.ts'),
            Content: 'export interface IOrder { id: string; }\n',
          },
        },
      });
      expect(badInterface.decision).toBe('deny');
      expect(badInterface.reason).toContain('IOrder');

      const badEnum = runPreToolHook({
        workspacePaths: [ROOT_DIR],
        toolCall: {
          name: 'write_file',
          args: {
            Path: path.join(ROOT_DIR, 'src/modules/orders/enums/order-status.enum.ts'),
            Content: 'export enum OrderStatusEnum { Pending = "pending" }\n',
          },
        },
      });
      expect(badEnum.decision).toBe('deny');
      expect(badEnum.reason).toContain('OrderStatusEnum');
      expect(badEnum.reason).toContain('UPPER_SNAKE_CASE');

      const badAbstract = runPreToolHook({
        workspacePaths: [ROOT_DIR],
        toolCall: {
          name: 'write_file',
          args: {
            Path: path.join(ROOT_DIR, 'src/core/adapters/http-adapter.adapter.ts'),
            Content: 'export abstract class HttpAdapter {}\n',
          },
        },
      });
      expect(badAbstract.decision).toBe('deny');
      expect(badAbstract.reason).toContain('Abstract');
    });

    it('denies direct process.env in feature service and mutable DI in controller', () => {
      const badEnv = runPreToolHook({
        workspacePaths: [ROOT_DIR],
        toolCall: {
          name: 'write_file',
          args: {
            Path: path.join(ROOT_DIR, 'src/modules/orders/orders.service.ts'),
            Content: [
              "import { Injectable } from '@nestjs/common';",
              '@Injectable()',
              'export class OrdersService {',
              '  getKey() { return process.env.API_KEY; }',
              '}',
            ].join('\n'),
          },
        },
      });
      expect(badEnv.decision).toBe('deny');
      expect(badEnv.reason).toContain('process.env');

      const badDi = runPreToolHook({
        workspacePaths: [ROOT_DIR],
        toolCall: {
          name: 'write_file',
          args: {
            Path: path.join(ROOT_DIR, 'src/modules/orders/orders.controller.ts'),
            Content: [
              "import { Controller } from '@nestjs/common';",
              "import { OrdersService } from './orders.service.js';",
              "@Controller('orders')",
              'export class OrdersController {',
              '  constructor(ordersService: OrdersService) {}',
              '}',
            ].join('\n'),
          },
        },
      });
      expect(badDi.decision).toBe('deny');
      expect(badDi.reason).toContain('private readonly');
    });

    it('allows compliant controller and service files', () => {
      const goodController = runPreToolHook({
        workspacePaths: [ROOT_DIR],
        toolCall: {
          name: 'write_file',
          args: {
            Path: path.join(ROOT_DIR, 'src/modules/orders/orders.controller.ts'),
            Content: [
              "import { Controller, Get } from '@nestjs/common';",
              "import { OrdersService } from './orders.service.js';",
              "@Controller('orders')",
              'export class OrdersController {',
              '  constructor(private readonly ordersService: OrdersService) {}',
              '  @Get()',
              '  findAll() { return this.ordersService.findAll(); }',
              '}',
            ].join('\n'),
          },
        },
      });
      expect(goodController.decision).toBe('allow');
    });
  });

  describe('Stop Hook Gate', () => {
    it('allows immediately when terminationReason is not NO_TOOL_CALL or executionNum >= 3', () => {
      const nonNormalStop = runStopHook({
        workspacePaths: [ROOT_DIR],
        terminationReason: 'USER_CANCELED',
        executionNum: 0,
      });
      expect(nonNormalStop.decision).toBe('allow');

      const loopGuardStop = runStopHook({
        workspacePaths: [ROOT_DIR],
        terminationReason: 'NO_TOOL_CALL',
        executionNum: 3,
      });
      expect(loopGuardStop.decision).toBe('allow');
    });
  });
});
