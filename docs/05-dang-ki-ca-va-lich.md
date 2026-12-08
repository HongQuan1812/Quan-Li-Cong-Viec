# 5. Đăng kí ca và Lịch

## Việc cho thành viên tự đăng kí

Dùng cho việc theo ca (trực bàn tư vấn, coi thi TOEIC…) hoặc việc cần người tự nhận, làm xong trước hạn chót (soạn đề…). Người duyệt không chỉ định người, mà mở cho cả nhóm đăng kí rồi chốt.

### Mở đăng kí

Ở form Thêm việc (cần `approve`), ô **Người thực hiện** chọn **Cho thành viên tự đăng kí**:

| Ô | Luật |
|---|---|
| Thời gian | **Khung thời gian** hoặc **Hạn chót** (khác bản mẫu: bản mẫu bắt buộc Khung thời gian) |
| Số người cần | 1–30 |
| Hạn đăng kí | Bắt buộc, sau bây giờ. Khung thời gian: **trước lúc ca bắt đầu**, điền sẵn 17:00 ngày trước ca đầu. Hạn chót: **trước hạn chót**, điền sẵn 17:00 ngày trước hạn chót. Ô còn trống thì điền sẵn cả khi nhập thời gian sau |
| Theo dõi | Vẫn chọn người theo dõi |

Kết quả: việc `status = signup`, `series` = tên việc, `doers = []`. Lặp lại + *mỗi buổi một việc riêng* thì mỗi buổi là một ca. Hạn chót: cả việc là một ca, chốt người tính là 1 buổi ở tháng của hạn chót.

### Thành viên

| Thao tác | Luật |
|---|---|
| **Đăng kí** / **Hủy đăng kí** | Ca đang mở, chưa tới hạn đăng kí, mình ở nhóm. Hủy đăng kí vẫn tính là đã đọc. Hai nút riêng, không dùng một nút bấm lại là hủy |
| **Đã đọc** | Báo đã biết, chưa đăng kí; còn hạn thì vẫn đăng kí được sau |

- Mọi thành viên nhóm thấy ca (ca có `regs`), kể cả không có Xem mọi việc.
- Danh sách việc có nhóm **Đã đăng kí**, **Đã đọc** ở phần Riêng bạn.
- Trang ca có mục **Đăng kí**: ai đăng kí, lúc nào, sau khi chốt thì Được xếp / Không được xếp. Người xem được thành viên thấy thêm ai **Đã đọc** mà không đăng kí, ai **Chưa đọc**.

### Chốt người

Nút **Chốt người** ở mục Đăng kí của trang việc (khác bản mẫu: bản mẫu đặt ở thẻ Lịch), hiện khi ca đã hết hạn đăng kí. Ca còn hạn chưa chốt.

Thuật toán đề xuất (`planShifts`):

```
xét các ca hết hạn đăng kí, ca sớm nhất trước
  với mỗi ca: xếp người đăng kí theo
    1. ít buổi hơn trước (số buổi đã được xếp của đầu việc đó, trong tháng của ca)
    2. bằng nhau thì đăng kí sớm hơn trước
  lấy đủ số người cần; người được chọn cộng thêm 1 buổi rồi xét ca tiếp theo
```

Hộp Chốt người:
- Tích sẵn người đề xuất, kèm lí do (vd "2 buổi trong tháng · đăng kí 01/12 08:10").
- Người duyệt tích lại được, tối đa đủ số người cần.
- Bấm **Duyệt và giao**: ca có người được tích thì giao. Người được xếp coi như đã tiếp nhận (họ đã tự đăng kí). Ghi lí do vào `arranged` ("X chọn · …" nếu người duyệt tự chọn).
- Ca không tích ai thì để lại, chưa giao.

## Lịch

**Khác bản mẫu**: không có trang Lịch của tôi, thẻ Lịch của nhóm. Lịch là một **cách xem** của danh sách việc: nút **Danh sách / Lịch** ở đầu khung danh sách việc của **Việc của tôi** và thẻ **Phân công**.

- Việc trên lịch là việc của danh sách đó (Việc của tôi; việc của nhóm mình xem được), cùng ô tìm, bộ lọc, ô thống kê bấm để lọc với cách xem Danh sách.
- Bấm **+** ở một ngày / ô giờ: Việc của tôi thêm việc cá nhân; thẻ Phân công cần quyền Thêm việc.
- Cách xem, kì đang xem nhớ tới khi tải lại trang.

Việc có **Khung thời gian** lên lịch. Việc lặp tách thành từng lần.

**Việc hạn chót cũng lên lịch** (khác bản mẫu: bản mẫu chỉ vẽ việc có Khung thời gian), vẽ một ô theo hạn chót:

| Hạn chót | Ô trên lịch |
|---|---|
| Cả ngày (chỉ có ngày) | Ô cả ngày, ở dải **Cả ngày** của ngày hạn chót |
| Có giờ | Từ hạn chót − 30 phút đến hạn chót + 30 phút |

| Kiểu xem | Đơn vị | Nội dung |
|---|---|---|
| Năm | Tháng | 12 thẻ, mỗi tháng đếm số việc theo trạng thái; bấm để xem tháng |
| Tháng | Ngày | Lưới 7 cột; việc nhiều ngày là thanh liền; mỗi tuần tối đa 3 làn, thừa thì "+N việc"; bấm số ngày để xem tuần |
| Tuần | Ngày, giờ | Trục giờ 07:00–18:00 (kéo dài nếu có việc sớm / muộn hơn); dải **Cả ngày** cho việc cả ngày, nhiều ngày; việc trùng giờ xếp cạnh nhau; vạch giờ hiện tại |

- Bấm **+** ở một ngày / ô giờ trống: mở form Thêm việc điền sẵn khung giờ.
- Việc của tôi: mỗi khối việc có nhãn tên nhóm ("Nhóm …", việc cá nhân ghi "Cá nhân"), di chuột thấy cả tên nhóm.
- Khối việc ghi tên, giờ, người thực hiện hoặc dòng đăng kí (N/cần), nhãn trạng thái; màu vạch trái theo trạng thái, chú thích màu dưới lịch. Di chuột (điện thoại: chạm một lần) thì mở đủ, như mục Xem đủ khi bị cắt của docs 09.
- Tháng của một tuần là tháng chứa ngày thứ Năm của tuần đó.
