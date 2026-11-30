---
trigger: always_on
---

# SDD + TDD + Linear + Postman Delivery Gates (`aemi-be-nest`)

Áp dụng bắt buộc cho mọi **feature mới, HTTP endpoint mới, bugfix có logic, hoặc refactor nhiều file** trong `aemi-be-nest`.
*(Miễn quy trình cho sửa vặt: typo, comment, format hoặc fix 1–2 dòng không đổi hành vi/contract — chỉ cần chạy `pnpm run verify`.)*

## 5 Cổng Chặn Bắt buộc (Hard Gates)

1. **Kích hoạt Skill Quy trình:** Khi bắt đầu task không thuộc diện sửa vặt, đọc và thực hiện đúng runbook tại `.agents/skills/sdd-tdd-workflow/SKILL.md` (kết hợp `nestjs-conventions`).
2. **Plan → Review → Linear (1 Nguồn SDD Duy nhất) trước khi Code:** Không viết code triển khai trước khi bản plan artifact được người dùng duyệt và đồng bộ lên **Linear** (`Project: aemi [P-QUA-2]`, `Team: QUA` — **Linear Document** làm nguồn Spec/Plan/AC duy nhất + **Parent/Sub-Issues** có `blockedBy`). Không tạo bản copy SDD song song trong `docs/specs/` hay `docs/plan/`.
3. **YAGNI & Tinh gọn:** Không thêm abstraction, middleware, custom logger, env validation phức tạp hoặc bộ lọc/cấu hình chờ sẵn khi chưa có module nghiệp vụ thực sự tiêu thụ.
4. **TDD & Postman Nghiệm thu:**
   - Mọi logic hành vi đi theo vòng `RED → GREEN → REFACTOR` và phải pass `pnpm run verify` (`format:check && lint && test && build`).
   - Mọi task có thêm/sửa HTTP endpoint bắt buộc cập nhật collection Postman `aemi-be-nest`, pass `postman workspace lint`, chạy `postman collection run` nếu server local sẵn sàng (ghi rõ *structural-verified* nếu chưa chạy live), và đẩy đồng bộ lên Postman Cloud bằng `postman workspace push`.
5. **Tự động Commit & Cập nhật các bên liên quan (để người dùng kiểm tra lại):**
   - Sau khi hoàn thành task và pass `pnpm run verify` (cùng `postman workspace lint` nếu có HTTP API), agent **tự động `git commit`** (không tự `git push` trừ khi được yêu cầu) và tự cập nhật đồng bộ Linear Document/Issues, Postman và tài liệu liên quan.
   - Trạng thái Linear phản ánh trung thực bằng chứng kiểm chứng: để `In Review` khi đã hoàn tất code/verify và chờ người dùng kiểm tra lại (hoặc `In Progress` nếu còn bước runtime bị chặn); chỉ chuyển `Done` khi có đủ bằng chứng chạy thực tế (`verify` + E2E/Postman pass) và được xác nhận.
