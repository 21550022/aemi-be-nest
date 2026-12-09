---
name: sdd-tdd-workflow
description: >-
  Use when starting any new feature, HTTP endpoint, logic bugfix, or multi-file
  refactor in aemi-be-nest where Linear (Project aemi / Team QUA) is the single
  Spec-Anchored SDD source and Postman Cloud validates HTTP contracts.
---

# Quy trình SDD (9 Bước) + DDD + Test Lock + Linear + Postman (`aemi-be-nest`)

Áp dụng cho mọi task không thuộc diện sửa vặt (typo/comment/1–2 dòng).
**REQUIRED SUB-SKILLS:** Đọc và tuân thủ song song `sequential-sdd-ddd-tdd` (nhịp 9 bước SDD, Nháp ER/Records, Test Lock, Co-Learning Digest, Converge) và `nestjs-conventions` (kiến trúc 4 tầng Multi-Realm).

> **Nguyên tắc 1 Nguồn SDD Duy nhất (Spec-Anchored trên Linear):** Mọi đặc tả nghiệp vụ (`BR-*`), luồng sử dụng (`UC-*`), sơ đồ ER/Records bản chính, QA Spec Checklist, tiêu chí nghiệm thu (`AC-*`), kế hoạch kỹ thuật và danh sách công việc đều lưu **duy nhất trên Linear** (`Project: aemi [P-QUA-2]`, `Team: QUA` — gồm Linear Document + Parent/Sub-Issues). Không tạo bản sao SDD trùng lặp ở thư mục `docs/` local.

## Chuỗi 5 Giai đoạn Gắn 9 Bước SDD

```text
1. Upstream SDD (Steps 1-6: Specify [Nháp ER] -> Clarify/Grill -> Plan [Chốt ER] + QA Checklist + Tasks + Analyze)
   └──> 2. Sync Linear (1 nguồn SDD duy nhất: Linear Doc + Parent/Layered Sub-Issues)
          └──> 3. Paced Execute (Steps 7-8 theo Slice: Test Lock [it.each RED] -> Implement [GREEN + Mutation + Digest])
                 └──> 4. Postman Nghiệm thu (task có HTTP API)
                        └──> 5. Step 9 Converge (So Code vs Linear Spec) -> Verify -> Cập nhật Linear -> Chờ Review & Gợi ý Commit
```

---

## Giai đoạn 1: Upstream SDD (Steps 1–6) & Duyệt Plan

Thực hiện đúng Pha 1 của skill `sequential-sdd-ddd-tdd`:
1. **Nhịp 1 (`1. Specify` + `2. Clarify/Grill`):**
   - Khảo sát codebase, ADR và Linear Document/Issues hiện có trước khi hỏi.
   - Đính kèm **Nháp Flow tạo thực thể (`→`/`||`) + Sơ đồ ER ASCII `(existing)`/`(new)` + 2–3 Records mẫu** (nếu task chạm DB/Entity), dự thảo `BR-*`, `UC-*` độc lập, `AC-*`, `YAGNI` (Out of Scope) và đặt 2–4 câu **Grilling** kèm `(VD: ...)` → **Dừng chốt Spec** *(nếu còn vùng mờ)*.
2. **Nhịp 2 (`3. Plan` + `4. Checklist` + `5. Tasks` + `6. Analyze`):**
   - Cập nhật *Semantic Delta*, **chốt Bản chính ER/Schema & Records** (kèm **Mermaid `erDiagram` quan hệ bảng** và **Mermaid `flowchart`/`sequenceDiagram` luồng minh họa** nếu task chạm DB/API), thiết kế files 4 tầng theo `nestjs-conventions` (danh sách `@nestjs/*` packages nếu cần), lập **QA Spec Checklist** *(nếu hở quay về Bước 2)*, chia **Risk-Tiered Slices** (`Slice 1: Pure Domain` → `Slice 2: Plumbing/HTTP`) và xuất bảng **Analyze** kiểm khớp `<scope>_plan.md` (`RequestFeedback: true`).
   - **Cổng dừng Plan:** Chờ người dùng duyệt Plan & QA Checklist trước khi tạo ticket Linear hoặc viết code.

---

## Giai đoạn 2: Đồng bộ lên Linear (1 Nguồn SDD Duy nhất)

Sau khi người dùng duyệt Plan, đồng bộ toàn bộ lên **Linear (`Project: aemi [P-QUA-2]`, `Team: QUA`)**:
1. **Linear Document (Nguồn Spec & Plan sống duy nhất):** Lưu đầy đủ `BR-*`, `UC-*`, Sơ đồ ER & Records bản chính, **sơ đồ Mermaid (`erDiagram` quan hệ bảng + `flowchart`/`sequenceDiagram` luồng minh họa)**, QA Spec Checklist, `AC-*`, Out of Scope, thiết kế kỹ thuật, cấu hình Postman (nếu có) và bảng Analyze mapping Issue IDs. Khi sửa Spec về sau, ghi rõ *Semantic Delta*.
2. **1 Parent Issue (Cổng nghiệm thu tổng):** Gắn link tới Linear Document; liệt kê checklist `AC-*` và Out of Scope.
3. **Sub-Issues theo Risk-Tiered Slices (`blockedBy`):**
   - *VD Tier 1:* Sub-Issue 1 = `Slice 1: Core Domain Policy/Model + Test Lock`; Sub-Issue 2 (`blockedBy` Sub-Issue 1) = `Slice 2: Application + TypeORM Migration/Repo + Presentation DTO/Controller + Postman`.
   - Không tự ý gán assignee, deadline hoặc cycle.

---

## Giai đoạn 3: Paced Execute theo Slice (SDD Steps 7–8)

**Chuẩn bị nhánh Git (Local & Remote Agents):** Trước khi tạo file code/test đầu tiên, luôn checkout từ **`dev`** và tạo nhánh mới theo chuẩn `<type>/be-<issue-id>-<short-slug>` (VD: `feat/be-qua-31-shopfront-auth`, `fix/be-qua-58-refresh-token`).

Thực hiện từng Sub-Issue theo đúng Pha 2 của `sequential-sdd-ddd-tdd`:
1. **Bước 7 — `Test Lock` *(Bắt buộc dừng với Sub-Issue nghiệp vụ lõi Tier 1)*:**
   - Viết `*.spec.ts` đặt cạnh file nguồn bằng bảng **Tests-as-Data (`it.each`)** phủ happy path, biên và lỗi từ `AC-*` & `Checklist`. Chạy `pnpm run test <path>` xác nhận `RED`.
   - **Dừng trình bảng test để người dùng duyệt & KHÓA CỨNG** trước khi viết code *(trừ khi người dùng chủ động yêu cầu `"fast-track"` sau khi đã chốt Plan)*.
2. **Bước 8 — `Implement` + Mutation Check + Co-Learning Digest:**
   - Viết code tối giản cho riêng Slice hiện tại đến khi test `GREEN` + `REFACTOR` (**cấm tự sửa assertion đã khóa**).
   - Thực hiện **Mutation Check** trên điều kiện biên mới viết; chạy `pnpm run lint` & test cục bộ.
   - **Bắt buộc dừng sau MỌI Slice** (Slice 1 Domain, Slice 2 Application, Slice 3 Plumbing/HTTP): xuất **Co-Learning Digest (8–10 dòng)**, danh sách file thay đổi, hướng dẫn human tự test/verify và **gợi ý commit message**, rồi **dừng chờ người dùng xác nhận (`ok`)** trước khi nối sang Slice kế tiếp hoặc sang Giai đoạn 4/5 *(trừ khi người dùng chủ động gõ `"fast-track"`)*.
   - Ở Slice Plumbing cuối: chạy đầy đủ `pnpm run format && pnpm run verify` (và `pnpm run test:e2e` nếu DB local sẵn sàng; đồng bộ `.env.example`/`.env` nếu đổi `src/config/*.config.ts`).

---

## Giai đoạn 4: Postman Nghiệm thu *(Bắt buộc cho task có thêm/sửa HTTP endpoint)*

- **Workspace đích:** `aemi-be-nest` (`c3700567-e8d9-485d-938e-5c79a6b90587`) · **Environment:** `Local` (`base_url = http://localhost:8000`) · **Collection:** `postman/collections/aemi-be-nest/`.
- Các bước bắt buộc:
  1. Thêm/cập nhật request (`{{base_url}}`, headers, body mẫu, examples) và `pm.test` assertions bám sát `AC-*`.
  2. Kiểm tra cấu trúc: `postman workspace lint`.
  3. Khi server local đang chạy, nghiệm thu live: `postman collection run postman/collections/aemi-be-nest -e postman/environments/Local.environment.yaml` *(nếu thiếu môi trường local, báo rõ **structural-verified**, chưa **runtime-verified**)*.
  4. Đẩy đồng bộ lên Postman Cloud: `postman workspace push`.

---

## Giai đoạn 5: Bước 9 `Converge` → Cập nhật Linear & Chờ Review Trước Khi Commit

1. **Bước 9 — `Converge` (Tự vòng lặp hội tụ):** Đối chiếu từng `BR-*`, `AC-*`, cột ER/Snapshot và `QA Spec Checklist` trên Linear Document với code, DTO response và Postman thực tế. Nếu thiếu hoặc lệch → **tự quay lại Giai đoạn 3 (`Implement`)** bổ sung và chạy lại `pnpm run verify` + `postman workspace lint` đến khi pass 100%.
2. Cập nhật đồng bộ **Linear Document**, trạng thái **Linear Issues** (`In Review` khi xong code/verify chờ người dùng kiểm tra, `In Progress` nếu còn chặn môi trường, `Done` khi đủ bằng chứng runtime + nghiệm thu), `aemi-be-nest/README.md` (nếu đổi lệnh/endpoint) và `<scope>_walkthrough.md`.
3. **Quy tắc Commit (Local vs Remote Agents):** Ở **Local Agent**, **cấm tự `git commit`** khi chưa có xác nhận review (chỉ xuất danh sách file + commit message gợi ý chuẩn Conventional Commits). Ở chế độ **Remote Agents**, sau khi `pnpm run format && pnpm run verify` (và `postman workspace lint`) pass 100% trên nhánh `<type>/be-<issue-id>-<short-slug>`, **tự động `git commit`** (không tự `git push` trừ khi được yêu cầu).
