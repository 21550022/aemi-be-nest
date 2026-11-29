# Aemi Backend (`aemi-be-nest`)

Backend trung tâm của nền tảng thương mại điện tử bán sỉ mỹ phẩm **Aemi**, xây dựng trên **NestJS 12 + TypeScript (ESM `nodenext`) + PostgreSQL (TypeORM) + Redis**.

## 1. Định hướng Kiến trúc

`aemi-be-nest` được tổ chức theo mô hình **Multi-Realm Modular Monolith** kết hợp **Kiến trúc Phân lớp 4 tầng & Ports and Adapters** (tham khảo `web-architecture-huynt` Chương 05, 06, 14, 15 và chuẩn hóa 100% theo **NestJS Pattern**):

1. **Sẵn sàng Đa Cổng (Multi-Realm) ngay từ đầu:**
   - Giai đoạn đầu tập trung phục vụ cổng **Shopfront** (`external-frontend-next`), đồng thời hỗ trợ mở rộng mượt sang **Ops/Admin**, **Supplier Portal**, **3PL Webhooks** và **Background Workers** ngay trong cùng từng module nghiệp vụ mà không cần đập đi xây lại.
   - Hỗ trợ cấu hình `APP_REALM` (`all` | `shopfront` | `ops` | `supplier` | `webhooks` | `worker`) để chạy hợp nhất khi phát triển hoặc tách thành các deployment độc lập khi cần scale riêng từng cổng.
2. **Cấu trúc Gốc `src/` Chuẩn NestJS:**
   ```text
   src/
   ├── main.ts                  # Bootstrap, ValidationPipe, Multi-Realm Swagger
   ├── app.module.ts            # Root Composition Module
   ├── config/                  # @nestjs/config & env validation
   ├── core/                    # Singleton hạ tầng toàn app (database, redis, queue, guards, filters, logger...)
   ├── common/                  # Tiện ích stateless dùng chung (decorators, dto, enums, exceptions, pipes, utils...)
   ├── database/                # TypeORM migrations, seeds (Seed Engine), factories
   └── modules/                 # Các Business Modules (users, auth, addresses, suppliers, catalog, banners, portfolios, stocking, campaigns, vouchers, carts, purchases, parcels, notifications, reporting, configs)
   ```
3. **4 Tầng bên trong mỗi Module & Chiến lược Tier 1 / Tier 2:**
   - `presentation/`: Tách theo cổng `http/{shopfront,ops,supplier,webhooks}/` (mỗi cổng có `*.controller.ts` + `dto/*.dto.ts` riêng) và `workers/*.handler.ts`.
   - `application/`: Chứa `services/*.service.ts` (+ `*.service.spec.ts` chạy trong RAM), `interfaces/*.interface.ts` (Inbound/Outbound Ports & ReadModels, không tiền tố `I`), `exceptions/*.exception.ts`.
   - `domain/`: TypeScript thuần 100% (`models/*.model.ts`, `policies/*.policy.ts`, `events/*.event.ts`, `enums/*.enum.ts`, `exceptions/*.exception.ts`). **Bắt buộc cho Tier 1** (Core Domains phức tạp: `purchases`, `carts`, `stocking`, `catalog`, `vouchers`, `campaigns`, `parcels`, `auth`, `users`, `suppliers`); **tùy chọn cho Tier 2** (CRUD/Supporting nhẹ: `banners`, `addresses`, `configs`, `portfolios`, `reporting`).
   - `infrastructure/`: Thực thi Ports gồm `persistence/entities/*.entity.ts` (`*Entity` của TypeORM), `persistence/mappers/*.mapper.ts` (Tier 1), `persistence/repositories/*.repository.ts` và `adapters/*.adapter.ts`.
4. **Đồng bộ DTO 1-1 giữa FE và BE theo Realm:**
   - Swagger xuất OpenAPI độc lập theo từng cổng: `/docs/shopfront` (`/docs-json/shopfront`), `/docs/ops` (`/docs-json/ops`), `/docs/supplier` (`/docs-json/supplier`).
   - DTO cổng `shopfront` giữ tên chuẩn (`LoginDto`, `CreatePurchaseDto`, `PurchaseResponseDto`) để đồng bộ khớp 1-1 với `src/modules/<feature>/api/*.dto.ts` bên `external-frontend-next`; cổng `ops` và `supplier` dùng tiền tố `Ops*Dto` và `Supplier*Dto`.

## 2. Cài đặt & Lệnh Phát triển

```bash
# Cài đặt dependencies
pnpm install

# Chạy dev server (watch mode)
pnpm run start:dev

# Định dạng mã nguồn
pnpm run format

# Kiểm tra chất lượng toàn diện (bắt buộc pass trước khi commit/PR)
pnpm run verify
# tương đương: pnpm run format:check && pnpm run lint && pnpm run test && pnpm run build

# Chạy E2E tests
pnpm run test:e2e
```

## 3. Tài liệu & Quy chuẩn Liên quan

- [AGENTS.md](./AGENTS.md) — Hướng dẫn nhanh cho AI Agents & lập trình viên.
- [.agents/rules/nestjs-conventions.md](./.agents/rules/nestjs-conventions.md) — Quy tắc bắt buộc về cấu trúc thư mục, chiều import và đặt tên NestJS Pattern.
- [.agents/skills/nestjs-conventions/references/symbol-and-file-matrix.md](./.agents/skills/nestjs-conventions/references/symbol-and-file-matrix.md) — Bảng đối chiếu file/symbol và mẫu code chuẩn 4 tầng.
- [.postman/resources.yaml](./.postman/resources.yaml) & `postman/` — Postman Workspace `aemi-be-nest` (`c3700567-e8d9-485d-938e-5c79a6b90587`), môi trường `Local` (`base_url = http://localhost:8000`) và collection API.
- **Nguồn SDD chính (1 nguồn duy nhất):** [Linear Project `aemi` (Team `QUA`)](https://linear.app/quangnt/project/aemi-271166bbf771) — lưu toàn bộ SDD Spec, Plan, AC và Tickets.
