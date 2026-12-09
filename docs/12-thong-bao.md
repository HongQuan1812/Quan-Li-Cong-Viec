# 12. Thông báo

Trang **Cấu hình › Thông báo** (`#cauhinh/thong-bao`). Lối vào: thẻ Thông báo ở trang Cấu hình, hoặc **Cài đặt thông báo ›** trong menu tài khoản.

Nhắc việc **ra ngoài app** qua hai kênh. Mọi tin vẫn luôn có trong app; trang này chỉ chọn tin nào được nhắc thêm ra ngoài. **Mỗi người tự chọn, chỉ áp dụng cho mình.** Đổi gì lưu ngay, không có nút Lưu.

```
Thông báo
Nhắc việc ra ngoài app qua hai kênh. Mỗi người tự chọn, chỉ áp dụng cho bạn.
┌ Thông báo trên thiết bị   [Chưa bật] ┐ ┌ Google Calendar        [Chưa kết nối] ┐
│ Nhận tin ngay khi có việc cần bạn…   │ │ Việc có hạn chót, khung thời gian…    │
│ [Bật thông báo]  Xem mẫu             │ │ [Kết nối Google Calendar]             │
│ ▸ Vẫn không được?                    │ └───────────────────────────────────────┘
│ ▸ Quá nhiều thông báo từ trang khác? │
└──────────────────────────────────────┘
Nhận tin gì, qua kênh nào          (bảng loại tin × kênh)
Không làm phiền                    (giờ yên lặng, gom tin)
```

## Kênh Thông báo trên thiết bị

Hiện ở góc màn hình máy tính, màn hình khóa điện thoại, kể cả khi đã đóng tab.

| Tình trạng (nhãn) | Khung hiện |
|---|---|
| **Chưa bật** | Nút **Bật thông báo** (trình duyệt hỏi quyền) · **Xem mẫu** |
| **Đang bật** | "Máy này đang nhận thông báo… Điện thoại cần bật riêng." · nút **Gửi thử** (gửi một thông báo thật; trình duyệt không cho thì hiện bản xem trước trong trang) |
| **Đang chặn** | Các bước mở lại theo trình duyệt đang dùng (Chrome / Edge, Firefox, Safari) · nút **Tôi đã mở xong** (kiểm lại) · Xem mẫu |
| iPhone chưa thêm vào màn hình chính | Ba bước: mở bằng Safari → Chia sẻ → Thêm vào MH chính → mở app từ màn hình chính |
| Trình duyệt không hỗ trợ | "Dùng Chrome, Edge, Firefox hoặc Safari bản mới." |

Hai mục thu gọn (chỉ mở một mục một lúc):

- **Vẫn không được?**: thiết bị có thể đang tắt thông báo của trình duyệt; đường dẫn bật lại cho Mac, Windows, Android, iPhone (máy đang dùng xếp đầu, ghi "máy này").
- **Quá nhiều thông báo từ trang khác?**: tắt thông báo của trang web khác trong trình duyệt (địa chỉ trang cài đặt có nút Sao chép) và của ứng dụng khác trên thiết bị.

**Xem mẫu**: thông báo mẫu ngay trong trang, trông như thông báo của hệ điều hành ("Bạn được giao việc mới · Rà soát danh sách sinh viên dự thi · hạn 10/12 17:00").

## Kênh Google Calendar

Việc có hạn chót, khung thời gian, buổi đã đăng kí được ghi thành sự kiện trong Google Calendar; app Calendar trên điện thoại nhắc đúng giờ.

| Tình trạng | Khung hiện |
|---|---|
| **Chưa kết nối** | Nút **Kết nối Google Calendar** |
| **Đã kết nối** | Tài khoản · Ghi vào lịch **Công việc** (lịch riêng, tắt hoặc đổi màu được trong Google Calendar, không lẫn vào lịch chính) · **Nhắc trước**: 15 phút / 1 giờ / 1 ngày / 1 ngày và 1 giờ (mặc định) · nút **Ngắt kết nối** |

## Nhận tin gì, qua kênh nào

Bảng loại tin × kênh, mỗi ô một ô tích. Chỉ tin **có mốc giờ** mới ghi lên Google Calendar được (tin không có mốc giờ ghi "—"). Kênh chưa kết nối / chưa bật thì đầu cột ghi nhỏ "chưa kết nối" / "chưa bật".

| Loại tin | Khi nào | Có mốc giờ | Mặc định Calendar · Thiết bị |
|---|---|---|---|
| Được giao việc | Có người giao việc cho bạn, hoặc thêm bạn làm người theo dõi | | — · ✓ |
| Có việc chờ bạn duyệt | Thành viên thêm việc, AI đề xuất việc trong nhóm bạn có quyền duyệt | | — · ✓ |
| Việc bị đổi người hoặc trả lại | Bạn không còn làm việc đó, hoặc việc được giao lại | | — · ✓ |
| Người thực hiện báo xong | Việc bạn theo dõi: có người báo xong phần việc, chờ bạn xác nhận | | — · ✓ |
| Sắp tới hạn chót | Việc bạn làm hoặc theo dõi sắp tới hạn | ✓ | ✓ · ✓ |
| Đã quá hạn | Việc bạn làm hoặc theo dõi đã quá hạn mà chưa xong | | — · ✓ |
| Việc có khung thời gian, buổi đã đăng kí | Ghi lên lịch đúng giờ bắt đầu, kết thúc | ✓ | ✓ · ✗ |
| Hạn đăng kí sắp đóng | Việc tự đăng kí bạn chưa đăng kí | ✓ | ✗ · ✓ |
| Tin mới trong nhóm | Bài đăng mới ở Tin tức của các nhóm bạn ở | | — · ✗ |

## Không làm phiền

| Mục | Luật | Mặc định |
|---|---|---|
| **Giờ yên lặng** | Trong khoảng này không đẩy thông báo lên thiết bị; tin được gom lại gửi khi hết giờ. **Tin quá hạn vẫn gửi.** Chọn Từ, Đến và **Cả ngày thứ Bảy, Chủ nhật** | Bật, 18:00–07:30, cả cuối tuần |
| **Gom tin** | Nhiều tin trong 10 phút thì gửi một thông báo, VD "3 việc mới được giao cho bạn" | Bật |

## Gửi tin

Máy chủ ghi một tin chờ gửi cho mỗi người nhận khi có sự việc (bảng `Notification`, [02](02-mo-hinh-du-lieu.md)), rồi đẩy lên các thiết bị đã bật của người đó. **Không báo cho chính người làm thao tác.** Người nhận đã tắt loại tin trên thiết bị thì không ghi.

| Sự việc | Ai nhận | Loại tin | Thông báo |
|---|---|---|---|
| Thêm việc giao ngay, Duyệt và giao, Chốt người | Người thực hiện, người theo dõi | Được giao việc | "Bạn được giao việc mới" / "Bạn được giao theo dõi việc mới" · tên việc · hạn (mỗi buổi một việc: báo một lần, kèm số buổi) |
| Thêm việc mở đăng kí | Người theo dõi | Được giao việc | "Bạn được giao theo dõi việc mới" |
| Thành viên thêm việc (Chờ duyệt) | Người có quyền Duyệt và giao việc của nhóm | Có việc chờ bạn duyệt | "Có việc chờ bạn duyệt" · tên việc · người thêm |
| Đổi người (hộp Đổi người, Sửa việc kèm người) | Người mới | Được giao việc | như trên |
| | Người bị bỏ (còn ở nhóm) | Việc bị đổi người hoặc trả lại | "Bạn không còn làm việc này" · tên việc · người đổi |
| Người rời nhóm (tự rời, được duyệt rời, bị bỏ): việc về Chờ duyệt | Người có quyền Duyệt và giao việc | Có việc chờ bạn duyệt | "Có việc cần giao lại" · tên việc · người rời |
| | Người còn lại của việc | Việc bị đổi người hoặc trả lại | "Việc về Chờ duyệt để giao lại" |
| Báo xong phần việc | Người theo dõi | Người thực hiện báo xong | "<Tên> báo xong phần việc" · tên việc (người cuối: "chờ bạn xác nhận hoàn thành") |
| Đăng tin | Thành viên nhóm sở hữu, các nhóm được chia sẻ | Tin mới trong nhóm | "Tin mới ở <nhóm>" · người đăng: đầu nội dung |

Bấm thông báo mở trang việc (tin mới: Tin của tôi). Sắp tới hạn, Đã quá hạn, Hạn đăng kí sắp đóng: nhắc định kì (10d).

**Lúc gửi** máy chủ kiểm lại: người nhận còn thấy việc / tin (tin "Bạn không còn làm việc này": còn ở nhóm) và còn bật loại tin; không thì bỏ tin.

- **Giờ yên lặng**: tin chờ (trừ tin quá hạn); hết giờ thì các tin đang chờ gộp thành **một** thông báo.
- **Gom tin**: đã gửi một thông báo thì các tin tới trong 10 phút sau chờ, hết 10 phút gửi chung một thông báo ("3 việc mới được giao cho bạn"; khác loại: "N thông báo mới"), kể tên tối đa 3 việc / tin. Tắt Gom tin: tin gửi ngay từng cái.
- Máy chủ kiểm tin đang chờ mỗi phút. Tin đã gửi / đã bỏ xóa sau 30 ngày.

## Bản mẫu và bản thật

| Bản mẫu | Bản thật |
|---|---|
| Chưa có máy chủ nên chưa gửi tin thật | Máy chủ gửi khi có sự việc, theo cấu hình của từng người |
| Quyền thông báo, **Gửi thử** chạy thật trên trình duyệt đang dùng | Thông báo đẩy (Web Push, service worker) tới mọi thiết bị đã bật, cả khi đóng tab |
| Kết nối Google Calendar là giả, chưa ghi vào lịch | OAuth Google (quyền lịch), tạo lịch **Công việc** riêng, ghi / sửa / xóa sự kiện theo việc; token giữ ở máy chủ như Drive ([10](10-ban-mau-va-ban-that.md), mục Bảo mật) |
| Cấu hình lưu trong dữ liệu app (`db.notify`, [02](02-mo-hinh-du-lieu.md)); Khôi phục dữ liệu mẫu thì về mặc định | Lưu theo người dùng ở database |

**Quyền**: không thêm quyền. Mỗi người chỉ cấu hình cho mình; tin chỉ gửi về việc, nhóm mà người đó thấy được.
