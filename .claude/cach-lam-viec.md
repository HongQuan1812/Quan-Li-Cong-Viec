# Cách làm việc với người dùng

Rút ra từ những lần người dùng nhắc. Áp dụng cho mọi phiên, mọi máy.

## Trả lời

- **Luôn trả lời tiếng Việt có dấu**, kể cả ngay sau khi tóm tắt (compact) hội thoại. Từng có lần trả lời tiếng Anh sau compact, người dùng rất bực.
- **Ngắn gọn, khẳng định.** Câu hỏi đơn giản thì vài câu, không bảng dài, không kể mọi trường hợp. Nói thẳng kết quả, không rào đón; muốn chắc thì tự chạy thử trước rồi mới nói.
- **Mỗi ý một mục riêng.** Đang nói việc A thì không chen việc B (làm ngoài lề) vào giữa; phần ngoài lề để mục riêng. Từng chen "thêm PageHead dùng chung" vào câu về nút Tóm tắt, người dùng tưởng PageHead thuộc khung Tóm tắt.
- **Hỏi không phải bảo sửa.** Người dùng hỏi thì kiểm tra rồi trả lời, muốn sửa thì đề xuất và chờ đồng ý. Không bao giờ tự sửa chỗ ngoài việc đang làm (từng tự sửa giao diện 4 trang khác khi chỉ được hỏi).

## Quyết định

- **Việc đã đồng ý thì tự quyết chi tiết**, nói ngắn đã chọn gì, không hỏi lại. Chỉ hỏi khi đổi phạm vi, khó đảo ngược, hoặc là nghiệp vụ phải hỏi người khác.
- **Không tự commit, merge, push** khi chưa được cho phép rõ ràng. Đồng ý làm việc không có nghĩa là đồng ý commit. Sửa xong, chạy test thì để nguyên thay đổi, báo kết quả. Cũng **không nhắc, không đề xuất push / merge / tạo Pull Request** ở cuối báo cáo; người dùng tự bảo khi cần.
- **Làm đúng mô tả, không bày cơ chế.** Sửa bố cục thì làm thẳng theo lời người dùng, không tự thêm cơ chế phức tạp (vd hệ số co giãn, đo chiều cao bằng JS); chưa rõ thì hỏi.

## Code

- **Cùng một pattern, không ngoại lệ.** Người dùng chỉ ra lỗi ở một chỗ thì coi là ví dụ: tìm mọi chỗ cùng loại trong app, sửa hết trong cùng lần, báo lại danh sách. Đổi quy tắc thì sửa mọi dữ liệu, mẫu, test theo quy tắc mới, không thêm ngoại lệ giữ cái cũ.
- **Xem kéo theo thì hỏi.** Một thứ nhắc tới / chứa thứ khác (tin gắn việc, việc gắn nguồn, tổ hợp chứa nguồn…): người xem được thứ chứa có xem được thứ bên trong không thì **hỏi người dùng từng trường hợp**, không tự áp một luật chung. Đang có: tổ hợp cho xem mọi nguồn bên trong; trang việc hiện tên nguồn của việc cho ai xem được việc.
- **Không lặp code.** Phải sửa nhiều chỗ cùng kiểu là dấu hiệu code lặp: gom thành hàm / component dùng chung rồi mọi chỗ gọi nó. Mỗi tệp một module, một chức năng. Áp dụng cả cho artifact.

## Giao diện

- **Thẻ ngay hàng thẳng lối.** Thẻ cùng loại xếp cạnh nhau thì tiêu đề thẳng tiêu đề, mô tả thẳng mô tả dù có thẻ xuống dòng: mỗi thẻ `grid-row:span N; grid-template-rows:subgrid` trong lưới cha. Chỉ cho thẻ cao bằng nhau là chưa đủ.
- **Mỗi kiểu biểu đồ một loại số liệu**, không dùng lại cùng kiểu cho thứ khác (vd app Quản lý công việc: tròn = theo trạng thái, thanh ngang vàng = số việc theo thành viên, thanh chia đoạn = dung lượng nguồn, cột đứng = theo nhóm). Buộc phải trùng thì hỏi trước.
- **Artifact mô phỏng giống app thật**: đọc `tokens.css` và CSS trang gần nhất, dùng đúng màu, font Be Vietnam Pro, bo góc, khoảng cách; không chế giao diện mới.

## Máy

- Người dùng chạy Docker Desktop trên **Windows** (không WSL) để máy khác trong LAN vào được. Build trên Windows mà `apt-get` lỗi "Connection failed" là do mạng chặn header `Cache-Control: max-age=0`: Dockerfile đặt `Acquire::http::Max-Age "86400"` trước `apt-get update`; đừng nghi code.
- Docker trên Windows không báo tệp đổi cho container: sửa code xong thì restart container api / web (restart api là seed lại).

## Riêng Quản lý công việc

- **Theo bản mẫu artifact** (đọc bằng Artifact read, vd `js/pages/<trang>.js`): vị trí nút, chữ, bố cục lấy từ bản mẫu; cơ chế đã chọn của Cổng ghi ở `component-khac-co-che.md`.
- **Làm theo bản mẫu; chỗ nào muốn khác thì người dùng tự báo.** Kể cả component: bản mẫu tự vẽ (vd ô chọn `groupSelect`) thì không thay bằng `<select>` của trình duyệt cho nhanh.
- **Mọi giao diện phải chạy tốt trên điện thoại** như bản mẫu. Làm xong một màn hình (trang, khung, hộp thoại) thì tự kiểm ở khổ điện thoại (vd 390px): không tràn ngang, đầu khung / nút xuống hàng như bản mẫu; so với bản mẫu chạy ở cùng khổ. Từng làm xong 3a–3d mà bỏ qua điện thoại, trang nhóm tràn ngang ~566px.
  **Chỉ kiểm khi giao diện đổi** (bố cục, màn hình, hộp thoại mới hoặc sửa dáng). Sửa chức năng mà giao diện không đổi (thêm API, sửa luật, thêm một nút vào chỗ có sẵn) thì kiểm chức năng chạy đúng một lần là đủ, không chụp từng khổ (người dùng nhắc khi thêm nút Khôi phục dữ liệu mẫu).
- Mọi trang chính có **đầu trang** `PageHead` (tên trang lớn, dòng giới thiệu, nút bên phải), như `pageHead` của bản mẫu.
