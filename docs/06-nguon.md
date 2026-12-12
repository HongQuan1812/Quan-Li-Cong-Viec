# 6. Nguồn và tổ hợp

## Nguồn dùng vào việc gì

Nguồn có **hai vai trò**, chọn khi AI trích việc ([07](07-ai.md)):

| Vai trò | Ví dụ | Việc sinh ra |
|---|---|---|
| **Nơi giao việc** | Kết luận của Hiệu trưởng, biên bản, ghi âm cuộc họp | Các việc được giao trong nguồn, kèm đoạn trích |
| **Tài liệu cần xử lí** | Văn bản cần dịch sang tiếng Anh, cần rà soát | Việc làm trên nguồn, theo yêu cầu người dùng gõ |

Trích dẫn chỉ ghi vào **việc** (đoạn trích của việc), không bao giờ sửa nguồn.

## Thêm, sửa nguồn

Thêm cần `editSources`. Sửa: ai xem được nguồn cũng mở được form; không có `editSources` ở nhóm sở hữu thì mọi ô khóa, chỉ đổi được các ô tag của mình (mục Tag nguồn), đầu form ghi "Bạn chỉ đổi được tag." Form (hai ô Thuộc nhóm, Chia sẻ cho dùng chung với hộp Đăng tin, [11](11-tin-tuc.md)):

```
Thuộc nhóm *  [ Phòng Đào tạo ▾ ]        ← Cá nhân · các nhóm mình được thêm / đăng
              Cá nhân: chỉ bạn và các nhóm được chia sẻ thấy.
Chia sẻ cho   ☐ Cộng tác viên            ← đổi Thuộc nhóm thì danh sách đổi theo (bỏ chính nhóm đó)
              ☐ CLB Pháp luật cộng đồng
```


Ba mục: **Thông tin nguồn** (Tên nguồn, Thuộc nhóm, Chia sẻ cho) · **Tệp gốc** (tệp, Transcript, Chủ thể ban hành, Ngày ban hành; khác bản mẫu: bản mẫu để hai ô ban hành ở Thông tin nguồn) · **Nội dung tóm tắt**.

| Ô | Luật |
|---|---|
| Tên nguồn | Bắt buộc |
| Thuộc nhóm | Bắt buộc, chỉ khi thêm mới (ở mọi chỗ: Nguồn của tôi, Kho nguồn, form việc). Gồm **Cá nhân** và các nhóm mình có `editSources`. Chọn sẵn: Nguồn của tôi → Cá nhân; Kho nguồn → nhóm đang xem. Thêm từ form việc ở trang nhóm, Việc của tôi: khóa theo nhóm đang chọn ("Nguồn thêm từ form việc thuộc nhóm của việc."). Sau khi thêm không đổi được: form Sửa hiện nhóm, khóa ("Không đổi được nhóm sau khi thêm.") |
| Chia sẻ cho | Không bắt buộc. Hiện khi có `shareSources` ở nhóm sở hữu (Cá nhân: luôn có). Tích các nhóm khác (trừ nhóm cá nhân, trừ chính nhóm sở hữu). Form Sửa: tích sẵn các nhóm đang được chia sẻ, đổi được như hộp **Chia sẻ** ở trang nguồn (mục Chia sẻ); hết 10 giây hoàn tác thì lưu bản sửa rồi lưu chia sẻ. Không có `shareSources`: hiện các nhóm đang được chia sẻ, khóa ("Cần quyền Chia sẻ nguồn để đổi."; chưa chia sẻ: "Chưa chia sẻ cho nhóm nào.") |
| Chủ thể ban hành | Bắt buộc, gõ tự do. Gợi ý chỉ gồm các chủ thể đã nhập ở những nguồn mình xem được (không có danh sách có sẵn; bản mẫu có sẵn Ban giám hiệu, Trưởng phòng Đào tạo, Phòng Đào tạo) |
| Ngày ban hành | Bắt buộc, ngày và giờ |
| Tệp gốc | Bắt buộc, **mỗi nguồn một tệp**. Lấy **Từ máy** (kéo thả, chọn tệp) hoặc từ **Google Drive** (mục dưới). Loại nguồn tính theo tệp: ghi âm → Ghi âm, video → Video (MP4, MOV, WEBM; bản mẫu không có), ảnh → Hình ảnh, còn lại → Văn bản. Tệp giữ nguyên như lúc chọn, không chuyển đổi |
| Transcript | Chỉ hiện khi tệp là ghi âm, video: **Tạo transcript bằng AI** hoặc **Dán transcript** (mỗi dòng nên có mốc giờ `[00:12:40]`) |
| Nội dung tóm tắt | Không bắt buộc, soạn có định dạng. Có nút **Tóm tắt bằng AI** dưới ô (hiện khi đã chọn tệp) |

Thêm xong mở trang nguồn (sau 10 giây hoàn tác). Thêm từ form việc thì gắn luôn vào việc: nguồn lưu cùng lúc với việc (thêm việc: khi bấm Thêm; sửa việc: hết 10 giây hoàn tác), hủy form việc thì không thêm nguồn (bản mẫu lưu nguồn ngay khi bấm Lưu nguồn).

### Tệp gốc từ Google Drive

Giống nơi lưu Google Drive ở trang Sao lưu của Cổng xử lí đơn, nhưng theo chiều đọc: tệp **vẫn nằm trên Drive** của người chọn, không tải lên máy chủ.

```
Tệp gốc *  [ Từ máy | Google Drive ]
  chưa kết nối:  [Kết nối Google]
  đã kết nối:    ✓ quan@gmail.com      [Chọn tệp]   → Google Picker, chọn một tệp
                 ✓ quan.work@gmail.com [Chọn tệp]
                 + Thêm tài khoản
                 PDF  Kết luận giao ban tuần 48.pdf  245 KB  [Drive]  ✕
```

| Luật | |
|---|---|
| Kết nối | Mỗi người kết nối **nhiều** tài khoản Google, **lưu ngay** (không chờ hoàn tác), dùng lại cho lần sau. Thêm ở hộp chọn tệp hoặc ở trang Tôi. Không có kết nối chung của nhóm. Thêm tài khoản không ảnh hưởng nguồn nào. Thêm trùng tài khoản đã có thì báo "Đã kết nối tài khoản này." |
| Ngắt kết nối | Chỉ ở trang Tôi (mục Trang Tôi, rời nhóm): nút biểu tượng rút phích cắm cuối mục tài khoản, title "Ngắt kết nối". Hộp chọn tệp không có nút ngắt |
| Chọn tệp | Google Picker, quyền `drive.file`: ứng dụng chỉ đọc được tệp người dùng chọn. Chỉ các định dạng nguồn nhận |
| Đổi qua lại Từ máy / Google Drive | Tệp đã chọn giữ nguyên; chọn tệp mới ở bên nào cũng thay tệp cũ (mỗi nguồn một tệp) |
| Sau khi lưu | Như tệp tải lên: xem, đoạn trích, transcript, AI. Dòng tệp có nhãn **Drive** (di chuột: Drive của ai); trình xem ghi "Google Drive <email>" |
| Mở trên Drive | Nút ↗ cuối dòng tệp, nút **Mở trên Drive** cạnh Tải về trong trình xem. Ai xem được nguồn cũng thấy; Google chỉ mở cho người thêm tệp hoặc người được chia sẻ tệp trên Drive, người khác thấy trang xin quyền của Google. Mở bằng tài khoản Google đang đăng nhập trên trình duyệt (không gắn `authuser`); sai tài khoản thì người dùng tự đổi trên trang Google. Tệp đã bị xóa trên Drive thì không có nút. Bản mẫu chỉ báo, bản thật mở `webViewLink` |
| Đường dẫn thư mục | **Không hiện**: quyền `drive.file` chỉ đọc được tệp đã chọn, không đọc được thư mục chứa nó. Mở trên Drive thì Google hiện thư mục |
| Dung lượng nguồn | Tệp trên Drive là một phần riêng "Google Drive · N tệp" trong cùng biểu đồ, không tính vào các loại |
| Tệp riêng của tổ hợp | Cũng lấy được từ Drive: form tổ hợp có Từ máy / Google Drive; chọn trên Drive thì **thêm** vào danh sách (tổ hợp nhiều tệp) |
| Tệp riêng của việc | Như tệp gốc: thẻ Tệp riêng của ô Nguồn có Từ máy / Google Drive, chọn tệp mới thì **thay** tệp cũ (mỗi việc một tệp) |
| Tệp đính kèm của tin | Như tổ hợp: hộp Đăng tin có Từ máy / Google Drive, chọn trên Drive thì **thêm**; một tin trộn được tệp từ máy và tệp Drive ([11](11-tin-tuc.md)) |
| Sửa nguồn | Form mở sẵn thẻ Google Drive nếu tệp đang ở Drive |

**Quyền**: không thêm quyền. Thêm / sửa nguồn vẫn cần `editSources`; kết nối Drive là việc của từng người.

#### Mất tệp, tệp đã sửa

**Mất tệp** và **Tệp đã sửa** là trạng thái chung của mọi tệp gốc và mọi tệp riêng (của tổ hợp, của việc), tải lên hay lấy từ Drive đều có thể gặp. Hệ thống không chặn, chỉ **phát hiện và báo**. Kiểm lúc có người mở / đọc tệp, không quét định kì.

| Chuyện | Tệp | Thấy |
|---|---|---|
| Tệp trên máy chủ bị xóa nhầm, lỗi ổ đĩa, khôi phục bản sao lưu thiếu tệp | Tải lên | **Mất tệp** |
| Tệp bị xóa, bỏ vào thùng rác trên Drive | Drive | **Mất tệp** |
| Người chọn tệp ngắt kết nối tài khoản đó (ở app hoặc ở tài khoản Google), tài khoản Google bị xóa / khóa | Drive | **Mất tệp** (nguồn, tổ hợp, việc, tin ở mọi nhóm đọc tài khoản đó) |
| Người chọn tệp **ngừng chia sẻ** với nhóm | Drive | **Mất tệp** (chỉ nguồn, tổ hợp, việc, tin của nhóm đó) |
| Người chọn tệp **rời nhóm** / bị bỏ khỏi nhóm | Drive | **Mất tệp** (chỉ nguồn, tổ hợp, việc, tin của nhóm đó; mục Trang Tôi, rời nhóm) |
| Tệp trên máy chủ bị ghi đè, sửa trực tiếp trên ổ đĩa sau khi tải lên | Tải lên | Vẫn đọc được, cảnh báo **Tệp đã sửa**: đoạn trích có thể lệch |
| Tệp được **sửa** trên Drive sau khi chọn | Drive | Vẫn đọc được, cảnh báo **Tệp đã sửa** |

Mất tệp được ưu tiên: tệp đã mất thì không báo Tệp đã sửa.

```
Tệp gốc                                            [Thay tệp]
┌──────────────────────────────────────────────────────────┐
│ JPG  bang-trang-hop-to-khao-thi.jpg   1.3 MB  [Mất tệp]  │
└──────────────────────────────────────────────────────────┘
```

| Chỗ | Mất tệp | Tệp đã sửa |
|---|---|---|
| Dòng tệp (trang nguồn, trang tổ hợp, form) | Nhãn nơi lưu (**Drive**; tệp tải lên không có) luôn hiện, nhãn đỏ **Mất tệp** đứng sau. Di chuột: lí do ("Không còn tệp trên máy chủ." / "Không đọc được tệp trên Google Drive: …") | Như cột trái, nhãn vàng **Tệp đã sửa**. Di chuột: "Tệp đã sửa trên máy chủ / trên Google Drive lúc …, sau khi thêm. Đoạn trích có thể lệch." |
| Kho nguồn, bảng nguồn | Cột **Tệp gốc**: nơi lưu (**Drive** / Tải lên) luôn hiện, nhãn **Mất tệp** đứng sau | Như cột trái, nhãn **Tệp đã sửa**. Lọc Tệp gốc thêm **Tệp đã sửa** |
| Kho nguồn, thẻ tổ hợp | Chân thẻ ghi "N tệp riêng"; nhãn như form việc: **Mất N tệp riêng** (ít nhất một tệp riêng mất), **N nguồn mất tệp** (ít nhất một nguồn trong tổ hợp mất tệp), có cả hai thì gộp một nhãn. Nhãn nằm ở dòng cuối thẻ, cạnh nút xóa (dòng này luôn có nên chân thẻ thẳng hàng). Khung Thông tin của trang tổ hợp: Số nguồn "3, 1 mất tệp", Số tệp riêng "2, mất 1". Lọc Tệp riêng: Có tệp riêng · Không có tệp riêng · **Mất tệp riêng** | Như cột trái, nhãn vàng: **N tệp riêng đã sửa**, **N nguồn đã sửa tệp** (nguồn đã mất tệp không đếm lại), nằm sau nhãn đỏ. Khung Thông tin: Số nguồn "2, 1 đã sửa tệp", Số tệp riêng "2, đã sửa 1". Lọc Tệp riêng thêm **Tệp riêng đã sửa** |
| Thẻ Dung lượng nguồn | Tệp mất không tính dung lượng (kể cả tệp Drive). Góc phải đếm thêm ", N mất tệp" | |
| Trang nguồn, trang tổ hợp | Nút **Thay tệp** ở mục Tệp gốc / Tệp riêng (mở form sửa, chọn tệp khác từ máy hoặc Drive) | |
| Trang việc, khung Nguồn | Nhãn **Mất tệp** sau dòng phụ của nguồn / tệp riêng. **+ Thêm đoạn trích** khóa, title "Mất tệp, không chọn được đoạn trích." (form việc cũng vậy) | Nhãn **Tệp đã sửa**. Thêm đoạn trích vẫn dùng được |
| Form việc, chọn nguồn / tổ hợp | Dòng nguồn: nhãn **Mất tệp**. Dòng tổ hợp: nhãn như thẻ tổ hợp. Chọn tổ hợp: danh sách nguồn / tệp riêng bên dưới có nhãn **Mất tệp** từng dòng. Vẫn chọn được, chỉ báo | Như cột trái, nhãn **Tệp đã sửa** |
| Trình Preview | "Mất tệp" + lí do, ẩn Tải về. Bảng Đoạn trích vẫn hiện các đoạn đã lưu (xem chữ, sửa chữ, xóa). Nút **Thêm đoạn trích** khóa, title "Mất tệp, không chọn được đoạn trích." | Dải vàng "Tệp đã sửa trên máy chủ / trên Google Drive lúc …, sau khi thêm. Đoạn trích có thể lệch." + nút **Đã kiểm tra** (bỏ cảnh báo, lưu ngay; tải lại trang vẫn giữ) |
| Đoạn trích | Đã lưu chữ lúc trích, vẫn đọc được ở trang việc / trang nguồn | |
| Tóm tắt, trích việc bằng AI | Nút khóa, title "Mất tệp <tên>. AI không đọc được." Ghi âm còn transcript thì không khóa ([07](07-ai.md)) | Không khóa, AI đọc bản hiện tại |

- Lúc chọn tệp Drive, lưu **lần sửa cuối** của tệp (`drive.modifiedAt`, từ `modifiedTime` của Drive). Lần đọc sau mà Drive báo mới hơn thì cảnh báo. Đã kiểm tra: ghi lần sửa mới vào `modifiedAt`.
- Tệp tải lên: bản mẫu đặt sẵn `changedAt` (lúc sửa); Đã kiểm tra thì bỏ `changedAt`. Bản thật: lúc tải lên máy chủ lưu mã băm (SHA-256) của tệp; lần đọc sau mã băm khác thì ghi `changedAt` (giờ sửa của tệp trên ổ đĩa) và báo. Đã kiểm tra: lưu mã băm mới.
- Thay tệp, Đã kiểm tra: người sửa được nguồn / tổ hợp (`editSources`, của nhóm mình). Không thêm quyền.
- Bản mẫu: tệp tải lên mất có `missing: true` (mẫu: nguồn "Ảnh chụp bảng trắng họp tổ khảo thí tuần 49", tệp riêng PNG của tổ hợp "Kiểm tra điểm học kỳ I"). Tệp đã sửa: nguồn "Bảng phân công tuần 48" (tải lên, có trong tổ hợp "Giao ban phòng tuần 48", "Giao ban phòng tháng 11"), nguồn "Kế hoạch đào tạo năm học 2027" (Drive).
- Bản thật: máy chủ đọc tệp không thấy trên ổ đĩa → Mất tệp. Drive: 404 (tệp xóa), token bị thu hồi / hết hạn (`invalid_grant`), hoặc tệp đã ngừng chia sẻ (`drive.stopped`, máy chủ không đọc).

#### Trang Tôi, rời nhóm

**Trang Tôi**, khung bên phải, mục **Google Drive** (luôn có), cùng kiểu với mục Nhóm (không viền khung, các tài khoản cách nhau bằng đường kẻ ngang): mỗi tài khoản một mục, không liệt kê từng nguồn.

```
▾ GOOGLE DRIVE  2                     + Thêm tài khoản
▲ leminhanh@gmail.com
2 nguồn · 1 nhóm · Ngừng chia sẻ 1 nhóm ⌃  🔌  ← bấm để mở / thu; 🔌 = Ngắt kết nối
│ Phòng Đào tạo              Ngừng chia sẻ     danh sách nhóm thụt vào, vạch dọc bên trái
│ 1 nguồn
│ Nhóm X                     Chia sẻ lại      nhóm đã ngừng chia sẻ: sau các nhóm đang đọc
│ 1 nguồn · Đã ngừng chia sẻ
─────────────────────────────────────────     đường kẻ giữa hai tài khoản
▲ anh.work@gmail.com
Chưa dùng ở nguồn, tin nào              🔌
```

- **+ Thêm tài khoản** ở đầu mục, như **+ Thêm trường** của hồ sơ: thêm sẵn ở trang Tôi, hoặc thêm lúc chọn tệp trong form nguồn. Hộp hỏi email (bản thật: cửa sổ đăng nhập Google), lỗi dưới ô như hộp chọn tệp ("Email không hợp lệ.", "Đã kết nối tài khoản này."), lưu ngay.
- Chưa kết nối: "Chưa kết nối tài khoản nào.", vẫn có nút thêm.
- Email dài thì cắt "…", di chuột thấy đủ. Nhóm cá nhân ghi "Cá nhân", không có Ngừng chia sẻ.
- Đếm nguồn, tổ hợp có tệp riêng, việc có tệp riêng, tin có tệp đính kèm lấy từ Drive đó: "2 nguồn, 1 tổ hợp, 1 việc, 3 tin · 1 nhóm".
- Nhóm đã ngừng chia sẻ hiện sau các nhóm đang đọc: số nguồn, tổ hợp, việc, tin đã ngừng · **Đã ngừng chia sẻ**, nút **Chia sẻ lại**. Rời / bị bỏ khỏi nhóm thì nhóm đó không còn ở đây (tệp mất vì không còn ở nhóm, không chia sẻ lại được).
- Nhóm tính theo **nhóm sở hữu** nguồn / tổ hợp (được chia sẻ sang nhóm khác đi theo nhóm sở hữu); việc: nhóm của việc.

| Thao tác | Ảnh hưởng | Bản thật |
|---|---|---|
| **Ngắt kết nối** một tài khoản | Nguồn, tổ hợp, việc, tin ở **mọi nhóm** đọc tài khoản đó thành Mất tệp. Hỏi lại kèm "N nguồn, K tổ hợp, V việc, T tin · M nhóm", lưu ngay | Máy chủ gọi thu hồi token ở Google rồi xóa |
| **Ngừng chia sẻ** một tài khoản với một nhóm | Chỉ nguồn, tổ hợp, việc, tin của nhóm đó thành Mất tệp; nhóm khác không đổi. Hỏi lại, lưu ngay | Đánh dấu tệp (`drive.stopped`), máy chủ không dùng token để đọc cho nhóm đó; không gọi Google |
| **Chia sẻ lại** với nhóm đã ngừng chia sẻ | Nguồn, tổ hợp, việc, tin của nhóm đó mất tệp vì ngừng chia sẻ đọc lại được (đoạn trích giữ nguyên). Không hỏi lại, lưu ngay, báo "Đã chia sẻ lại Drive … với nhóm …". Chỉ khi còn ở nhóm. Tệp đã xóa trên Drive: lần mở sau vẫn Mất tệp | Bỏ đánh dấu, lần đọc sau kiểm lại với Google |

Ngắt kết nối không hoàn tác được ở đây; kết nối lại đúng tài khoản Google thì tệp tự đọc lại. Ai cũng tự làm với Drive của mình, không cần quyền.

**Rời nhóm / bị bỏ khỏi nhóm**: tệp Drive người đó đã thêm ở nguồn, tổ hợp, việc, tin **của nhóm đó** thành **Mất tệp**, như Ngừng chia sẻ; nhóm khác không đổi. App không chép tệp Drive lên máy chủ. Muốn dùng lại thì người có quyền sửa bấm **Thay tệp**. Tệp tải lên từ máy nằm sẵn trên máy chủ, không đổi.

```
┌ Rời nhóm? ─────────────────────────────────────────────────┐
│ Bạn sẽ rời nhóm Phòng Đào tạo. Việc đã giao cho bạn giữ nguyên.│
│ ┌────────────────────────────────────────────────────────┐ │
│ │ 1 nguồn, 1 tổ hợp của nhóm đang đọc tệp từ Google Drive │ │
│ │ của bạn. Khi rời nhóm, các tệp này thành Mất tệp.       │ │
│ └────────────────────────────────────────────────────────┘ │
│                                      [Hủy]  [Rời nhóm]      │
└────────────────────────────────────────────────────────────┘
```

| Lúc thành Mất tệp | |
|---|---|
| Tự rời | Ngay khi bấm Rời nhóm |
| Nhóm duyệt khi rời | Lúc được duyệt (hộp trên có tiêu đề "Xin rời nhóm?", nút **Gửi yêu cầu**); bị từ chối thì không đổi |
| Bị bỏ khỏi nhóm (`manage`) | Lúc thao tác có hiệu lực (sau 10 giây hoàn tác); Hoàn tác thì không đổi |

- Di chuột nhãn Mất tệp: "Không đọc được tệp trên Google Drive: người thêm không còn ở nhóm."
- Bản thật: đánh dấu tệp (`drive.stopped`, lí do `left`; tệp đã ngừng chia sẻ cũng đổi sang lí do này), máy chủ không dùng token của người đó để đọc cho nhóm nữa; không gọi Google. Vào lại nhóm cũng không tự đọc lại, không Chia sẻ lại được.

**Bản thật, token tự hết hạn** (làm Mất tệp dù không ai ngắt): app OAuth ở chế độ **Testing** thì token hết hạn sau 7 ngày (phải đưa sang Production, hoặc đặt app Internal của Workspace trường); token không dùng 6 tháng; quá 100 token cho một tài khoản (token cũ nhất bị hủy); Admin Workspace chặn app.

#### Bản thật đọc tệp Drive thế nào

**Không chép tệp lên máy chủ.** Database chỉ lưu `drive.fileId` và tài khoản. Mỗi lần cần, máy chủ đọc từ Drive bằng token của người đã chọn tệp rồi chuyển tiếp từng phần cho trình duyệt, không ghi xuống ổ đĩa. Trình duyệt không tự lấy từ Drive được, vì người khác trong nhóm thường không có quyền trên Drive của người chọn tệp.

```
Người xem ──▶ máy chủ app ──(token của người chọn tệp)──▶ Google Drive
          ◀──── chuyển tiếp, không ghi xuống ổ đĩa ────◀──┘
```

| Việc | Đọc từ Drive lúc nào | Máy chủ giữ lại |
|---|---|---|
| Xem tệp, tải về | Mỗi lần mở | Không giữ gì |
| AI tóm tắt, trích việc, tạo transcript | Mỗi lần bấm | Chỉ kết quả dạng chữ (tóm tắt, việc, transcript) |
| Đoạn trích | Không đọc lại | Vị trí (trang, ô, mốc giờ) và đoạn chữ đã trích |

- Ổ đĩa máy chủ gần như không tốn, chỉ tốn đường truyền. Sau này thấy chậm thì có thể giữ tạm vài phút tệp vừa mở (chưa cần làm).
- **Xem bằng trình xem của app** (pdf.js, docx-preview, Excel, ghi âm, video, ảnh), giống tệp tải từ máy, nên chọn đoạn trích, transcript, AI chạy như nhau. **Không** nhúng khung xem trước của Google: đó là trang của Google, app không biết người dùng chọn chữ, trang, ô nào và không đánh dấu đoạn trích được.
- **Google Picker thật** là cửa sổ do Google vẽ (Drive của tôi, Được chia sẻ, Gần đây, tìm kiếm, đi vào thư mục). App báo trước các định dạng nhận, Picker trả về id, tên, cỡ của tệp được chọn. Cổng xử lí đơn đã dùng Picker ở trang Sao lưu (chọn thư mục); ở đây đổi sang chọn tệp. Bản mẫu chỉ có khung giả lập rút gọn.

#### Google Docs, Sheets, Slides

Các tệp soạn ngay trên Drive không có bản tệp thật. Máy chủ gọi **export** của Drive API: Google tự chuyển rồi trả dữ liệu, máy chủ chuyển tiếp như trên. Không lưu lên máy chủ, không sinh tệp mới trên Drive. Mỗi lần mở là xuất lại, nên luôn thấy bản mới nhất.

| Loại trên Drive | Xuất ra | Đoạn trích ghi vị trí |
|---|---|---|
| Google Docs | PDF hoặc Word | Trang (Docs trên web không chia trang: đây là số trang của bản xuất) |
| Google Sheets | Excel | Sheet, ô (giữ đúng như trên Sheets) |
| Google Slides | PDF | Trang (mỗi slide một trang) |

- Google chỉ cho export tệp **tối đa 10 MB**; quá thì báo không mở được.
- Bản mẫu **chưa có**: Picker giả lập chỉ hiện các đuôi tệp như khi tải từ máy, chưa hiện Docs, Sheets, Slides.

## Trang nguồn

- **Nội dung tóm tắt**, nút Tóm tắt bằng AI (người sửa được nguồn).
- **Tệp gốc**: bấm để mở Trình Preview (tệp + đoạn trích của các việc trong nhóm, xem mục Đoạn trích, Trình Preview). Ghi âm: nghe, xem lời thoại theo mốc giờ, tạo / sửa / xóa transcript (cần `editSources`). Video: phát, tua, tắt tiếng, toàn màn hình; lời thoại, transcript như ghi âm; máy không phát được định dạng đó (vd MOV của iPhone trên một số máy Windows) thì báo "Máy này không phát được video", tải về để mở.
- **Công việc gắn nguồn này**: cùng khung với **Danh sách công việc** của Phân công, Việc của tôi (tìm, sắp xếp, lọc, các nhóm Trạng thái việc / Riêng bạn), thêm nút đoạn trích dưới dòng việc. Chỉ việc mình xem được ([03](03-quyen.md)); nút Trích việc bằng AI, **+ Thêm việc** (luôn hiện, xem được nguồn là thêm được việc từ nguồn; khác bản mẫu: bản mẫu theo quyền Thêm việc): mở form Thêm việc chọn sẵn nguồn này, ô Thuộc nhóm chọn sẵn nhóm sở hữu nguồn, không có quyền Thêm việc ở đó thì báo lỗi, đổi sang Cá nhân ([04](04-cong-viec.md)). Trang tổ hợp (Công việc của tổ hợp) cũng vậy. Tìm, lọc ở đây riêng, không lẫn với Phân công; sang nguồn / tổ hợp khác thì bỏ.
- Khung bên phải: trạng thái trích việc, loại, chủ thể, ngày, số việc; nhóm sở hữu và **Chia sẻ cho** (tên nhóm bấm được, [09](09-quy-uoc-giao-dien.md)); lịch sử (tạo nguồn, đưa vào tổ hợp, gắn vào việc).

**Trạng thái trích việc**: *Đã trích việc* khi có ít nhất một việc mình xem được gắn nguồn; còn lại *Chưa trích việc*.

## Tổ hợp

Gom nhiều nguồn cùng một việc, vd "Giao ban phòng tuần 48" = kết luận + bảng phân công.

| Ô | Luật |
|---|---|
| Tên tổ hợp | Bắt buộc |
| Mô tả | Không bắt buộc |
| Nguồn | Chọn từ Kho nguồn; một nguồn nằm được trong nhiều tổ hợp |
| Tệp riêng | vd ảnh chụp tin nhắn chỉ đạo. Chỉ thuộc tổ hợp, không vào Kho nguồn; xóa tổ hợp là xóa luôn |

Việc thuộc tổ hợp (`grp`) thì nguồn của việc là mọi nguồn của tổ hợp. Tệp riêng của tổ hợp cũng trích dẫn được (coi như nguồn ảo `gf:<tổ hợp>:<tệp>`).

- **Quyền** như nguồn: xem khi có một trong ba quyền nguồn ở nhóm sở hữu hoặc một nhóm được chia sẻ; thêm, sửa cần `editSources`, chia sẻ cần `shareSources` ở nhóm sở hữu. Nút Sửa như nguồn: ai xem được cũng có, không có `editSources` thì chỉ đổi được các ô tag. Nhóm được chia sẻ chỉ xem, gắn vào việc, trích.
- **Xem được tổ hợp thì xem được mọi nguồn trong tổ hợp** (trang nguồn, tệp gốc), kể cả nguồn không chia sẻ cho nhóm mình; nguồn đó không hiện ở Kho nguồn của nhóm mình (khác bản mẫu: bản mẫu không nói).
- Ô Nguồn của form tổ hợp: nguồn của nhóm sở hữu và nhóm khác chia sẻ cho (Cá nhân: Nguồn của tôi). Sửa tổ hợp: nguồn đang có mà nay không còn trong danh sách (nhóm thôi được chia sẻ) vẫn giữ được.
- Sửa nguồn của tổ hợp thì mọi việc thuộc tổ hợp đổi nguồn theo (gắn thêm nguồn mới, bỏ nguồn đã bỏ khỏi tổ hợp).
- Tệp riêng: lấy **Từ máy** hoặc **Google Drive** như tệp gốc (chọn trên Drive thì thêm vào danh sách); cùng định dạng, cỡ tối đa như tệp gốc; Mất tệp / Tệp đã sửa, nhãn Drive, Mở trên Drive như tệp gốc. Sửa tổ hợp: bỏ tệp riêng thì xóa tệp đó (tệp Drive: chỉ bỏ, tệp trên Drive còn nguyên), tệp mới thêm vào cuối danh sách (tệp tải lên trước, tệp Drive sau).
- **Trích việc**: *Đã trích việc* khi có ít nhất một việc mình xem được thuộc tổ hợp.
- **Lịch sử** của tổ hợp, cũ nhất trước: Tạo tổ hợp · Thêm nguồn <tên> (lúc, người đưa nguồn vào tổ hợp) · Tải lên N tệp riêng (mỗi lần lưu một dòng) · Gắn vào việc (việc mình xem được thuộc tổ hợp).
- **Việc thuộc tổ hợp**: ô Nguồn của form việc chọn **Nguồn riêng lẻ** (một nguồn), **Tổ hợp nguồn** (một tổ hợp: tổ hợp của nhóm của việc hoặc nhóm khác chia sẻ cho; việc cá nhân: tổ hợp ở Nguồn của tôi). Chọn tổ hợp thì danh sách nguồn, tệp riêng của tổ hợp hiện bên dưới (nguồn, tệp riêng đã lưu có + Thêm đoạn trích). Sửa việc: tổ hợp đang có mà nay không còn trong danh sách vẫn giữ được. **+ Tạo tổ hợp** (Thêm, sửa nguồn ở nhóm của việc) mở hộp Thêm tổ hợp khóa Thuộc nhóm theo nhóm của việc, tên lấy từ ô tìm hoặc "Tổ hợp cho <việc>"; tổ hợp mới lưu cùng lúc với việc, hủy form việc thì không thêm (khác bản mẫu: bản mẫu lưu tổ hợp ngay).
- Dòng việc: biểu tượng tổ hợp, tên tổ hợp · Tổ hợp; cột Nguồn tìm, sắp xếp theo tên tổ hợp, cột Loại nguồn có lựa chọn **Tổ hợp**. Trang việc, mục Nguồn: tổ hợp (tên bấm được, "Tổ hợp · N nguồn · K tệp riêng"), rồi các nguồn, các tệp riêng (bấm mở Trình Preview; đoạn trích, + Thêm đoạn trích như nguồn).
- Trang tổ hợp: **Công việc của tổ hợp** như Công việc gắn nguồn này (việc mình xem được thuộc tổ hợp; + Thêm việc mở form Thêm việc chọn sẵn tổ hợp).
- Trang nguồn: mục **Tổ hợp** ở khung bên phải liệt kê các tổ hợp mình xem được chứa nguồn (tên bấm được, số nguồn); Lịch sử thêm dòng **Đưa vào tổ hợp** <tên> (lúc, người đưa vào).

**Thẻ tổ hợp** (Kho nguồn, Nguồn của tôi, thẻ **Tổ hợp nguồn** cạnh thẻ **Nguồn**): biểu tượng, tên, trạng thái trích việc; mô tả (chữ thường); tối đa 3 nguồn (biểu tượng loại, tên), còn lại "và N nguồn khác", chưa có: "Chưa có nguồn nào"; dòng phụ nhóm như dòng nguồn ("Nhóm A chia sẻ" / Nguồn của tôi: nhóm sở hữu, nhóm được chia sẻ; mỗi thông tin một dòng); chân thẻ "N nguồn · K tệp riêng · người tạo", ngày tạo; nhãn Mất tệp / Tệp đã sửa (bảng Mất tệp, tệp đã sửa ở trên). Tìm theo tên tổ hợp, mô tả, tên nguồn, người tạo; lọc Trích việc, Tệp riêng (Có tệp riêng · Không có tệp riêng · Mất tệp riêng · Tệp riêng đã sửa), Người tạo, Ngày tạo, Thuộc (Kho nguồn) / Nhóm (Nguồn của tôi); mặc định mới tạo trước; 12 thẻ một trang.

## Tệp riêng của việc

Việc chỉ cần một tệp làm căn cứ mà không muốn thêm nguồn vào Kho nguồn (vd ảnh chụp tin nhắn chỉ đạo): thẻ **Tệp riêng** của ô Nguồn ở form việc.

```
Nguồn   [ Tệp riêng | Nguồn riêng lẻ | Tổ hợp nguồn ]
        [ Từ máy | Google Drive ]
        JPG  tin-nhan-chi-dao.jpg  320 KB  ✕     ← chọn tệp khác: thay tệp này
```

- **Mỗi việc một tệp**. Lấy **Từ máy** hoặc **Google Drive** như tệp gốc; cùng định dạng, cỡ tối đa. Muốn nhiều tệp thì dùng tổ hợp.
- Mỗi việc chỉ có **một** trong ba: một nguồn riêng lẻ, một tổ hợp, một tệp riêng. Lưu theo thẻ đang mở: lưu ở thẻ khác thì tệp riêng bị bỏ (xóa tệp và đoạn trích trên tệp).
- Không vào Kho nguồn, không chia sẻ. Thêm, thay, bỏ: người sửa được việc (cần ô Nguồn: quyền xem nguồn ở nhóm của việc). Xem: ai xem được việc (như tệp đính kèm báo cáo tiến độ). Đã kiểm tra tệp đã sửa: người sửa được việc.
- Mỗi buổi một việc (tách khung lặp lại): các việc dùng chung tệp đó; đoạn trích của việc nào ghi vào việc đó. Xóa việc cuối cùng dùng tệp thì xóa tệp (tệp Drive: chỉ bỏ, tệp trên Drive còn nguyên). Xóa nhóm thì xóa theo việc.
- Mất tệp / Tệp đã sửa, nhãn Drive, Mở trên Drive như tệp gốc. Rời nhóm: tệp Drive của người rời thành Mất tệp như nguồn.
- Dòng việc: biểu tượng loại tệp, tên tệp · Tệp riêng; cột Nguồn tìm, sắp xếp theo tên tệp; cột Loại nguồn có lựa chọn **Tệp riêng**. Trang việc, mục Nguồn: dòng tệp (bấm mở Trình Preview chỉ tệp đó; đoạn trích, + Thêm đoạn trích như nguồn).
- Trình Preview: các đoạn trích của mọi việc mình xem được dùng tệp đó; chỉ các việc đó nhận đoạn trích mới.
- Thẻ Dung lượng: tính vào phần **Tệp riêng** cùng tệp riêng của tổ hợp (mục Kho nguồn, Nguồn của tôi).

## Tag nguồn

Gắn tag cho nguồn, tổ hợp để lọc cho dễ (VD: Kết luận, Biên bản họp, Tuyển sinh). Nguồn và tổ hợp dùng **chung một danh sách tag nguồn** của nhóm (riêng với tag công việc). Ô Tag, tên tag, đổi tên, xóa, chờ 10 giây hoàn tác như tag công việc ([04](04-cong-viec.md), mục Tag công việc); khác ở chỗ dưới đây.

| Loại | Danh sách nằm ở | Gắn cho | Ai gắn, tạo, đổi tên, xóa |
|---|---|---|---|
| Tag của nhóm | Nhóm (`sourceTags`) | Mọi nguồn, tổ hợp **ở Kho nguồn của nhóm đó**: của nhóm, và của nhóm khác chia sẻ cho | Người có **Thêm, sửa nguồn** (`editSources`) ở nhóm đó |
| Tag cá nhân | Nhóm cá nhân của mình | Mọi nguồn, tổ hợp mình xem được | Chính mình |

```
Nguồn X của nhóm A, chia sẻ cho nhóm B:
  Kho nguồn của A: X mang tag của A      (người A gắn)
  Kho nguồn của B: X mang tag của B      (người B gắn; A không thấy)
  Nguồn của tôi:   X mang tag cá nhân    (chỉ mình thấy)
```

| Chỗ | Luật |
|---|---|
| Khung **Tag nguồn** | Ở Kho nguồn (tag của nhóm) và Nguồn của tôi (tag cá nhân), cạnh thẻ Dung lượng nguồn. Thẻ Nguồn đếm số nguồn, thẻ Tổ hợp nguồn đếm số tổ hợp có từng tag (đếm mọi mục ở trang đó, không theo lọc); dòng cuối **Chưa có tag**; không có %. Bấm một dòng để lọc bảng của thẻ đang mở, bấm lại thì bỏ. ✎ 🗑 **+ Tạo tag** chỉ hiện với người sửa được |
| Form Thêm / sửa nguồn, tổ hợp | Ở mục Thông tin nguồn / Thông tin tổ hợp (sau Chia sẻ cho): mỗi nhóm một ô **Tag nhóm <tên nhóm>**, rồi ô **Tag cá nhân** ("Chỉ mình bạn thấy."; luôn đổi được). Mỗi người chỉ thấy ô của nhóm mình ở. Form Thêm: ô của nhóm ở Thuộc nhóm (Cá nhân: chỉ ô Tag cá nhân), đổi Thuộc nhóm thì bỏ các tag nhóm đã chọn. Form Sửa: mỗi nhóm mình ở có mục trong Kho nguồn một ô (nhóm sở hữu trước, rồi nhóm được chia sẻ theo tên); không có Thêm, sửa nguồn ở nhóm đó thì ô khóa ("Cần quyền Thêm, sửa nguồn ở nhóm này để đổi."). Tag mới chỉ lưu khi bấm Lưu / Thêm; Sửa: hết 10 giây hoàn tác thì lưu bản sửa, rồi lưu tag của từng ô có đổi |
| Trang nguồn, trang tổ hợp | Mục **Tag** ở khung bên phải: các dòng như các ô ở form Sửa (**Tag nhóm <tên nhóm>**…, **Tag cá nhân**); chỉ hiện nhãn (chưa có: "—"), đổi ở form Sửa |
| Danh sách | Dòng **Tag:** (không có tag thì không có dòng), nhãn chỉ có viền kèm biểu tượng tag cùng màu với tag đó ở khung Tag nguồn, như dòng việc ([04](04-cong-viec.md)). Dòng Tag đứng dưới dòng phụ nhóm: bảng nguồn ở tầng thông tin phụ của dòng nguồn (mục Danh sách nguồn), thẻ tổ hợp ngay dưới khung nguồn (dòng nhóm một hàng, dòng Tag một hàng, thẳng hàng giữa các thẻ cùng hàng; hàng không thẻ nào có thì không chừa chỗ). Kho nguồn hiện tag của nhóm đó, Nguồn của tôi hiện tag cá nhân |
| Bảng, lọc | Cột **Tag** (chỉ lọc, không sắp xếp) ở bảng nguồn và danh sách tổ hợp; tìm được theo tên tag |
| Thôi chia sẻ | Nhóm thôi được chia sẻ thì các tag của nhóm đó gắn cho mục bị bỏ (chia sẻ lại thì gắn lại từ đầu) |

- Nguồn, tổ hợp cá nhân: tag của mục là tag cá nhân (như việc cá nhân).
- Bản thật lưu ở bảng `Tag` (loại `source`) và bảng `SourceTag` (nguồn, tag), `SourceGroupTag` (tổ hợp, tag). Tag của các nhóm và tag cá nhân gắn cho một mục cùng nằm ở đó, phân biệt bằng nhóm của tag.

## Danh sách nguồn

Cột **Loại**: nhãn loại nguồn (Văn bản / Ghi âm / Video / Hình ảnh), dòng dưới ghi **đuôi tệp** của tệp gốc, in hoa, giữ nguyên đuôi (PDF, DOCX, DOC, XLSX, MP3, M4A, MP4, PNG, JPG…), như nhãn đuôi trên dòng tệp. Tìm được theo đuôi tệp.

## Chia sẻ

```
Nhóm A (sở hữu nguồn X) ──chia sẻ──▶ Nhóm B
  Nhóm B: xem X, gắn X vào việc của B, thêm đoạn trích từ X
          không sửa, xóa, chia sẻ tiếp được
  Nhóm A: không thấy việc của B (kể cả việc trích X)
```

- Cần `shareSources` ở nhóm sở hữu. Chia sẻ ở ô **Chia sẻ cho** của form Thêm / Sửa, hoặc bằng hộp **Chia sẻ cho nhóm khác** ở trang nguồn / tổ hợp: tích các nhóm (trừ nhóm cá nhân). Bỏ tích là thôi chia sẻ.
- Danh sách nhóm để chia sẻ chỉ gồm **nhóm mình đang ở**: nhóm mình chưa vào không hiện, kể cả nhóm công khai. Nhóm đã được chia sẻ từ trước mà mình không ở (người khác chia sẻ, hoặc mình đã rời nhóm) thì vẫn giữ khi lưu.
- Form **Thêm tổ hợp** có hai ô Thuộc nhóm, Chia sẻ cho như Thêm nguồn (cùng luật chọn sẵn, khóa khi tạo từ form việc). Ô Nguồn liệt kê nguồn của nhóm đã chọn (Cá nhân: mọi nguồn của Nguồn của tôi); đổi Thuộc nhóm thì danh sách đổi theo, nguồn đang tích còn trong danh sách mới thì giữ.
- Người nhóm B thấy X nếu là thành viên B và có `viewSources` / `editSources` / `shareSources` ở B.
- Danh sách nguồn ghi dòng phụ "Nhóm A chia sẻ".

## Đoạn trích, Trình Preview

Đoạn trích là một chỗ trong tệp của nguồn (hoặc tệp riêng của tổ hợp, của việc) làm bằng chứng cho một việc. Trích chỉ ghi vào việc, không sửa nguồn.

**Trình Preview** là chỗ duy nhất để xem tệp và xem, thêm, sửa, xóa đoạn trích (`openPreview` của bản mẫu). Mọi lối vào đều mở nó: mở tệp gốc, bấm một đoạn trích (trang việc, trang nguồn), **+ Thêm đoạn trích** (trang việc, form việc).

### Bố cục

- Thanh trên: loại tệp, tên, cỡ (Google Drive: tài khoản), ngay cạnh tên là nút **− 100% +** (PDF, Word, ảnh, Excel): mỗi lần 25%, từ 50% đến 300%, bấm số % thì về vừa khung; PDF vẽ lại cho nét, khung tô và chọn đoạn trích theo cỡ mới, to quá khung thì cuộn ngang; đổi tệp, mở lại thì về 100% (khác bản mẫu). Sửa / Xóa transcript (ghi âm, video), Tải về, nút **Đoạn trích** kèm tổng số đoạn (ẩn / hiện bảng; nhớ lựa chọn trên máy này), ×.
- **Tệp** và **bảng Đoạn trích**. Màn hình rộng: bảng bên trái tệp, rộng 380 px (≤ 900 px: 330 px). ≤ 720 px: tệp ở trên, bảng thành tấm dưới, cao tối đa 52% màn hình; nút Đoạn trích chỉ còn biểu tượng và số.
- Bảng mở sẵn theo lựa chọn đã nhớ; mở từ một đoạn trích hoặc từ + Thêm đoạn trích thì luôn mở.
- **Trình Preview của tổ hợp**: mở từ trang tổ hợp (tệp riêng, nút **Xem tệp** ở mục **Nguồn và tệp riêng**: một khung gồm phần Nguồn, phần Tệp riêng), từ việc thuộc tổ hợp (trang việc, form việc: nguồn, tệp riêng) và từ tệp riêng ở bất kì đâu. Các tệp của tổ hợp là tệp gốc của mọi nguồn (theo thứ tự nguồn), rồi tệp riêng. Bảng gom đoạn trích của mọi tệp đó, chỉ tô đoạn của tệp đang xem; chọn đoạn ở tệp khác thì chuyển sang tệp đó. Tổ hợp từ 2 tệp: dải tab tệp trên tệp, mỗi tab ghi số đoạn trích trong tệp đó; tệp Mất tệp vẫn có tab. Chuyển tệp: bấm tab, bấm mũi tên ‹ › ở giữa hai cạnh tệp (máy tính; tệp đầu không có ‹, tệp cuối không có ›), hoặc vuốt ngang trên tệp (điện thoại; tệp đang cuộn ngang thì cuộn hết mới chuyển; chế độ Thêm không vuốt). Dải tab tự cuộn tới tệp đang mở (khác bản mẫu). Tổ hợp biết được nhờ chỗ mở (tổ hợp đang xem, tổ hợp của việc), không theo đường dẫn. Mở tệp gốc từ trang nguồn, việc gắn nguồn riêng lẻ: chỉ tệp đó (một nguồn có thể ở nhiều tổ hợp) (khác bản mẫu: bản mẫu chỉ có tệp riêng).

### Đoạn trích nào hiện

- Đoạn trích trong các tệp của nguồn (tổ hợp) đang mở, của **mọi việc mình xem được** ([03](03-quyen.md)). Việc không xem được thì coi như không có: không hiện, không đếm.
- Giới hạn một nhóm: mở từ một việc thì nhóm của việc đó; mở từ trang nguồn, Kho nguồn thì nhóm đang xem; ở Nguồn của tôi (mọi nhóm) thì không giới hạn.
- Gom theo việc. Việc đang mở (hoặc việc đang soạn ở form việc) lên đầu, nhãn **Việc đang mở** / **Đang soạn**; Trình Preview của tổ hợp: rồi đến việc thuộc tổ hợp; các việc khác theo thứ tự thêm.
- Mỗi việc một màu bút dạ (6 màu, quay vòng), dùng cho chấm đầu nhóm, viền đoạn trích trong bảng và khung tô trên tệp.

### Chế độ Xem

- Trên tệp: tô mọi đoạn trích đang hiện theo màu của việc. Di chuột lên khung tô: hiện tên việc và vị trí. Bấm: chọn đoạn đó.
- Video (bản mẫu không có): thanh phát dưới video như ghi âm có transcript (lùi / tới 5 giây, phát, thanh tua, giờ), thêm tắt tiếng, toàn màn hình; bấm vào hình để phát / dừng. **Mốc của mọi đoạn trích đang hiện nằm cố định trên thanh tua**, màu theo việc, không mất khi phát: trích tiếng là một đoạn, trích hình là một vạch.
  - Chọn đoạn trích hình (bấm mốc, bấm ở bảng): nhảy tới đúng khung hình, dừng lại, hiện khung. Đang phát ngang qua: khung hiện 2 giây rồi ẩn (hình đã đổi, giữ lại sẽ chỉ nhầm chỗ).
  - Chọn đoạn trích tiếng: phát đoạn đó rồi dừng ở cuối đoạn, lời thoại trong đoạn tô như ghi âm.
  - Chế độ Thêm, đang có khung chưa thêm: khóa phát, tua để không trôi khỏi khung hình; nút × ở góc khung (hoặc bấm vào hình) để bỏ khung.
- Bảng, đầu: **Đoạn trích**, dòng phụ "N đoạn trích · M công việc · Nhóm A" (chưa có: "Chưa có đoạn trích nào"). Ô **Tìm đoạn trích** (luôn có khi có đoạn trích; tìm trong chữ, tên việc, vị trí; khác bản mẫu: bản mẫu chỉ hiện khi hơn 2 đoạn). Nút **Lọc theo việc** (cũng luôn có khi có đoạn trích; khác bản mẫu: bản mẫu chỉ hiện khi hơn 1 việc): danh sách việc để tích chọn nhiều, mỗi việc ghi số đoạn, **Bỏ chọn**; không tích việc nào là xem tất cả; Esc hoặc bấm ra ngoài thì đóng danh sách. Trình Preview của tổ hợp: danh sách chia hai mục **luôn hiện**, **Công việc của tổ hợp** (mọi việc mình xem được thuộc tổ hợp, kể cả việc chưa có đoạn trích: ghi 0, để biết việc của tổ hợp chưa trích; không có việc nào: "Chưa có việc nào") và **Việc khác** (việc gắn riêng nguồn trong tổ hợp; không có: "Không có"); tích ở tiêu đề mục là chọn cả mục.
- Mỗi việc: chấm màu, tên việc (bấm sang trang việc), nhãn trạng thái, số đoạn. Mỗi đoạn: vị trí (tổ hợp nhiều tệp: thêm tên tệp), chữ.
- Chọn một đoạn: tô đậm trên tệp (các đoạn khác mờ đi), cuộn tới; đoạn ở tệp khác thì đổi tệp. Bấm lại đoạn đang chọn: bỏ chọn. Dưới đoạn đang chọn: "Trích bởi <người>" hoặc "AI trích"; **Sửa** (ô chữ, Hủy / Lưu), **Xóa** khi sửa được đoạn trích của việc đó (`canEditCites`, [03](03-quyen.md)). Sửa lưu ngay, không chờ 10 giây; xóa thì đoạn ẩn ngay, chờ 10 giây ở thanh Hoàn tác của hệ thống (nổi trên Trình Preview) rồi mới gửi ([09](09-quy-uoc-giao-dien.md); khác bản mẫu: bản mẫu xóa ngay, dòng báo Hoàn tác riêng trong Trình Preview).
- Chân bảng: ▲ ▼ qua lại các đoạn đang hiện (theo tìm, lọc), "n / N" (chưa chọn: "N đoạn"); nút **+ Thêm đoạn trích** khi có việc nhận được đoạn trích (xem dưới); mở từ trang nguồn thì luôn có (tạo được việc mới từ đoạn trích).
- Chưa có đoạn trích: "Chưa có đoạn trích. Bấm Thêm đoạn trích, rồi bôi đen hoặc khoanh vùng ngay trên tệp." (không thêm được: "Các đoạn trích của công việc trong nhóm sẽ hiện ở đây."). Tìm, lọc không ra: "Không có đoạn trích khớp".

### Chế độ Thêm

Bảng đổi thành **Thêm đoạn trích** (nút ‹ Đoạn trích để quay lại), 3 bước:

1. **Chọn trên tệp**, tùy loại tệp:

| Tệp | Cách chọn | Vị trí lưu | Ghi bằng lời |
|---|---|---|---|
| PDF, Word | Bôi đen, qua nhiều đoạn, nhiều trang được | Trang đầu (và trang cuối nếu khác) | Trang 2 · Trang 2–3 |
| Excel | Nhấn giữ một ô rồi kéo (điện thoại: kéo trên ô là chọn, cuộn bảng bằng cột số dòng / hàng tên cột) | Sheet + vùng ô | Sheet Phân công, ô B4:D4 |
| Ghi âm | Bôi đen lời thoại; lấy trọn các câu bị bôi | Giờ bắt đầu – kết thúc | 00:14:05 → 00:14:32 |
| Ảnh | Kéo khung; chữ lấy từ các dòng có tâm trong khung | Khung theo % | Vùng khoanh trên ảnh |
| Video, phần tiếng | Như ghi âm: bôi đen lời thoại (cần transcript) | Giờ bắt đầu – kết thúc | 00:14:05 → 00:14:32 |
| Video, phần hình | Như ảnh: dừng ở khung hình cần trích, kéo khung (đang phát mà kéo thì video tự dừng), gõ câu trích | Thời điểm + khung theo % | Khung hình 00:00:12 |

2. **Kiểm tra nội dung**: ô chữ hiện chữ trong vùng chọn, **sửa được** nếu máy đọc sai; vùng không có chữ thì gõ câu trích.
3. **Cho công việc**: chọn việc nhận đoạn trích, chỉ việc mình sửa được đoạn trích (`canEditCites`), cùng nhóm: nhóm **Đang gắn nguồn này** (việc thuộc tổ hợp chứa nguồn cũng tính) và **Việc khác trong nhóm (sẽ gắn nguồn này)** (chỉ việc chưa có nguồn, tổ hợp, tệp riêng nào: mỗi việc một nguồn). Tệp riêng của tổ hợp: chỉ việc thuộc tổ hợp; tệp riêng của việc: chỉ việc có tệp đó; tệp gốc của nguồn trong Trình Preview của tổ hợp: như mở từ nguồn đó. Mặc định: việc đang mở. Mở từ form việc: chỉ việc đang soạn, không chọn.
   Mở từ trang nguồn, hoặc Trình Preview của tổ hợp ở trang tổ hợp: dưới ô chọn việc thêm nút **＋ Việc mới từ đoạn trích này** (khác bản mẫu: bản mẫu không có), bấm được khi đã chọn và có chữ. Bấm: form Thêm việc nổi lên trên Trình Preview (Trình Preview vẫn mở bên dưới), chọn sẵn nguồn này / tổ hợp này (Thuộc nhóm như + Thêm việc ở trang nguồn / trang tổ hợp, [04](04-cong-viec.md)), đoạn vừa chọn thành đoạn trích nháp của việc đang soạn, lưu cùng việc khi bấm Thêm. Thêm xong: về Trình Preview ở chế độ Thêm, bỏ chỗ đã chọn để trích tiếp, chỉ có toast thêm việc của form; đóng form: về như trước khi bấm (giữ chỗ đã chọn).

- Bấm **+ Thêm đoạn trích**: lưu vào việc; việc chưa gắn nguồn này thì gắn luôn. Vẫn ở chế độ Thêm, toast "Đã thêm vào <việc>. Chọn tiếp nếu cần trích thêm." (khác bản mẫu: bản mẫu báo bằng dòng xanh trong bảng; lỗi vẫn là dòng đỏ trong bảng). **Xong**: về chế độ Xem.
- Mất tệp, tệp chưa xem trước được, ghi âm chưa có transcript: không chọn được, bước 1 ghi lí do. Video chưa có transcript: vẫn trích phần hình được, bước 1 nhắc dán transcript để trích lời nói.
- Việc đang soạn ở form việc: đoạn trích chỉ ghi vào form, lưu cùng việc khi bấm Thêm / Lưu.

## Xóa

| Xóa | Bị chặn khi | Kèm theo |
|---|---|---|
| Nguồn | Còn **bất kì** việc nào gắn nguồn (mọi nhóm): nút khóa, "Đang có công việc gắn nguồn này" | Bỏ nguồn khỏi mọi tổ hợp |
| Tổ hợp | Còn bất kì việc nào thuộc tổ hợp: "Đang có công việc thuộc tổ hợp này" | Xóa luôn tệp riêng |
| Nhóm | — | Hỏi cách xử lí nguồn, tổ hợp của nhóm (bên dưới) |

Nút xóa nguồn, tổ hợp (người sửa được: `canEditItem`, [03](03-quyen.md)):
- Trang nguồn, trang tổ hợp: nút **Xóa** ở đầu trang. Bị chặn: nút khóa, lí do ở title.
- Kho nguồn, Nguồn của tôi: nút thùng rác cuối dòng nguồn (trước "Chi tiết ›"), góc dưới phải thẻ tổ hợp; bị chặn thì khóa (mờ). Bảng Nguồn trong tổ hợp không có nút xóa.
- Bấm là chờ 10 giây hoàn tác ([09](09-quy-uoc-giao-dien.md)): nút đổi thành "Đang chờ xóa", dòng / thẻ mờ đi. Xóa xong mà đang ở trang đó thì về trang trước.
- Xóa nguồn: xóa tệp gốc trên máy chủ. Xóa tổ hợp: xóa tệp riêng trên máy chủ.

Xóa nhóm (chỉ chủ nhóm):
- Xóa theo nhóm: **mọi việc** (kể cả chưa xong), lịch, vai trò, thành viên.
- Hộp hỏi lại kể số việc (số việc chưa xong), số nguồn, số tổ hợp của nhóm.
- Nguồn, tổ hợp của nhóm, chọn một (nhóm không có nguồn, tổ hợp thì không hỏi):
  - **Chuyển về cá nhân** (mặc định): về nhóm cá nhân của người tạo (tài khoản người tạo không còn: của chủ nhóm). Vẫn chia sẻ cho các nhóm đã chia sẻ.
  - **Xóa cùng nhóm**: xóa hẳn (cả tệp trên máy chủ); riêng nguồn, tổ hợp đang được việc ở nhóm khác dùng (việc gắn nguồn, việc thuộc tổ hợp) thì vẫn chuyển về cá nhân. Hộp hỏi ghi số nguồn, tổ hợp đó.
- Bỏ nhóm bị xóa khỏi danh sách chia sẻ của mọi nguồn, tổ hợp.

## Kho nguồn, Nguồn của tôi

- **Kho nguồn** (thẻ của nhóm): nguồn, tổ hợp của nhóm và nhóm khác chia sẻ cho.
- **Nguồn của tôi**: gom mọi nhóm mình xem được nguồn; dòng phụ ghi nhóm sở hữu, nhóm được chia sẻ.
- Thẻ **Dung lượng**: tổng, chia theo Văn bản / Ghi âm / Video / Hình ảnh / **Tệp riêng** (của tổ hợp và của việc mình xem được, ở các nhóm của trang) / **Google Drive**. Các loại chỉ tính tệp tải lên; tệp trên Drive gom vào phần Google Drive (cỡ tệp theo Drive), để thấy người dùng tải lên hay dùng Drive. Bấm một phần để lọc (Google Drive lọc theo cột Tệp gốc; Tệp riêng lọc thẻ tổ hợp Có tệp riêng). Góc phải ghi số to là dung lượng tải lên (chiếm máy chủ), sau đó số nhỏ "/ tổng" gồm cả Drive, vd **7.5 MB** / 7.7 MB.
- Bảng nguồn tìm, lọc, sắp xếp, phân trang. Tổ hợp hiện dạng thẻ.
- **Dòng nguồn hai tầng**: tầng trên là các cột; tầng dưới là thông tin phụ, trải hết bề ngang dòng, không chia cột, **mỗi thông tin một dòng**: nhóm (Kho nguồn: "Nhóm A chia sẻ" ở nguồn nhóm khác chia sẻ; Nguồn của tôi: "Nhóm A", dòng dưới "Chia sẻ cho B, C") · **Tag:** · bảng Nguồn trong tổ hợp: tên tệp gốc. Không có thông tin phụ thì không có tầng dưới. Hai tầng là một dòng: di chuột sáng cả hai, bấm chỗ nào cũng mở trang nguồn.
- Cột **Tệp gốc** (cả bảng nguồn trong tổ hợp): **nơi lưu luôn hiện** (nhãn **Drive**, hoặc "Tải lên"; bản chép từ Drive là Tải lên, di chuột thấy nguồn gốc); trạng thái **Mất tệp** / **Tệp đã sửa** là nhãn phụ đứng sau, không thay chữ nơi lưu. Sắp xếp theo nơi lưu. Lọc: Tải lên · Google Drive · Mất tệp · Tệp đã sửa (Tải lên / Google Drive tính cả nguồn đã mất tệp theo cách lưu).
