# Quản lý công việc

Ứng dụng web **giao việc và theo dõi việc trong các nhóm**. Mỗi việc truy được về **nguồn** đã sinh ra nó (kết luận, biên bản, ghi âm, văn bản).
Bản mẫu đã chốt nghiệp vụ là artifact "Quản lý công việc" (của tài khoản lehongquan202); repo này làm **bản thật**.

**App cá nhân, không phải app của trường**: không dùng chữ `ulaw`, logo, tên trường; OAuth client Google (Google Cloud), repo GitHub, máy chủ, domain đều của tài khoản cá nhân. Chỉ chép **code** của Cổng xử lí đơn, không chép credential, cấu hình máy chủ của Cổng.

## Kế hoạch

Xem @plan.md

## Cách làm việc

Xem @cach-lam-viec.md

## Nghiệp vụ

Chi tiết: `docs/01` → `docs/13` (đọc theo bảng trong `README.md`). **Docs là nguồn đúng**: code theo docs; nghiệp vụ đổi thì sửa docs trước.

- **Người dùng**: đăng nhập Google. Hai vai trò của ứng dụng: **Admin** (quản lí tài khoản, sao lưu) và **Người dùng**.
- **Nhóm**: ai cũng tạo được; tên + mã `#` (3–10 chữ cái hoặc số); Riêng tư (chỉ thành viên thấy) / Công khai; duyệt khi vào / ra. Mỗi người có **nhóm cá nhân**.
- **Vai trò trong nhóm do nhóm tự đặt**, gồm 14 quyền (`docs/03-quyen.md`); mỗi người một vai trò ở mỗi nhóm. Quyền kiểm **theo nhóm**.
- **Việc**: Chờ duyệt → (duyệt, giao) → Đã giao → (tiếp nhận) → Đang làm → (báo xong, xác nhận) → Hoàn thành; hoặc mở cho thành viên tự đăng kí ca. Sắp tới hạn / Quá hạn / Hoàn thành đúng, trễ hạn **tính ra**, không lưu.
- **Nguồn, tổ hợp**: tệp tải lên hoặc từ Google Drive (`drive.file`); chia sẻ cho nhóm khác; đoạn trích gắn vào việc; AI tóm tắt, tạo transcript, trích việc.
- **Tin tức**: tin của nhóm hoặc cá nhân, chia sẻ cho nhóm khác; thả cảm xúc.
- **Mọi thao tác đổi dữ liệu chờ 10 giây** (Hoàn tác) rồi mới gửi lên máy chủ.

## Công nghệ (giống Cổng xử lí đơn)

Monorepo pnpm, **TypeScript** cả hai phía: `web/` · `api/` · `shared/`.

| Phần | Chọn |
|---|---|
| Frontend | React + Vite, React Router, TanStack Query, TanStack Table, React Hook Form + Zod, CSS Modules + biến CSS (`web/src/styles/tokens.css`), font Be Vietnam Pro |
| Backend | NestJS, Prisma, PostgreSQL (JSONB cho quyền của vai trò, vị trí đoạn trích…) |
| Dùng chung | `shared/`: hợp đồng API (endpoint + schema Zod + câu thông báo), luật nghiệp vụ, kiểm tra dữ liệu |
| Đăng nhập | Google OAuth (authorization code + PKCE), cookie httpOnly; bản giả `dev-login` |
| Kiểm thử | Vitest (+ Supertest cho api), Playwright khi cần |
| Hạ tầng | Docker Compose (dev, bản thật), nginx, GitHub Actions + self-hosted runner, máy chủ riêng (khác máy của Cổng), nginx 80 / 443 |

**Không có backend giả ở giao diện (không MSW).** Mỗi tính năng làm luôn API thật. API nào cần bản giả (vd đăng nhập thử) thì làm trong backend: tên `dev-<tên>` trong `api/src/config/demo-apis.ts`, bật bằng `ENABLE_DEMO_APIS`, code bọc `JUST FOR DEMO`.

### Nguyên tắc thiết kế

- **Máy chủ là nơi quyết định.** Giao diện ẩn hoặc khóa nút theo quyền; API kiểm lại mọi quyền, mọi bước chuyển trạng thái. Kiểm quyền theo nhóm của dữ liệu (việc, nguồn, tin), không theo nhóm giao diện gửi lên.
- **Chuyển trạng thái việc đi qua một chỗ duy nhất** (`api/src/tasks/workflow.service.ts`).
- **Dữ liệu không được xem thì coi như không có**: API không trả, không đếm; nhóm riêng tư người ngoài nhận 404.
- **Bảo mật**: `docs/10-ban-mau-va-ban-that.md`, mục Bảo mật (token Drive chỉ ở máy chủ, mã hóa; chỉ dùng tài khoản Drive của chính người gửi; tệp phục vụ an toàn…).
- **Code dùng lại từ Cổng xử lí đơn** (`../CongXuLiDon`): đăng nhập, bảng, form, modal, toast, hoàn tác, xem tệp, Drive, Sao lưu, CI/CD. Chép rồi chỉnh, không viết lại từ đầu. Component nhìn giống Cổng nhưng khác cơ chế (danh sách: `.claude/component-khac-co-che.md`): hỏi người dùng chọn cơ chế trước khi chép.

## Cây thư mục

```
QuanLiCongViec/
├── .claude/CLAUDE.md · plan.md
├── docs/                      # nghiệp vụ (01–13)
├── web/                       # FRONTEND: src/app (router, khung trang) · pages · features · components · api (hook TanStack Query) · lib · styles
├── api/                       # BACKEND: prisma/ (schema, migrations, seed) · src/<nhóm API>/ · src/common · src/config · test/ (e2e)
├── shared/                    # DÙNG CHUNG: src/api-contract · aux-schema · business-rules · validators · seed
├── docker/ · docker-compose.dev.yml · docker-compose.prod.yml · .env.dev.example · .env.prod.example
└── .github/workflows/deploy.yml
```

## Lệnh thường dùng

```bash
pnpm install
cp .env.dev.example .env.dev
pnpm dev:up                             # postgres (5433) + api (3001) + web (https://localhost:5174); cổng dev khác Cổng để chạy cùng lúc
pnpm dev:up postgres                    # chỉ postgres, chạy api / web trên máy:
pnpm --filter api exec prisma migrate dev
pnpm --filter api exec prisma db seed
pnpm --filter api dev
pnpm --filter web dev

pnpm --filter shared test
pnpm --filter api test                  # cần postgres
pnpm --filter web test
```

## Quy ước (như Cổng xử lí đơn)

- Giao diện, thông báo, comment viết **tiếng Việt có dấu**. Tên biến, hàm, tệp viết **tiếng Anh**. Viết "xử lí", "quản lí" trong câu chữ giao diện như bản mẫu.
- **Đặt tên có nghĩa**, đọc là hiểu; tránh `values`, `data`, `item`, `result`, `update`, `temp`.
- **Comment cho hàm**: mục đích, đầu vào, đầu ra. Trong thân hàm gom các dòng liên quan thành nhóm, mỗi nhóm một dòng comment, cách nhau một dòng trống.
- Nghiệp vụ đổi: sửa `docs/` → `shared/` → `api/` → `web/`.
- Giao diện theo **bản mẫu artifact**: chữ ngắn gọn, ẩn nút không có quyền, khóa nút bị chặn (lí do ở title), hoàn tác 10 giây (`docs/09`).
- Code chỉ để thử khi phát triển bọc `JUST FOR DEMO: START · <làm gì, bản thật thay bằng gì>` … `JUST FOR DEMO: END`.
- Mỗi bước của plan làm trên **một nhánh**; xong thì chạy test, người dùng bấm thử, **người dùng cho phép mới commit**, rồi Pull Request vào `main`.
