# 13. Sao lưu

Trang **Cấu hình › Sao lưu** (`#cauhinh/sao-luu`), chỉ Admin. Chép y trang Sao lưu của Cổng xử lí đơn; bản mẫu không có trang này.

Mỗi bản sao lưu luôn gồm **cả database lẫn tệp tải lên**: một tệp `sao-luu-<YYYYMMDD-HHmmss>.tar.gz` chứa `manifest.json`, `database.dump`
(`pg_dump` dạng custom, khôi phục bằng `pg_restore`) và thư mục `uploads/`. Tệp Drive của nguồn, tổ hợp, tin vẫn nằm trên Drive của người chọn
([06](06-nguon.md)), bản sao lưu chỉ giữ thông tin tệp (trong database), không chép nội dung.

```
‹ Quay lại Cấu hình
Sao lưu                                              [Lịch và nơi lưu] [Sao lưu ngay…]
Mỗi bản gồm cả database lẫn tệp người dùng tải lên.
┌ ● Gần nhất 02:00 · 09/12/2026 │ Lần tới 02:00 · 10/12/2026 │ (Đang sao lưu…) ┐
┌ Lịch sử ↻ ────────────────────────────────┐ ┌ Lịch và nơi lưu ─────────── › ┐
│ [🔍 Tìm…] [Sắp xếp] [Lọc]                  │ │ ▾ Lịch định kì (1)          + │
│ LÚC           LƯU VÀO      DUNG LƯỢNG TÌNH TRẠNG │ │   Hằng ngày lúc 02:00 (Bật) Sửa│
│ 02:00 · 09/12 Trên máy chủ 3,2 MB (Thành công) Tải về│ │ ▾ Nơi lưu (1)               + │
│ Định kì       Thư mục trên máy chủ          │ │   Trên máy chủ              Sửa│
└───────────────────────────────────────────┘ └──────────────────────────────┘
```

## Nơi lưu

| Kiểu | Gồm |
|---|---|
| **Thư mục trên máy chủ** | Tên và thư mục con trong `BACKUP_DIR` (ô nhập có chữ `backups/` đứng trước): chữ không dấu, số, `-` và `_`, các cấp cách nhau bằng `/`; không ra ngoài `BACKUP_DIR` được. Máy chủ thật gắn volume `backups` vào đây (có thể là ổ thứ hai) |
| **Google Drive** | Trong hộp thêm / sửa nơi lưu, Admin bấm **Kết nối Google**, chọn tài khoản, thấy email rồi mới bấm Lưu; chưa kết nối thì không lưu được. Mỗi nơi lưu một tài khoản riêng, không dùng tài khoản Drive đã kết nối ở trang Tôi |

- **Kết nối Google Drive**: bản thật mở cửa sổ popup sang Google (quyền `drive.file`: app chỉ thấy tệp do chính nó tạo và thư mục Admin chọn);
  chọn tài khoản, Cho phép xong thì Google chuyển về `/api/backups/google-drive/callback`, máy chủ đổi mã lấy refresh token, trang đó báo email
  về hộp thoại rồi tự đóng; bấm Hủy hoặc lỗi thì hộp thoại báo lỗi. Kết nối chỉ người bấm dùng được, giữ 30 phút trong bộ nhớ máy chủ
  (khởi động lại backend thì phải kết nối lại). Bản giả `dev-google-drive` (cùng bản giả với Drive của nguồn): gõ email bất kì, không qua Google;
  sao lưu vào đó báo lỗi trong lịch sử vì không có quyền thật.
- **Thư mục trên Drive**, kiểu hộp "Lưu thành…": **Lưu vào** (mặc định My Drive; nút **Chọn…** mở **Google Picker**, chỉ hiện thư mục;
  thư mục chọn được cấp cho app nên app lưu thẳng vào thư mục có sẵn) và **Thư mục mới bên trong** (không bắt buộc: Picker không tạo được thư mục,
  nên gõ tên ở đây, bấm Lưu thì máy chủ tạo thư mục đó bên trong chỗ lưu rồi lưu vào đó). Dòng "Sẽ lưu vào: …" cho thấy trước kết quả.
  Bấm Lưu thì máy chủ hỏi Drive xem mở được thư mục không, lấy tên thật; không mở được (đã xóa, chọn bằng tài khoản khác) thì báo chọn lại.
  Đổi tài khoản thì chỗ lưu về My Drive. Tài khoản kết nối bằng bản giả: không có Picker, gõ tên thư mục bất kì; thư mục mới là thư mục giả.
- Thẻ Nơi lưu: tên; kiểu (Drive kèm tài khoản); thư mục (Drive: bấm ↗ mở thư mục trên Drive); giữ bao nhiêu bản, đang có bao nhiêu.
- **Giữ N bản gần nhất** (1–365): sau mỗi lần sao lưu thành công vào nơi đó (bấm tay hay định kì), bản cũ hơn bị xóa; lịch sử vẫn ghi, đánh dấu đã xóa.
- Hai nơi lưu không được dùng chung thư mục (thư mục máy chủ theo đường dẫn, Drive theo thư mục đã chọn; hai thư mục Drive khác nhau cùng tên thì được).
- **Bỏ nơi lưu** (nút trong hộp sửa, hỏi lại): lịch không lưu vào đó nữa; bản đã lưu và lịch sử giữ nguyên.

## Sao lưu ngay

Nút **Sao lưu ngay…** ở đầu trang mở hộp chọn:

- **Tải về máy này** (dòng trên cùng): tạo bản rồi tải thẳng về trình duyệt, không giữ trên máy chủ. Tải về đi một mình: tích ô này thì các nơi lưu bị khóa.
  Lịch sử: Đang chạy từ lúc bấm, trình duyệt nhận đủ tệp thì Thành công, đứt giữa chừng thì Lỗi (app không biết người dùng bấm Hủy ở hộp lưu tệp của trình duyệt).
- **Một hoặc nhiều nơi lưu**: một tệp, chép vào từng nơi, mỗi nơi một dòng lịch sử; nơi nào lỗi thì chỉ dòng đó lỗi. Mở hộp thì chọn sẵn các nơi của các lịch đang bật.
  Nơi lưu Drive chưa kết nối không chọn được; gửi lên vẫn có thì cả lần bị từ chối (409).
- Mỗi lúc chỉ chạy một bản; đang chạy thì nút khóa ("Đang sao lưu…"), gọi thẳng API thì báo 409. Trang tự tải lại tới khi xong.

## Lịch định kì

- Một danh sách lịch (thêm, sửa, bỏ). Mỗi lịch: bật / tắt, **hằng ngày** hoặc **hằng tuần** (thứ mấy), giờ chạy (giờ Việt Nam), lưu vào một hoặc nhiều nơi (không có Tải về).
- Nhiều lịch trúng cùng một phút thì chạy chung một lần: một tệp, lưu vào mọi nơi của các lịch đó. **Lần tới** là lần sớm nhất trong các lịch đang bật.
- Máy chủ kiểm mỗi 30 giây; tắt đúng phút chạy thì lần ấy bỏ qua; khởi động lại trong cùng phút không chạy trùng. Đang có bản khác chạy thì bỏ qua lần đó.
- Nơi lưu Drive chưa kết nối: lần định kì vào đó ghi lỗi trong lịch sử, các nơi khác vẫn lưu.
- Bản thật mặc định (chỉ thêm khi chưa có nơi lưu lẫn lịch nào): một nơi lưu **Trên máy chủ** (`hang-ngay`, giữ 14 bản), một lịch 02:00 hằng ngày, **tắt sẵn**
  (Admin tự bật, không tự sao lưu khi chưa ai biết). Seed dev cũng vậy.

## Trước cập nhật

Mỗi lần đưa phiên bản mới lên (CI/CD, `docker/deploy.sh`), trước khi đổi bản app tự sao lưu một bản vào **mọi nơi lưu kiểu thư mục trên máy chủ**
(không lưu lên Drive), giữ N bản như thường. Đang có lần khác chạy thì chờ xong (tối đa 10 phút). Chưa có nơi lưu kiểu này thì bỏ qua (chỉ cảnh báo trong log deploy);
sao lưu lỗi thì không cập nhật. Chạy ngoài backend (lệnh `backup-before-update` trong container api), nên "mỗi lúc chỉ chạy một bản" kiểm cả lần đang chạy ghi trong database.

## Lịch sử

- Mỗi lần sao lưu vào mỗi nơi một dòng: **Lúc** (dưới là cách chạy: Bấm tay · tên người bấm / Định kì / Trước cập nhật), **Lưu vào** (tên nơi lưu chép lại lúc chạy; dưới là kiểu),
  **Dung lượng**, **Tình trạng** (Đang chạy / Thành công / Lỗi kèm câu lỗi / Đã xóa · quá số bản giữ).
- Bản ở thư mục máy chủ còn tệp: nút **Tải về**. Bản trên Drive: **Mở trên Drive** (thẻ mới). Bản đã bị xóa vì quá số bản giữ: không có.
- Bảng phân trang ở máy chủ, 10 dòng mỗi trang; tìm (cả câu lỗi), Sắp xếp, Lọc như các bảng khác ([09](09-quy-uoc-giao-dien.md)); mặc định mới nhất trước.
- Backend tắt khi đang sao lưu thì lần đó ghi lỗi lúc bật lại. Lỗi khi sao lưu (hết chỗ, mất quyền Drive…) chỉ ghi vào lịch sử, không làm hỏng trang khác.

## Giao diện

- Lịch sử bên trái; khung **Lịch và nơi lưu** bên phải (khung bên phải dùng chung, như trang việc): rộng thì nằm bên phải (bấm › để ẩn), hẹp (≤ 1100px) thì ẩn sẵn,
  bấm nút ở đầu trang để trượt ra. Hai mục **Lịch định kì**, **Nơi lưu** thu gọn được, mỗi mục có nút + để thêm.
- Thêm, sửa, bỏ nơi lưu, lịch; sao lưu ngay: **lưu ngay**, không chờ 10 giây hoàn tác (trang cấu hình của Admin, như Cổng; [09](09-quy-uoc-giao-dien.md)).
- Không phải Admin mở thẳng đường dẫn: "Chỉ Admin xem được trang này." Mọi API của trang trả 403 cho người không phải Admin.

## Bảo mật

- Refresh token của nơi lưu Drive mã hóa như Drive của nguồn ([10](10-ban-mau-va-ban-that.md), mục Bảo mật, điểm 6), không bao giờ trả về giao diện;
  đổi `GOOGLE_CLIENT_SECRET` hoặc tài khoản thu hồi quyền thì phải sửa nơi lưu, kết nối lại.
- Kết nối Google: `state` + PKCE, cookie riêng chỉ gửi kèm callback (điểm 5).
- Bản sao lưu chứa toàn bộ dữ liệu (cả CCCD, token đã mã hóa): chỉ Admin tải được; thư mục máy chủ chỉ trong `BACKUP_DIR`.

## Khôi phục

Không làm trên giao diện. Tự chạy lệnh: giải nén tệp, `pg_restore --clean --if-exists database.dump` vào database, chép `uploads/` vào `UPLOAD_DIR` (README, mục Sao lưu).

## Cần cấu hình

- `BACKUP_DIR`: thư mục sao lưu (dev: `backups` trong `api/`; bản thật compose đặt `/app/api/backups`, volume `backups`).
- Nơi lưu Google Drive: thêm redirect URI `<địa chỉ app>/api/backups/google-drive/callback` vào OAuth client; bật Google Drive API, Google Picker API;
  `GOOGLE_PICKER_API_KEY` (đã có từ Drive của nguồn).
- Image api cài sẵn `pg_dump` 18 (khớp PostgreSQL) và `tar`.
