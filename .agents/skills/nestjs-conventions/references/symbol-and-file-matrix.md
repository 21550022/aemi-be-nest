# Bảng Đối chiếu Thư mục, File & Symbol NestJS

## 1. Cấu trúc Thư mục & Vai trò

| Phạm vi | Đường dẫn | Ghi chú |
| :--- | :--- | :--- |
| Khởi tạo app | `src/main.ts`, `src/app.module.ts` | Cấu hình `ValidationPipe` toàn cục, Swagger, kết nối root module |
| Cấu hình (Config) | `src/config/configuration.ts`, `env.validation.ts` | Nơi duy nhất ngoài `src/main.ts` được phép đọc trực tiếp `process.env` |
| Hạ tầng lõi (Core) | `src/core/{database,filters,guards,interceptors,adapters,logger,middleware,pipes}/` | Singleton cấp toàn app, chỉ import một lần trong `AppModule` |
| Dùng chung (Common) | `src/common/{constants,decorators,dto,enums,exceptions,filters,guards,interceptors,interfaces,middleware,pipes,utils}/` | Tiện ích stateless; dùng `common/` (cấm `shared/`), `middleware/` số ít |
| Cơ sở dữ liệu (TypeORM) | `src/database/{migrations,seeds,factories}/` | File migration đặt tên `kebab-case` (vd: `1730000000000-create-users.ts`) |
| Feature Modules | `src/modules/<feature-plural>/` | `*.module.ts`, `*.controller.ts`, `*.service.ts`, `*.repository.ts`, `*.service.spec.ts` ở gốc feature; nhóm `dto/`, `entities/`, `interfaces/`, `enums/`, `strategies/`, `adapters/` |
| E2E Tests | `test/<feature>.e2e-spec.ts` | Unit tests (`*.spec.ts`) đặt cạnh file nguồn trong `src/` |

## 2. Quy ước Đặt tên Symbol

| Loại Symbol | Quy ước | Ví dụ chuẩn | Cần tránh (Anti-patterns) |
| :--- | :--- | :--- | :--- |
| Abstract Base | Tiền tố `Abstract*` hoặc `Base*` | `AbstractHttpAdapter`, `BaseExceptionFilter` | `HttpAdapterAbstract` |
| Design Pattern | `*Adapter`, `*Factory`, `*Builder`, `*Scanner`, `*Explorer`, `*Resolver`, `*Loader`, `*Handler`, `*Context`, `*Host`, `*Wrapper`, `*Registry`, `*Proxy`, `*Strategy` | `ExpressAdapter`, `ParamsTokenFactory`, `JwtStrategy` | `ExpressWrapperImpl` |
| Enhancers | `*Guard`, `*Pipe`, `*Interceptor`, `*Filter`, `*Middleware` | `RolesGuard`, `ParseIntPipe`, `HttpExceptionFilter` | `RolesAuth` |
| Exceptions | Hậu tố `*Exception` | `UserNotFoundException`, `BadRequestException` | `UserNotFoundError` |
| Interfaces & Options | `PascalCase` (không tiền tố `I`), `*Options` | `User`, `ValidationPipeOptions` | `IUser`, `IUserOptions` |
| Enums & Members | `PascalCase` (không hậu tố `Enum`), members `UPPER_SNAKE_CASE` | `enum UserRole { ADMIN = 'admin' }` | `enum UserRoleEnum { Admin = 'admin' }` |
| Decorators | `PascalCase` | `Roles`, `CurrentUser`, `Public` | `rolesDecorator` |
| Constants / Tokens | `UPPER_SNAKE_CASE` | `ROLES_KEY`, `APP_GUARD` | `rolesKey` |

## 3. Mẫu Code Chuẩn (ESM NodeNext + TypeORM + class-validator)

### Thin Controller (chỉ routing, validate DTO và gọi Service)
```ts
import { Body, Controller, Get, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { CreateUserDto } from './dto/create-user.dto.js';
import { UserResponseDto } from './dto/user-response.dto.js';
import { UsersService } from './users.service.js';

@ApiTags('users')
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Post()
  @ApiOperation({ summary: 'Tạo người dùng mới' })
  create(@Body() createUserDto: CreateUserDto): Promise<UserResponseDto> {
    return this.usersService.create(createUserDto);
  }

  @Get(':id')
  findOne(@Param('id', ParseUUIDPipe) id: string): Promise<UserResponseDto> {
    return this.usersService.findOne(id);
  }
}
```

### DTO (`class-validator` + `@ApiProperty`)
```ts
import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsString, MinLength } from 'class-validator';

export class CreateUserDto {
  @ApiProperty({ example: 'user@example.com' })
  @IsEmail()
  email: string;

  @ApiProperty({ minLength: 8 })
  @IsString()
  @MinLength(8)
  password: string;
}
```
