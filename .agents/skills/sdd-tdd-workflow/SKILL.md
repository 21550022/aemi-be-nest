---
name: sdd-tdd-workflow
description: >-
  Quy trình triển khai chuẩn cho aemi-be-nest lấy Linear làm nguồn SDD chính duy nhất:
  Plan (SDD) -> Review Plan -> Linear Doc & Issues -> Execute (TDD) -> Postman Nghiệm thu -> Review & Commit.
  Kích hoạt bất cứ khi nào bắt đầu feature mới, HTTP endpoint mới, bugfix có logic hoặc refactor nhiều file trong aemi-be-nest.
---

# Quy trình SDD + TDD + Linear + Postman (`aemi-be-nest`)

Áp dụng cho mọi task không thuộc diện sửa vặt (typo/comment/1–2 dòng). Kết hợp song song với skill `nestjs-conventions`.

> **Nguyên tắc 1 Nguồn SDD Duy nhất (Single Source of Truth):** Mọi đặc tả nghiệp vụ (`BR`), luồng sử dụng (`UC`), tiêu chí nghiệm thu (`AC-*`), kế hoạch kỹ thuật và danh sách công việc đều lưu **duy nhất trên Linear** (`Project: aemi [P-QUA-2]`, `Team: QUA` — gồm Linear Document + Parent/Sub-Issues). Không tạo bản sao SDD trùng lặp ở thư mục `docs/` local.

## Chuỗi 5 Giai đoạn Bắt buộc

```text
1. Plan (SDD) & Review Plan
   └──> 2. Sync Linear (1 nguồn SDD duy nhất: Linear Doc + Parent/Sub-Issues)
          └──> 3. Execute (TDD: RED -> GREEN -> REFACTOR + verify)
                 └──> 4. Postman Nghiệm thu (task có HTTP API)
                        └──> 5. Tự Commit & Cập nhật Linear/Docs -> Người dùng kiểm tra lại
```

---

## Giai đoạn 1: Plan (SDD) & Review Plan

1. Khảo sát codebase hiện tại, ADR kiến trúc và các Linear Document/Issue liên quan trước khi đặt câu hỏi.
2. Làm rõ các nhánh thiết kế chưa chốt (nếu có) theo tinh thần **YAGNI**: giữ giải pháp đơn giản nhất đáp ứng đúng yêu cầu hiện tại, liệt kê rõ **Out of Scope (Deferred)** cho các phần hoãn lại.
3. Tạo plan artifact `<scope>_plan.md` (`RequestFeedback: true`, không dùng tên chung `implementation_plan.md`) gồm:
   - Mục tiêu, Business Rules (`BR-*`), Use Cases (`UC-*`), Statement of Intent & Out of Scope.
   - Danh sách packages cần cài thêm (nếu có).
   - Thiết kế files tác động (tuân thủ `nestjs-conventions`).
   - Bảng phân rã task cỡ `S`/`M`, phụ thuộc `AND`/`OR`, mã **SDD AC (`AC-*`)** và kịch bản **TDD (`RED`)**.
4. **Cổng dừng 1:** Chờ người dùng review và chốt duyệt plan artifact. Không sửa code hay tạo ticket Linear trước khi được duyệt.

---

## Giai đoạn 2: Đồng bộ lên Linear (1 Nguồn SDD Duy nhất)

Sau khi người dùng duyệt plan, đồng bộ toàn bộ lên **Linear (`Project: aemi [P-QUA-2]`, `Team: QUA`)**:

1. **Linear Document (Nguồn SDD Spec & Plan chính):**
   - Lưu đầy đủ `BR-*`, `UC-*`, `AC-*`, Out of Scope, danh sách packages, thiết kế kỹ thuật, cấu hình Postman (nếu có) và bảng mapping các issue IDs.
2. **1 Parent Issue (Cổng nghiệm thu tổng):**
   - Gắn link trực tiếp tới Linear Document; liệt kê checklist `AC-*` và Out of Scope.
3. **Sub-Issues (`blockedBy` theo đồ thị phụ thuộc):**
   - Gắn `parentId` = Parent Issue, ghi rõ files tác động, `AC-*`, kịch bản TDD (`RED`), lệnh verification và nối `blockedBy` trên Linear.
   - Không tự ý gán assignee, deadline hoặc cycle.

---

## Giai đoạn 3: Execute theo TDD (`RED → GREEN → REFACTOR`)

Thực hiện từng sub-issue theo đúng thứ tự phụ thuộc:

1. **RED:** Viết unit/integration test (`*.spec.ts` đặt cạnh file nguồn) mô tả hành vi từ `AC-*`. Chạy `pnpm run test <path>` xác nhận fail đúng lý do.
2. **GREEN:** Viết mã nguồn tối giản để test pass (tuân thủ ESM `.js`, không over-engineer).
3. **REFACTOR:** Dọn sạch code, giữ nguyên hành vi.
4. **Verify bắt buộc:** Chạy `pnpm run format && pnpm run verify` (`format:check && lint && test && build`) và `pnpm run test:e2e` (khi có DB/runtime sẵn sàng). Nếu task có thêm/đổi biến môi trường trong `src/config/*.config.ts`, cập nhật đồng bộ cả `.env.example` và `.env` (trong môi trường lab/local).
5. Cập nhật trạng thái Linear trung thực:
   - Pass unit test + `verify` nhưng chưa chạy được runtime/E2E/Postman → `In Progress` hoặc `In Review` (ghi rõ điểm chặn).
   - Đủ bằng chứng kiểm chứng thực tế → mới đánh dấu `Done`.

---

## Giai đoạn 4: Postman Nghiệm thu *(Bắt buộc cho task có thêm/sửa HTTP endpoint)*

*(Bỏ qua giai đoạn này cho task thuần refactor nội bộ, CLI hoặc DB không có HTTP endpoint.)*

- **Workspace đích:** `aemi-be-nest` (`c3700567-e8d9-485d-938e-5c79a6b90587`) · **Environment:** `Local` (`base_url = http://localhost:8000`) · **Collection:** `aemi-be-nest` (`postman/collections/aemi-be-nest/`).
- Các bước bắt buộc:
  1. Thêm/cập nhật request (URL dùng `{{base_url}}`, headers, body mẫu, examples) và `pm.test` assertions bám sát `AC-*`.
  2. Đồng bộ file local (`.postman/resources.yaml` & `postman/`) và chạy kiểm tra cấu trúc:
     ```bash
     postman workspace lint
     ```
  3. Khi server local đang chạy, thực thi nghiệm thu live:
     ```bash
     postman collection run postman/collections/aemi-be-nest -e postman/environments/Local.environment.yaml
     ```
     Nếu môi trường không chạy được server/DB local, báo cáo rõ là **structural-verified** (chưa **runtime-verified**) thay vì khẳng định pass.
  4. Đồng bộ thay đổi từ local lên Postman Cloud Workspace (`aemi-be-nest`):
     ```bash
     postman workspace push
     ```
     *(Xác nhận push để Collection, Environment và Globals mới nhất hiển thị trên Postman Cloud cho cả nhóm.)*

---

## Giai đoạn 5: Tự động Commit & Cập nhật các bên liên quan

1. Cập nhật đồng bộ **Linear Document** và trạng thái các **Linear Issues** tương ứng (`In Review` khi xong code/verify chờ người dùng kiểm tra, `In Progress` nếu còn điểm chặn môi trường, `Done` khi đủ bằng chứng runtime + nghiệm thu), kèm cập nhật `aemi-be-nest/README.md` (nếu đổi lệnh/endpoint) và walkthrough artifact `<scope>_walkthrough.md`.
2. **Tự động `git commit`:** Sau khi `pnpm run verify` (và `postman workspace lint` nếu có HTTP API) pass 100%, agent tự tạo commit sạch theo chuẩn Conventional Commits (không tự `git push` trừ khi được yêu cầu).
3. Báo cáo ngắn gọn commit hash, kết quả kiểm chứng, các link Linear/Postman đã cập nhật để người dùng vào kiểm tra lại.
