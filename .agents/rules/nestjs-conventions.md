---
trigger: always_on
---

# NestJS Conventions & Coding Standards (`aemi-be-nest`)

Áp dụng bắt buộc cho cả giai đoạn **Plan** và **Execute**.

## 1. Cấu trúc Thư mục Chuẩn (`src/` & `test/`)

Chỉ được phép dùng đúng các thành phần cấp cao sau:

```text
src/
├── main.ts                  # Entry point (bootstrap, global ValidationPipe, Swagger)
├── app.module.ts            # Root module
├── app.controller.ts / .spec.ts / app.service.ts
├── config/                  # @nestjs/config (configuration.ts, env.validation.ts, *.config.ts)
├── core/                    # Singleton hạ tầng app-wide (database/, filters/, guards/, interceptors/, adapters/, logger/, middleware/, pipes/)
├── common/                  # Tiện ích stateless dùng chung (constants/, decorators/, dto/, enums/, exceptions/, filters/, guards/, interceptors/, interfaces/, middleware/, pipes/, utils/)
├── database/                # TypeORM CLI migrations/, seeds/, factories/
└── modules/
    └── <feature-plural>/    # Phẳng mặc định theo Nest CLI; đặt *.module.ts, *.controller.ts, *.service.ts, *.repository.ts và *.spec.ts tại gốc feature
        ├── dto/             # <action>-<entity>.dto.ts (dùng dto/, không dùng dtos/)
        ├── entities/        # <singular>.entity.ts
        ├── interfaces/      # <name>.interface.ts
        ├── enums/           # <name>.enum.ts
        ├── strategies/      # <name>.strategy.ts
        ├── adapters/        # <name>.adapter.ts
        └── controllers/     # Chỉ tách controllers/ hoặc services/ khi có >= 2 files cùng loại
test/
└── <feature>.e2e-spec.ts    # Toàn bộ e2e tests nằm trong test/, unit tests (*.spec.ts) đặt cạnh file nguồn trong src/
```

- Thống nhất dùng `src/common/` (cấm `src/shared/`) và `middleware/` số ít (cấm `middlewares/`).
- Cấm gom theo tầng kỹ thuật ở gốc `src/` (`src/controllers/`, `src/services/`, `src/dto/`, `src/entities/`...).

## 2. Quy ước Đặt tên File & Symbol

- **Thư mục & File:** 100% `kebab-case`. File theo mẫu `<kebab-name>.<role>.ts`:
  - `.module.ts`, `.controller.ts`, `.service.ts`, `.repository.ts`, `.dto.ts`, `.entity.ts`, `.interface.ts`, `.enum.ts`, `.guard.ts`, `.pipe.ts`, `.filter.ts`, `.interceptor.ts`, `.middleware.ts`, `.decorator.ts`, `.strategy.ts`, `.adapter.ts`, `.factory.ts`, `.builder.ts`, `.scanner.ts`, `.explorer.ts`, `.resolver.ts`, `.loader.ts`, `.handler.ts`, `.context.ts`, `.host.ts`, `.wrapper.ts`, `.registry.ts`, `.proxy.ts`, `.gateway.ts`, `.exception.ts`, `.constant.ts`.
- **Classes (`PascalCase` + hậu tố khớp file):** `UsersModule`, `UsersController`, `UsersService`, `CreateUserDto`, `RolesGuard`, `ParseIntPipe`, `ExpressAdapter`.
- **Abstract Classes:** Tiền tố `Abstract*` hoặc `Base*` (ví dụ `AbstractHttpAdapter`).
- **Exceptions:** Hậu tố `*Exception` (cấm `*Error` cho HTTP/domain/runtime exception).
- **Interfaces:** `PascalCase`, **cấm tiền tố `I`** (`User`, không dùng `IUser`); interface cấu hình dùng hậu tố `*Options`.
- **Enums:** `PascalCase`, **cấm hậu tố `Enum`** (`UserRole`, không dùng `UserRoleEnum`); members viết `UPPER_SNAKE_CASE`.
- **Decorators:** `PascalCase` (`Roles`, `Public`, `CurrentUser`).
- **Constants / Metadata Keys / DI Tokens:** `UPPER_SNAKE_CASE` (`ROLES_KEY`, `*_METADATA`, `APP_*`).
- **Methods, Functions, Variables, Properties:** `camelCase`.

## 3. Quy tắc Kiến trúc, ESM & Testing

- **ESM `nodenext`:** Mọi relative import (`./`, `../`) trong `.ts` bắt buộc có đuôi `.js`.
- **Thin Controllers:** Controller chỉ routing, validate DTO và gọi Service; cấm import `*.repository.js` hay TypeORM `DataSource`/`EntityManager`/`InjectRepository` trong Controller. Không trả Entity trực tiếp ra response; map qua Response `*Dto`.
- **DTOs:** Mọi endpoint nhận `@Body`, `@Query`, `@Param` phải có class `*Dto` dùng `class-validator` + `class-transformer` + `@ApiProperty()`. Bật `ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true })`.
- **Dependency Injection:** Inject qua constructor với `private readonly` (hoặc `protected readonly`). Dùng `@Inject(TOKEN)` cho non-class tokens. Cấm `forwardRef()`.
- **Config & Errors:** Cấm truy cập `process.env` trực tiếp ngoài `src/main.ts` và `src/config/`. Cấm `throw new Error(...)` thô trong controller/service; dùng NestJS `HttpException` hoặc custom `*Exception`.
- **Unit Test bắt buộc:** Mọi `*.service.ts` trong `src/modules/**` bắt buộc có `*.service.spec.ts` nằm cạnh file nguồn.

## 4. Cổng Kiểm tra Bắt buộc (Plan & Execute)

- **Giai đoạn Plan:** Trước khi ghi xong Plan artifact hoặc gọi `exit_plan_mode`, mọi đường dẫn `src/` & `test/`, hậu tố file, tên symbol, cặp `*.service.ts` + `*.service.spec.ts` và lệnh kiểm chứng (`pnpm run verify`) phải đúng chuẩn; kích hoạt skill `nestjs-conventions` khi thiết kế module mới.
- **Giai đoạn Execute:** `.agents/hooks.json` (`PreToolUse` + `Stop`) sẽ tự động chặn file sai chuẩn và chặn kết thúc lượt nếu chưa pass `pnpm run verify` (`check:conventions`, `format:check`, `lint`, `test`, `build`).
