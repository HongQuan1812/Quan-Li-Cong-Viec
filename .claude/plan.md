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

| # | Bước | Nhánh | Gồm | Docs | |
|---|---|---|---|---|---|
| 0 | Nền móng | `setup` | Chép khung Cổng xử lí đơn: monorepo pnpm, `web` (Vite + React, Router, TanStack Query), `api` (NestJS, Prisma, cấu hình, lọc lỗi, Swagger, nhóm `health`), `shared` (lỗi chung, bảng danh sách), Docker dev / prod, CI/CD · bỏ phần nghiệp vụ của Cổng và MSW · cổng dev 5433 / 3001 / 5174 để chạy dev cùng Cổng; bản thật nginx 80 / 443 · trang tạm gọi `/api/health` · bỏ logo trường (icon riêng `favicon.svg`), không dùng chữ `ulaw` | — | ✓ |
| 1 | Giao diện chung | `giao-dien-chung` | Chép từ Cổng: `tokens.css`, `global.css`, Button, Modal, Toast, Field, Switch, SelectPlaceholder, bộ bảng (DataTable, tìm, Sắp xếp, Lọc Và / Hoặc, phân trang), RefreshButton, **hoàn tác 10 giây** (UndoProvider) · khung trang: thanh menu (Tin của tôi · Việc của tôi · Lịch của tôi · Nhóm của tôi · Nguồn của tôi · Tôi), menu ☰ (mở menu trượt có Cấu hình), menu thu gọn theo bề ngang, trang tạm cho các mục chưa làm · Cấu hình › Giao diện sáng / tối · menu tài khoản (avatar) làm ở bước 2, đầu trang dính (thu gọn được) làm ở bước 4 cùng trang việc | 01, 09 | ✓ |
| 2 | Đăng nhập, tài khoản | `dang-nhap` | Bảng User, Session · đăng nhập Google (chép `auth/` của Cổng, OAuth client trên Google Cloud cá nhân, không dùng client / tên miền email của trường) + `dev-login` (chọn người dùng mẫu) · Admin / Người dùng · menu tài khoản (avatar) · **Quản lí tài khoản** (Cấu hình, chỉ Admin) · hồ sơ **Tôi**: trường thông tin, nhiều giá trị mỗi trường, SĐT / CCCD (che CCCD) · Admin đầu tiên ở seed bản thật · đã làm: `dev-login` (đăng nhập Google làm khi có OAuth client, bản thật hiện trả 501), Quản lí tài khoản (bảng phân trang ở máy chủ, lọc "Trống"), trang Tôi (họ tên sửa được, khung Tóm tắt `InfoPanel` như Cổng), `PageHead` dùng chung · hồ sơ lưu bảng `ProfileField` / `ProfileValue` · trang Tôi chưa có mục Nhóm (bước 3), kiểu Tệp (bước 6), Google Drive (bước 7) | 08 (Quản lí tài khoản, Tôi), 03, 10 | ✓ |
| 3 | Nhóm, vai trò, quyền | `nhom` | Bảng Team, Role, Member, Request · 14 quyền + `can(user, quyền, nhóm)` trong `shared/`, guard theo nhóm · nhóm cá nhân · tên + mã `#` · Riêng tư / Công khai (người ngoài 404) · **Nhóm của tôi**: tìm nhóm công khai, tạo, mời, xin vào, duyệt, rời, chuyển chủ nhóm, xóa nhóm · thẻ **Thành viên** (bảng, xuất Excel), **Thiết lập** (vai trò, quyền, thông tin thành viên phải cung cấp, chặn trang nhóm khi thiếu) · luật giữ nhóm dùng được | 03, 08 | |
| 4 | Công việc | `cong-viec` | Bảng Task (+ người thực hiện, tiếp nhận, báo cáo tiến độ, lịch sử) · `workflow.service.ts`: thêm, duyệt, giao, tiếp nhận, báo xong, hoàn thành, giao lại, đổi người, xóa · trạng thái tính ra · đầu trang dính thu gọn được (trang việc) · ô Thời gian (hạn chót, khung thời gian, lặp) · **Phân công**, **Việc của tôi**, trang việc · **nhóm công việc** (của nhóm, của tôi) · thống kê (Theo trạng thái, Theo nhóm công việc, nút Thống kê) · người rời nhóm → giao lại | 04, 03 | |
| 5 | Đăng kí ca, Lịch | `lich` | Mở đăng kí, đăng kí / hủy, Chốt người (lí do xếp) · Lịch Năm / Tháng / Tuần (nhóm, Lịch của tôi ghi tên nhóm) · **khác bản mẫu** (docs 05): việc mở đăng kí dùng được Hạn chót (hạn đăng kí trước hạn chót; chốt người tính 1 buổi ở tháng của hạn chót); việc hạn chót cũng vẽ lên lịch: hạn chót cả ngày → ô cả ngày, có giờ → hạn chót ± 30 phút | 05 | |
| 6 | Nguồn, tổ hợp | `nguon` | Bảng Source, Group, File · tải tệp (ổ đĩa máy chủ, chép `files/` của Cổng) · Kho nguồn, Nguồn của tôi (cột Loại + đuôi tệp), trang nguồn, tổ hợp · **Thuộc nhóm + Chia sẻ cho** lúc thêm · chia sẻ sau, ẩn nhóm riêng tư · trình xem PDF / Word / Excel / ảnh / ghi âm (pdf.js, docx-preview, exceljs của Cổng) · đoạn trích gắn vào việc · Mất tệp, Tệp đã sửa (mã băm) · xóa nguồn / tổ hợp | 06, 04 | |
| 7 | Google Drive | `google-drive` | Kết nối nhiều tài khoản Drive mỗi người (chép kết nối + mã hóa token của Sao lưu ở Cổng), Google Picker, đọc tệp qua máy chủ (export Docs / Sheets / Slides), Mở trên Drive, ngừng chia sẻ với nhóm, rời nhóm thì chép tệp lên máy chủ · **8 điểm Bảo mật** của docs 10 | 06, 10 | |
| 8 | Tin tức | `tin-tuc` | Bảng Post, PostFile, PostReaction · thẻ Tin tức, **Tin của tôi** · hộp Đăng tin (Thuộc nhóm gồm Cá nhân, Chia sẻ cho) · tệp hiện ngay trên tin (màu theo loại tệp) · cảm xúc · Gỡ khỏi nhóm này | 11 | |
| 9 | AI | `ai` | Tóm tắt nguồn, tạo transcript ghi âm, trích việc từ nguồn (2 cách), đoạn trích kèm vị trí · gọi mô hình ngôn ngữ và dịch vụ chuyển giọng nói thành chữ từ backend (khóa API ở máy chủ) · việc dài chạy nền | 07 | |
| 10 | Thông báo | `thong-bao` | Trang Cấu hình › Thông báo · Web Push (service worker, `web-push`) · Google Calendar (lịch Công việc riêng) · giờ yên lặng, gom tin · gửi khi giao việc, chờ duyệt, báo xong, sắp tới hạn / quá hạn (kiểm định kì như thư nhắc hạn của Cổng), hạn đăng kí, tin mới | 12 | |

Chưa có trong bản mẫu, làm sau khi đủ các bước trên (hỏi lại trước khi làm): tin chưa đọc, tải thêm khi cuộn, ngày nghỉ khi tính hạn, AI trích việc qua MCP.

### Bước 3: Nhóm, vai trò, quyền

Nhánh `nhom` (tách từ `dang-nhap`). Làm **từng phần một**: mỗi phần đủ `shared` → `api` → `web`, chạy test, cậu bấm thử, cậu cho phép thì mới commit, rồi mới sang phần sau.

Đã chọn cơ chế: khung Thông tin nhóm theo Cổng (`InfoPanel` như trang Tôi); Xuất Excel dùng exceljs của Cổng, nội dung theo bản mẫu (cột đang thấy, đầu sheet ghi tìm kiếm, bộ lọc).

| # | Phần | Gồm | |
|---|---|---|---|
| 3a | Nhóm cơ bản | Bảng `Team`, `Role`, `Member` · 14 quyền, `can(access, quyền)` và quyền gộp (`canInvite`, `canViewMembers`…) trong `shared/`, guard theo nhóm ở API (`@RequireTeam`) · nhóm cá nhân (mỗi tài khoản một nhóm, tự tạo khi tạo tài khoản; migration tạo bù cho tài khoản có sẵn) · **Nhóm của tôi**: danh sách, tạo nhóm (tên + mã `#`, Riêng tư / Công khai, Duyệt lúc vào / ra), ô tìm nhóm (nhóm của mình kể cả riêng tư, và nhóm công khai chưa ở; gõ tên, `#mã` hoặc `tên #mã`) · trang nhóm: đầu trang `Tên #mã`, các thẻ theo quyền, khung Thông tin nhóm, người ngoài / nhóm cá nhân thì 404 · sửa, xóa nhóm (10 giây hoàn tác) · trang Tôi: mục **Nhóm** ở khung Tóm tắt (tên nhóm, vai trò của mình; menu tài khoản không ghi vai trò ở nhóm) · đã làm thêm: đổi người dùng thử thì tải lại dữ liệu theo người mới, thanh menu đo lại khi ô đổi người dùng hiện ra · chuyển chủ nhóm: API xong, nút làm ở 3c (menu ⋯ bảng Thành viên) · trùng tên + mã: không phân biệt hoa thường, có phân biệt dấu | ✓ |
| 3b | Vào, ra nhóm | Bảng `TeamRequest` · mời bằng Gmail, nhận lời / từ chối, tham gia / xin vào nhóm công khai, duyệt / từ chối, hủy lời mời · rời nhóm (duyệt lúc ra thì có Hủy yêu cầu), bỏ khỏi nhóm (hoàn tác 10 giây) · khung **Chờ xử lí** · luật giữ nhóm dùng được (chủ nhóm, người quản lí cuối cùng) · đã làm: bảng tên `MembershipRequest` (`TeamRequest` trùng tên body form nhóm), mỗi người một việc chờ ở một nhóm · Nhóm của tôi: Lời mời, Đang chờ duyệt, nút Tham gia, nhãn Chờ duyệt rời; ô tìm lọc cả lời mời, đang chờ duyệt; **Tìm kiếm gần đây** xổ dưới ô tìm (5 nhóm đã bấm khi tìm, lưu trên trình duyệt) · trang nhóm: nút Rời nhóm (khóa kèm lí do), dải nhắc Hủy yêu cầu, số chờ duyệt trên thẻ Thành viên · thẻ Thành viên: khung Chờ xử lí, hộp Mời vào nhóm (lưu ngay để báo lỗi Gmail trong hộp, như bản mẫu) · bỏ khỏi nhóm: API xong, nút ở 3c (menu ⋯) · điền thông tin trước khi vào: 3e · nhóm riêng tư: người chưa ở nhóm không thấy số thành viên | ✓ |
| 3c | Thẻ Thành viên | Bảng thành viên (tìm, lọc, sắp xếp, phân trang) · nút ⋯: Đổi vai trò, Chuyển chủ nhóm, Bỏ khỏi nhóm · Xuất Excel · đã làm: `GET /teams/:teamId/members` (phân trang ở máy chủ như bảng tài khoản, mặc định xếp theo vai trò rồi họ tên), `PUT …/members/:userId/role`, `GET …/members/export` (máy chủ dựng .xlsx bằng exceljs, bấm là tải về) · menu ⋯ dùng chung `RowMenu` · ba thao tác ⋯ chờ 10 giây hoàn tác (như bản mẫu) · cột Việc chưa xong ghi "—" tới bước 4 · cột Thông tin, link Xem / Điền thông tin: 3e · xem trước Excel: đổi ở bước 6 (trình xem tệp) | ✓ |
| 3d | Thẻ Thiết lập | Vai trò: thêm, sửa, xóa, chọn quyền theo ba mục · Thông tin thành viên phải cung cấp: bảng `TeamInfoField`, 10 kiểu (kiểu Tệp khóa đến bước 6) · đã làm: `POST /teams/:teamId/roles`, `PUT/DELETE …/roles/:roleId`, `POST /teams/:teamId/info-fields`, `PUT/DELETE …/info-fields/:fieldId` (quyền Sửa thiết lập); vai trò (kèm số người), trường đọc cùng `GET /teams/:teamId` · quyền theo bốn mục (bản mẫu đã thêm Tin tức) · bảng vai trò lọc trong trình duyệt (ít dòng) · thêm, sửa, xóa vai trò, bỏ trường chờ 10 giây hoàn tác; thêm, sửa trường lưu ngay (như bản mẫu) · khối soạn lựa chọn chép `OptionsEditor` của Cổng · danh sách trường dùng chung với trang Tôi (`FieldList`) · seed: trường của Phòng Đào tạo, Cộng tác viên như bản mẫu, trừ Ảnh CCCD (kiểu Tệp, bước 6) · để sau: khóa đổi kiểu khi đã có người điền, báo số thành viên thiếu thông tin sau khi lưu trường (3e); dòng "người rời nhóm: việc chưa xong về Chờ duyệt" ở cuối thẻ (bước 4) · kèm sửa: hộp thoại rộng 820px như bản mẫu (trước 540px của Cổng) | ✓ |
| 3e | Điền thông tin cho nhóm | Bảng `MemberInfo` · nguồn giá trị: Từ trang Tôi / Tự điền / + Thêm mới · gợi ý lần đầu (`suggestInfo`) · hộp chặn trang nhóm khi thiếu thông tin bắt buộc · xem thông tin một thành viên · trang Tôi: mục **Nhóm** thêm thông tin đã cung cấp (Đủ / Thiếu, Xem / đổi · Điền ngay), mỗi giá trị ghi nhóm đang dùng, xóa giá trị đang dùng thì báo trước · đã làm: bảng `MemberInfo` (trường, người, nhóm; nối `ProfileValue` hoặc giá trị tự điền), `GET/PUT /teams/:teamId/my-info` (đọc được trước khi vào: được mời, đang xin vào, nhóm công khai), `GET /teams/:teamId/members/:userId/info` (CCCD che, `?showCccd=true`), `POST join` gửi kèm thông tin (đủ trường bắt buộc) · cột Thông tin (Đủ / Thiếu N), link Xem / Điền thông tin, Xuất Excel kèm thông tin · Xem thông tin người xin vào ở khung Chờ xử lí · khóa đổi kiểu trường đã có người điền, báo số thành viên thiếu sau khi lưu trường (để sau từ 3d) · rời nhóm, bị bỏ, từ chối / hủy yêu cầu vào thì xóa thông tin đã cung cấp · ô chọn giá trị từ trang Tôi dùng `<select>` (như ô Kiểu ở 3d), + Thêm giá trị mới / + Tạo trường mới mở hộp của trang Tôi chồng lên | ✓ |

Để sang bước sau (cần Công việc / Nguồn): cột **Việc chưa xong** (bước 3 ghi "—"), khung **Công việc theo thành viên**, rời nhóm thì việc về Chờ duyệt (bước 4) · rời nhóm thì chép tệp Drive lên máy chủ (bước 7).

### Bước 4: Công việc

Nhánh `cong-viec` (tách từ `nhom`). Làm **từng phần một** như bước 3.

**Chưa kiểm (07/12/2026):** 4a (kể cả Lặp lại, Tạo thành) đã commit và push theo lời người dùng để tắt máy, nhưng **người dùng chưa bấm thử**. Đầu phiên sau phải **nhắc người dùng kiểm** (hộp Thêm việc mới; trang việc Chờ duyệt #21, #23, #24, #25: khung Phân công, Lưu, Duyệt và giao; Lặp lại, Tạo thành mỗi buổi một việc). Người dùng ưng thì mới đánh ✓ dòng 4a, 4d và xóa đoạn này.

Chờ bước khác: ô Nguồn (bước 6) · Mở đăng kí, Chốt người (bước 5) · việc AI đề xuất (bước 9) · tệp đính kèm của báo cáo tiến độ (bước 7) · gửi thông báo (bước 10).

| # | Phần | Gồm | |
|---|---|---|---|
| 4a | Việc cơ bản | Bảng `Task` (người theo dõi, người thực hiện) · Thêm việc theo 3 trường hợp: chỉ Thêm việc → Chờ duyệt; có Duyệt và giao → Thêm và giao / Mở đăng kí; nhóm cá nhân → Đang làm · ô Người thực hiện: Giao cho người / Cho thành viên tự đăng kí (số người cần, hạn đăng kí; đăng kí, chốt người ở bước 5) · ô Thời gian: Hạn chót / Khung thời gian (Từ, Đến, Cả ngày, Lặp lại: hằng ngày, các thứ, hằng tháng, hằng năm; việc mới lặp lại hỏi Tạo thành: một việc / mỗi buổi một việc) · việc Chờ duyệt: người thêm chọn trước phân công, thời gian (chưa có hiệu lực); khung **Dự kiến giao việc** ở trang việc (người thêm, người duyệt thấy giống nhau, đổi được, Lưu) · **Duyệt và giao** (giao cho người → Đã giao; tự đăng kí → Đang mở đăng kí) · trạng thái hiện (8 loại) tính ra · danh sách việc ở thẻ Phân công, trang Việc của tôi · trang việc (xem) | |
| 4b1 | Lịch sử việc | Bảng sự kiện riêng (`TaskEvent`) · ghi các mốc đã có ở 4a: tạo, lưu dự kiến giao việc, duyệt, giao / mở đăng kí · mục Lịch sử ở trang việc · làm trước để các phần sau chỉ việc ghi thêm sự kiện | |
| 4b2 | Tiếp nhận | Nút **Tiếp nhận (theo dõi)**, **Tiếp nhận (thực hiện)** ở đầu trang việc · đủ người thì Đã giao → Đang làm · thông báo đầu trang của Đã giao (người theo dõi đã / chưa tiếp nhận, N/M người thực hiện) · ghi sự kiện · đã làm: `POST /tasks/:taskId/accept` (body `role`: follow / do; khóa dòng việc để hai người tiếp nhận cùng lúc vẫn sang Đang làm), nút chờ 10 giây hoàn tác (`useTaskActions`, 4b4 dùng lại) · rời trang việc thì dòng việc đó chớp ở trang mới, cuộn tới (như bản mẫu) | |
| 4b3 | Báo xong, hoàn thành | **Báo xong phần việc của tôi** (`fin`) · **Xác nhận hoàn thành** (mở khi mọi người đã báo xong, ghi `doneAt`) · thông báo đầu trang của Đang làm / Sắp tới hạn / Quá hạn / Hoàn thành · ghi sự kiện · đã làm: `POST /tasks/:taskId/finish`, `/complete` (khóa dòng việc như tiếp nhận, chung hàm `changeLockedTask`), hàng nút dính đáy `ActionBar` | |
| 4b4 | Ô tích ở danh sách | Ô tích ở danh sách việc làm cùng việc Tiếp nhận / Báo xong / Xác nhận hoàn thành (docs 01, mục Danh sách việc) | |
| 4b5 | Đầu trang dính | Đầu trang việc dính khi cuộn, thu gọn được (chỉ giao diện) | |
| 4c | Sửa, đổi người, xóa | Sửa cả form · Đổi người (giữ mốc của người còn giữ) · Xóa (10 giây hoàn tác) · báo cáo tiến độ (nội dung) | |
| 4d | Ô Thời gian đầy đủ | làm luôn ở 4a (Lặp lại, Tạo thành) | |
| 4e | Nhóm công việc | Của nhóm, của tôi · khung Theo nhóm công việc (bấm để lọc, đổi tên, xóa có hoàn tác) · ô trong form việc · ô chọn ở trang việc | |
| 4f | Bảng, thống kê | Bảng việc (tìm, cột Thời hạn, Nhóm công việc, lọc, sắp xếp) · khung Theo trạng thái · khung Theo nhóm (Việc của tôi) · nút Thống kê | |
| 4g | Người rời nhóm | Việc về Chờ duyệt, gộp nhiều lần rời · nhóm Cần giao lại · cột Việc chưa xong, khung Công việc theo thành viên (để sau từ bước 3) | |

## Giai đoạn 2: Triển khai

Khung Docker, CI/CD đã có từ bước 0 (chép Cổng). Làm khi app đủ dùng.

| # | Bước | Gồm | |
|---|---|---|---|
| 0 | Chạy thử bản thật trên máy mình | `pnpm prod:up` với chứng chỉ tự kí (đang chạy bản thật của Cổng trên cùng máy thì tắt bên kia) · đăng nhập Google · các luồng chính · restart giữ dữ liệu | |
| 1 | Sao lưu | Chép trang Sao lưu của Cổng (database + `uploads/`, thư mục máy chủ, Google Drive, lịch, lịch sử) · `docker/deploy.sh` sao lưu trước khi cập nhật | |
| 2 | Lên máy chủ riêng | Máy chủ riêng (khác máy của Cổng), nginx 80 / 443 · repo GitHub, runner `prod-machine` của repo này trên máy đó (`DEPLOY_DIR`) · OAuth client Google tạo trên Google Cloud **cá nhân** (không dùng client của trường), thêm redirect URI | |
| 3 | Domain thật | Tên miền / subdomain, chứng chỉ thật | |
