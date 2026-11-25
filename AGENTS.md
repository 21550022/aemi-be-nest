# Repository Guidelines (`aemi-be-nest`)

## Project Overview

- **Framework:** NestJS 12 (TypeScript strict mode, ESM `nodenext`).
- **Architecture:** Feature-based modular monolith (`Controller` -> `Service` -> `Repository`).
- **Database & ORM:** PostgreSQL với **TypeORM** (`entities/<singular>.entity.ts`, `src/database/migrations/`).
- **Validation & Docs:** `class-validator` + `class-transformer` + `@nestjs/swagger` (`@ApiProperty()`).
- **Tooling:** `pnpm`, `oxlint --type-aware`, `prettier` (`printWidth: 100`, `singleQuote: true`, `trailingComma: 'all'`, `arrowParens: 'avoid'`), `vitest`, `supertest`.

## Commands

- `pnpm run start:dev`: chạy dev server watch mode.
- `pnpm run check:conventions`: kiểm tra toàn bộ cấu trúc thư mục, tên file, symbols và quy tắc NestJS.
- `pnpm run format` / `pnpm run format:check`: format hoặc kiểm tra format.
- `pnpm run lint`: kiểm tra Oxlint (`src/`, `test/`, `scripts/`).
- `pnpm run test` / `pnpm run test:e2e`: chạy unit tests / e2e tests qua Vitest.
- `pnpm run build`: biên dịch TypeScript vào `dist/`.
- `pnpm run verify`: chạy đầy đủ `check:conventions && format:check && lint && test && build` (bắt buộc pass trước khi kết thúc).

## Rules, Skills & Hooks

- **Rules chi tiết:** Xem [.agents/rules/nestjs-conventions.md](file:///Volumes/data/workspaces/aemi/aemi-be-nest/.agents/rules/nestjs-conventions.md) để nắm toàn bộ quy ước thư mục `src/` & `test/`, đặt tên file/symbol, TypeORM, DTO, ESM `.js` imports và cổng kiểm tra Plan/Execute.
- **Workspace Skill:** Kích hoạt skill `nestjs-conventions` ([.agents/skills/nestjs-conventions/SKILL.md](file:///Volumes/data/workspaces/aemi/aemi-be-nest/.agents/skills/nestjs-conventions/SKILL.md)) khi thiết kế hoặc triển khai module mới.
- **Automated Gates:** [.agents/hooks.json](file:///Volumes/data/workspaces/aemi/aemi-be-nest/.agents/hooks.json) (`PreToolUse` + `Stop`) và [.githooks/pre-commit](file:///Volumes/data/workspaces/aemi/aemi-be-nest/.githooks/pre-commit) tự động chặn vi phạm trước khi ghi file, kết thúc lượt hoặc commit.
