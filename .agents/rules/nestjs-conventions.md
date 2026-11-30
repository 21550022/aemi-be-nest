---
trigger: always_on
---

# NestJS Conventions & Multi-Realm Architecture Standards (`aemi-be-nest`)

Áp dụng bắt buộc cho cả giai đoạn **Plan** và **Execute**. Kiến trúc kết hợp **Modular Monolith 4 tầng (Layered + Ports & Adapters)** tham khảo từ `web-architecture-huynt` (Chương 05, 06, 14, 15), khả năng mở rộng **Đa Cổng (`shopfront`, `ops`, `supplier`, `webhooks`, `workers`)**, và chuẩn đặt tên chính thống của **NestJS Pattern**.

## 1. Cấu trúc Thư mục Chuẩn (`src/` & `test/`)

Chỉ được phép dùng đúng các thành phần cấp cao ở gốc `src/` sau (cấm `src/platform/`, `src/shared/`, hoặc gom theo tầng kỹ thuật ở gốc như `src/controllers/`, `src/entities/`):

```text
src/
├── main.ts                  # Entry point: bootstrap, global ValidationPipe, Multi-Realm Swagger (/docs/shopfront, /docs/ops, /docs/supplier)
├── app.module.ts            # Root module (điều phối nạp controllers/workers theo APP_REALM)
├── app.controller.ts / .spec.ts / app.service.ts
├── config/                  # @nestjs/config (configuration.ts, env.validation.ts, *.config.ts)
├── core/                    # Singleton hạ tầng toàn app (database/, redis/, queue/, filters/, guards/, interceptors/, adapters/, logger/, middleware/, pipes/)
├── common/                  # Tiện ích stateless độc lập nghiệp vụ & hạ tầng (constants/, decorators/, dto/, enums/, exceptions/, interfaces/, pipes/, utils/)
├── database/                # TypeORM CLI migrations/, seeds/, factories/
└── modules/
    └── <module-name>/       # kebab-case chuẩn Nest: danh từ đếm được số nhiều (users, suppliers, carts, purchases, vouchers, banners, parcels, addresses, campaigns, portfolios, notifications, configs); miền không đếm được giữ nguyên (auth, catalog, stocking, reporting)
        ├── <module-name>.module.ts             # Composition root của module: nối DI tokens & controllers theo realm
        ├── presentation/                       # Inbound Adapters (Transport / Entrypoints)
        │   ├── http/
        │   │   ├── shopfront/                  # Cổng khách mua sỉ (/api/v1/shopfront/...)
        │   │   │   ├── <name>.controller.ts    # Chỉ gọi Inbound Port (*UseCase / *_USE_CASE)
        │   │   │   └── dto/                    # <action>-<name>.dto.ts (dùng dto/, cấm dtos/ hoặc view-models/)
        │   │   ├── ops/                        # Cổng vận hành nội bộ (/api/v1/ops/...)
        │   │   │   ├── ops-<name>.controller.ts
        │   │   │   └── dto/                    # ops-<action>-<name>.dto.ts (class tiền tố Ops*Dto)
        │   │   ├── supplier/                   # Cổng nhà cung cấp (/api/v1/supplier/...)
        │   │   │   ├── supplier-<name>.controller.ts
        │   │   │   └── dto/                    # supplier-<action>-<name>.dto.ts (class tiền tố Supplier*Dto)
        │   │   └── webhooks/                   # Cổng nhận callback đối tác/3PL (/api/v1/webhooks/...)
        │   │       ├── <provider>-webhook.controller.ts
        │   │       └── dto/
        │   └── workers/                        # Queue consumers, cron schedulers, CLI handlers (*.handler.ts)
        ├── application/                        # Tầng điều phối Use Case (được dùng Nest DI decorators)
        │   ├── services/                       # <flow>.service.ts + <flow>.service.spec.ts (implements *UseCase, tránh God Service)
        │   ├── interfaces/                     # Tách theo hướng cho Tier 1 (giữ hậu tố .interface.ts, cấm .port.ts)
        │   │   ├── inbound/                    # Use-case contracts (*UseCase + *_USE_CASE Symbol)
        │   │   └── outbound/                   # Repository, Strategy, External Ports
        │   └── exceptions/                     # <name>.exception.ts
        ├── domain/                             # Tầng nghiệp vụ lõi — TypeScript thuần 100% (Bắt buộc ở Tier 1; tùy chọn ở Tier 2)
        │   ├── models/                         # Aggregate Root, Entity, Value Object (<name>.model.ts; cấm *.vo.ts)
        │   ├── policies/                       # <name>.policy.ts
        │   ├── events/                         # <name>.event.ts
        │   ├── enums/                          # <name>.enum.ts
        │   └── exceptions/                     # <name>.exception.ts
        └── infrastructure/                     # Outbound Adapters & Persistence
            ├── persistence/
            │   ├── entities/                   # TypeORM entity (<singular>.entity.ts -> <Singular>Entity; cấm *.orm-entity.ts)
            │   ├── mappers/                    # [Tier 1] Chuyển đổi Domain Model <-> TypeORM Entity (<singular>.mapper.ts)
            │   └── repositories/               # Outbound Persistence Adapters thực thi Repository Port (<name>.repository.ts)
            └── adapters/                       # Outbound External/Strategy/Cross-module Adapters (<name>.adapter.ts, <name>.strategy.ts)
test/
└── <realm>-<feature>.e2e-spec.ts               # E2E tests đặt tại test/; unit tests (*.spec.ts) đặt cạnh file nguồn trong src/
```

- Chỉ tạo các thư mục con (`ops/`, `supplier/`, `webhooks/`, `workers/`, `policies/`, `events/`...) khi thực sự có code triển khai (YAGNI — không tạo sẵn thư mục rỗng).
- **Phân tầng độ sâu theo Module Tiers:**
  - **Tier 1 (Core Domains phức tạp:** `purchases`, `carts`, `stocking`, `catalog`, `vouchers`, `campaigns`, `parcels`, `auth`, `users`, `suppliers`**):** Bắt buộc có đầy đủ `domain/models/` (bảo vệ invariants, Value Object `Money` cho tiền tệ), `application/interfaces/{inbound,outbound}/` (`*UseCase` + `*_USE_CASE` cho Inbound Ports và Outbound Ports), và `infrastructure/persistence/mappers/`.
  - **Tier 2 (Supporting / CRUD nhẹ:** `banners`, `addresses`, `configs`, `portfolios`, `reporting`**):** Giữ đúng khung `presentation/`, `application/`, `infrastructure/` để đồng bộ Multi-Realm và rule chiều import, nhưng được phép lược bỏ `domain/`, `mappers/`, và không bắt buộc tách `inbound/` nếu chưa có use-case/port phức tạp (YAGNI).

## 2. Chiều Phụ thuộc Một chiều & Ranh giới Liên Module

- **Chiều import hợp lệ bên trong module:**
  - `presentation` → `application` (và `domain` enums/exceptions nếu cần map lỗi). Cấm `presentation` import `infrastructure` (`*.entity.js`, `*.repository.js`, TypeORM `DataSource`/`EntityManager`).
  - `application` → `domain`. Cấm `application` import `presentation` (`*.dto.js`, HTTP controllers) hoặc `infrastructure` implementations/entities.
  - `domain` → **Độc lập hoàn toàn** (TypeScript thuần; cấm import `@nestjs/*`, `typeorm`, `class-validator`, `presentation`, `application`, `infrastructure`, `core`).
  - `infrastructure` → `application` & `domain` (để thực thi Port interfaces và map Domain Models) + `core` (database/redis/logger clients).
  - `<module-name>.module.ts` là nơi duy nhất kết nối các tầng qua Nest DI.
- **Giao tiếp liên module:** Module tiêu thụ chỉ được dùng các service/interface/token được module cung cấp công bố trong `exports` của `<provider>.module.ts` (hoặc giao tiếp bất đồng bộ qua Domain Events). Cấm import trực tiếp `infrastructure/` hay `entities/` của module khác. Cấm dùng `forwardRef()`.

## 3. Quy ước Đặt tên File, Symbol & Đồng bộ DTO FE ↔ BE

- **Thư mục & File:** 100% `kebab-case` theo mẫu `<kebab-name>.<role>.ts`:
  - Hậu tố hợp lệ: `.module.ts`, `.controller.ts`, `.service.ts`, `.repository.ts`, `.dto.ts`, `.entity.ts`, `.model.ts`, `.mapper.ts`, `.policy.ts`, `.event.ts`, `.interface.ts`, `.enum.ts`, `.guard.ts`, `.pipe.ts`, `.filter.ts`, `.interceptor.ts`, `.middleware.ts`, `.decorator.ts`, `.strategy.ts`, `.adapter.ts`, `.factory.ts`, `.builder.ts`, `.handler.ts`, `.exception.ts`, `.constant.ts`.
  - Cấm dùng hậu tố phi chuẩn Nest như `.vo.ts`, `.orm-entity.ts`, `.use-case.ts`, `.command.ts`, `.read-model.ts`, `.view-model.ts`.
- **Classes (`PascalCase` + hậu tố khớp vai trò):**
  - TypeORM Entity: `<Singular>Entity` (`OrderEntity` trong `order.entity.ts`).
  - Domain Model / Value Object: `<Name>` (`Order` trong `order.model.ts`, `Money` trong `money.model.ts`).
  - Controllers theo Realm: Shopfront giữ tên gọn (`OrdersController`), Ops dùng tiền tố `Ops*` (`OpsOrdersController`), Supplier dùng tiền tố `Supplier*` (`SupplierOrdersController`), Webhook dùng `<Provider>WebhookController` (`GhtkWebhookController`).
  - Abstract Classes: tiền tố `Abstract*` hoặc `Base*`. Exceptions: hậu tố `*Exception` (cấm `*Error`).
- **Interfaces & DI Tokens:** Interfaces `PascalCase`, **cấm tiền tố `I`** (`OrderRepository`, `CheckoutInput`, `AuthenticateUseCase`); Inbound Port dùng hậu tố `*UseCase` + DI Token `*_USE_CASE` (`AUTHENTICATE_USE_CASE`); interface cấu hình dùng hậu tố `*Options`. DI Tokens viết `UPPER_SNAKE_CASE` (`ORDER_REPOSITORY`, `CAMPAIGN_PRICING_PORT`). Giữ nguyên hậu tố file `.interface.ts` (không đổi thành `.port.ts`).
- **Enums:** `PascalCase`, **cấm hậu tố `Enum`** (`OrderStatus`), members `UPPER_SNAKE_CASE`.
- **Decorators:** `PascalCase` (`Public`, `OptionalAuth`, `CurrentUser`). Methods/Variables/Properties: `camelCase`.
- **Đồng bộ DTO FE ↔ BE theo Realm:**
  - Mọi endpoint nhận `@Body`, `@Query`, `@Param` hoặc trả dữ liệu phải dùng class `*Dto` có `class-validator` + `class-transformer` + `@ApiProperty()` / `@ApiPropertyOptional()`. Không bao giờ trả trực tiếp `OrderEntity` hay Domain `Order` ra HTTP response.
  - Swagger tách riêng theo cổng (`/docs-json/shopfront`, `/docs-json/ops`, `/docs-json/supplier`). DTO trong `presentation/http/shopfront/dto/*.dto.ts` giữ tên chuẩn (`CreateOrderDto`, `OrderResponseDto`) và **đồng bộ khớp 1-1 tên DTO, tên field `camelCase`, kiểu dữ liệu và `optional`/`nullability`** với `src/modules/<feature>/api/*.dto.ts` bên `external-frontend-next`. DTO cổng `ops` và `supplier` bắt buộc có tiền tố `Ops*Dto` / `Supplier*Dto`.

## 4. ESM, Config, Error Handling & Cổng Kiểm tra Bắt buộc

- **ESM `nodenext`:** Mọi relative import (`./`, `../`) trong `.ts` bắt buộc có đuôi `.js`.
- **Config & Errors:** Cấm đọc `process.env` trực tiếp ngoài `src/main.ts` và `src/config/`. Cấm `throw new Error(...)` thô; dùng `*Exception` của Domain/Application và map sang HTTP tại Presentation/Filter.
- **Unit Test trong RAM bắt buộc:** Mọi `*.service.ts` trong `src/modules/**/application/services/` bắt buộc đi kèm `*.service.spec.ts` đặt cạnh file nguồn, kiểm thử bằng Fake/In-Memory Ports không phụ thuộc PostgreSQL thật.
- **Cổng Kiểm tra Plan & Execute:**
  - *Plan:* Kích hoạt skill `nestjs-conventions`, kiểm tra phân loại Tier 1/Tier 2, đường dẫn 4 tầng + realm, quy ước tên symbol/file, đồng bộ DTO với FE và bước kiểm chứng `pnpm run verify`.
  - *Execute:* Chạy pass `pnpm run verify` (`format:check && lint && test && build`) trước khi kết thúc lượt.
- **Tiến hóa Convention (Ngưỡng lặp 2–3 lần, tránh phình Rule):**
  - *Lần 1:* Giữ cục bộ trong module (YAGNI).
  - *Lần 2:* Nếu phát sinh hậu tố/thư mục/symbol mới có nguy cơ lệch kiểu → thêm 1 dòng vào Rule; nếu là mẫu triển khai lặp lại → ghi vào `references/` của skill `nestjs-conventions`.
  - *Lần 3:* Bắt buộc chuẩn hóa — rút logic/base class dùng chung ra `src/common/` (stateless) hoặc `src/core/` (hạ tầng) và chỉ ghi 1 dòng con trỏ vào Skill để tái sử dụng (không nhồi boilerplate vào Rule `always_on`).
