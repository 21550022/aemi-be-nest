---
name: nestjs-conventions
description: >-
  Sử dụng skill này bất cứ khi nào lập kế hoạch hoặc triển khai module,
  multi-realm controller (shopfront/ops/supplier/webhooks), application service,
  domain model, mapper, repository, DTO, TypeORM entity, adapter hoặc enhancer
  trong aemi-be-nest để đảm bảo tuân thủ nghiêm ngặt kiến trúc 4 tầng, phân loại
  Tier 1/Tier 2, đồng bộ DTO FE-BE và chuẩn đặt tên NestJS Pattern.
---

# Quy trình Tuân thủ Kiến trúc & NestJS Conventions (`aemi-be-nest`)

Thực hiện checklist này ở **cả hai giai đoạn Plan và Execute** (kết hợp với rule tại [.agents/rules/nestjs-conventions.md](../../rules/nestjs-conventions.md)):

1. **Tra cứu ma trận thư mục, symbol & mẫu code 4 tầng**:
   - Đọc [references/symbol-and-file-matrix.md](./references/symbol-and-file-matrix.md) trước khi thiết kế hoặc tạo mới module, controller theo realm, port interface, domain model, mapper, TypeORM entity, repository hoặc DTO.
2. **Xác định Module Tier & Cổng giao tiếp (Realm) ở giai đoạn Plan**:
   - Xác định module thuộc **Tier 1 (Core Domain phức tạp:** `purchases`, `carts`, `stocking`, `catalog`, `vouchers`, `campaigns`, `parcels`, `auth`, `users`, `suppliers` — bắt buộc có `domain/models/*.model.ts`, `application/interfaces/{inbound,outbound}/*.interface.ts` với `*UseCase`/`*_USE_CASE` cho inbound ports, và `infrastructure/persistence/mappers/*.mapper.ts`) hay **Tier 2 (Supporting/CRUD nhẹ:** `banners`, `addresses`, `configs`, `portfolios`, `reporting` — giữ `presentation/`, `application/`, `infrastructure/`, tùy chọn tách `inbound/`/`outbound/` và `domain/` khi thực sự cần).
   - Đặt HTTP controllers và DTO đúng cổng dưới `presentation/http/{shopfront,ops,supplier,webhooks}/`; dùng tên chuẩn cho `shopfront` (`CreateOrderDto`) để sync 1-1 với FE `external-frontend-next`, và dùng tiền tố `Ops*Dto` / `Supplier*Dto` cho các cổng nội bộ/nhà cung cấp.
   - Không dùng các hậu tố phi chuẩn như `.vo.ts`, `.orm-entity.ts`, `.use-case.ts`, `.command.ts`, `.read-model.ts`, `.view-model.ts`, interface tiền tố `I`, enum hậu tố `*Enum`, hay `forwardRef()`.
   - Mỗi `*.service.ts` trong `application/services/` phải đi kèm `*.service.spec.ts` chạy độc lập DB trong RAM.
   - Luôn đưa `pnpm run verify` vào Verification Plan.
3. **Checklist 7 Câu hỏi Vàng trước khi hoàn tất Execute**:
   - [ ] **Domain trong sạch 100%?** (`domain/` không import `@nestjs/*`, `typeorm`, `class-validator`, `presentation/`, `infrastructure/`).
   - [ ] **Domain Model (Tier 1) có bảo vệ Invariants & tiền tệ an toàn?** (Dùng factory/method kiểm tra bất biến, dùng `Money` hoặc số nguyên VND thay vì tính float thô).
   - [ ] **Port Interfaces có tách đúng hướng `inbound/` vs `outbound/` (Tier 1) và không rò rỉ chi tiết ORM/HTTP?** (`application/interfaces/{inbound,outbound}/*.interface.ts` không chứa `FindOptionsWhere`, `EntityManager`, hay `*Dto` của HTTP).
   - [ ] **Controller (Inbound Adapter) có mỏng, đúng Realm và gọi qua Inbound Port (`*_USE_CASE`) không?** (Chỉ nhận/trả `*Dto`, gắn `@ApiTags` thuộc đúng Swagger document của realm, ủy quyền hoàn toàn qua `application/interfaces/inbound/*.interface.ts`).
   - [ ] **DTO Shopfront đã đồng bộ 1-1 với FE chưa?** (Khớp tên DTO, tên field `camelCase`, kiểu dữ liệu và `optional`/`nullability`).
   - [ ] **Relative imports có đủ đuôi `.js` (ESM `nodenext`) không?**
   - [ ] **Đã chạy pass `pnpm run format` và `pnpm run verify` (`format:check && lint && test && build`) chưa?**
4. **Quy tắc Tiến hóa Convention khi Symbol / Logic / Pattern lặp `>= 2` lần**:
   - Trước khi viết mới helper/DTO/validator/base class, rà soát `src/common/` và `src/core/` để tái sử dụng.
   - Áp dụng ma trận phân đích tại Mục 4 của [references/symbol-and-file-matrix.md](./references/symbol-and-file-matrix.md):
     - **Lần 1**: Giữ cục bộ trong module (YAGNI).
     - **Lần 2**: Chốt chuẩn tên/hậu tố mới vào Rule (1 dòng ngắn) nếu có nguy cơ sinh 2 kiểu đặt tên song song; ghi mẫu code lặp lại vào `references/` của Skill.
     - **Lần 3**: Bắt buộc rút logic/base dùng chung ra `src/common/` hoặc `src/core/` và thêm 1 dòng con trỏ vào bảng Shared Catalog trong `references/symbol-and-file-matrix.md`.
