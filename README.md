# Quản lý công việc

Ứng dụng giao việc và theo dõi việc trong các nhóm (vd Phòng Đào tạo). Mỗi việc truy được về **nguồn** đã sinh ra nó: kết luận, biên bản, ghi âm cuộc họp, văn bản. Nhờ vậy luôn trả lời được câu hỏi "việc này từ đâu ra?".

- **Bản mẫu** chạy trong trình duyệt (artifact): https://claude.ai/artifact/P8M1p4mN9FMpfRwjQ8vMNq
- **Nghiệp vụ**: thư mục `docs/`, mô tả đúng những gì bản mẫu đang làm.
- **Bản thật**: repo này, khung lấy từ Cổng xử lí đơn (cùng công nghệ, cùng cách triển khai). Kế hoạch làm: `.claude/plan.md`.

## Tài liệu nghiệp vụ

| # | Tệp | Nội dung |
|---|---|---|
| 1 | [docs/01-tong-quan.md](docs/01-tong-quan.md) | Khái niệm, các trang, ai làm gì |
| 2 | [docs/02-mo-hinh-du-lieu.md](docs/02-mo-hinh-du-lieu.md) | Các đối tượng và trường dữ liệu, gợi ý bảng cho database |
| 3 | [docs/03-quyen.md](docs/03-quyen.md) | Admin, chủ nhóm, vai trò, 14 quyền; ai thấy việc nào |
| 4 | [docs/04-cong-viec.md](docs/04-cong-viec.md) | Vòng đời việc, thêm / duyệt / giao / tiếp nhận / hoàn thành, giao lại, việc lặp, nhóm công việc |
| 5 | [docs/05-dang-ki-ca-va-lich.md](docs/05-dang-ki-ca-va-lich.md) | Việc cho thành viên tự đăng kí, Chốt người, Lịch |
| 6 | [docs/06-nguon.md](docs/06-nguon.md) | Nguồn, tổ hợp, chia sẻ, đoạn trích, transcript, xóa |
| 7 | [docs/07-ai.md](docs/07-ai.md) | AI tóm tắt, AI tạo transcript, AI trích việc (2 cách) |
| 8 | [docs/08-nhom-va-thanh-vien.md](docs/08-nhom-va-thanh-vien.md) | Nhóm, vào / ra nhóm, vai trò, thông tin thành viên, hồ sơ Tôi, xuất Excel, Quản lí tài khoản |
| 9 | [docs/09-quy-uoc-giao-dien.md](docs/09-quy-uoc-giao-dien.md) | Hoàn tác 10 giây, ẩn / khóa nút, chữ trên giao diện, điện thoại |
| 10 | [docs/10-ban-mau-va-ban-that.md](docs/10-ban-mau-va-ban-that.md) | Bản mẫu và bản thật; máy chủ phải kiểm lại gì; Bảo mật |
| 11 | [docs/11-tin-tuc.md](docs/11-tin-tuc.md) | Tin tức: viết tin, chia sẻ tin, tệp hiện ngay trên tin, thả cảm xúc |
| 12 | [docs/12-thong-bao.md](docs/12-thong-bao.md) | Cài đặt thông báo: thiết bị, Google Calendar, loại tin × kênh, giờ yên lặng |
| 13 | [docs/13-sao-luu.md](docs/13-sao-luu.md) | Sao lưu (Admin): nơi lưu (thư mục máy chủ, Google Drive), sao lưu ngay, lịch định kì, trước cập nhật, lịch sử |

Nguyên tắc chung:

- **Máy chủ là nơi quyết định.** Giao diện ẩn / khóa nút theo quyền, nhưng mọi quyền, mọi bước chuyển trạng thái phải kiểm lại ở API.
- **Việc không xem được thì coi như không có**: không hiện, không đếm, không báo tên. Nhóm riêng tư: người ngoài không thấy.
- **Nhóm tự quyết** việc trong nhóm (vai trò, quyền). Admin của ứng dụng chỉ quản lí tài khoản và sao lưu.
- **Mọi thao tác thay đổi dữ liệu chờ 10 giây** rồi mới có hiệu lực, bấm Hoàn tác được.

## Cài đặt

Cần Node.js, pnpm, Docker.

```bash
pnpm install
cp .env.dev.example .env.dev
```

| Môi trường | Compose | Biến môi trường |
|---|---|---|
| Dev | `docker-compose.dev.yml` | `.env.dev` |
| Bản thật | `docker-compose.prod.yml` | `.env.prod` |

Tệp `.env.dev`, `.env.prod` mỗi máy tự tạo từ tệp `.example`, không lên git.

**Cổng dev mặc định khác Cổng xử lí đơn**, để chạy dev cả hai dự án cùng lúc trên một máy (bản thật vẫn dùng 80 / 443: hai app nằm ở hai máy chủ khác nhau; thử bản thật của cả hai trên cùng một máy thì tắt một app):

| | Cổng xử lí đơn | Quản lý công việc |
|---|---|---|
| PostgreSQL (dev) | 5432 | **5433** |
| Backend (dev) | 3000 | **3001** |
| Giao diện (dev) | 5173 | **5174** |

## Chạy dev

Cách 1, tất cả trong container:

```bash
pnpm dev:up
```

- Backend: http://localhost:3001/api/docs · giao diện: https://localhost:5174
- Mỗi lần bật / restart `api`: tạo bảng, nạp dữ liệu mẫu (xóa sạch database). Sửa code thì tự chạy lại, không seed lại.

| Việc | Lệnh |
|---|---|
| Bật / bật lại, đổi `.env.dev` | `pnpm dev:up` |
| Về dữ liệu mẫu, khởi động lại `api` và `web` | `pnpm dev:reset` |
| Chạy test | `pnpm dev:test` |
| Xem log (chỉ một container thì thêm tên, vd `pnpm dev:logs api`) | `pnpm dev:logs` |
| Tắt | `pnpm dev:down` |
| Tắt và xóa luôn volume (database, tệp tải lên, thư viện đã cài của container) | `pnpm dev:wipe` |

Cách 2, chạy thẳng trên máy (chỉ postgres trong container), backend và giao diện mỗi cái một terminal:

```bash
pnpm dev:up postgres
pnpm --filter api exec prisma migrate dev                            # tạo bảng
pnpm --filter api exec prisma db seed                                # dữ liệu mẫu (xóa sạch database)
pnpm --filter api dev                                                # backend
pnpm --filter web dev                                                # giao diện
```

Hai cách dùng chung cổng 3001, 5174: chạy cách này thì tắt cách kia.

Kiểm thử (chạy theo từng gói; test của `api` cần postgres đang bật):

```bash
pnpm --filter shared test
pnpm --filter api test
pnpm --filter web test
```

## API giả của backend

Không có backend giả ở giao diện: giao diện luôn gọi backend thật. Chỉ vài API cần thử khi chưa có điều kiện thật thì có **bản giả trong backend**, tên `dev-<tên>` (danh sách: `api/src/config/demo-apis.ts`), vd `dev-login` đăng nhập thử bằng người dùng mẫu thay cho Google.

- `ENABLE_DEMO_APIS=true`: API nào có bản giả thì dùng bản giả, trừ các API trong `ALWAYS_REAL_APIS`.
- `ENABLE_DEMO_APIS=false`: mọi API dùng bản thật. Bản thật chưa làm thì trả 501, backend vẫn chạy.
- Dev muốn thử đăng nhập Google thật: điền `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (mục Đăng nhập Google), thêm `dev-login` vào `ALWAYS_REAL_APIS` rồi `pnpm dev:up`.
- Code của bản giả bọc trong `JUST FOR DEMO: START … JUST FOR DEMO: END`.

## Chạy bản thật

```
Trình duyệt ──HTTPS──▶ nginx (80/443) ──/api──▶ api (3000) ──▶ postgres
```

```bash
cp .env.prod.example .env.prod          # điền giá trị thật, mật khẩu đặt mới
sh docker/nginx/make-dev-cert.sh        # chỉ khi thử trên máy mình
pnpm prod:up
```

Mở `https://localhost`. Mỗi lần bật / restart, container `api` tự chạy `prisma migrate deploy` → `seed:production` (chỉ thêm dữ liệu bắt buộc khi chưa có, không xóa gì) → backend.

| Việc | Lệnh |
|---|---|
| Bật lại, đổi `.env.prod`, có mã mới | `pnpm prod:up` |
| Xem log | `pnpm prod:logs` |
| Tắt | `pnpm prod:down` |

Không dùng `pnpm prod:wipe` (xóa volume) trên máy chủ thật.

## Đăng nhập Google

1. Google Cloud Console (tài khoản **cá nhân**, không dùng project của trường) → Credentials → OAuth client ID, loại **Web application**.
2. Redirect URI (khai cả bốn): `https://localhost:5174/api/auth/google/callback` (đăng nhập), `https://localhost:5174/api/drive/callback` (kết nối Google Drive), `https://localhost:5174/api/calendar/callback` (kết nối Google Calendar), `https://localhost:5174/api/backups/google-drive/callback` (nơi lưu Google Drive của trang Sao lưu); bản thật thay `https://localhost:5174` bằng `https://<tên miền>`.
3. OAuth consent screen: để **Production** (chế độ Testing chỉ cho tài khoản trong danh sách thử, token Drive hết hạn sau 7 ngày). Thêm scope `drive.file`, `calendar.app.created`.
4. Bật **Google Drive API**, **Google Picker API**, **Google Calendar API** cho project; tạo API key (giới hạn cho Picker API, tên miền của app).
5. Điền `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_PICKER_API_KEY` vào `.env.dev` / `.env.prod`.

Tài khoản Google nào cũng đăng nhập được. Lần đầu đăng nhập thì tạo tài khoản Người dùng, họ tên để trống; lần đầu vào app người dùng tự nhập họ tên (CCCD, số điện thoại không bắt buộc) ở màn Bổ sung thông tin (docs 10). Quyền xin Google khi đăng nhập: `openid email`.

Google Drive dùng cùng OAuth client, quyền `drive.file` (ứng dụng chỉ đọc tệp người dùng chọn bằng Picker). Refresh token mã hóa bằng khóa băm từ `GOOGLE_CLIENT_SECRET`: đổi bí mật thì mọi người phải kết nối lại Drive. Dev muốn thử Drive thật: thêm `dev-google-drive` vào `ALWAYS_REAL_APIS`.

Google Calendar cũng dùng OAuth client này, quyền `calendar.app.created` (ứng dụng chỉ tạo lịch **Công việc** riêng và ghi sự kiện trên lịch đó, không đọc lịch khác). Dev muốn thử Calendar thật: thêm `dev-google-calendar` vào `ALWAYS_REAL_APIS`.

## Sao lưu

Trang Cấu hình › Sao lưu (chỉ Admin, docs 13; chép Cổng xử lí đơn). Mỗi bản là một tệp `sao-luu-<YYYYMMDD-HHmmss>.tar.gz` gồm `manifest.json`, `database.dump` (`pg_dump -Fc`), `uploads/`. Nơi lưu: thư mục con trong `BACKUP_DIR`, hoặc Google Drive (cùng OAuth client, quyền `drive.file`, redirect URI thứ tư ở mục Đăng nhập Google; thư mục chọn bằng Google Picker). `docker/deploy.sh` tự sao lưu vào mọi nơi lưu kiểu thư mục máy chủ trước khi cập nhật (`dist/backups/backup-before-update.mjs`).

Khôi phục (không có trên giao diện), trên máy chủ bản thật (`<bộ>`: `STACK_NAME` trong `.env.prod`, trống là `prod`; vd khôi phục bản sao lưu của bản thật vào bản thử thì `<bộ>` là `staging`):

```bash
tar -xzf sao-luu-<…>.tar.gz -C /tmp/khoi-phuc
docker cp /tmp/khoi-phuc/database.dump quan-li-cong-viec-<bộ>-postgres:/tmp/database.dump
docker exec quan-li-cong-viec-<bộ>-postgres pg_restore --clean --if-exists --no-owner -U <APP_DB_USER> -d <APP_DB_NAME> /tmp/database.dump
docker cp /tmp/khoi-phuc/uploads/. quan-li-cong-viec-<bộ>-api:/app/api/uploads/
pnpm prod:up
```

Dev: mỗi lần bật / restart `api` seed xóa sạch `BACKUP_DIR` (bản trên Google Drive giữ nguyên). Bản giả `dev-google-drive` chỉ giả bước kết nối (gõ email, gõ tên thư mục thay cho Picker); sao lưu vào nơi đó báo lỗi trong lịch sử vì không có quyền thật.

## CI/CD

GitHub Actions, `.github/workflows/deploy.yml`, như Cổng xử lí đơn: PR vào `main` thì kiểm thử; push `main` thì kiểm thử → build image đẩy lên GHCR → deploy lên máy dev đang bật; **Run workflow** chọn máy (`dev-machine`, `prod-machine`…). Máy đích cài self-hosted runner, tệp `.env` của runner có `DEPLOY_DIR` (máy dev kiêm máy chủ: thêm `DEPLOY_DIR_PROD_MACHINE`, mục dưới). Ba máy dev, nhãn `dev-machine` và `dev-machine-1` … `dev-machine-3`. Cách cài: README của Cổng xử lí đơn, mục CI/CD. Image: `ghcr.io/<chủ repo>/quan-li-cong-viec-api:<commit>`, `…-web:<commit>`.

### Máy dev kiêm máy chủ

Cách chạy giữ như Cổng: push `main` tự lên bản trên một máy dev (**bản thử**), bản thật chỉ lên khi bấm Run workflow chọn `prod-machine`. Một trong các máy dev kiêm máy chủ thì hai bản trên máy đó tách bằng tên bộ (`STACK_NAME`) để không đè nhau:

```
Máy dev kiêm máy chủ
├─ pnpm dev:up          5433 / 3001 / 5174   code đang sửa
├─ bản thử  (staging)   9443                 ← push main / dev-machine-<số> · DEPLOY_DIR = thư mục repo
└─ bản thật (prod)      8443                 ← Run workflow → prod-machine · DEPLOY_DIR = thư mục riêng
```

1. Cài **một** self-hosted runner (README của Cổng, mục CI/CD), gắn ba nhãn: `dev-machine`, `dev-machine-<số của máy>`, `prod-machine`. Các máy dev khác cài như Cổng (hai nhãn đầu, chỉ `DEPLOY_DIR`).
2. Tệp `.env` trong thư mục cài runner (sửa xong thì chạy lại runner):
   ```
   DEPLOY_DIR=<thư mục repo>
   DEPLOY_DIR_PROD_MACHINE=<thư mục bản thật, vd /srv/qlcv-prod>
   ```
   `docker/deploy.sh`: máy đích `prod-machine` dùng `DEPLOY_DIR_PROD_MACHINE`, còn lại dùng `DEPLOY_DIR`.
3. Mỗi thư mục một `.env.prod` (chép từ `.env.prod.example`) và chứng chỉ (`TLS_CERT_DIR`):
   - bản thử: `STACK_NAME=staging`, `HTTP_PORT=9081`, `HTTPS_PORT=9443`, `WEB_BASE_URL_PRODUCTION=https://<máy>:9443`
   - bản thật: `STACK_NAME` trống, `HTTP_PORT=8081`, `HTTPS_PORT=8443` (443 đang là của Cổng xử lí đơn), `WEB_BASE_URL_PRODUCTION=https://<máy>:8443`
4. Google: thêm bốn redirect URI (mục Đăng nhập Google) cho mỗi địa chỉ.

Bản thật chưa có tên miền thì mở ra Internet bằng **Cloudflare quick tunnel** (như Cổng trên psc05; tạm, không cần tài khoản), container riêng, không nằm trong compose:

```bash
docker run -d --name qlcv-cloudflared-quick --restart unless-stopped cloudflare/cloudflared:latest \
  tunnel --no-autoupdate --url https://host.docker.internal:8443 --no-tls-verify   # Docker Desktop; Linux: --network host, --url https://localhost:8443
docker logs qlcv-cloudflared-quick 2>&1 | grep trycloudflare.com                    # địa chỉ https://<tên ngẫu nhiên>.trycloudflare.com
```

Đặt địa chỉ đó vào `WEB_BASE_URL_PRODUCTION` (`.env.prod` của bản thật), thêm bốn redirect URI Google theo địa chỉ đó. Container `qlcv-cloudflared-quick` khởi động lại (vd restart máy) thì **địa chỉ đổi**: lấy địa chỉ mới, sửa `WEB_BASE_URL_PRODUCTION`, deploy lại (hoặc `up -d api` trong thư mục bản thật), sửa redirect URI. Có tên miền thì thay bằng named tunnel.

Mỗi bộ có container, database, tệp tải lên, sao lưu riêng; bản thử ban đầu chỉ có Admin, muốn có dữ liệu thật thì khôi phục một bản sao lưu (mục Sao lưu). `pnpm prod:up` trong thư mục repo dùng `.env.prod` của repo, tức bật đúng bộ bản thử. Sau này dùng Cloudflare Tunnel: mỗi tên miền trỏ vào một cổng (vd `qlcv.<tên miền>` → `localhost:8443`), người dùng không gõ cổng; redirect URI Google khai theo tên miền.

## Biến môi trường

| Biến | Ý nghĩa |
|---|---|
| `POSTGRES_ADMIN_USER`, `POSTGRES_ADMIN_PASSWORD` | superuser của PostgreSQL, chỉ để quản trị |
| `APP_DB_USER`, `APP_DB_PASSWORD`, `APP_DB_NAME` | user và database của dự án, ứng dụng dùng tài khoản này |
| `POSTGRES_PORT` | cổng PostgreSQL mở ra máy (dev) |
| `DATABASE_URL` | chuỗi kết nối khi chạy trên máy (dev), khớp `APP_DB_*`. Bản thật compose tự dựng |
| `APP_ENV` | `dev`: Swagger, `WEB_BASE_URL_DEV`, cookie không `secure` · trống: bản thật |
| `ENABLE_DEMO_APIS` | `true`: dùng bản giả của API (mục API giả của backend) · `false`: bản thật |
| `ALWAYS_REAL_APIS` | khi bật bản giả, các API vẫn dùng bản thật, vd `dev-login` |
| `API_PORT` | cổng backend (dev) |
| `UPLOAD_DIR` | thư mục lưu tệp tải lên (dev). Bản thật compose đặt `/app/api/uploads` (volume `uploads`) |
| `BACKUP_DIR` | thư mục sao lưu (dev): mỗi nơi lưu kiểu "Thư mục trên máy chủ" là một thư mục con. Bản thật compose đặt `/app/api/backups` (volume `backups`) |
| `WEB_BASE_URL_DEV`, `WEB_BASE_URL_PRODUCTION` | địa chỉ app, dùng cho redirect URI của Google, đường dẫn trong thông báo · trống: `https://localhost:5174`, `https://localhost` |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | OAuth client của Google (mục Đăng nhập Google) · trống: chưa bật đăng nhập Google, bản thật bấm đăng nhập báo chưa bật |
| `GOOGLE_PICKER_API_KEY` | API key cho Google Picker (chọn tệp trên Drive, chọn thư mục Drive của nơi lưu sao lưu) · trống: chưa chọn được tệp, thư mục Drive |
| `FIRST_ADMIN_EMAIL`, `FIRST_ADMIN_NAME` | Admin đầu tiên. Dev: seed dev nạp dữ liệu mẫu xong thì tạo thêm Admin này (trống: chỉ người dùng mẫu). Bản thật: seed bản thật tạo tài khoản Admin với email Google này khi chưa có, đã có thì đổi thành Admin; có họ tên thì đăng nhập là vào thẳng, trống thì lần đầu tự nhập ở màn Bổ sung thông tin |
| `HTTP_PORT`, `HTTPS_PORT`, `TLS_CERT_DIR` | cổng và thư mục chứng chỉ của nginx (bản thật) · trống: 80, 443 |
| `STACK_NAME` | tên bộ container bản thật (`quan-li-cong-viec-<tên>-*`, volume riêng) · trống: `prod`; máy dev kiêm máy chủ: bản thử đặt `staging` (mục Máy dev kiêm máy chủ) |
| `VITE_APP_ENV` | `dev`: hiện phần thử nghiệm (vd chọn người dùng mẫu khi đăng nhập) · trống: ẩn |
| `WEB_PORT`, `API_PROXY_TARGET` | cổng Vite và địa chỉ backend Vite chuyển `/api` tới (dev) |
| `WEB_HTTPS` | dev: `true` (mặc định) chạy https chứng chỉ tự tạo, máy khác trong LAN mở được · `false` chạy `http://localhost`, test thông báo trên thiết bị bằng Chrome thường (Chrome chặn service worker khi chứng chỉ không hợp lệ); không mở từ LAN, không đăng nhập Google được |

Các bước sau thêm biến khi cần (Google, SMTP, AI…), ghi vào bảng này. Biến `VITE_*` của bản thật đặt cố định trong `web/Dockerfile`.
