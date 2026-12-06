# Quản lý công việc

Ứng dụng giao việc và theo dõi việc trong các nhóm (vd Phòng Đào tạo). Mỗi việc truy được về **nguồn** đã sinh ra nó: kết luận, biên bản, ghi âm cuộc họp, văn bản. Nhờ vậy luôn trả lời được câu hỏi "việc này từ đâu ra?".

Hiện có **bản mẫu chạy trong trình duyệt** (artifact): https://claude.ai/artifact/VSFawsvx6HBMzvhyNjczYf

Thư mục này mô tả bản mẫu đó, để làm bản thật. Mô tả theo **đúng những gì bản mẫu đang làm** (ngày 06/12/2026).

## Đọc theo thứ tự

| # | Tệp | Nội dung |
|---|---|---|
| 1 | [docs/01-tong-quan.md](docs/01-tong-quan.md) | Khái niệm, các trang, ai làm gì |
| 2 | [docs/02-mo-hinh-du-lieu.md](docs/02-mo-hinh-du-lieu.md) | Các đối tượng và trường dữ liệu, gợi ý bảng cho database |
| 3 | [docs/03-quyen.md](docs/03-quyen.md) | Admin, chủ nhóm, vai trò, 14 quyền; ai thấy việc nào |
| 4 | [docs/04-cong-viec.md](docs/04-cong-viec.md) | Vòng đời việc, thêm / duyệt / giao / tiếp nhận / hoàn thành, giao lại, việc lặp |
| 5 | [docs/05-dang-ki-ca-va-lich.md](docs/05-dang-ki-ca-va-lich.md) | Việc cho thành viên tự đăng kí, Chốt người, Lịch |
| 6 | [docs/06-nguon.md](docs/06-nguon.md) | Nguồn, tổ hợp, chia sẻ, đoạn trích, transcript, xóa |
| 7 | [docs/07-ai.md](docs/07-ai.md) | AI tóm tắt, AI tạo transcript, AI trích việc (2 cách) |
| 8 | [docs/08-nhom-va-thanh-vien.md](docs/08-nhom-va-thanh-vien.md) | Nhóm, vào / ra nhóm, vai trò, thông tin thành viên, hồ sơ Tôi, xuất Excel |
| 9 | [docs/09-quy-uoc-giao-dien.md](docs/09-quy-uoc-giao-dien.md) | Hoàn tác 10 giây, ẩn / khóa nút, chữ trên giao diện, thông báo AI |
| 10 | [docs/10-ban-mau-va-ban-that.md](docs/10-ban-mau-va-ban-that.md) | Phần nào chỉ có ở bản mẫu, bản thật thay bằng gì; máy chủ phải kiểm lại gì |
| 11 | [docs/11-tin-tuc.md](docs/11-tin-tuc.md) | Thẻ Tin tức: viết tin, tệp hiện ngay trên tin, thả cảm xúc |
| 12 | [docs/12-thong-bao.md](docs/12-thong-bao.md) | Cài đặt thông báo: thiết bị, Google Calendar, loại tin × kênh, giờ yên lặng |

## Nguyên tắc chung

- **Máy chủ là nơi quyết định.** Giao diện ẩn / khóa nút theo quyền, nhưng mọi quyền, mọi bước chuyển trạng thái phải kiểm lại ở API (như Cổng xử lí đơn).
- **Việc không xem được thì coi như không có**: không hiện, không đếm, không báo tên.
- **Nhóm tự quyết** việc trong nhóm (vai trò, quyền). Admin của ứng dụng chỉ quản lí người dùng.
- **Mọi thao tác thay đổi dữ liệu chờ 10 giây** rồi mới có hiệu lực, bấm Hoàn tác được.

## Bản mẫu

- HTML + CSS + JavaScript thường, không build, dữ liệu ở `localStorage`.
- Cấu trúc mã: `README.md` trong artifact (thư mục `js/domain/` là luật nghiệp vụ, không vẽ giao diện).
- Code luật nghiệp vụ chính: `js/domain/permissions.js`, `task-status.js`, `tasks.js`, `sources.js`, `signup.js`, `member-info.js`, `membership.js`, `news.js`.
