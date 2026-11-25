# Repository Guidelines (`aemi-be-nest`)

## Project Overview

- **Framework:** NestJS 12 (TypeScript strict mode, ESM `nodenext`).
- **Architecture:** Feature-based modular monolith (`Controller` -> `Service` -> `Repository`).
- **Database & ORM:** PostgreSQL với **TypeORM** (`entities/<singular>.entity.ts`, `src/database/migrations/`).
- **Validation & Docs:** `class-validator` + `class-transformer` + `@nestjs/swagger` (`@ApiProperty()`).
- **Tooling:** `pnpm`, `oxlint --type-aware`, `prettier` (`printWidth: 100`, `singleQuote: true`, `trailingComma: 'all'`, `arrowParens: 'avoid'`), `vitest`, `supertest`.

## Commands

- `pnpm run start:dev`: chạy dev server watch mode.
- `pnpm run format` / `pnpm run format:check`: format hoặc kiểm tra format.
- `pnpm run lint`: kiểm tra Oxlint (`src/`, `test/`).
- `pnpm run test` / `pnpm run test:e2e`: chạy unit tests / e2e tests qua Vitest.
- `pnpm run build`: biên dịch TypeScript vào `dist/`.
- `pnpm run verify`: chạy đầy đủ `format:check && lint && test && build` (bắt buộc pass trước khi kết thúc).

## Rules & Skills

- **Rules chi tiết:** [.agents/rules/nestjs-conventions.md](file:///Volumes/data/workspaces/aemi/aemi-be-nest/.agents/rules/nestjs-conventions.md) (`always_on`) — quy ước thư mục `src/` & `test/`, đặt tên file/symbol, TypeORM, DTO, ESM `.js` imports và kiểm tra Plan/Execute.
- **Workspace Skill:** `nestjs-conventions` ([.agents/skills/nestjs-conventions/SKILL.md](file:///Volumes/data/workspaces/aemi/aemi-be-nest/.agents/skills/nestjs-conventions/SKILL.md)) — checklist và mẫu code chuẩn khi thiết kế hoặc triển khai module mới.
