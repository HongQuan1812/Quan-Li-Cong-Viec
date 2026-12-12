# 9. Quy ước giao diện

Các luật dưới đây áp dụng cho mọi trang. Bản thật giữ nguyên.

## Hoàn tác 10 giây

Mọi thao tác thay đổi dữ liệu (thêm, sửa, xóa, giao, tiếp nhận, duyệt…) **chờ 10 giây rồi mới có hiệu lực** (`change()` trong `js/core/undo.js`, theo Cổng xử lí đơn).

```
┌───────────────────────────────────────┐
│ Xóa công việc                         │
│ Sẽ có hiệu lực sau 8 giây.            │
│ Bấm Hoàn tác nếu bấm nhầm.            │
│          [Ngay và luôn →] [Hoàn tác]  │
└───────────────────────────────────────┘   góc trái dưới, thanh đếm ngược
```

- **Ngay và luôn**: làm ngay. **Hoàn tác**: bỏ, chưa có gì thay đổi.
- Một đối tượng chỉ có một thao tác chờ cùng lúc. Bấm thêm thì báo "Việc này đang chờ một thao tác khác…".
- Đang chờ xóa: dòng mờ đi. Xóa xong thật mới rời trang chi tiết.
- Tích ô ở danh sách việc: gạch tên ngay; bấm lại ô = hoàn tác; hết giờ thì dòng thu lại, chuyển nhóm.
- Còn thao tác chờ mà đóng trang thì trình duyệt hỏi lại.
- **Bản thật**: giao diện giữ thao tác 10 giây rồi mới gọi API (giống cổng).

Các chỗ **lưu ngay**, không chờ:
- Kết quả AI: có hiệu lực ngay, hộp kết quả có Hoàn tác ([07](07-ai.md)).
- Nhận lời, xin vào, rời nhóm; gửi lời mời (để báo lỗi email ngay trong hộp mời, như bản mẫu); thêm, sửa hồ sơ Tôi, đặt giá trị chính ★ (**xóa** trường / giá trị ở hồ sơ Tôi thì vẫn chờ 10 giây, vì nhóm đang dùng sẽ thành thiếu); điền thông tin cho nhóm; thêm / sửa đoạn trích trong Trình Preview (**xóa** đoạn trích vẫn chờ 10 giây; thanh Hoàn tác nổi trên Trình Preview); transcript; kết nối, ngắt kết nối Google Drive; ngừng chia sẻ, chia sẻ lại Drive với nhóm; Đã kiểm tra tệp đã sửa; thả cảm xúc, đánh dấu đã đọc tin ở Tin tức; mở trang việc đang mở đăng kí (tính đã đọc); trang Sao lưu của Admin (nơi lưu, lịch, sao lưu ngay; [13](13-sao-luu.md)).

## Ẩn nút hay khóa nút

| Trường hợp | Cách hiện |
|---|---|
| **Không có quyền** | **Ẩn** nút |
| **Có quyền** nhưng đang bị chặn vì điều kiện | **Hiện nút khóa**, lí do trong `title` (vd Xóa vai trò khi còn người giữ: "Còn 2 người giữ vai trò này") |
| Trạng thái đã kết thúc, việc đã làm rồi (đã tiếp nhận, đã gửi yêu cầu) | Ẩn |

- Không dùng nút bấm vào chỉ để báo lỗi bằng toast: phải khóa sẵn kèm lí do.
- Luôn kiểm lại ở chỗ xử lí bấm (và ở API).
- Lí do chặn viết ở các hàm `*Block` trong `js/domain/permissions.js`.

## Nút xóa, bỏ, từ chối

Thao tác xóa, bỏ, từ chối, hủy, rời, ngắt **màu đỏ**:

| Loại nút | Cách hiện | Ví dụ |
|---|---|---|
| Nút biểu tượng | Biểu tượng đỏ, di chuột nền đỏ nhạt | 🗑 xóa giá trị / trường, 🗑 xóa tin, 🔌 ngắt kết nối Drive |
| Nút chữ | Chữ đỏ | Xóa vai trò, Ngừng chia sẻ, Bỏ Admin, Bỏ khỏi nhóm (menu ⋯) |
| Nút viền / không viền | Chữ đỏ, di chuột nền đỏ nhạt | Xóa (đầu trang chi tiết), Rời nhóm, Từ chối, Hủy lời mời, Hủy yêu cầu, Hủy đăng kí |
| Nút xác nhận trong hộp hỏi lại | Nền đỏ, chữ trắng | Xóa nhóm, Rời nhóm, Ngắt kết nối, Ngừng chia sẻ |
| Nút thùng rác trên dòng bảng / thẻ | Xám, di chuột thành đỏ (đỡ rối khi nhiều dòng) | Xóa nguồn, xóa tổ hợp |

Không tô đỏ: × bỏ điều kiện lọc / sắp xếp, × gỡ tệp đang chọn trong form, Hủy (đóng hộp thoại), Xóa tất cả (bộ lọc). Các nút này không xóa dữ liệu.

## Chữ trên giao diện

- Ngắn, trung tính, kiểu nhãn: "Không bắt buộc.", "Ít nhất 2 lựa chọn.", "Chỉ xem. Cần quyền Sửa thiết lập để sửa."
- Không giọng trò chuyện, không khuyên người dùng.
- Tiếng Việt có dấu; viết "xử lí", "quản lí".
- Câu báo sau thao tác bắt đầu bằng "Đã …" (tiêu đề hộp chờ lấy từ câu này: "Đã xóa công việc." → "Xóa công việc").

## Form

- Lỗi hiện **dưới ô** (chữ đỏ, viền đỏ); bấm gửi thì form tự cuộn tới ô sai đầu tiên và đưa con trỏ vào đó (mọi form dùng `Form` chung). Không dùng bong bóng báo lỗi của trình duyệt.
- Dấu `*` đỏ ở ô bắt buộc.
- **Khung không có ô bắt buộc thu gọn được** (vd Nguồn, Phân công của việc chờ duyệt; Nội dung tóm tắt; Nguồn, Tệp riêng của tổ hợp; Gắn việc, nguồn, tổ hợp, Tệp đính kèm của tin): thu gọn chỉ còn tên khung, viền khung và chữ "Nhấn để mở" bên trong; bấm tên khung để thu gọn / mở lại. Mở form: khung trống thu gọn sẵn, đã có giá trị (form Sửa) thì mở sẵn; khung khóa luôn mở. Gửi form mà có ô sai trong khung đang thu gọn thì khung tự mở.
- **Form Sửa giống form Thêm**: đủ mọi ô, mọi khung, điền sẵn. Ô / khung không sửa được ở đây vẫn hiện giá trị đang có nhưng **khóa**, kèm một dòng lí do (vd "Không đổi được nhóm sau khi thêm.", "Đổi ở nút Chia sẻ của trang nguồn."); không giấu đi. Người chỉ được xem vẫn có nút Sửa khi có ô của riêng mình đổi được (Tag cá nhân, tag của nhóm mình): form mở như thường, ô đó đổi được, còn lại khóa, đầu form ghi "Bạn chỉ đổi được tag."
- Hàng nút cuối: Hủy · nút chính (chữ theo việc: "Thêm và giao", "Thêm, chờ duyệt", "Mở đăng kí", "Lưu nguồn"…).
- Nội dung dài dùng ô soạn có định dạng: đậm, nghiêng, gạch chân, H1–H3, danh sách; gõ tắt kiểu Notion (`- `, `1. `, `# `).

## Bố cục dùng lại

- Trang chi tiết (việc, nguồn, tổ hợp, nhóm, Tôi): nội dung bên trái, khung **Thông tin** bên phải gồm các mục thu / mở được, ẩn / hiện cả khung được. Đầu trang (nhãn, tên, nút) dính dưới thanh menu khi cuộn; trang nhóm dính luôn hàng thẻ.
- **Bấm tên để sang trang của nó**: việc, nguồn, nhóm hiện ở trang khác (dòng việc, tên nguồn, mốc Lịch sử, tên nhóm ở khung Thông tin) là liên kết. Tên nhóm: trang việc (Nhóm), trang nguồn (Thuộc nhóm, Chia sẻ cho), trang Tôi (mục Nhóm); chỉ thành liên kết khi mình ở nhóm đó (nhóm cá nhân, nhóm mình không ở: chữ thường); kiểu chữ như mục Nhóm của trang Tôi: đậm, di chuột thì đổi màu nhấn, gạch chân (khác bản mẫu: bản mẫu chỉ trang Tôi bấm được). Trong hộp thoại, Trình Preview: không có liên kết.
- Danh sách: bảng có tìm, sắp xếp, lọc dạng cây Và / Hoặc (mỗi điều kiện có nút **không** đứng trước ô điều kiện: bấm để phủ định điều kiện đó, vd Trạng thái không = Chờ duyệt; ô trống thỏa điều kiện phủ định), phân trang (8 dòng / trang).
- **Danh sách dài phân trang ở máy chủ**: máy chủ tìm, lọc, sắp xếp, đếm ngay trong database rồi trả một trang, không đọc hết. Mọi danh sách gọi API cùng một kiểu (trang, số dòng, tìm, sắp xếp, lọc → các dòng của trang, tổng số dòng); xem xong một trang thì tải trước trang sau. Bảng có nút chuyển trang; danh sách dạng thẻ (danh sách việc, khung Chờ xử lí, kết quả tìm nhóm công khai) **cuộn tới đâu tải tới đó**, 20 dòng một lần; bảng tin (Tin tức, Tin của tôi) cũng vậy, 10 tin một lần. Danh sách luôn ngắn (vai trò, trường thông tin, nhóm của tôi) thì tải hết một lần.
- Thống kê: vành khuyên, lưới nhiệt, thẻ số; di chuột thì phần biểu đồ và dòng chú thích làm nổi nhau; bấm để lọc.
- **Xem đủ khi bị cắt** (thẻ Theo nhóm, khối việc của Lịch tuần): máy tính di chuột thì mở rộng xem đủ. Điện thoại chạm một lần thì mở rộng (chưa lọc / mở việc); chạm lại khối đang mở rộng thì mới lọc / mở việc; chạm ra ngoài thì chỉ thu lại, cú chạm đó không bấm vào gì; chạm khối khác thì thu khối cũ, mở rộng khối mới. Kéo để cuộn thì không mở rộng. Thẻ đang được chọn để lọc thì chạm là bỏ lọc ngay, không mở rộng trước.
- Hàng thống kê đầu trang (Phân công: Theo trạng thái, Tag công việc; Việc của tôi: thêm Theo nhóm) nằm cùng một hàng khi đủ chỗ. Màn hình hẹp (dưới 1100 px; Việc của tôi ba khung: dưới 1300 px) thì hàng ẩn đi, thay bằng nút **Thống kê** ở đầu Danh sách công việc, mở các khung trong khung trượt từ phải; đang lọc theo một ô thống kê thì nút có chấm xanh. Khung Tag công việc vẫn nằm ở trang. Màn hình rộng ra thì khung trượt tự đóng.
- **Thu gọn đầu trang** (máy tính): khi đã cuộn xuống, đầu trang dính có nút ⇕; bấm thì chỉ còn một dòng tên + nút (ẩn nhãn loại trang, hàng thẻ của trang nhóm), bấm lại để mở đủ. Chọn một lần áp dụng mọi trang, nhớ trên trình duyệt. Màn hình hẹp (dưới 760 px) hoặc thấp không có nút này.
- Trang trông sơ sài thì làm lại bằng khuôn có sẵn (danh sách có ô biểu tượng theo kiểu, nút biểu tượng ✎ 🗑, nhãn tròn, thanh tiến độ), không tự vẽ kiểu mới.

## Giao diện, menu

- **Giao diện**: Theo máy / Nền sáng / Nền tối, áp dụng ngay, nhớ trên trình duyệt.
- Menu thu gọn theo bề ngang: đủ chữ → chỉ biểu tượng → menu trượt (☰).
- Menu tài khoản: tên, số nhóm, vai trò trong từng nhóm.
- Trình xem tệp toàn màn hình: PDF, Word, Excel, ảnh, ghi âm và video (phát, tua, lời thoại chạy theo); nút Tải về.
- Menu tài khoản có lối tắt **Cài đặt thông báo ›** ([12](12-thong-bao.md)).

## Điện thoại

**Kéo xuống để tải lại** khi mở app từ màn hình chính (trình duyệt đã có sẵn): trang ở trên cùng, không có hộp thoại, kéo xuống đủ xa rồi thả thì tải lại dữ liệu các khung đang hiện (không tải lại cả trang, thao tác đang chờ Hoàn tác vẫn chờ tiếp); vòng ↻ ở giữa đầu màn hình đi theo ngón tay, xoay khi đang tải.

Nội dung co theo màn hình, không tràn ngang:

| Chỗ | Màn hình hẹp |
|---|---|
| Form | Một cột co theo hộp thoại; ô ngày, giờ hẹp lại để ngày dd/mm/yyyy hiện đủ; dòng Từ / Đến quá hẹp thì giờ xuống dưới ngày; ô Lặp lại co theo bề ngang |
| Tên nhóm + Mã | Mỗi ô một dòng (dưới 480 px) |
| Dòng tệp | Khung dưới 520 px: tách hai hàng (loại + tên ở trên; dung lượng, nơi lưu, nhãn, nút ở dưới) |
| Chọn nguồn trong form việc | Thêm đoạn trích / số đoạn trích xuống dưới tên nguồn (dưới 480 px) |
| Trình Preview | Dưới 620 px: nền đặc. Dưới 720 px: thanh trên xuống hàng (tên tệp + Đóng ở trên, các nút ở dưới), nút Đoạn trích chỉ còn biểu tượng và số; tệp ở trên, bảng Đoạn trích thành tấm dưới (cao tối đa 52%) ([06](06-nguon.md)) |
| Tin tức | Tin co theo màn hình, khung xem tệp rộng thì cuộn trong khung |
| Nút chọn kiểu (segmented) | Dưới 360 px: bớt lề, chữ dài xuống dòng |
