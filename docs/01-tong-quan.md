# 1. Tổng quan

## Ý tưởng

```
Nguồn (kết luận, biên bản, ghi âm, văn bản cần xử lí)
  │  người dùng hoặc AI tạo việc, kèm đoạn trích làm bằng chứng
  ▼
Việc ──▶ Chờ duyệt ──▶ Đã giao ──▶ Đang làm ──▶ Hoàn thành
            (người duyệt chọn người theo dõi, người thực hiện, hạn)
```

Ngoài giao việc cho người, nhóm còn **mở đăng kí** cho việc theo ca (trực, coi thi): thành viên tự đăng kí, hết hạn thì Chốt người.

## Khái niệm

| Từ | Nghĩa |
|---|---|
| **Người dùng** | Một tài khoản. Có hai vai trò: **Admin** (quản lí tài khoản, sao lưu) và **Người dùng**. |
| **Nhóm** | Nơi giao việc, vd Phòng Đào tạo. Ai cũng tạo được nhóm. Nhóm có **chủ nhóm**, các **vai trò**, thành viên. |
| **Nhóm cá nhân** | Mỗi người có sẵn một nhóm chỉ mình mình, đủ mọi quyền, giữ việc và nguồn riêng. Không hiện ở Nhóm của tôi. |
| **Vai trò** | Nhóm tự đặt (vd Trưởng phòng, Người phê duyệt, Chuyên viên). Mỗi vai trò chọn một số trong 14 **quyền**. Mỗi thành viên có đúng một vai trò. |
| **Việc** (công việc) | Thuộc một nhóm. Có người **theo dõi** (một người), người **thực hiện** (một hoặc nhiều), thời gian (hạn chót hoặc khung thời gian). |
| **Nguồn** | Một tệp gốc kèm thông tin (tên, chủ thể ban hành, ngày ban hành, tóm tắt). Loại: Văn bản, Ghi âm, Video, Hình ảnh. Thuộc một nhóm, chia sẻ được cho nhóm khác. |
| **Tổ hợp** (tổ hợp nguồn) | Gom nhiều nguồn cùng một việc (vd các tệp của một buổi họp). Có thể có **tệp riêng** không nằm trong Kho nguồn. |
| **Đoạn trích** | Một chỗ cụ thể trong tệp gốc (trang PDF, ô Excel, câu ghi âm, khung ảnh, khung hình hoặc lời nói trong video) gắn vào việc, làm bằng chứng việc đó từ đâu ra. |
| **Transcript** | Lời nói của ghi âm, video chép thành chữ, có mốc giờ. AI chỉ đọc được ghi âm qua transcript. |
| **Đầu việc** (`series`) | Tên chung của một chuỗi ca (vd "Trực bàn tư vấn"), để đếm mỗi người đã làm bao nhiêu buổi. |
| **Thông tin thành viên** | Những gì nhóm yêu cầu thành viên cung cấp (SĐT, CCCD, cỡ áo, tệp…). Lấy từ **hồ sơ Tôi** hoặc tự điền riêng cho nhóm. |

## Các trang

Thanh menu: **Tin của tôi · Việc của tôi · Nhóm của tôi · Nguồn của tôi · Tôi** (khác bản mẫu: không có trang Lịch của tôi; lịch là cách xem của danh sách việc, [05](05-dang-ki-ca-va-lich.md)). **Cấu hình** nằm trong menu ☰.

| Trang | Đường dẫn | Nội dung |
|---|---|---|
| Việc của tôi | `#cuatoi` | Việc mình thực hiện, theo dõi, chờ mình duyệt, ca mình đã đọc / đăng kí, gom từ mọi nhóm. Thêm việc ở đây là việc cá nhân. Xem **Danh sách** hoặc **Lịch**. |
| Tin của tôi | `#tintoi` | Tin của mọi nhóm mình đang ở (trừ nhóm cá nhân), mỗi tin ghi tên nhóm; đăng tin chọn nhóm ([11](11-tin-tuc.md), mục Tin của tôi). |
| Nhóm của tôi | `#nhom` | Lời mời, nhóm đang ở, yêu cầu đang chờ duyệt, tìm nhóm công khai, tạo nhóm. |
| Trang một nhóm | `#nhom/<mã>` | Các thẻ: **Tin tức** (trừ nhóm cá nhân) · **Phân công** · **Thành viên** · **Kho nguồn** · **Thiết lập**; hàng thẻ dính cùng đầu trang (tên nhóm, nút) khi cuộn; khung Thông tin nhóm. |
| Nguồn của tôi | `#nguon`, `#tohop` | Nguồn, tổ hợp của mọi nhóm mình xem được nguồn. Thẻ dung lượng theo loại. |
| Chi tiết việc | `#viec/<mã>` | Thông báo trạng thái, nội dung, nguồn và đoạn trích, báo cáo tiến độ, đăng kí, khung Thông tin công việc, lịch sử. |
| Chi tiết nguồn | `#nguon/<mã>` | Nội dung tóm tắt, tệp gốc, việc gắn nguồn, khung thông tin, chia sẻ, lịch sử. |
| Chi tiết tổ hợp | `#tohop/<mã>` | Nguồn trong tổ hợp, tệp riêng, việc của tổ hợp. |
| Tôi | `#toi` | Hồ sơ: các trường thông tin, mỗi trường nhiều giá trị; nhóm nào đang dùng giá trị nào. |
| Cấu hình | `#cauhinh` | **Giao diện** (Theo máy / Sáng / Tối, mọi người) · **Thông báo** (`#cauhinh/thong-bao`, mỗi người tự chọn; [12](12-thong-bao.md)) · **Quản lí tài khoản** (`#cauhinh/tai-khoan`, chỉ Admin; [08](08-nhom-va-thanh-vien.md), mục Quản lí tài khoản) · **Sao lưu** (`#cauhinh/sao-luu`, chỉ Admin; [13](13-sao-luu.md)). |

## Thẻ trong trang nhóm

| Thẻ | Ai thấy | Nội dung |
|---|---|---|
| Phân công | Mọi thành viên | Khung Theo trạng thái và Tag công việc (bấm để lọc), danh sách việc theo nhóm trạng thái, tìm / lọc / sắp xếp; nút **Danh sách / Lịch** đổi cách xem. |
| Tin tức | Mọi thành viên (trừ nhóm cá nhân) | Tin của nhóm, tệp hiện ngay trên tin, thả cảm xúc; viết tin cần Đăng tin ([11](11-tin-tuc.md)). |
| Thành viên | Xem thành viên, hoặc mời / duyệt được | Danh sách thành viên, Chờ xử lí, Công việc theo thành viên, Xuất Excel. |
| Kho nguồn | Xem nguồn / Thêm, sửa nguồn / Chia sẻ nguồn | Nguồn và tổ hợp của nhóm, kể cả nhóm khác chia sẻ cho; thẻ Dung lượng nguồn, khung Tag nguồn (bấm để lọc). |
| Thiết lập | Mọi thành viên (chỉ xem nếu thiếu quyền Sửa thiết lập) | Vai trò và quyền; thông tin thành viên phải cung cấp. |

## Danh sách việc (to-do)

Việc chia theo nhóm, mỗi nhóm thu / mở được:

| Phần | Nhóm |
|---|---|
| Trạng thái việc | Cần thực hiện · Quá hạn · Đang mở đăng kí · Chờ duyệt · Hoàn thành |
| Riêng bạn | Cần giao lại (ai thấy việc cũng thấy; chỉ người duyệt giao lại) · Đã đăng kí · Đã đọc · Xong phần mình |

Tên nhóm ghi số việc của nhóm (máy chủ đếm). Mở nhóm thì tải 20 việc đầu, cuộn gần hết thì tải tiếp (phân trang ở máy chủ, [09](09-quy-uoc-giao-dien.md)).

Ô tích đầu dòng làm thao tác hợp với mình: người thực hiện **báo xong phần mình**; người theo dõi **xác nhận hoàn thành** khi mọi người đã xong; vừa là người làm cuối cùng vừa theo dõi thì **đánh dấu hoàn thành** luôn. Việc chưa tích được (Chờ duyệt, chưa tiếp nhận…) thì ô dẫn vào trang việc.
