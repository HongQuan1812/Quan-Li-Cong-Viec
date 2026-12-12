# 10. Bản mẫu và bản thật

## Phần chỉ có ở bản mẫu

| Bản mẫu | Bản thật thay bằng |
|---|---|
| Dữ liệu ở `localStorage`, mỗi trình duyệt một bản riêng | Database (PostgreSQL), mọi người dùng chung |
| Ô **đổi người dùng** trong menu (`js/core/demo-user-switch.js`) | Đăng nhập Google (như Cổng xử lí đơn) |
| 16 người dùng cố định (`USERS`), email ghép từ họ tên | Tài khoản Google nào cũng đăng nhập được. Lần đầu đăng nhập thì tạo tài khoản: email Google, họ tên để trống (không lấy từ Google), vai trò Người dùng, kèm nhóm cá nhân. Email đã có tài khoản (Admin tạo sẵn) thì vào đúng tài khoản đó. Tài khoản chưa **bổ sung thông tin** (tự tạo, hoặc Admin tạo sẵn) thì vào màn **Bổ sung thông tin** trước (như Cổng xử lí đơn, mục Bổ sung thông tin dưới đây) |
| Mời theo email: chỉ người đã có trong danh sách | Mời được cả người chưa đăng nhập lần nào (lời mời chờ theo email) |
| Nút **Khôi phục dữ liệu mẫu** (menu tài khoản, trang Phân công) | Bỏ. Bản dev giữ nút ở menu tài khoản, dưới ô đổi người dùng (bản giả `dev-reseed`, chỉ khi `APP_ENV=dev`): chờ 10 giây hoàn tác rồi máy chủ nạp lại dữ liệu mẫu như restart api, đăng nhập thử lại đúng người đang dùng (không có trong dữ liệu mẫu thì về trang Đăng nhập) |
| Chuyển dữ liệu cũ khi mở (`load()` trong `js/core/storage.js`) | Migration của database |
| Tệp tải lên chỉ giữ tên, cỡ; nội dung tệp mẫu dựng sẵn (`FILE_MOCK`) | Lưu tệp ở máy chủ, xem PDF / Word / Excel thật (pdf.js, docx-preview…) |
| Chọn đoạn trích trên bản dựng mô phỏng của tệp | Chọn trên bản xem thật; vị trí lưu như bản mẫu (trang, ô, giờ, khung %) |
| Kết nối Google Drive, Google Picker giả lập; tệp Drive mẫu ở `js/data/drive-mock.js` | OAuth Google (`drive.file`), Google Picker thật; máy chủ đọc tệp từ Drive khi cần, chuyển tiếp không lưu; Google Docs / Sheets / Slides đọc qua export ([06](06-nguon.md), mục Bản thật đọc tệp Drive thế nào). Mất tệp / đã sửa: bản mẫu đặt sẵn trong `DRIVE_FILES` (`gone`, `at`); bản thật biết lúc đọc tệp (404, `invalid_grant`, `modifiedTime`). Ngắt kết nối: bản thật gọi thu hồi token của Google (từng tài khoản). Ngừng chia sẻ với nhóm: máy chủ không đọc tệp cho nhóm đó, không gọi Google. Người thêm rời / bị bỏ khỏi nhóm: Mất tệp ở nhóm đó như ngừng chia sẻ (khác bản mẫu: bản mẫu chép tệp lên máy chủ) |
| Tệp tải lên bị mất: đặt sẵn `missing: true` ở tệp mẫu | Máy chủ đọc tệp không thấy trên ổ đĩa thì trả Mất tệp ([06](06-nguon.md), mục Mất tệp) |
| Tệp tải lên đã sửa: đặt sẵn `changedAt` ở tệp mẫu | Máy chủ lưu mã băm lúc tải lên, đọc thấy khác thì trả Tệp đã sửa; Đã kiểm tra lưu mã băm mới |
| Mở trên Drive: chỉ báo (tệp Drive mẫu không có thật) | Mở `webViewLink` của tệp (lấy lúc chọn tệp, lưu kèm tệp) ở thẻ mới |
| Tin tức: ảnh vừa đăng thu nhỏ (cạnh dài 1024 px, JPEG) lưu kèm tin trong `localStorage`; PDF, Word, Excel vừa đăng hiện trang mô phỏng; ghi âm chỉ nghe được tới khi tải lại trang | Lưu tệp gốc ở máy chủ như tệp của nguồn; xem trước thật (pdf.js, docx-preview…), ảnh trả bản thu nhỏ cho bảng tin |
| AI giả (`js/data/ai-mock.js`) | Xem [07](07-ai.md), mục Bản mẫu làm gì |
| Trạng thái Sắp tới hạn / Quá hạn tính lúc vẽ trang | Tính ở máy chủ mỗi lần trả việc (như hạn xử lí đơn của cổng) |
| Lịch sử dựng từ các mốc thời gian | Bảng sự kiện |


## Bổ sung thông tin

Chép Cổng xử lí đơn. Màn hiện một lần, ngay sau khi đăng nhập, với tài khoản chưa bổ sung thông tin (tự tạo khi đăng nhập Google lần đầu, Admin tạo ở Quản lí tài khoản, Admin đầu tiên của bản thật không đặt họ tên). Chưa lưu thì không vào được trang nào khác; có nút Đăng xuất.

```
(✓) Đăng nhập   (2) Bổ sung thông tin   (3) Bắt đầu sử dụng
┌ Bổ sung thông tin ───────────────────────────────────────┐
│ Lần đầu đăng nhập, bạn cần xác nhận họ và tên. CCCD và    │
│ số điện thoại có thể bổ sung sau ở trang Tôi.             │
│ Email *            (khóa: lấy từ tài khoản Google)        │
│ Họ và tên *        Ghi đầy đủ, có dấu, đúng như trên CCCD │
│ Số CCCD            │ Số điện thoại                        │
│                          [Đăng xuất] [Lưu và tiếp tục]    │
└───────────────────────────────────────────────────────────┘
```

- **Họ và tên** bắt buộc (ít nhất 2 chữ, như trang Tôi); điền sẵn họ tên đang có (Admin đã nhập; tự tạo thì trống).
- **Số CCCD** (12 chữ số), **Số điện thoại**: không bắt buộc, có nhập thì đúng định dạng như Quản lí tài khoản; lưu thành giá trị chính của trường Số điện thoại, CCCD ở trang Tôi. Bỏ trống thì giữ giá trị đang có (Admin đã nhập), không xóa.
- Lưu ngay (không chờ 10 giây hoàn tác: chưa vào app thì chưa có gì để hoàn tác), xong vào trang định mở.

## Máy chủ phải kiểm lại

Giao diện chỉ ẩn / khóa nút. API phải tự kiểm:

| Nhóm | Kiểm |
|---|---|
| Quyền | Mọi thao tác trong nhóm theo vai trò của người gọi ([03](03-quyen.md)); chủ nhóm; Admin |
| Xem | Danh sách, chi tiết, số liệu, lịch chỉ trả việc người gọi xem được (`canSee`). Trang nguồn không trả việc của nhóm khác |
| Chuyển trạng thái việc | Đi qua **một chỗ duy nhất**, như `workflow.service.ts` của cổng: duyệt, giao, tiếp nhận, báo xong, hoàn thành, giao lại, mở đăng kí, chốt người |
| Đăng kí ca | Còn hạn, là thành viên; chốt không quá số người cần; chỉ chốt ca đã hết hạn |
| Nguồn | Sửa / xóa / chia sẻ chỉ ở nhóm sở hữu; chặn xóa khi còn việc gắn (đếm mọi nhóm) |
| Giữ nhóm dùng được | Còn chủ nhóm, còn người quản lí, còn vai trò, còn Admin ([03](03-quyen.md)) |
| Thông tin thành viên | Chỉ người có `viewInfo` / `manage` đọc thông tin người khác; không ai sửa thông tin người khác. CCCD nên che mặc định như cổng |
| Tệp | Định dạng, dung lượng theo trường của nhóm; quyền tải tệp theo quyền xem nguồn / việc / thông tin / tin tức |
| Nhóm riêng tư | Chỉ thành viên, người được mời thấy (tìm nhóm, danh sách chia sẻ, trang nhóm); người ngoài nhận 404 |
| Quản lí tài khoản | Chỉ Admin; email không trùng, không đổi; vai trò của chính mình không đổi; còn ít nhất một Admin |
| Tin tức | Chỉ thành viên nhóm sở hữu hoặc nhóm được chia sẻ đọc, thả cảm xúc; tin Cá nhân chỉ người đăng và nhóm được chia sẻ; đăng / sửa theo `postNews` ở nhóm sở hữu và là người đăng; chia sẻ vào nhóm nào cần `postNews` ở nhóm đó; xóa theo người đăng hoặc `manageNews` ở nhóm sở hữu; gỡ tin được chia sẻ khỏi một nhóm theo `manageNews` ở nhóm đó; mỗi người một cảm xúc một tin |
| Thêm nguồn, tổ hợp | Nhóm sở hữu: Cá nhân hoặc nhóm có `editSources`; chia sẻ lúc thêm cần `shareSources` ở nhóm sở hữu; nguồn của tổ hợp phải xem được ở nhóm sở hữu |

## Bảo mật

Danh sách kiểm khi code bản thật. Chỗ dễ bị tấn công nhất: máy chủ giữ token Drive của từng người và dùng token đó đọc tệp cho cả nhóm.

### Tài khoản Drive "của mình"

Là tài khoản Google mà **chính người dùng đã đăng nhập qua cửa sổ của Google và bấm Cho phép** trong app. Không tính theo email gõ vào.

```
Bấm "Kết nối Google Drive" ──▶ cửa sổ Google: đăng nhập (mật khẩu, mã 2 bước), chọn tài khoản ──▶ Cho phép
   ──▶ Google gửi token cho máy chủ ──▶ máy chủ ghi: <người dùng app> ── <tài khoản Google (sub)> ── token đã mã hóa
```

- Không cần trùng email đăng nhập app; một người kết nối được nhiều tài khoản.
- Máy chủ ghi theo mã tài khoản Google (`sub`), không theo chữ email.
- Hai người cùng kết nối một Gmail (vd Gmail chung của phòng): mỗi người tự đăng nhập, mỗi người một token riêng.
- Ngắt kết nối: thu hồi token ở Google rồi xóa.
- Bản mẫu cho gõ email bất kì (giả lập); bản thật bỏ ô này.

### Google chỉ canh lúc kết nối

Sau khi kết nối, token nằm ở máy chủ. Google không biết ai đang nhờ máy chủ dùng token, nên **máy chủ phải tự kiểm**:

```
Hạnh kết nối Drive (Google kiểm mật khẩu ✓) ──▶ máy chủ giữ token của Hạnh
Kẻ xấu (tài khoản app hợp lệ) gửi: "Thêm nguồn, Drive = hanh@gmail.com, tệp = X"
   máy chủ không kiểm ──▶ dùng token của Hạnh ──▶ Google trả tệp X ──▶ lộ   ❌
   máy chủ có kiểm   ──▶ tài khoản Drive đó không phải của người gửi ──▶ từ chối ✅
```

### Các điểm phải chặn

| # | Cách tấn công | Máy chủ chặn thế nào |
|---|---|---|
| 1 | **Mượn token người khác**: tự sửa request, gửi tài khoản Drive của người khác kèm id tệp | Chỉ nhận tài khoản Drive đứng tên người gửi. Kiểm id tệp bằng token của chính người gửi (quyền `drive.file`: Google chỉ trả lời khi người đó đã chọn tệp này). Tên, cỡ, `webViewLink`, `modifiedTime` lấy từ Google, không lấy từ trình duyệt. Sửa nguồn không thay tệp thì giữ tài khoản cũ, không đọc từ request |
| 2 | **Đọc tệp nhóm khác**: đoán mã nguồn, mã tệp rồi gọi thẳng API | Mỗi lần đọc / tải tệp kiểm quyền xem nguồn, tổ hợp, tin, thông tin thành viên (mục Máy chủ phải kiểm lại) |
| 3 | **Tệp chứa mã độc** (HTML, SVG có script) | Trả tệp kèm `Content-Disposition: attachment` hoặc xem trong khung `sandbox`; bật CSP; tốt nhất phục vụ tệp từ tên miền riêng |
| 4 | **Link giả** ở nút Mở trên Drive | `webViewLink` lấy từ Google; chỉ nhận `drive.google.com`, `docs.google.com` |
| 5 | **Lừa nối nhầm tài khoản** (CSRF lúc kết nối Google) | OAuth có `state` + PKCE, redirect URI khớp chính xác, kiểm ID token (như Cổng xử lí đơn) |
| 6 | **Lộ database** | Refresh token mã hóa, khóa giải mã để ngoài database. Nhờ `drive.file`, lộ token cũng chỉ thấy các tệp đã chọn. Google Calendar cũng vậy: token mã hóa, quyền `calendar.app.created` chỉ đụng tới lịch Công việc do app tạo, không đọc lịch khác. Nơi lưu Google Drive của trang Sao lưu cũng vậy ([13](13-sao-luu.md)) |
| 7 | **Lấy phiên đăng nhập** | Cookie httpOnly, `Secure`, `SameSite` (như cổng) |
| 8 | **Dò nhóm riêng tư** (gọi thẳng API tìm nhóm, đoán mã nhóm) | API tìm nhóm chỉ trả nhóm **công khai**. Mọi API trả nhóm (chi tiết, danh sách chia sẻ, tên nhóm trên tin / nguồn) chỉ trả nhóm riêng tư cho thành viên hoặc người được mời. Người ngoài mở nhóm riêng tư thì trả **404** (như không có), không trả 403, để không lộ là nhóm có tồn tại. Mã nhóm ngẫu nhiên dài, không đánh số tăng dần |
| 9 | **Lộ CCCD** | API danh sách tài khoản trả CCCD dạng che; chỉ trả số đủ khi Admin bấm Hiện CCCD (như cổng) |

App không chặn được:

- Thành viên có quyền xem vẫn đọc, tải được tệp: đó là chia sẻ đúng ý. Muốn thôi thì Ngừng chia sẻ hoặc ngắt kết nối.
- Tài khoản Google của người dùng bị chiếm: ngoài phạm vi app.

## Chưa có, nên làm ở bản thật

- **Gửi thông báo** thật: đã làm ở bước 10 ([12](12-thong-bao.md)): thông báo đẩy (Web Push), ghi sự kiện Google Calendar, giờ yên lặng, gom tin. Có thể thêm email.
- **Nhắc hạn** tự động (như thư nhắc hạn của cổng).
- Ngày nghỉ khi tính hạn (cổng đã có trang Ngày nghỉ).
- **Tin tức**: tải thêm khi cuộn, số tin chưa đọc trên thẻ, thông báo khi có tin mới.
- AI trích việc qua MCP từ công cụ bên ngoài (đã có ghi chú trong code).

## Công nghệ gợi ý

Dùng lại cách của Cổng xử lí đơn để chung đội, chung hạ tầng:

| Phần | Chọn |
|---|---|
| Frontend | React + Vite, TanStack Query / Table, React Hook Form + Zod |
| Backend | NestJS, Prisma, PostgreSQL (vị trí đoạn trích, quyền của vai trò lưu JSONB) |
| Dùng chung | Monorepo pnpm, `shared/`: trạng thái, quyền, luật (code `js/domain/` của bản mẫu chuyển gần như nguyên sang đây) |
| Đăng nhập | Google OAuth |
| Triển khai | Docker Compose, nginx, CI/CD như cổng |

Cấu trúc mã của bản mẫu đã chia sẵn theo hướng này: xem bảng "Khi làm thành ứng dụng thật" trong `README.md` của artifact.
