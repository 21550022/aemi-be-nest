---
trigger: always_on
---

# SDD (9-Step) + DDD + Test-Locked TDD + Linear + Postman Gates (`aemi-be-nest`)

Áp dụng bắt buộc cho mọi **feature mới, HTTP endpoint mới, bugfix có logic, hoặc refactor nhiều file** trong `aemi-be-nest`.
*(Miễn quy trình cho sửa vặt: typo, comment, format hoặc fix 1–2 dòng không đổi hành vi/contract — chỉ cần chạy `pnpm run verify`.)*

## 5 Cổng Chặn Bắt buộc (Hard Gates)

1. **Kích hoạt Skill Quy trình:** Khi bắt đầu task không thuộc diện sửa vặt, đọc và thực hiện đúng runbook tại `.agents/skills/sdd-tdd-workflow/SKILL.md` kết hợp `sequential-sdd-ddd-tdd` và `nestjs-conventions`.
2. **Upstream SDD (Steps 1–6) → Linear (1 Nguồn SDD Duy nhất) trước khi Code:**
   - Đi đủ **1. Specify (+ Nháp Flow/ER/Records mẫu nếu có DB) → 2. Clarify (Grill kèm ví dụ) → 3. Plan (chốt ER/Schema chính, chẻ `UC-*` độc lập & phân tầng `DDD` Inside-Out) → 4. QA Spec Checklist (thiếu quay về Clarify) → 5. Tasks (Risk-Tiered Slices) → 6. Analyze (kiểm lệch `Spec ↔ Plan ↔ Tasks`)**.
   - Sau khi người dùng duyệt Plan & QA Checklist, đồng bộ lên **Linear** (`Project: aemi [P-QUA-2]`, `Team: QUA` — **Linear Document** làm nguồn Spec/Plan/Checklist/AC duy nhất + **Parent/Sub-Issues** tách theo Slice có `blockedBy`). Không tạo bản copy SDD song song trong `docs/specs/` hay `docs/plan/`.
3. **YAGNI & Tinh gọn:** Không thêm abstraction, middleware, custom logger, env validation phức tạp hoặc bộ lọc/cấu hình chờ sẵn khi chưa có module nghiệp vụ thực sự tiêu thụ.
4. **Khóa Test Bất biến & Thực thi Phân tầng (SDD Steps 7–8) + Postman Nghiệm thu:**
   - Với Sub-Issue chứa nghiệp vụ lõi (Tier 1 Domain/Orchestration): dừng ở **Bước 7 — Test Lock** (xuất bảng **Tests-as-Data** `it.each` đang `RED`) để người dùng duyệt và **khóa cứng assertion** trước khi sang **Bước 8 — Implement** (cấm tự sửa test đã khóa; kiểm tra **Mutation Check**; chạy `pnpm run format && pnpm run verify` **sau mỗi Slice** trước khi xuất **Co-Learning Digest** 8–10 dòng chờ người dùng xác nhận nối sang Slice kế tiếp — trừ khi người dùng yêu cầu rõ `"fast-track"`).
   - Tầng Plumbing cuối và mọi task HTTP endpoint bắt buộc pass `pnpm run format && pnpm run verify` (`format:check && lint && test && build`), cập nhật collection Postman `aemi-be-nest`, pass `postman workspace lint`, chạy `postman collection run` nếu server local sẵn sàng (ghi rõ *structural-verified* nếu chưa chạy live), và đẩy lên Postman Cloud bằng `postman workspace push`.
5. **Converge (SDD Step 9) → Tự động Commit & Cập nhật Linear:**
   - Trước khi báo hoàn tất, AI tự chạy **Bước 9 — Converge** đối chiếu toàn bộ code/test/DTO với từng `BR-*`, `AC-*` và `Checklist` trên Linear Document (nếu thiếu/lệch tự quay lại `Implement` sửa cho khớp 100%).
   - Khi `verify` (và `postman workspace lint`) pass 100%, agent **tự động `git commit`** (không tự `git push` trừ khi được yêu cầu) và cập nhật trung thực trạng thái Linear (`In Review` khi chờ người dùng kiểm tra lại, `In Progress` nếu bị chặn runtime, `Done` khi đủ bằng chứng thực tế và được xác nhận).
