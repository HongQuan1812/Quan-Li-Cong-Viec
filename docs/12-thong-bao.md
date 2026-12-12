# 12. Thông báo

Trang **Cấu hình › Thông báo** (`#cauhinh/thong-bao`). Lối vào: thẻ Thông báo ở trang Cấu hình, hoặc **Cài đặt thông báo ›** trong menu tài khoản.

Nhắc việc **ra ngoài app** qua thông báo trên thiết bị và lịch (Google Calendar, hoặc link iCal cho ứng dụng lịch khác). Trang này chỉ chọn những gì được nhắc thêm ra ngoài app; trong app vẫn xem được đủ. **Mỗi người tự chọn, chỉ áp dụng cho mình.** Đổi gì lưu ngay, không có nút Lưu.

```
Thông báo
Nhắc việc ra ngoài app qua thông báo trên thiết bị và lịch. Mỗi người tự chọn, chỉ áp dụng cho bạn.
┌ Thông báo trên thiết bị   [Chưa bật] ┐ ┌ Google Calendar        [Chưa kết nối] ┐
│ Nhận tin ngay khi có việc cần bạn…   │ │ Việc có hạn chót, khung thời gian…    │
│ [Bật thông báo]  Xem mẫu             │ │ [Kết nối Google Calendar]             │
│ ▸ Vẫn không được?                    │ │ ▸ Dùng Apple Calendar, Outlook?       │
│ ▸ Quá nhiều thông báo từ trang khác? │ └───────────────────────────────────────┘
└──────────────────────────────────────┘
Nhận tin gì, qua kênh nào          (bảng loại tin × kênh)
┌ Nhắc hạn chót ─────────────────────────┐ ┌ Không làm phiền ──────────────────────┐
│ Nhắc trước (1 ngày trước ×)(1 giờ trước ×) [+ Thêm lần nhắc] │ ☑ Giờ yên lặng  Từ 18:00 đến 07:30    │
│                                        │ │   ☐ Cả ngày thứ Bảy, Chủ nhật         │
│ Thử xem: việc có hạn chót [Thứ Sáu ▾] lúc [08:00] │   ☑ Tin "Đã quá hạn" vẫn gửi ngay     │
│  🔔 08:00 Thứ Năm  Nhắc "Sắp tới hạn chót" │ │ ☐ Gom tin                             │
│  🔔 07:00 Thứ Sáu  Nhắc "Sắp tới hạn chót" │ └───────────────────────────────────────┘
│     ☾ Thiết bị: đang giờ yên lặng, hiện lúc 07:30 Thứ Sáu
│  ⏱ 08:00 Thứ Sáu  Hạn chót: chưa xong thì báo "Đã quá hạn"
└────────────────────────────────────────┘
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

| Tình trạng (nhãn) | Khung hiện |
|---|---|
| **Chưa kết nối** | Nút **Kết nối Google Calendar**: cửa sổ Google (chọn tài khoản, Cho phép); tài khoản nào cũng được, không cần trùng email đăng nhập |
| **Đã kết nối** | **Tài khoản** (email) · **Ghi vào lịch** Công việc ("Lịch riêng, không lẫn vào lịch chính. Tắt hoặc đổi màu được trong Google Calendar.") · **Đã ghi** N sự kiện, "Cập nhật lúc …. Đổi việc thì lịch đổi theo trong vài phút." · nút **Mở Google Calendar**, **Ngắt kết nối** |
| **Mất quyền** | Như Đã kết nối, thêm dòng đỏ "Google đã thu hồi quyền ghi lịch hoặc quyền đã hết hạn. Ngắt kết nối rồi kết nối lại." Máy chủ ngừng ghi |

- **Ngắt kết nối**: hộp hỏi lại "Lịch Công việc cùng các sự kiện ứng dụng đã ghi sẽ bị xóa khỏi Google Calendar <email>. Lịch khác của bạn giữ nguyên." → xóa lịch Công việc, thu hồi quyền ở Google. Lưu ngay, không hoàn tác.
- Mỗi người **một** tài khoản Calendar; muốn đổi tài khoản thì ngắt kết nối rồi kết nối lại. Bảng Nhận tin gì: đầu cột Lịch ghi "chưa kết nối" khi chưa kết nối Google Calendar và chưa bật link iCal.

### Ghi lịch

Máy chủ giữ cho lịch Công việc đúng với việc: thiếu thì thêm, khác thì sửa, thừa thì xóa. Ghi ngay khi kết nối, khi đổi cấu hình thông báo, và **mỗi 2 phút** (đổi việc thì lịch đổi theo trong vài phút).

| Sự kiện | Việc | Ghi | Loại tin (cột Lịch) |
|---|---|---|---|
| **<Tên việc>** | Việc Đã giao, Đang làm có khung thời gian mà mình làm (chưa báo xong) hoặc theo dõi; buổi mình đã đăng kí (việc đang mở đăng kí) | Đúng giờ bắt đầu, kết thúc; Cả ngày: sự kiện cả ngày; lặp lại: sự kiện lặp của Google (lặp tuần, tháng, năm như ô Lặp lại) | Việc có khung thời gian, buổi đã đăng kí |
| **Hạn chót: <tên việc>** | Việc Đã giao, Đang làm có hạn chót mà mình làm (chưa báo xong) hoặc theo dõi | Bắt đầu đúng hạn chót, dài 30 phút; hạn chót Cả ngày: sự kiện cả ngày | Sắp tới hạn chót |
| **Hạn đăng kí: <tên việc>** | Việc đang mở đăng kí trong nhóm mình, mình chưa đăng kí, chưa tới hạn đăng kí. Các buổi cùng đầu việc, cùng hạn đăng kí gộp một sự kiện "Hạn đăng kí: <đầu việc> (N buổi)" | Bắt đầu đúng hạn đăng kí, dài 30 phút | Hạn đăng kí sắp đóng |

- Mọi sự kiện nhắc theo **Nhắc trước** (khung Nhắc hạn chót), tính từ giờ bắt đầu; sự kiện cả ngày: Google tính từ 00:00 của ngày đó.
- Mô tả sự kiện: nhóm ("Nhóm <tên>" / "Việc cá nhân") và đường dẫn mở việc trong app.
- Bỏ tích loại tin ở cột Lịch: xóa các sự kiện loại đó. Việc hoàn thành, bị xóa, đổi người, mình rời nhóm, đã đăng kí (hạn đăng kí), đã qua hạn đăng kí: xóa sự kiện.
- Người dùng tự xóa lịch Công việc trong Google Calendar: lần ghi sau tạo lại lịch, ghi lại từ đầu. Tự xóa một sự kiện: lần ghi sau (khi việc đổi) thêm lại.

## Kênh Link iCal

Cho người dùng ứng dụng lịch khác (Apple Calendar, Outlook…): **đăng kí theo dõi** (subscribe) lịch Công việc bằng link riêng, không cần tài khoản Google. Không liên quan tới kết nối Google Calendar: dùng một trong hai, hoặc cả hai.

Nằm ở cuối khung Google Calendar, là mục thu gọn **Dùng Apple Calendar, Outlook?** (như Vẫn không được? của khung thiết bị; đang bật thì tiêu đề có nhãn "Đang bật link iCal"). Mở ra: "Ứng dụng lịch nào cũng đăng kí theo dõi được lịch Công việc bằng link iCal riêng của bạn, không cần tài khoản Google. Đổi việc thì lịch tự cập nhật mỗi lần ứng dụng lịch tải lại (thường 15 phút tới vài giờ, tùy ứng dụng)." rồi:

| Tình trạng | Hiện |
|---|---|
| **Chưa bật** | nút **Tạo link iCal** |
| **Đang bật** | **Link**: một dòng (dài thì cắt bằng …), bên phải hai nút biểu tượng **Sao chép link**, **Tạo link mới** (mũi tên xoay vòng) · **Ứng dụng lịch tải**: "Lần cuối lúc …" / "Chưa ứng dụng lịch nào tải." · dòng nhắc "Ai có link cũng xem được lịch việc của bạn. Lộ link thì bấm Tạo link mới." · nút **Đăng kí theo dõi** (mở link `webcal://`: Apple Calendar, Outlook trên máy hỏi thêm lịch), **Tắt link** |

- **Link**: `<địa chỉ app>/api/calendar/feed/<mã>.ics`, mã ngẫu nhiên; mỗi người một link. Tải link không cần đăng nhập; mã sai, link đã đổi hoặc đã tắt: 404.
- **Tạo link mới**: hộp hỏi lại "Link cũ ngừng dùng được. Ứng dụng lịch đang theo dõi link cũ phải đăng kí lại bằng link mới." **Tắt link**: hộp hỏi lại "Ứng dụng lịch đang theo dõi link này sẽ không cập nhật được nữa." Lưu ngay, không hoàn tác.
- **Nội dung** tính lúc tải, không lưu: đúng các sự kiện của mục Ghi lịch (theo cột Lịch của bảng Nhận tin gì), giờ Việt Nam, lặp lại thành sự kiện lặp; **Nhắc trước** thành báo thức của sự kiện. Ứng dụng lịch có thể bỏ báo thức của lịch đăng kí theo dõi (Apple Calendar: tắt "Xóa cảnh báo" của lịch đó).
- Link gợi ý ứng dụng lịch tải lại mỗi 15 phút; ứng dụng tự quyết (Google Calendar thêm "Từ URL" thì tải rất thưa, nên dùng kết nối Google Calendar).
- Xóa tài khoản thì xóa link.

## Nhận tin gì, qua kênh nào

Bảng loại tin × kênh, mỗi ô một ô tích. Dòng giới thiệu: "Tích để nhận loại tin qua kênh đó; bỏ tích thì chỉ xem trong app. Ô "—": loại tin không gửi qua kênh này." Cột **Lịch** dùng chung cho Google Calendar và link iCal, chỉ gồm lịch của công việc (hạn chót, khung thời gian, buổi đã đăng kí, hạn đăng kí); loại tin khác thì ô Lịch ghi "—" (di chuột: "Loại tin này không ghi lên lịch"). Kênh chưa kết nối / chưa bật thì đầu cột ghi nhỏ "chưa kết nối" / "chưa bật".

| Loại tin | Khi nào | Ghi lên lịch | Mặc định Lịch · Thiết bị |
|---|---|---|---|
| Được giao việc | Có người giao việc cho bạn, hoặc thêm bạn làm người theo dõi | | — · ✓ |
| Có việc chờ bạn duyệt | Thành viên thêm việc, AI đề xuất việc trong nhóm bạn có quyền duyệt | | — · ✓ |
| Việc bị đổi người hoặc trả lại | Bạn không còn làm việc đó, hoặc việc được giao lại | | — · ✓ |
| Người thực hiện báo xong | Việc bạn theo dõi: có người báo xong phần việc, chờ bạn xác nhận | | — · ✓ |
| Sắp tới hạn chót | Việc bạn làm hoặc theo dõi sắp tới hạn | ✓ | ✓ · ✓ |
| Đã quá hạn | Việc bạn làm hoặc theo dõi đã quá hạn mà chưa xong | | — · ✓ |
| Việc có khung thời gian, buổi đã đăng kí | Ghi lên lịch đúng giờ bắt đầu, kết thúc | ✓ | ✓ · ✓ |
| Hạn đăng kí sắp đóng | Việc tự đăng kí bạn chưa đăng kí | ✓ | ✓ · ✓ |
| Tin mới trong nhóm | Bài đăng mới ở Tin tức của các nhóm bạn ở | | — · ✓ |
| Lời mời và yêu cầu nhóm | Bạn được mời vào nhóm; có người xin vào, xin rời nhóm bạn có quyền duyệt; yêu cầu vào nhóm của bạn được duyệt hoặc bị từ chối | | — · ✓ |
| Thay đổi trong nhóm | Tài khoản trong nhóm bị xóa, nhóm bầu chủ nhóm, người rời nhóm làm tệp Drive thành Mất tệp | | — · ✓ |

## Nhắc hạn chót

Khác bản mẫu: bản mẫu chỉ có ô chọn Nhắc trước (15 phút / 1 giờ / 1 ngày / 1 ngày và 1 giờ) trong khung Google Calendar đã kết nối. Bản thật tách thành khung riêng, dùng chung cho cả hai kênh, tự đặt các lần nhắc, có ô Thử xem; hạn đăng kí cũng nhắc theo Nhắc trước (không còn mốc 07:00).

| Mục | Luật | Mặc định |
|---|---|---|
| **Nhắc trước** | Các lần nhắc trước hạn chót của việc mình làm hoặc theo dõi (Sắp tới hạn chót), và trước hạn đăng kí của việc mình chưa đăng kí (Hạn đăng kí sắp đóng). Mỗi lần một thẻ, bấm × để bỏ (còn một lần thì không bỏ được); bấm **+ Thêm lần nhắc** (cuối hàng thẻ) mới hiện khung: Nhắc [số] [ngày / giờ / phút ▾] trước · **Thêm** · **Hủy** (Esc cũng hủy); thêm xong khung đóng lại. **1–3 lần**, mỗi lần từ **5 phút tới 7 ngày** trước, không trùng ("Chọn từ 5 phút tới 7 ngày trước." / "Đã có lần nhắc này."). Chỉ nhắc qua kênh đã tích ở bảng Nhận tin gì (thông báo trên thiết bị, sự kiện trên lịch) | 1 ngày trước, 1 giờ trước |
| **Thử xem** | Chọn thứ, giờ của một hạn chót thử (mặc định thứ Sáu 08:00) → hiện từng lần nhắc rồi hạn chót ("chưa xong thì báo Đã quá hạn"), theo thông báo trên thiết bị. Lần nào rơi vào giờ yên lặng thì ghi thêm "Thiết bị: đang giờ yên lặng, hiện lúc …" theo khung Không làm phiền đang đặt; loại tin đã tắt trên thiết bị (Sắp tới hạn chót, Đã quá hạn) thì ghi "Đã tắt trên thiết bị". Dòng cuối: "Máy chủ kiểm mỗi 10 phút nên tin có thể tới chậm vài phút." | |

## Không làm phiền

| Mục | Luật | Mặc định |
|---|---|---|
| **Giờ yên lặng** | Trong khoảng này không đẩy thông báo lên thiết bị; hết giờ, các tin đang chờ hiện chung một thông báo (bật hay tắt Gom tin cũng vậy). Không áp dụng cho lịch (ứng dụng lịch nhắc đúng giờ của sự kiện). Chọn Từ, Đến, **Cả ngày thứ Bảy, Chủ nhật** và **Tin "Đã quá hạn" vẫn gửi ngay** (khác bản mẫu: bản mẫu luôn gửi tin quá hạn) | Bật, 18:00–07:30, không tính cả ngày cuối tuần, tin quá hạn vẫn gửi ngay |
| **Gom tin** | Nhiều tin tới liền nhau thì gộp thành một thông báo, VD "3 việc mới được giao cho bạn". Mỗi 10 phút nhiều nhất một thông báo. Tắt: mỗi tin một thông báo. Chỉ áp dụng cho thông báo trên thiết bị | Tắt |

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
| Mời vào nhóm | Người được mời | Lời mời và yêu cầu nhóm | "Bạn được mời vào nhóm" · tên nhóm · người mời |
| Xin vào nhóm phải chờ duyệt (tham gia nhóm công khai, nhận lời mời mà người mời không duyệt được) | Người có quyền Duyệt thành viên hoặc Quản lí nhóm | Lời mời và yêu cầu nhóm | "Có người xin vào nhóm" · tên nhóm · người xin |
| Xin rời nhóm (nhóm bật duyệt khi ra) | Như trên, trừ người xin | Lời mời và yêu cầu nhóm | "Có người xin rời nhóm" · tên nhóm · người xin |
| Duyệt yêu cầu vào | Người xin | Lời mời và yêu cầu nhóm | "Bạn đã vào nhóm" · tên nhóm · người duyệt |
| Từ chối yêu cầu vào | Người xin | Lời mời và yêu cầu nhóm | "Yêu cầu vào nhóm bị từ chối" · tên nhóm · người từ chối |
| Xóa tài khoản ([08](08-nhom-va-thanh-vien.md)) | Mọi thành viên còn lại của từng nhóm bị ảnh hưởng | Thay đổi trong nhóm | "Tài khoản <Tên> đã bị xóa" · tên nhóm · các dòng có xảy ra: đang bầu chủ nhóm (giờ hết hạn), chủ nhóm tạm giữ quyền quản lí, N việc về Chờ duyệt, N tệp Drive thành Mất tệp, N nguồn / tổ hợp chuyển sang thuộc nhóm, bỏ N nguồn / tổ hợp / tin được chia sẻ cho nhóm |
| Rời nhóm, bị bỏ, có tệp Drive thành Mất tệp | Thành viên còn lại | Thay đổi trong nhóm | "<Tên> đã rời nhóm" · tên nhóm · "N tệp Drive thành Mất tệp" |
| Chốt bầu chủ nhóm | Mọi thành viên | Thay đổi trong nhóm | "<Tên> là chủ nhóm mới" · tên nhóm |

Bấm thông báo mở trang việc (tin mới: Tin của tôi; được mời, bị từ chối: Nhóm của tôi; xin vào, xin rời: thẻ Thành viên của nhóm, khung Chờ xử lí; đã vào nhóm, thay đổi trong nhóm: trang nhóm). Lời mời, yêu cầu đã được xử lí (nhận lời, hủy, duyệt, từ chối) hoặc người nhận không còn quyền duyệt thì tin đang chờ gửi bị bỏ. Sắp tới hạn, Đã quá hạn, Hạn đăng kí sắp đóng: mục Nhắc định kì dưới.

### Nhắc định kì

Máy chủ tự kiểm **mỗi 10 phút** (như thư nhắc hạn của Cổng xử lí đơn). Ban đêm có giờ yên lặng của từng người giữ tin lại.

| Nhắc | Việc | Ai nhận | Lúc nhắc | Thông báo |
|---|---|---|---|---|
| Sắp tới hạn chót | Đã giao, Đang làm, có hạn chót | Người thực hiện chưa báo xong, người theo dõi | Theo **Nhắc trước** của từng người (mặc định 1 ngày trước và 1 giờ trước: nhắc 2 lần) | "Việc sắp tới hạn chót" · tên việc · hạn |
| Đã quá hạn | như trên | như trên | Qua hạn chót mà chưa hoàn thành, một lần | "Việc đã quá hạn" · tên việc · hạn |
| Hạn đăng kí sắp đóng | Đang mở đăng kí | Thành viên nhóm chưa đăng kí (đã bấm Đã đọc vẫn nhận) | Theo **Nhắc trước** của từng người, trước hạn đăng kí | "Sắp đóng đăng kí" · tên việc · lúc đóng |

- **Mỗi lần nhắc chỉ một lần**: đã nhắc tới đâu ghi trên việc, restart máy chủ không nhắc trùng. Đổi hạn chót / hạn đăng kí thì nhắc lại theo hạn mới.
- Thêm việc khi đã qua lúc nhắc (vd hạn chót chiều mai, chọn 1 ngày trước) thì lần kiểm kế tiếp nhắc luôn.
- Tin nhắc đi qua cùng đường với tin theo sự việc: kiểm lại người nhận còn thấy việc, còn bật loại tin, giờ yên lặng, gom tin.

**Lúc gửi** máy chủ kiểm lại: người nhận còn thấy việc / tin (tin "Bạn không còn làm việc này": còn ở nhóm) và còn bật loại tin; không thì bỏ tin.

- **Giờ yên lặng**: tin chờ (tin quá hạn: gửi ngay nếu chọn "vẫn gửi ngay"); hết giờ thì các tin đang chờ gộp thành **một** thông báo.
- **Gom tin**: đã gửi một thông báo thì các tin tới trong 10 phút sau chờ, hết 10 phút gửi chung một thông báo ("3 việc mới được giao cho bạn"; khác loại: "N thông báo mới"), kể tên tối đa 3 việc / tin. Tắt Gom tin: tin gửi ngay từng cái.
- Máy chủ kiểm tin đang chờ mỗi phút. Tin đã gửi / đã bỏ xóa sau 30 ngày.

## Bản mẫu và bản thật

| Bản mẫu | Bản thật |
|---|---|
| Chưa có máy chủ nên chưa gửi tin thật | Máy chủ gửi khi có sự việc, theo cấu hình của từng người |
| Quyền thông báo, **Gửi thử** chạy thật trên trình duyệt đang dùng | Thông báo đẩy (Web Push, service worker) tới mọi thiết bị đã bật, cả khi đóng tab |
| Kết nối Google Calendar là giả, chưa ghi vào lịch | OAuth Google (quyền `calendar.app.created`: chỉ tạo lịch riêng và ghi trên lịch đó, không đọc lịch khác), tạo lịch **Công việc** riêng, ghi / sửa / xóa sự kiện theo việc; token giữ ở máy chủ, mã hóa như Drive ([10](10-ban-mau-va-ban-that.md), mục Bảo mật). Bản giả `dev-google-calendar`: kết nối bằng gõ email, không ghi lên Google |
| Chưa có link iCal | Link iCal đăng kí theo dõi cho Apple Calendar, Outlook… (mục Kênh Link iCal) |
| Cấu hình lưu trong dữ liệu app (`db.notify`, [02](02-mo-hinh-du-lieu.md)); Khôi phục dữ liệu mẫu thì về mặc định | Lưu theo người dùng ở database |

**Quyền**: không thêm quyền. Mỗi người chỉ cấu hình cho mình; tin chỉ gửi về việc, nhóm mà người đó thấy được.
