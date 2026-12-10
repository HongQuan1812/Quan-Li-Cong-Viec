# Kế hoạch

Bản mẫu (artifact) đã chốt nghiệp vụ, docs `01`–`12` mô tả đủ. Khác Cổng xử lí đơn: **không tách đợt frontend / backend, không có backend giả ở giao diện**. Mỗi bước làm trọn một tính năng: `shared/` → `api/` → `web/`, gọi API thật ngay.

## Làm một bước

1. Đọc docs của bước (cột **Docs**), đối chiếu bản mẫu artifact.
   Bước có component trong `.claude/component-khac-co-che.md` (nhìn giống Cổng nhưng khác cơ chế): hỏi người dùng chọn cơ chế trước khi chép.
2. `shared/`: hợp đồng API (`api-contract/<nhóm>.ts`: endpoint, schema Zod request / response, câu thông báo), luật (`business-rules/`), kiểm tra dữ liệu (`validators/`), dữ liệu mẫu (`seed/`). Test luật.
3. `api/`: bảng trong `schema.prisma` + migration, seed dev; module NestJS (controller mỏng, service gọi Prisma, luật gọi `shared/`); kiểm quyền theo nhóm. Test e2e (Supertest): response khớp schema, quyền, mã lỗi.
4. `web/`: hook TanStack Query trong `web/src/api/`, trang / form; dùng lại component của Cổng.
5. Chạy test ba gói, cậu bấm thử, cậu cho phép thì commit, Pull Request vào `main`.

Mỗi bước một nhánh. Dữ liệu mẫu (người dùng, nhóm, việc, nguồn, tin) lấy theo dữ liệu mẫu của artifact, đặt ở `shared/src/seed/`, seed dev nạp lại mỗi lần bật / restart `api`.


## Giai đoạn 1: Làm app

Chi tiết những gì đã làm của từng bước: xem git log và code.

| # | Bước | Nhánh | Gồm | Docs | |
|---|---|---|---|---|---|
| 0 | Nền móng | `setup` | Khung chép từ Cổng xử lí đơn: monorepo, Docker dev / prod, CI/CD; cổng dev 5433 / 3001 / 5174 | — | ✓ |
| 1 | Giao diện chung | `giao-dien-chung` | Component chung chép từ Cổng, hoàn tác 10 giây, khung trang, menu, giao diện sáng / tối | 01, 09 | ✓ |
| 2 | Đăng nhập, tài khoản | `dang-nhap` | `dev-login`, Quản lí tài khoản, trang Tôi · đăng nhập Google bản thật (làm ở nhánh `google-drive`; thử thật khi có OAuth client) | 08, 03, 10 | ✓ |
| 3 | Nhóm, vai trò, quyền | `nhom` | Nhóm, vào / ra nhóm, thẻ Thành viên, Thiết lập, điền thông tin cho nhóm | 03, 08 | ✓ |
| 4 | Công việc | `cong-viec` | Việc, lịch sử, tiếp nhận, báo xong, sửa / đổi người / xóa, báo cáo tiến độ, nhóm công việc, thống kê, người rời nhóm, việc theo thành viên | 04, 03 | ✓ |
| 5 | Đăng kí ca, Lịch | `lich` | Đăng kí ca, Lịch (nút Danh sách / Lịch ở danh sách việc, khác bản mẫu), Chốt người, cột Lượt đăng kí · khác bản mẫu: docs 05 | 05 | ✓ |
| 6 | Nguồn, tổ hợp | `nguon` | Xem bảng bước 6 dưới | 06, 04 | ✓ |
| 7 | Google Drive | `google-drive` | Kết nối nhiều tài khoản Drive mỗi người (chép kết nối + mã hóa token của Sao lưu ở Cổng), Google Picker, đọc tệp qua máy chủ (export Docs / Sheets / Slides), Mở trên Drive, ngừng chia sẻ với nhóm, rời nhóm thì chép tệp lên máy chủ · tệp đính kèm của báo cáo tiến độ · **8 điểm Bảo mật** của docs 10 | 06, 10 | ✓ |
| 8 | Tin tức | `tin-tuc` | Bảng Post, PostFile, PostReaction · thẻ Tin tức, **Tin của tôi** · hộp Đăng tin (Thuộc nhóm gồm Cá nhân, Chia sẻ cho) · tệp hiện ngay trên tin (màu theo loại tệp) · cảm xúc · Gỡ khỏi nhóm này | 11 | ✓ |
| 9 | Đoạn trích thật | `doan-trich` | Bảng `TaskCite` + migration, lưu / sửa / xóa đoạn trích, kiểm `canEditCites`, chỉ trả việc mình xem được, thêm vào việc chưa gắn nguồn thì gắn luôn · chọn trên tệp thật, lấy chữ trong vùng chọn (ảnh: người dùng tự gõ chữ) · bỏ API demo `dev-cites` | 06 | ✓ |
| 10 | Thông báo | `thong-bao` | Trang Cấu hình › Thông báo · Web Push (service worker, `web-push`) · Google Calendar (lịch Công việc riêng) · giờ yên lặng, gom tin · gửi khi giao việc, chờ duyệt, báo xong, sắp tới hạn / quá hạn (kiểm định kì như thư nhắc hạn của Cổng), hạn đăng kí, tin mới | 12 | ✓ |
| 11 | AI | `ai` | Tóm tắt nguồn, tạo transcript ghi âm, trích việc từ nguồn (2 cách), việc AI đề xuất · ảnh: chọn vùng nào thì AI đọc chữ vùng đó (không đọc cả ảnh từ đầu) · gọi mô hình ngôn ngữ và dịch vụ chuyển giọng nói thành chữ từ backend (khóa API ở máy chủ) · việc dài chạy nền | 07, 06 | |

Chưa có trong bản mẫu, làm sau khi đủ các bước trên (hỏi lại trước khi làm): tin chưa đọc, tải thêm khi cuộn, ngày nghỉ khi tính hạn, AI trích việc qua MCP.

### Bước 6: Nguồn, tổ hợp

Nhánh `nguon`. Làm **từng phần một**: mỗi phần đủ `shared` → `api` → `web`, chạy test, cậu bấm thử, cậu cho phép thì mới commit. Mỗi phần chỉ gồm những thứ liên quan với nhau.

Chờ bước khác: tệp từ Google Drive, phần Google Drive của thẻ Dung lượng, Mất tệp do Drive (bước 7) · Tóm tắt bằng AI, Tạo transcript bằng AI, Trích việc bằng AI (bước 11).

| # | Phần | Gồm | |
|---|---|---|---|
| 6a | Thêm nguồn, trang nguồn | Thêm / sửa nguồn, trang nguồn, tải tệp lên máy chủ, Mất tệp / Tệp đã sửa | ✓ |
| 6b | Kho nguồn, Nguồn của tôi | Cột Tệp gốc, thẻ Dung lượng nguồn (phần Tổ hợp: 6g) | ✓ |
| 6c | Chia sẻ nguồn | Ô Chia sẻ cho, hộp Chia sẻ cho nhóm khác, nhóm được chia sẻ chỉ xem, dòng phụ "Nhóm A chia sẻ" | ✓ |
| 6d | Trình xem tệp | Trình xem PDF / Word / Excel / ảnh / ghi âm (pdf.js, docx-preview, exceljs của Cổng) · ghi âm: nghe, lời thoại theo mốc giờ, dán / sửa / xóa transcript · xem trước Excel ở thẻ Thành viên (để sau từ 3c) | ✓ |
| 6e | Gắn nguồn vào việc | Ô Nguồn ở form việc (chọn nguồn, thêm nguồn từ form việc: khóa Thuộc nhóm theo việc) · mục Công việc gắn nguồn này ở trang nguồn · trạng thái Đã / Chưa trích việc · lịch sử nguồn (tạo, gắn vào việc) | ✓ |
| 6f | Đoạn trích (Trình Preview), chỉ giao diện | Bản mẫu: `artifact/js/features/citations/citation-picker.js` (`openPreview`), `css/features/file-viewer.css` (`pv*`). Dữ liệu giả từ API demo, phần thật làm ở bước 9. Làm theo 6f1 → 6f5 dưới đây | ✓ |
| 6g | Tổ hợp | Bản mẫu: `js/pages/groups.js`, `group-detail.js`, `js/forms/group-form.js`, `css/pages/groups.css`. Làm theo 6g1 → 6g4 dưới đây | ✓ |
| 6h | Xóa | Xóa nguồn (chặn khi còn việc gắn, bỏ khỏi tổ hợp) · xóa tổ hợp (chặn khi còn việc thuộc, xóa tệp riêng) · xóa nhóm: Chuyển về cá nhân / Xóa cùng nhóm, bỏ nhóm khỏi danh sách chia sẻ | ✓ |
| 6i | Trường kiểu Tệp | Kiểu Tệp ở thông tin thành viên phải cung cấp (khóa từ 3d) và trang Tôi · seed Ảnh CCCD | ✓ |

#### 6f: Đoạn trích, Trình Preview

**Chỉ làm giao diện**: dữ liệu đoạn trích lấy từ API demo `dev-cites` (seed bản mẫu, ghi tạm trong bộ nhớ). Lưu thật, chọn trên tệp thật, lấy chữ trong vùng chọn: bước 9 (ảnh tự gõ chữ); AI đọc chữ trong vùng chọn của ảnh: bước 11.

Trình Preview = trình xem tệp (6d) + bảng **Đoạn trích** (màn hình rộng: bên trái tệp; ≤ 720px: tấm dưới): đoạn trích của **mọi việc trong nhóm mình xem được**, gom theo việc, tô màu theo việc (6 màu `PV_HUES`), tìm, Lọc theo việc, ▲ ▼ qua lại; chế độ **Thêm** 3 bước (chọn trên tệp → kiểm tra chữ → cho công việc; việc chưa gắn nguồn thì gắn luôn). Mọi lối cũ (mở tệp, bấm đoạn trích, + Thêm đoạn trích) đều mở nó. Tab nhiều tệp, tệp riêng của tổ hợp: 6g.

| # | Phần | Gồm | |
|---|---|---|---|
| 6f1 | Docs, shared | `docs/06` mục Đoạn trích, Trình Preview · `docs/02` `TaskCite` · shared: `CitePlaceSchema`, `citePlaceText`, `citePlaceFits`, hợp đồng API `cites.ts` (bản thật ở bước 9 dùng lại), seed đoạn trích từ bản mẫu, test | ✓ |
| 6f2 | API demo | `dev-cites` trong `api/src/config/demo-apis.ts` (bật bằng `ENABLE_DEMO_APIS`, bọc `JUST FOR DEMO`): theo đúng hợp đồng `cites.ts` (đoạn trích theo tệp gom theo việc, thêm / sửa chữ / xóa), dữ liệu từ seed đoạn trích, ghi tạm trong bộ nhớ (restart api là về seed) · chỉ việc mình xem được như danh sách việc · không bảng, không migration | ✓ |
| 6f3 | Trình Preview, chế độ Xem | Khung 2 cột (tệp \| bảng), nút Đoạn trích ở thanh trên (nhớ ẩn / hiện) · tô khung theo việc trên PDF / Word / Excel / ảnh / ghi âm, di chuột hiện việc, bấm chọn · bảng: tìm, Lọc theo việc, ▲ ▼, Sửa / Xóa (hoàn tác 10 giây, docs 09) · 390px | ✓ |
| 6f4 | Trình Preview, chế độ Thêm | Bôi đen PDF / Word (nhiều đoạn, nhiều trang), kéo vùng ô Excel, bôi lời thoại ghi âm, kéo khung ảnh · 3 bước, chọn việc nhận (Đang gắn nguồn này / Việc khác trong nhóm) · Mất tệp, ghi âm chưa có transcript: khóa | ✓ |
| 6f5 | Lối vào | Trang việc: đoạn trích dưới nguồn, bấm mở Trình Preview chọn sẵn, + Thêm đoạn trích · form việc: đoạn trích nháp (việc Đang soạn), lưu cùng việc · trang nguồn: nút đoạn trích dưới dòng việc · mọi chỗ mở tệp gốc → Trình Preview | ✓ |

#### 6g: Tổ hợp

| # | Phần | Gồm | |
|---|---|---|---|
| 6g1 | Docs, shared, API | Bảng `SourceGroup`, `SourceGroupItem`, `SourceGroupFile` (tệp riêng), `SourceGroupShare`, cột `Task.groupId` + migration · seed g1–g4 (tệp Drive dg5: bước 7) · hợp đồng `source-groups.ts`: danh sách (Kho nguồn, Nguồn của tôi), trang tổ hợp, thêm / sửa (multipart nhiều tệp riêng), chia sẻ · xem được tổ hợp thì xem được nguồn, tệp trong tổ hợp · thẻ Dung lượng có phần Tổ hợp · lịch sử nguồn: Đưa vào tổ hợp · test e2e | ✓ |
| 6g2 | Giao diện tổ hợp | Thẻ Nguồn / Tổ hợp nguồn ở Kho nguồn, Nguồn của tôi · lưới thẻ tổ hợp (tìm, lọc, phân trang) · form Thêm / Sửa tổ hợp (Thuộc nhóm, Chia sẻ cho, chọn nguồn, tệp riêng) · trang tổ hợp (mô tả, nguồn, tệp riêng, Thông tin chung, chia sẻ, lịch sử) · trang nguồn: mục Tổ hợp · 390px | ✓ |
| 6g3 | Việc thuộc tổ hợp | Form việc: Nguồn riêng lẻ / Tổ hợp nguồn, + Tạo tổ hợp · dòng việc, trang việc (mục Nguồn: tổ hợp, nguồn, tệp riêng) · Công việc của tổ hợp ở trang tổ hợp, + Thêm việc | ✓ |
| 6g4 | Tệp riêng ở Trình Preview | Trích từ tệp riêng (chỉ việc thuộc tổ hợp) · Trình Preview của tổ hợp (`groupId`): dải tab tệp gốc của mọi nguồn rồi tệp riêng, kèm số đoạn trích; nút Xem tệp ở trang tổ hợp · API demo `dev-cites` nhận tệp riêng, `groupId` | ✓ |

### Bước 7: Google Drive

Nhánh `google-drive`. Làm từng phần như bước 6. Từ 7b: xong phần nào commit phần đó, đánh dấu "✓ chưa duyệt" (cậu bấm thử sau). Mỗi phần có bản thật (OAuth Google, Drive API) và bản giả `dev-google-drive` (kết nối bằng gõ email, Picker giả lập với tệp Drive mẫu gd1–gd8 của bản mẫu `js/data/drive-mock.js`, nội dung lưu ở máy chủ).

| # | Phần | Gồm | |
|---|---|---|---|
| 7a | Kết nối tài khoản | Bảng `DriveAccount` (theo `sub` của Google, refresh token mã hóa AES-256-GCM như Sao lưu của Cổng) · kết nối trong popup (`/api/drive/callback`, state + PKCE), ngắt kết nối (thu hồi token ở Google) · seed tài khoản của u1, u3 · trang Tôi: mục Google Drive (+ Thêm tài khoản, 🔌 Ngắt kết nối; chưa đếm nguồn) | ✓ |
| 7b | Tệp Drive của nguồn | Cột Drive của `FileObject` · Google Picker chọn tệp (`GOOGLE_PICKER_API_KEY`), Picker giả · form nguồn Từ máy / Google Drive · máy chủ kiểm tệp bằng token của người gửi, đọc / export (Docs, Sheets, Slides) chuyển tiếp không lưu · Mất tệp / Tệp đã sửa của Drive · nhãn Drive, Mở trên Drive · cột Tệp gốc, lọc Google Drive, thẻ Dung lượng phần Google Drive · seed sd1, sd2 | ✓ |
| 7c | Tệp Drive của tổ hợp | Tệp riêng từ Drive (chọn thì thêm vào danh sách) · seed dg5 | ✓ |
| 7d | Trang Tôi, rời nhóm | Đếm nguồn, tổ hợp theo nhóm ở mục Google Drive · Ngừng chia sẻ với nhóm · ngắt kết nối thì Mất tệp · rời / bị bỏ khỏi nhóm: chép tệp lên máy chủ (Bản sao từ Drive), hộp Rời nhóm báo trước | ✓ |
| 7e | Tệp đính kèm báo cáo tiến độ | Tệp đính kèm ở hộp Thêm báo cáo tiến độ, mục Báo cáo tiến độ (docs 04) | ✓ |
| 7f | Bảo mật | Rà 8 điểm Bảo mật của docs 10, test e2e cho từng điểm | ✓ |

### Bước 8: Tin tức

Nhánh `tin-tuc`. Làm từng phần như bước 6: mỗi phần đủ `shared` → `api` → `web`, chạy test, cậu bấm thử, cậu cho phép thì mới commit. Bản mẫu: `js/pages/news.js`, `js/forms/post-form.js`, `js/domain/news.js`, `js/data/seed-news.js`, `css/pages/news.css`.

| # | Phần | Gồm | |
|---|---|---|---|
| 8a | Bảng tin, cảm xúc | `docs/02` (`PostShare`) · bảng `Post`, `PostShare`, `PostFile`, `PostReaction` + migration · seed p1–p5 (tệp pf1–pf4) · hợp đồng `posts.ts`: tin của nhóm (thẻ Tin tức), Tin của tôi (tìm, lọc ở máy chủ), thả cảm xúc (lưu ngay) · ai xem được tin thì xem được tệp của tin · thẻ Tin tức, trang Tin của tôi: thanh tìm / Lọc, tin (chữ, Xem thêm, ảnh, tệp xem ngay theo màu loại tệp, Phóng to, Tải về), cảm xúc · 390px | ✓ |
| 8b | Đăng, sửa, xóa tin | Hộp Đăng tin / Sửa tin (Thuộc nhóm, Chia sẻ cho, Nội dung, Tệp đính kèm từ máy; multipart) · Xóa tin, Gỡ khỏi nhóm này · hoàn tác 10 giây (Đang chờ đăng / xóa / gỡ) · xóa nhóm: xóa tin, bỏ khỏi chia sẻ · test e2e |✓ |
| 8c | Tệp Drive của tin | Google Drive ở hộp Đăng tin (chọn thì thêm vào danh sách) · Mất tệp / Tệp đã sửa / Bản sao từ Drive · trang Tôi đếm cả tin, Ngừng chia sẻ với nhóm, rời nhóm thì chép tệp của tin · seed p13 (pf24, pf25) · test e2e | ✓ |

### Bước 10: Thông báo

Nhánh `thong-bao`. Làm từng phần như bước 6: mỗi phần đủ `shared` → `api` → `web`, chạy test, cậu bấm thử, cậu cho phép thì mới commit. Bản mẫu: `js/pages/notify-settings.js`, `css/pages/notify.css`. Dịch vụ ngoài có bản thật và bản giả `dev-<tên>` như Drive.

| # | Phần | Gồm | |
|---|---|---|---|
| 10a | Trang Thông báo | `docs/02` bảng `NotifySetting` · hợp đồng `notify.ts`: đọc / lưu cấu hình (đổi gì lưu ngay) · trang Cấu hình › Thông báo theo bản mẫu: khung Thông báo trên thiết bị (quyền của trình duyệt, Xem mẫu, Vẫn không được?, Quá nhiều thông báo từ trang khác?), khung Google Calendar (chưa kết nối), bảng loại tin × kênh, Không làm phiền · thẻ ở trang Cấu hình, Cài đặt thông báo › ở menu tài khoản · 390px | ✓ |
| 10b | Web Push | Khóa VAPID, service worker, bảng `PushSubscription` (mỗi thiết bị một dòng) · Bật thông báo thì đăng kí với máy chủ, Gửi thử gửi từ máy chủ · bấm thông báo mở đúng trang · test e2e | ✓ |
| 10c | Gửi tin theo sự việc | Bảng `Notification` (tin chờ gửi, đã gửi) · Được giao việc, Có việc chờ bạn duyệt, Việc bị đổi người hoặc trả lại, Người thực hiện báo xong, Tin mới trong nhóm · chỉ gửi người thấy được · giờ yên lặng, gom tin 10 phút · test e2e | ✓ |
| 10d | Nhắc định kì | Sắp tới hạn chót, Đã quá hạn, Hạn đăng kí sắp đóng: kiểm mỗi 10 phút như thư nhắc hạn của Cổng, mỗi hạn nhắc một lần (restart không gửi trùng) · Nhắc trước tự đặt (khung Nhắc hạn chót, Thử xem) · test e2e | ✓ |
| 10e | Google Calendar | Kết nối (OAuth quyền lịch, token mã hóa như Drive), lịch **Công việc** riêng, Nhắc trước, ghi / sửa / xóa sự kiện theo việc (hạn chót, khung thời gian, buổi đã đăng kí, hạn đăng kí), Ngắt kết nối · `dev-google-calendar` · test e2e | ✓ |

## Giai đoạn 2: Triển khai

Khung Docker, CI/CD đã có từ bước 0 (chép Cổng). Làm khi app đủ dùng.

| # | Bước | Gồm | |
|---|---|---|---|
| 0 | Chạy thử bản thật trên máy mình | `pnpm prod:up` với chứng chỉ tự kí (đang chạy bản thật của Cổng trên cùng máy thì tắt bên kia) · đăng nhập Google · các luồng chính · restart giữ dữ liệu | |
| 1 | Sao lưu | Nhánh `sao-luu`. Chép trang Sao lưu của Cổng (database + `uploads/`, thư mục máy chủ, Google Drive, lịch, lịch sử) · `docker/deploy.sh` sao lưu trước khi cập nhật · docs 13 | ✓ chưa duyệt |
| 2 | Lên máy chủ riêng | Máy chủ riêng (khác máy của Cổng), nginx 80 / 443 · repo GitHub, runner `prod-machine` của repo này trên máy đó (`DEPLOY_DIR`) · OAuth client Google tạo trên Google Cloud **cá nhân** (không dùng client của trường), thêm redirect URI | |
| 3 | Domain thật | Tên miền / subdomain, chứng chỉ thật | |
