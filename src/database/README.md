# Database Migrations & Seeds (`aemi-be-nest`)

- **Greenfield DB = 0:** `synchronize: false`, `migrationsRun: false`. Mọi thay đổi schema thực hiện qua TypeORM migrations tại `src/database/migrations/`.
- **Quy ước đặt tên migration:** `<Timestamp>-<kebab-case-description>.ts` (sinh bằng `pnpm run migration:create src/database/migrations/<name>` hoặc `pnpm run migration:generate src/database/migrations/<name>`).
- **Seed Engine idempotent:** Các seeder triển khai `Seeder` (`src/database/seeds/seed.interface.ts`), dùng `ON CONFLICT DO UPDATE` / kiểm tra tồn tại để chạy lặp lại an toàn qua `pnpm run seed`.
