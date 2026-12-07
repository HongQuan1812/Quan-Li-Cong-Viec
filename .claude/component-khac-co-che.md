# Component nhìn giống Cổng nhưng khác cơ chế

Bản mẫu (artifact) chép giao diện của Cổng xử lí đơn, nhưng một số component chạy khác. Khi làm tới bước có component trong bảng: **dừng lại, hỏi người dùng chọn cơ chế nào** (của Cổng, của bản mẫu, hay gộp), rồi mới chép. Chọn xong thì ghi vào cột **Đã chọn**.

So ngày 07/12/2026: bản mẫu bản `1796574129-09b4`, Cổng ở `main`.

| # | Component | Cổng xử lí đơn | Bản mẫu | Bước đụng tới | Đã chọn |
|---|---|---|---|---|---|
| 1 | **Khung Thông tin** bên phải (Thông tin nhóm / việc / nguồn) | Thẻ dài hơn màn hình thì thôi dính, cuộn theo trang (và kéo theo khi cuộn ngược) · lăn chuột trong mục cuộn riêng (Lịch sử) tới đáy thì cuộn tiếp trang · màn hình hẹp mở trong `Sheet` rộng cố định · mỗi khung một khóa nhớ ẩn / hiện, mỗi mục một khóa nhớ thu gọn | Luôn dính dưới thanh menu, không xét thẻ dài · không có lăn chuột cuộn tiếp · màn hình hẹp mở trong khung trượt **kéo đổi độ rộng** (#4) · nhớ ẩn / hiện theo loại khung (việc / nguồn / Tôi); khóa thu gọn mục dùng chung mọi trang (thu gọn Lịch sử ở việc này thì việc khác cũng thu gọn) | 3, 4 || Cổng (bước 3: khung Thông tin nhóm dùng `InfoPanel` như trang Tôi; khung trượt hẹp xem #4 ở bước 4) |
| 2 | **Hoàn tác 10 giây** | Chỉ hẹn giờ một hàm gửi API theo khóa; hết giờ gọi hàm | Thêm: dòng đang chờ xóa **mờ đi** · dòng sắp biến mất **thu lại** (hiệu ứng) rồi mới làm · việc vừa đổi / vừa hoàn tác **chớp sáng** · đang mở trang của thứ vừa xóa thì tự về danh sách · thông báo AI nằm chung chồng hộp đếm ngược | 2 (thao tác đầu tiên), 4 | Bản mẫu |
| 3 | **Toast** | 3 kiểu màu (thành công / lỗi / thông tin) có biểu tượng · 2 giây (lỗi 3,5 giây) · rê chuột thì giữ · nút × | 2 kiểu (thường / lỗi) · 5 giây · **có nút hành động** (tối đa 3, vd "Mở tệp"), có nút thì để 9 giây | 2 | Gộp: 3 màu, rê chuột giữ, nút × của Cổng + nút hành động (tối đa 3, 9 giây) của bản mẫu |
| 4 | **Khung trượt từ phải** (Sheet) | Rộng cố định 420px | **Kéo mép để đổi độ rộng**, bấm đúp về mặc định, phím ← →, nhớ độ rộng · một khung dùng chung cho Thống kê, khung Thông tin (màn hình hẹp)… | 4 | |
| 5 | **Hộp thoại** (Modal) | Mỗi hộp một lớp nền, mở hộp trong hộp thì chồng lên nhau bình thường | **Xếp chồng**: hộp mới ở giữa, hộp cũ lùi sang trái, nhỏ lại, tối đi, không bấm được · đổi trang thì đóng hết | 2, 3 | Bản mẫu |
| 6 | **Bảng: lọc** | Điều kiện: `=`, Trong khoảng (cột số, ngày), Chứa / Bắt đầu bằng / Kết thúc bằng (cột chữ) · lọc trên máy chủ (`useServerTable`) hoặc trong trình duyệt | Thêm điều kiện **Trống** · Trong khoảng chỉ ở cột ngày · một ô có **nhiều chữ** (vd cột Nguồn: tổ hợp + các nguồn), khớp chữ nào cũng được · luôn lọc trong trình duyệt | 2 (bảng tài khoản), 4 | Gộp: bộ lọc của Cổng (lọc ở máy chủ) + điều kiện Trống của bản mẫu |
| 7 | **Nút ‹ Quay lại** | Trang trước gửi kèm tên của nó khi chuyển trang; mở thẳng đường dẫn thì về trang mặc định | Tự nhớ **chồng trang đã đi qua**, tự đặt tên từ đường dẫn (tên việc, tên nguồn, "Nhóm X · Thành viên"…) | 4 | |
| 8 | **Ô soạn văn bản** (rich text) | Tiptap, lưu **JSON**; có tô màu mã `{…}` | Tự viết (contenteditable), lưu **HTML**; thanh nút B / I / U, H1–H3, danh sách | 4 (mô tả việc), 8 (tin tức) | |
| 9 | **Xem tệp** | pdf.js, docx-preview, exceljs: chỉ xem | Thêm **đoạn trích**: chọn vùng, tô vùng đã trích, chuyển qua lại giữa các đoạn · tìm trong tệp · ghi âm + transcript · ô tên ô Excel chỉ hiện khi có vùng trích | 6 | |
| 10 | **Xuất Excel** | exceljs, xuất danh sách đơn theo **mẫu đã lưu** (so mã với câu hỏi) | Tự viết bộ ghi `.xlsx`, xuất thẳng bảng Thành viên (cột đang thấy) | 3 || Gộp: exceljs của Cổng, nội dung theo bản mẫu (cột đang thấy, đầu sheet ghi tìm kiếm, bộ lọc) |
| 11 | **Biểu đồ vành khuyên** | Bấm lát hoặc chú thích thì lọc bảng | Rê chuột nổi cùng lát ở hình và chú thích · bấm **ô thống kê** thì thêm điều kiện `=` vào bảng lọc · có thêm heatmap, thanh tải theo nhóm, ô số | 4 | |
| 12 | **Thử với người dùng mẫu** | Ô đổi **vai trò** (Người nộp đơn / Người xử lí / Admin), đăng nhập lại theo vai trò | Ô chọn **người dùng** mẫu (mỗi người quyền khác nhau ở từng nhóm) | 2 | Bản mẫu (ô chọn người dùng mẫu) |
| 13 | **Menu tài khoản** (avatar) | Tên, email, nút Đăng xuất | Vai trò của mình ở **từng nhóm** · lối tắt: Tôi, Giao diện, Thông báo · Khôi phục dữ liệu mẫu (chỉ bản mẫu) | 2 | Gộp: tên, email, vai trò ứng dụng, đổi người dùng, Đăng xuất (không có lối tắt Tôi / Giao diện / Thông báo); không ghi vai trò ở từng nhóm (ở nhiều nhóm thì menu dài; xem trên thẻ nhóm ở Nhóm của tôi); không có Khôi phục dữ liệu mẫu |

Giống nhau, chép thẳng được: thanh menu và cách thu gọn, Cấu hình › Giao diện, ô tìm kiếm, ô ngày `dd/mm/yyyy`, nút ↻, Sắp xếp nhiều cột, phân trang, nút lên đầu trang.

Chỉ bản mẫu có (Cổng không có, làm theo bản mẫu): chớp sáng chỗ vừa đổi, nhấn giữ trên cảm ứng để xem đủ khối, ô chọn nhiều có tìm (`pickMenu`), nút chọn liền nhau (Năm / Tháng / Tuần), đầu trang dính thu gọn được.
