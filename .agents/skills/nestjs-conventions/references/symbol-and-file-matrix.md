# Bảng Đối chiếu Thư mục, File & Symbol NestJS 4 Tầng Multi-Realm (`aemi-be-nest`)

## 1. Cấu trúc Thư mục & Vai trò

| Phạm vi | Đường dẫn chuẩn | Ghi chú bắt buộc |
| :--- | :--- | :--- |
| Khởi tạo app | `src/main.ts`, `src/app.module.ts` | Global `ValidationPipe`, Multi-Realm Swagger (`/docs/{shopfront,ops,supplier}`), nạp theo `APP_REALM` |
| Cấu hình (Config) | `src/config/configuration.ts`, `env.validation.ts`, `*.config.ts` | Nơi duy nhất ngoài `src/main.ts` được phép đọc trực tiếp `process.env` |
| Hạ tầng lõi (Core) | `src/core/{database,redis,queue,filters,guards,interceptors,adapters,logger,middleware,pipes}/` | Singleton cấp toàn app, không chứa logic nghiệp vụ của riêng một domain |
| Dùng chung (Common) | `src/common/{constants,decorators,dto,enums,exceptions,interfaces,pipes,utils}/` | Tiện ích stateless thuần; dùng `common/` (cấm `shared/`), `middleware/` số ít |
| Cơ sở dữ liệu | `src/database/{migrations,seeds,factories}/` | Migration `synchronize: false`; Seed CLI idempotent cho dữ liệu ban đầu |
| Presentation (Multi-Realm Inbound Adapters) | `src/modules/<module>/presentation/http/{shopfront,ops,supplier,webhooks}/` & `presentation/workers/` | Tách riêng controller và `dto/` theo từng cổng; gọi Inbound Port (`*_USE_CASE`); không tạo thư mục cổng chưa dùng |
| Application | `src/modules/<module>/application/{services,interfaces/{inbound,outbound},exceptions}/` | Điều phối use case (`*.service.ts` + `*.service.spec.ts`), Tier 1 tách rõ `interfaces/inbound/` (`*UseCase`) và `interfaces/outbound/` |
| Domain *(Tier 1 bắt buộc)* | `src/modules/<module>/domain/{models,policies,events,enums,exceptions}/` | TypeScript thuần 100%, không import framework/ORM; dùng `*.model.ts` cho Aggregate/Entity/ValueObject |
| Infrastructure (Outbound Adapters) | `src/modules/<module>/infrastructure/persistence/{entities,mappers,repositories}/` & `infrastructure/adapters/` | TypeORM dùng `*.entity.ts` (`*Entity`), Mapper `*.mapper.ts`, Outbound Persistence Adapter `*.repository.ts`, Outbound Adapter `*.adapter.ts` |
| E2E Tests | `test/<realm>-<feature>.e2e-spec.ts` | Unit tests (`*.spec.ts`) đặt ngay cạnh file nguồn trong `src/` |

## 2. Quy ước Đặt tên File & Symbol (Chuẩn hóa từ `web-architecture-huynt` sang Nest Pattern)

| Thành phần kiến trúc | File (`kebab-case`) | Quy ước Symbol (`PascalCase` / `UPPER_SNAKE_CASE`) | Cần tránh (Anti-patterns) |
| :--- | :--- | :--- | :--- |
| Nest Module | `purchases.module.ts` | `PurchasesModule` | `PurchaseModule` (khi thư mục số nhiều) |
| Controllers theo Realm | `purchases.controller.ts` *(shopfront)*, `ops-purchases.controller.ts` *(ops)*, `supplier-purchases.controller.ts` *(supplier)*, `ghtk-webhook.controller.ts` *(webhooks)* | `PurchasesController`, `OpsPurchasesController`, `SupplierPurchasesController`, `GhtkWebhookController` | Dùng trùng tên `PurchasesController` ở nhiều realm trong cùng module |
| HTTP Request / Response DTO | `dto/create-purchase.dto.ts`, `dto/ops-cancel-order.dto.ts` | `CreatePurchaseDto`, `PurchaseResponseDto` *(sync 1-1 với FE)*; `OpsCancelOrderDto`, `SupplierOrderResponseDto` | `*.view-model.ts`, thư mục `dtos/`, trả trực tiếp `*Entity` |
| Application Service (Use Case) | `services/checkout.service.ts` + `checkout.service.spec.ts` | `CheckoutService` | `*.use-case.ts`, God Service 3.000 dòng ôm mọi luồng |
| Inbound Port (Use Case Contract) | `interfaces/inbound/<flow>.interface.ts` | `interface CheckoutUseCase` + `const CHECKOUT_USE_CASE = Symbol('CHECKOUT_USE_CASE')` | `*.use-case.ts`, `*.port.ts`, tiền tố `I` |
| Outbound Port / ReadModel | `interfaces/outbound/<name>.interface.ts` | `interface PurchaseRepository` + `const PURCHASE_REPOSITORY = Symbol('PURCHASE_REPOSITORY')` | Tiền tố `I` (`IPurchaseRepository`), đuôi `.port.ts`, `.command.ts`, `.read-model.ts` |
| Domain Aggregate / VO | `models/purchase.model.ts`, `models/money.model.ts` | `Purchase`, `Money` | `*.vo.ts`, trùng `*.entity.ts` với TypeORM |
| Domain Policy & Event | `policies/wholesale-pricing.policy.ts`, `events/purchase-created.event.ts` | `WholesalePricingPolicy`, `PurchaseCreatedEvent` | Nhúng `@Injectable()` hoặc TypeORM vào `domain/` |
| TypeORM Entity | `entities/purchase.entity.ts` | `PurchaseEntity` (kế thừa `BaseEntity` tại `src/common/entities/base.entity.js`) | `purchase.orm-entity.ts`, trả `PurchaseEntity` ra ngoài `infrastructure/` |
| Persistence Mapper | `mappers/purchase.mapper.ts` | `PurchaseMapper` | Map dữ liệu DB ngay trong Controller |
| Repository & Adapter | `repositories/typeorm-purchases.repository.ts`, `adapters/ghtk-shipping.adapter.ts` | `TypeOrmPurchasesRepository`, `GhtkShippingAdapter` | `*Impl`, import trực tiếp Repository sang module khác |
| Enums & Exceptions | `enums/purchase-status.enum.ts`, `exceptions/insufficient-stock.exception.ts` | `enum PurchaseStatus { PENDING = 'PENDING' }`, `InsufficientStockException` | `PurchaseStatusEnum`, `InsufficientStockError` |

## 3. Mẫu Code Chuẩn (4 Tầng + Multi-Realm + ESM `.js`)

### 3.1. Inbound & Outbound Port Interfaces (`application/interfaces/{inbound,outbound}/`)
```ts
// application/interfaces/inbound/checkout.interface.ts
export const CHECKOUT_USE_CASE = Symbol('CHECKOUT_USE_CASE');

export interface CheckoutInput {
  userId: string;
  checkoutSessionId: string;
}

export interface CheckoutResult {
  serialNumber: string;
}

export interface CheckoutUseCase {
  execute(input: CheckoutInput): Promise<CheckoutResult>;
}

// application/interfaces/outbound/purchase-repository.interface.ts
import type { Purchase } from '../../../domain/models/purchase.model.js';

export const PURCHASE_REPOSITORY = Symbol('PURCHASE_REPOSITORY');

export interface PurchaseRepository {
  save(purchase: Purchase): Promise<void>;
  findBySerialNumber(serialNumber: string, userId: string): Promise<Purchase | null>;
}
```

### 3.2. Application Service (`application/services/checkout.service.ts`)
```ts
import { Inject, Injectable } from '@nestjs/common';
import { Purchase } from '../../domain/models/purchase.model.js';
import type {
  CheckoutInput,
  CheckoutResult,
  CheckoutUseCase,
} from '../interfaces/inbound/checkout.interface.js';
import {
  PURCHASE_REPOSITORY,
  type PurchaseRepository,
} from '../interfaces/outbound/purchase-repository.interface.js';

@Injectable()
export class CheckoutService implements CheckoutUseCase {
  constructor(
    @Inject(PURCHASE_REPOSITORY)
    private readonly purchaseRepository: PurchaseRepository,
  ) {}

  async execute(input: CheckoutInput): Promise<CheckoutResult> {
    const purchase = Purchase.create(input);
    await this.purchaseRepository.save(purchase);
    return { serialNumber: purchase.serialNumber };
  }
}
```

### 3.3. Shopfront Controller — Inbound Adapter (`presentation/http/shopfront/purchases.controller.ts`)
```ts
import { Body, Controller, Inject, Post } from '@nestjs/common';
import { ApiCreatedResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CurrentUser } from '../../../../../common/decorators/current-user.decorator.js';
import {
  CHECKOUT_USE_CASE,
  type CheckoutUseCase,
} from '../../../application/interfaces/inbound/checkout.interface.js';
import { CreatePurchaseDto, CreatePurchaseResponseDto } from './dto/create-purchase.dto.js';

@ApiTags('shopfront/purchases')
@Controller('api/v1/shopfront/purchases')
export class PurchasesController {
  constructor(
    @Inject(CHECKOUT_USE_CASE)
    private readonly checkoutUseCase: CheckoutUseCase,
  ) {}

  @Post()
  @ApiOperation({ summary: 'Đặt đơn mua sỉ từ Checkout Session' })
  @ApiCreatedResponse({ type: CreatePurchaseResponseDto })
  async create(
    @CurrentUser('userId') userId: string,
    @Body() dto: CreatePurchaseDto,
  ): Promise<CreatePurchaseResponseDto> {
    const result = await this.checkoutUseCase.execute({
      userId,
      checkoutSessionId: dto.checkoutSessionId,
    });
    return { serialNumber: result.serialNumber };
  }
}
```

### 3.4. Module Composition Root (`purchases.module.ts`)
```ts
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CHECKOUT_USE_CASE } from './application/interfaces/inbound/checkout.interface.js';
import { PURCHASE_REPOSITORY } from './application/interfaces/outbound/purchase-repository.interface.js';
import { CheckoutService } from './application/services/checkout.service.js';
import { PurchaseEntity } from './infrastructure/persistence/entities/purchase.entity.js';
import { PurchaseMapper } from './infrastructure/persistence/mappers/purchase.mapper.js';
import { TypeOrmPurchasesRepository } from './infrastructure/persistence/repositories/typeorm-purchases.repository.js';
import { PurchasesController } from './presentation/http/shopfront/purchases.controller.js';

@Module({
  imports: [TypeOrmModule.forFeature([PurchaseEntity])],
  controllers: [PurchasesController],
  providers: [
    PurchaseMapper,
    {
      provide: PURCHASE_REPOSITORY,
      useClass: TypeOrmPurchasesRepository,
    },
    {
      provide: CHECKOUT_USE_CASE,
      useClass: CheckoutService,
    },
  ],
  exports: [CHECKOUT_USE_CASE],
})
export class PurchasesModule {}
```

## 4. Quy tắc Tiến hóa Convention khi Pattern Lặp lại (Ngưỡng 2–3 lần)

Áp dụng để giữ Rule `always_on` luôn gọn nhẹ mà vẫn chặn tình trạng lệch chuẩn song song khi số lượng module tăng:

| Loại lặp lại (`>= 2` lần) | Đích cập nhật | Cách thực hiện |
| :--- | :--- | :--- |
| **1. Hậu tố file, tên thư mục, quy ước symbol mới** *(vd: `*.validator.ts`, `*.transformer.ts`, kiểu đặt tên `*-response.dto.ts` thay vì lẫn `.response.dto.ts`)* | **Rule** ([nestjs-conventions.md](../../../rules/nestjs-conventions.md)) | Thêm **1 dòng ngắn** vào danh sách hậu tố/thư mục hợp lệ để khóa duy nhất 1 kiểu đặt tên. |
| **2. Công thức / Mẫu code lặp lại** *(vd: phân trang, lọc query, custom `class-validator`, webhook idempotency, worker handler, fake repository test)* | **Skill** (`references/` trong `nestjs-conventions`) | Lưu code mẫu ở `references/` (nạp theo nhu cầu), không nhồi vào Rule `always_on`. |
| **3. Logic / Base class / Utility dùng chung thực sự** *(vd: `PaginationQueryDto`, `BaseEntity`, `Money`, `TrimTransformer`)* | **Code trong `src/common/` hoặc `src/core/`** + **1 dòng con trỏ** bên dưới | Rút thành code dùng chung (stateless vào `src/common/`, hạ tầng vào `src/core/`) và ghi vào danh mục bên dưới để agent tái sử dụng. |

### Danh mục Shared Reusable (`src/common/` & `src/core/`)

*(Cập nhật mỗi khi rút một thành phần dùng chung ra `src/common/` hoặc `src/core/` đạt ngưỡng 2–3 lần; không tạo sẵn khi chưa có module tiêu thụ.)*

| Thành phần / Symbol | Đường dẫn | Vai trò |
| :--- | :--- | :--- |
| *(Chưa có — bổ sung khi module đầu tiên đạt ngưỡng tái sử dụng)* | `src/common/...` hoặc `src/core/...` | — |
