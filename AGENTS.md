# Repository Guidelines (`aemi-be-nest`) 

- lab/dev/local project ưu tiên happy/best cases|MVP. vài cases còn lại cho vai trò TDD,SDD
- có thể sử dụng [aemi](/Volumes/data/workspaces/aemi), [database-aemi](postgresql://postgres:postgres@pg18.orb.local:5432/aemi) làm nguồn tham khảo, nhưng không copy nguyên codebase/database aemi(cũ), chỉ tham khảo ý tưởng/thiết kế.

## Project Overview

- **Framework:** NestJS 12 (TypeScript strict mode, ESM `nodenext`).
- **Architecture:** **Multi-Realm Modular Monolith 4 Tầng** (`presentation/`, `application/`, `domain/`, `infrastructure/`) bên trong mỗi `src/modules/<module-name>/`, áp dụng **Ports & Adapters** và phân loại độ sâu **Tier 1 (Core Domain)** / **Tier 2 (Supporting CRUD)** tham khảo từ `web-architecture-huynt` (chuẩn hóa đặt tên theo NestJS Pattern).
- **Multi-Realm Expansion:** Tầng `presentation/http/` tách theo cổng `shopfront/`, `ops/`, `supplier/`, `webhooks/` cùng `presentation/workers/`, hỗ trợ chạy chung hoặc tách theo `APP_REALM` và xuất OpenAPI JSON riêng từng cổng (`/docs-json/shopfront`, `/docs-json/ops`, `/docs-json/supplier`).
- **FE ↔ BE DTO Sync:** DTO tại `presentation/http/shopfront/dto/*.dto.ts` giữ tên chuẩn (`CreatePurchaseDto`, `PurchaseResponseDto`) và đồng bộ khớp 1-1 (tên DTO, tên field `camelCase`, kiểu và `optional`/`nullability`) với `external-frontend-next`; DTO của `ops`/`supplier` dùng tiền tố `Ops*Dto` / `Supplier*Dto`.
- **Database & ORM:** PostgreSQL với **TypeORM** (`infrastructure/persistence/entities/<singular>.entity.ts` -> `*Entity`, Domain Model dùng `domain/models/<name>.model.ts`; migrations & seeds tại `src/database/{migrations,seeds}/`).
- **Validation & Docs:** `class-validator` + `class-transformer` + `@nestjs/swagger` (`@ApiProperty()`).
- **Tooling:** `pnpm`, `oxlint --type-aware`, `prettier` (`printWidth: 100`, `singleQuote: true`, `trailingComma: 'all'`, `arrowParens: 'avoid'`), `vitest`, `supertest`.

## Commands

- `pnpm run start:dev`: chạy dev server watch mode.
- `pnpm run format` / `pnpm run format:check`: format hoặc kiểm tra format.
- `pnpm run lint`: kiểm tra Oxlint (`src/`, `test/`).
- `pnpm run test` / `pnpm run test:e2e`: chạy unit tests (trong RAM cạnh file nguồn) / e2e tests (`test/`) qua Vitest.
- `pnpm run build`: biên dịch TypeScript vào `dist/`.
- `pnpm run verify`: chạy đầy đủ `format:check && lint && test && build` (bắt buộc pass trước khi kết thúc).

## Rules, Skills & Related Docs

- **Rules chi tiết (`always_on`):** [.agents/rules/nestjs-conventions.md](.agents/rules/nestjs-conventions.md) — quy ước gốc `src/{config,core,common,database,modules}/`, cấu trúc 4 tầng Multi-Realm, Tier 1/Tier 2, chiều import một chiều, đặt tên file/symbol chuẩn Nest Pattern, đồng bộ DTO FE-BE và cổng kiểm tra Plan/Execute.
- **Workflow Gates (`always_on`):** [.agents/rules/sdd-tdd-workflow.md](.agents/rules/sdd-tdd-workflow.md) — 5 cổng chặn bắt buộc lấy **Linear** làm 1 nguồn SDD duy nhất (Plan → Review → Linear → TDD → Postman → Auto-Commit & Sync để review lại).
- **Workspace Skill:** `nestjs-conventions` ([.agents/skills/nestjs-conventions/SKILL.md](.agents/skills/nestjs-conventions/SKILL.md) & [symbol-and-file-matrix.md](.agents/skills/nestjs-conventions/references/symbol-and-file-matrix.md)) — bảng đối chiếu symbol, mẫu code 4 tầng chuẩn và checklist 7 câu hỏi kiến trúc.
- **Workflow Skill:** `sdd-tdd-workflow` ([.agents/skills/sdd-tdd-workflow/SKILL.md](.agents/skills/sdd-tdd-workflow/SKILL.md)) — runbook 5 giai đoạn lấy Linear (`Project: aemi / Team: QUA`) làm nguồn SDD duy nhất.
- **Workspace Architecture Docs:** [ADR-0001](../docs/adr/0001-backend-architecture.md) và [BE Conventions](../docs/conventions/be/README.md).
