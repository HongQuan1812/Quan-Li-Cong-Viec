# 11. Tin tức

Thẻ **Tin tức** trong trang nhóm (`#nhom/<mã>/tintuc`), đứng đầu (trước Phân công); mở nhóm vẫn vào Phân công. Nhóm cá nhân không có thẻ này. Bảng tin rộng tối đa 960 px (lấp cột trái khi khung Thông tin nhóm đang mở).

Giống bảng tin Facebook nhưng gọn hơn: viết tin, đính kèm tệp, thả cảm xúc, chia sẻ tin cho nhóm khác lúc đăng. **Không bình luận.**

```
Tin tức · Phân công · Lịch · Thành viên · Kho nguồn · Thiết lập
┌──────────────────────────────────────────────┐
│ [🔍 Tìm theo nội dung, người đăng…] [Lọc] [+ Đăng tin] │   Đăng tin: chỉ người có quyền
└──────────────────────────────────────────────┘
┌──────────────────────────────────────────────┐
│ (H) Trần Thị Hạnh                       ✎ 🗑 │
│     08:05 · 06/12/2026 · đã sửa              │
│ Nội dung tin… (dài quá 6 dòng: Xem thêm)     │
│ ┌──────────────────────────────────────────┐ │
│ │ DOCX Biên bản họp….docx   47 KB  ⤢  ⤓   │ │   thanh tên: Phóng to, Tải về
│ │ ░░ trang Word xem ngay, cuộn được ░░░░░░ │ │   khung cao cố định
│ └──────────────────────────────────────────┘ │
│ [👍 3] [❤ 1] [😆] [😮] [😡]                  │
└──────────────────────────────────────────────┘
```

## Quyền

| Việc | Ai |
|---|---|
| Đọc tin, thả cảm xúc | Mọi thành viên của nhóm sở hữu hoặc nhóm được chia sẻ, không cần quyền |
| Viết tin, sửa / xóa tin của mình | `postNews` (Đăng tin) ở nhóm sở hữu. Tin **Cá nhân**: ai cũng đăng được |
| Chia sẻ tin cho nhóm khác | `postNews` ở **từng nhóm được chia sẻ** |
| Xóa tin của người khác | `manageNews` (Quản lí tin). Không sửa được tin của người khác |
| Ghim tin vào nhóm, bỏ ghim | `manageNews` ở nhóm đang xem (nhóm sở hữu hoặc nhóm được chia sẻ) |
| Ghim riêng | Ai xem được tin cũng ghim được, không cần quyền |

- Không quyền thì **ẩn** nút Đăng tin, nút ✎ 🗑.
- Mất quyền Đăng tin: tin cũ của mình vẫn còn, nhưng không sửa / xóa được nữa (người có Quản lí tin vẫn xóa được).
- Sửa, xóa tin được chia sẻ theo quyền ở **nhóm sở hữu**; nhóm được chia sẻ đọc, thả cảm xúc.
- **Gỡ khỏi nhóm này**: ở thẻ Tin tức của nhóm nhận, tin do nhóm khác / cá nhân chia sẻ vào có nút gỡ (cạnh ✎ 🗑), cho người có `manageNews` ở **nhóm nhận**. Tin chỉ rời nhóm này, vẫn còn ở nhóm sở hữu và các nhóm khác. 10 giây hoàn tác, trong lúc chờ tin mờ, ghi "Đang chờ gỡ". Không có ở Tin của tôi.
- Người rời / bị bỏ khỏi nhóm: tin của họ vẫn giữ. Xóa nhóm thì xóa luôn tin của nhóm, và bỏ nhóm đó khỏi danh sách chia sẻ của tin nhóm khác.

## Viết tin

Hộp **Đăng tin** / **Sửa tin**, **giống nhau ở mọi chỗ** (thẻ Tin tức của nhóm, Tin của tôi). Hai ô đầu dùng chung với form Thêm nguồn ([06](06-nguon.md)):

```
Thuộc nhóm *  [ Phòng Đào tạo ▾ ]        ← Cá nhân · các nhóm mình được thêm / đăng
              Cá nhân: chỉ bạn và các nhóm được chia sẻ thấy.
Chia sẻ cho   ☐ Cộng tác viên            ← đổi Thuộc nhóm thì danh sách đổi theo (bỏ chính nhóm đó)
              ☐ CLB Pháp luật cộng đồng
```

| Ô | Luật |
|---|---|
| Thuộc nhóm | Bắt buộc. **Cá nhân** và các nhóm mình có quyền Đăng tin. Chọn sẵn theo chỗ đang đăng: thẻ Tin tức → nhóm đó; Tin của tôi → **Cá nhân** (như Nguồn của tôi). **Sửa tin: khóa**, không đổi được |
| Chia sẻ cho | Không bắt buộc. Các nhóm khác mình có quyền Đăng tin (trừ nhóm đã chọn ở Thuộc nhóm). Tin hiện thêm ở Tin tức của các nhóm này. Sửa tin đổi được; nhóm mình đã mất quyền Đăng tin thì không hiện trong ô và vẫn giữ chia sẻ |
| Nội dung | Chữ thường, giữ xuống dòng; đường dẫn `http(s)://` bấm được |
| Tệp đính kèm | Khung chọn tệp dùng chung (kéo thả / bấm chọn), nhiều tệp (tối đa 20); PDF, Word, Excel, ghi âm, video, ảnh như tệp gốc của nguồn. Sửa tin: bỏ được tệp cũ, thêm tệp mới vào cuối |
| Gắn việc, nguồn, tổ hợp | Không bắt buộc. Bản mẫu chưa có; bản thật thêm (mục Gắn việc, nguồn, tổ hợp) |
| Kiểm | Phải có nội dung **hoặc** ít nhất một tệp: "Viết nội dung hoặc chọn tệp." |

- Các ô gom thành khung như form việc ([04](04-cong-viec.md)): **Tin** (Thuộc nhóm, Chia sẻ cho, Nội dung) · **Gắn việc, nguồn, tổ hợp** · **Tệp đính kèm**.
- Nút **+ Đăng tin** ở thanh trên cùng, sau nút Lọc. Thẻ Tin tức: hiện khi có quyền Đăng tin ở nhóm đó. Tin của tôi: luôn hiện (đăng được ít nhất tin Cá nhân).

**Tin được chia sẻ, tin cá nhân hiện ở đâu:**

| Tin | Hiện ở | Dòng dưới tên người đăng |
|---|---|---|
| Của nhóm A, chia sẻ cho B | Tin tức của A và B; Tin của tôi của thành viên A, B | Ở A: "chia sẻ cho B" · Ở B: "Từ A · chia sẻ cho B" · Tin của tôi: "A · chia sẻ cho B" |
| Cá nhân, không chia sẻ | Chỉ Tin của tôi của người đăng | "Cá nhân" |
| Cá nhân, chia sẻ cho B | Tin của tôi của người đăng; Tin tức của B | Ở B: "Từ Cá nhân của <người đăng> · chia sẻ cho B" |

Chia sẻ từ hai nhóm trở lên ghi "chia sẻ cho N nhóm" (di chuột thấy đủ tên). Tên nhóm mình đang ở bấm được, mở thẻ Tin tức của nhóm đó.
- Lấy tệp **Từ máy** (tải lên máy chủ của nhóm) hoặc **Google Drive** (như form nguồn: kết nối tài khoản, Chọn tệp). Chọn trên Drive thì **thêm** vào danh sách, một tin trộn được cả hai.
- Tệp Drive theo đúng luật Drive của nguồn ([06](06-nguon.md)): người đăng ngắt kết nối / ngừng chia sẻ với nhóm → **Mất tệp**; sửa trên Drive → **Tệp đã sửa**; người đăng rời / bị bỏ khỏi nhóm → **Mất tệp** ở nhóm đó. Trang Tôi đếm cả tin ("2 nguồn, 3 tin · 1 nhóm").
- Đăng, sửa, xóa chờ **10 giây hoàn tác** ([09](09-quy-uoc-giao-dien.md)). Trong lúc chờ: tin mới hiện mờ ở đầu bảng tin, ghi "Đang chờ đăng"; tin đang xóa mờ đi, ghi "Đang chờ xóa".
- Sửa tin: ghi "đã sửa" sau giờ đăng (di chuột thấy giờ sửa).

## Gắn việc, nguồn, tổ hợp

Bản mẫu chưa có; bản thật thêm. Tin nhắc tới **việc**, **nguồn**, **tổ hợp đã có sẵn**; tệp tải lên ở Tệp đính kèm vẫn là **tệp riêng của tin**.

```
┌ Gắn việc, nguồn, tổ hợp ───────────────────────────────┐
│ [Công việc (1) | Nguồn (2) | Tổ hợp]                   │
│ [🔍 Tìm theo tên…]                                     │
│ ☑ Soạn kế hoạch tuyển sinh     Đang làm · Phòng Đào tạo│
│ ☐ Rà soát hồ sơ                Đã giao · Phòng Đào tạo │
│ [+ Thêm việc]                                          │
│ Đã gắn 1 việc, 2 nguồn.                                │
└────────────────────────────────────────────────────────┘
```

| Phần | Luật |
|---|---|
| Chọn được | Việc mình xem được ở mọi nhóm mình ở (như Công việc gắn nguồn này, docs 03), việc mới trước; nguồn, tổ hợp như Nguồn của tôi (nguồn: ngày ban hành mới trước; tổ hợp: mới thêm trước). Tìm theo tên; chọn nhiều, tối đa 20 việc, 20 nguồn, 20 tổ hợp |
| Thêm mới | Mỗi thẻ một nút: **+ Thêm việc** mở hộp Thêm việc mới (Thuộc nhóm chọn sẵn theo tin), việc **thêm ngay** như mọi chỗ khác rồi được tích sẵn · **+ Thêm nguồn**, **+ Tạo tổ hợp** mở hộp Thêm nguồn / Thêm tổ hợp (Thuộc nhóm chọn sẵn theo tin, đổi được), nguồn / tổ hợp mới hiện đầu danh sách, tích sẵn, nhãn Mới, **lưu cùng tin** khi hết 10 giây hoàn tác (Hoàn tác thì không lưu) |
| Sửa tin | Bỏ / thêm được. Việc, nguồn, tổ hợp đã gắn mà người sửa không còn xem được thì không hiện trong ô và vẫn giữ (như Chia sẻ cho) |
| Trên tin | Mỗi thứ một thẻ gọn, dưới nội dung, trên tệp: việc ghi tên, trạng thái, hạn chót, nhóm; nguồn ghi tên, loại, ngày ban hành, nhóm; tổ hợp ghi tên, số nguồn, số tệp riêng, nhóm. Bấm mở trang việc / nguồn / tổ hợp. Tin đang chờ đăng: thẻ chưa bấm được |
| Ai thấy thẻ | Tin **không cho thêm quyền xem**: mỗi người chỉ thấy thẻ của thứ mình vốn xem được (việc: docs 03; nguồn: như trang nguồn, kể cả thấy qua tổ hợp; tổ hợp: như trang tổ hợp); không xem được thì ẩn hẳn, không lộ tên. Vd tin chia sẻ cho A và B, gắn việc của A và việc của B: người ở A thấy việc của A, người ở B thấy việc của B |
| Xóa | Xóa việc, nguồn, tổ hợp thì tự rời khỏi tin; tin không chặn xóa |

## Tệp hiện ngay trên tin

| Loại | Cách hiện |
|---|---|
| Ảnh | Một ảnh: to, giữ tỉ lệ · Hai ảnh: hai cột · Ba ảnh trở lên: ảnh đầu trọn hàng, 2 ảnh dưới hai cột; quá 3 ảnh chỉ hiện 3, ảnh thứ ba phủ **+N** (số ảnh còn lại). Bấm để xem toàn màn hình |
| Video | Như ảnh, không có thanh tên. Tin chỉ có một video (không kèm ảnh, video khác): trình phát ngay trên tin, bấm mới phát, giữ tỉ lệ, góc trên phải có nút ⤢ mở trình xem, hiện và ẩn cùng thanh điều khiển: video đang dừng thì giữ, đang chạy thì rê chuột hoặc chạm vào mới hiện. Từ hai ảnh, video trở lên: cùng nằm trong lưới ảnh, ô video có dấu ▶, bấm thì mở trình xem và phát. Máy không phát được thì báo, mở trình xem để tải về. Lọc Đính kèm tính là tệp |
| PDF, Word | Thanh tên (nhãn đuôi, tên, cỡ, **Phóng to**, **Tải về**) + khung cao cố định hiện các trang, cuộn được |
| Excel | Như trên, hiện sheet đầu; nhiều sheet thì ghi "còn N sheet khác, bấm Phóng to để xem" |
| Ghi âm | Thanh tên + trình phát |
| `.doc`, `.xls` cũ | "Chưa xem trước được loại tệp này. Tải về để mở." |
| Mất tệp | Nhãn Mất tệp, khung báo lí do, không có Tải về ([06](06-nguon.md), mục Mất tệp) |
| Tệp Drive | Thanh tên thêm nhãn **Drive** và nút ↗ Mở trên Drive; ảnh có nhãn ở góc |

**Phóng to** mở trình xem tệp toàn màn hình, như tệp gốc của nguồn (chưa có đoạn trích).

Tin có từ 2 tệp trở lên (ảnh cũng tính là tệp): trên các tệp ghi "N tệp đính kèm" và nút **Xem tệp** (mở tệp đầu). Trình xem của tin nhiều tệp có dải tab tệp như Trình Preview của tổ hợp, chuyển tệp như ở đó (bấm tab, mũi tên ‹ ›, vuốt ngang); Phóng to, bấm ảnh cũng mở kèm dải tab này. Khi đó mỗi tệp không phải ảnh, video chỉ một hàng thanh tên (nhãn đuôi, tên, cỡ, Phóng to, Tải về), không có khung xem trước, tối đa 3 hàng; quá 3 tệp thì dưới cùng có nút **+N tệp khác** (mở trình xem ở tệp thứ tư, có dải tab mọi tệp). Ảnh, video vẫn hiện lưới.

Thanh tên tô màu đặc trưng của loại tệp: **Word** (`.doc`, `.docx`) xanh dương, **Excel** (`.xls`, `.xlsx`) xanh lá, **PDF** đỏ, **ghi âm** tím (khung trình phát cũng nhuốm tím nhạt). Nền thanh nhạt, nhãn đuôi nền đậm; nền tối dùng màu sáng hơn. Loại khác giữ màu thường.

## Cảm xúc

- Năm cảm xúc: **Thích**, **Yêu thích**, **Haha**, **Wow**, **Phẫn nộ** (bản mẫu có ba: chưa có Wow, Phẫn nộ). Mỗi người **một** cảm xúc cho một tin: bấm cảm xúc khác là đổi, bấm lại cảm xúc đang chọn là bỏ.
- Mỗi nút chỉ có biểu tượng, kèm số người đã thả (chưa ai thả thì không ghi số); nút mình đang chọn tô màu. Di chuột thấy tên cảm xúc và tên người đã thả ("Bạn" cho mình).
- **Lưu ngay**, không chờ 10 giây.

## Tin chưa đọc

Bản mẫu chưa có; bản thật thêm.

- Tin **chưa đọc** với mình: người khác đăng, đăng **sau lúc mình vào** nhóm mà qua đó mình thấy tin (nhóm sở hữu hoặc nhóm được chia sẻ), mình chưa đọc. Tin của mình, tin đăng trước khi mình vào nhóm: không tính.
- **Đọc** = thỏa một trong ba, ở thẻ Tin tức hay Tin của tôi đều được:
  - tin nằm trên màn hình **đủ 2 giây** (ít nhất nửa tin hiện ra, tin cao hơn màn hình thì chiếm nửa màn hình); lướt qua nhanh hơn thì không tính;
  - **bấm vào tin**: Xem thêm, ảnh, tệp (Phóng to, Tải về, Xem tệp), cảm xúc, đường dẫn trong tin. Bấm ở đầu tin (người đăng, nhóm, Sửa, Xóa) không tính;
  - **cuộn trong khung xem trước tệp** của tin (PDF, Word, Excel…) tổng cộng ít nhất một chiều cao khung (ít nhất 200 px); cuộn nhầm vài nấc không tính.
- Đọc một lần là đã đọc ở mọi nơi tin hiện (nhóm sở hữu, nhóm được chia sẻ, Tin của tôi). Sửa tin không làm tin thành chưa đọc lại. **Lưu ngay**, không chờ 10 giây.
- Tin chưa đọc có nhãn **Mới** cạnh giờ đăng; nhãn còn tới khi tải lại bảng tin.
- **Người đã xem**: góc phải hàng cảm xúc ghi "<số> đã xem" (chưa ai xem: "0 đã xem"); di chuột thấy tên ("Bạn" cho mình), theo lúc xem. Ai thấy tin cũng thấy; mình vừa xem thì số tăng ngay.
  - Xem tính như **Đọc** ở trên, nhưng tính cho mọi tin, kể cả tin đăng trước khi mình vào nhóm (tin đó vẫn không có nhãn Mới, không vào số tin chưa đọc).
  - **Thả cảm xúc là đã xem**; bỏ cảm xúc thì vẫn là đã xem. Người đăng không tính, trừ khi tự thả cảm xúc cho tin của mình.
  - Chỉ có từ khi bản thật thêm Tin chưa đọc; tin cũ hơn: người đã thả cảm xúc được tính là đã xem.
- Số tin chưa đọc: cạnh chữ **Tin tức** trên hàng thẻ của trang nhóm (tin của nhóm, tin chia sẻ cho nhóm) và trên mục **Tin của tôi** ở menu (mọi nhóm, mỗi tin đếm một lần). Không có tin chưa đọc thì không hiện số. Số tự cập nhật mỗi phút và khi quay lại trang.

## Ghim tin

Bản mẫu chưa có; bản thật thêm. Tin ghim **không** đứng đầu bảng tin: bảng tin vẫn theo dòng thời gian, tin ghim xem trong ngăn **Tin đã ghim**.

```
Thẻ Tin tức:  [🔍 Tìm…] [Lọc] [+ Đăng tin]
Góc phải dưới: (📌²) nút tròn
                └─ ngăn trượt từ mép phải: [🔍 Tìm…] [Lọc], các tin ghim, ghim sau ở trên
Đầu tin:      (H) Trần Thị Hạnh · 📌 Đã ghim          📌 ✎ 🗑
                                                     └─ Ghim vào nhóm <tên nhóm> · Ghim riêng
```

| Phần | Luật |
|---|---|
| Nút 📌 ở đầu tin | Mở danh sách chọn. Thẻ Tin tức: **Ghim vào nhóm <tên nhóm>** (có Quản lí tin ở nhóm đang xem) và **Ghim riêng**. Tin của tôi: chỉ **Ghim riêng**. Đã ghim thì chữ đổi thành **Bỏ ghim khỏi nhóm** / **Bỏ ghim riêng** |
| Ghim vào nhóm | Cả nhóm thấy ở ngăn Tin đã ghim của thẻ Tin tức nhóm đó. Tin chia sẻ cho nhiều nhóm: mỗi nhóm ghim riêng |
| Ghim riêng | Chỉ mình thấy, ở ngăn Tin đã ghim của **Tin của tôi** |
| Nhãn trên tin | Thẻ Tin tức: **📌 Đã ghim** khi tin đã ghim vào nhóm đó. Tin của tôi: khi mình đã ghim riêng |
| Ngăn Tin đã ghim | Nút tròn **📌** nổi ở góc phải dưới (số tin ở góc nút; như nút Ghi chú nội bộ của Cổng: thanh dính đáy thì đứng lên trên, nút Lên đầu trang đứng bên trái); ngăn trượt từ mép phải (điện thoại: phủ gần hết màn), nút đóng. Trong ngăn: thanh tìm / Lọc riêng, giống bảng tin (mục Tìm, lọc), nhớ riêng với bảng tin. Tin hiện đủ như trên bảng tin (tệp, cảm xúc, nút); ghim sau ở trên; cuộn tới đâu tải tới đó. Chưa có: "Chưa có tin nào được ghim."; tìm / lọc không ra: như bảng tin |
| Lưu | **Lưu ngay**, không chờ 10 giây (như cảm xúc) |
| Hết ghim | Xóa tin; gỡ tin khỏi nhóm, sửa tin bỏ chia sẻ cho nhóm: bỏ ghim của nhóm đó. Tin mình không còn xem được (rời nhóm): ghim riêng không hiện |

## Tìm, lọc

Thanh trên cùng dùng lại thanh công cụ của bảng ([09](09-quy-uoc-giao-dien.md)), **không có Sắp xếp** (luôn mới nhất ở trên).

| Phần | Luật |
|---|---|
| Tìm | Nội dung, tên người đăng, tên tệp; chữ khớp tô vàng (lúc đang tìm, đường dẫn trong tin không bấm được) |
| Lọc | **Người đăng** (thành viên nhóm) · **Ngày đăng** (= hoặc Trong khoảng) · **Đính kèm** (Có ảnh / Có tệp / Không đính kèm) · **Cảm xúc của bạn** (Thích / Yêu thích / Haha / Wow / Phẫn nộ / Chưa thả); nối Và / Hoặc, nhóm con như bảng |
| Không tin nào khớp | "Không có tin nào khớp tìm kiếm hoặc bộ lọc." |
| Đổi nhóm | Tìm, lọc về ban đầu |

Tin đang chờ đăng luôn hiện ở đầu, không theo tìm / lọc.

## Tin của tôi

Trang `#tintoi`, mục đầu tiên trên thanh menu: gom tin của **mọi nhóm mình đang ở** (cả tin nhóm khác chia sẻ cho) và **tin cá nhân** của mình. Giống thẻ Tin tức, khác ở:

```
Tin của tôi
Tin của các nhóm bạn đang ở và tin cá nhân.
┌──────────────────────────────────────────────────────────────┐
│ [🔍 Tìm theo nội dung, người đăng, nhóm, tên tệp] [Lọc] [+ Đăng tin] │
└──────────────────────────────────────────────────────────────┘
 H  Trần Thị Hạnh
    Phòng Đào tạo · 08:05 · 06/12/2026        ← tên nhóm bấm được, mở thẻ Tin tức của nhóm
```

| Phần | Luật |
|---|---|
| Tin | Của mọi nhóm mình ở và tin cá nhân, mới nhất ở trên; dòng dưới tên người đăng ghi **nhóm sở hữu** (bấm để vào thẻ Tin tức của nhóm; tin cá nhân ghi "Cá nhân") và "chia sẻ cho …" |
| Tìm | Theo nội dung, người đăng, nhóm (sở hữu và được chia sẻ), tên tệp. Thẻ Tin tức của nhóm cũng tìm theo nhóm |
| Lọc | Thêm **Nhóm** (cột lọc chọn sẵn): các nhóm mình ở và **Cá nhân**; khớp cả nhóm sở hữu lẫn nhóm được chia sẻ |
| Đăng tin | Hộp như ở thẻ Tin tức (mục Viết tin) |
| Sửa, xóa, cảm xúc | Như ở thẻ Tin tức, theo quyền ở nhóm của tin |
| Nhóm còn thiếu thông tin bắt buộc của mình | Không chặn: vẫn hiện tin, vẫn đăng tin vào nhóm đó. Chỉ trang nhóm bị chặn ([08](08-nhom-va-thanh-vien.md)) |
| Chưa ở nhóm nào | "Bạn chưa ở nhóm nào." |

## Thứ tự

Mới nhất ở trên. **Cuộn tới đâu tải tới đó**, 10 tin một lần ([09](09-quy-uoc-giao-dien.md)). Tin ghim không đổi thứ tự (mục Ghim tin).

## Dữ liệu (`db.posts`)

| Trường | Ghi chú |
|---|---|
| `id`, `team`, `by`, `at` | Người đăng, lúc đăng |
| `text` | Chữ thường |
| `files` | `[{id, name, size, img?, drive?}]`; `img`: ảnh thu nhỏ (bản mẫu); `drive` như tệp gốc của nguồn |
| `reacts` | `{người: 'like' \| 'love' \| 'haha' \| 'wow' \| 'angry'}` |
| `editedAt` | Lúc sửa gần nhất |

Code: `js/domain/news.js` (quyền), `js/pages/news.js` (thẻ), `js/forms/post-form.js` (hộp Đăng tin), `js/data/seed-news.js` (tin mẫu).
