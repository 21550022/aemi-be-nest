---
name: nestjs-conventions
description: >-
  Sử dụng skill này bất cứ khi nào lập kế hoạch hoặc triển khai module,
  controller, service, repository, DTO, TypeORM entity, adapter hoặc enhancer
  trong aemi-be-nest để đảm bảo tuân thủ nghiêm ngặt quy ước thư mục, file và
  symbol của dự án.
---

# Quy trình Tuân thủ NestJS Conventions (`aemi-be-nest`)

Thực hiện checklist này ở **cả hai giai đoạn Plan và Execute** (kết hợp với rule tại [.agents/rules/nestjs-conventions.md](../../rules/nestjs-conventions.md)):

1. **Tra cứu bảng quy chuẩn**: Đọc [references/symbol-and-file-matrix.md](./references/symbol-and-file-matrix.md) khi tạo mới các thành phần kiến trúc (`*Adapter`, `*Factory`, `*Strategy`, `*Guard`, TypeORM `*Entity`, `*Repository`, `*Dto`).
2. **Kiểm tra ở giai đoạn Plan**:
   - Đặt toàn bộ code nghiệp vụ trong `src/modules/<feature-plural>/` (phẳng mặc định theo Nest CLI; chỉ tách `controllers/` hoặc `services/` khi có `>= 2` files cùng loại).
   - Mỗi `*.service.ts` mới trong `src/modules/**` bắt buộc phải đi kèm `*.service.spec.ts`.
   - Đảm bảo các đoạn code mẫu trong kế hoạch không dùng interface có tiền tố `I`, enum có hậu tố `*Enum`, `forwardRef()`, hoặc thiếu đuôi `.js` ở relative imports.
   - Bắt buộc có bước kiểm chứng `pnpm run verify` trong phần Verification Plan.
3. **Kiểm tra ở giai đoạn Execute**:
   - Đảm bảo mọi file tạo/sửa trong `src/` và `test/` tuân thủ đúng quy tắc cấu trúc, tên file, symbol, ESM `.js` imports và `private readonly` DI.
   - Chạy `pnpm run format` và `pnpm run verify` (`format:check`, `lint`, `test`, `build`) trước khi kết thúc lượt.
