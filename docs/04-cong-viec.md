# 4. Công việc

## Trạng thái

Trạng thái **lưu** (`status`) có 5 giá trị. Trạng thái **hiện** có 8, tính từ trạng thái lưu và thời gian (`stOf` trong `js/domain/task-status.js`):

| Hiện | Khi nào |
|---|---|
| Chờ duyệt | `status = proposed` |
| Đang mở đăng kí | `status = signup` |
| Đã giao | `status = assigned`, chưa tới hạn |
| Đang làm | `status = doing`, chưa tới hạn |
| Sắp tới hạn | Chưa xong, còn ≤ 3 ngày tới hạn chót (`SOON_DAYS`) |
| Quá hạn | Chưa xong, đã qua hạn chót |
| Hoàn thành đúng hạn | `status = done`, `doneAt ≤ due` (hoặc không có hạn) |
| Hoàn thành trễ hạn | `status = done`, `doneAt > due` |

Thứ tự ưu tiên khi tính: Chờ duyệt / Đang mở đăng kí → Hoàn thành → Quá hạn → Sắp tới hạn → trạng thái lưu.

## Vòng đời

```
                 có quyền Duyệt và giao ─────────────┐
                                                     ▼
 Thêm việc ──▶ Chờ duyệt ──(Duyệt và giao)──▶ Đã giao ──(mọi người tiếp nhận)──▶ Đang làm
 (chỉ Thêm việc)                               │                                   │
                                               │                (người thực hiện báo xong phần mình,
 Mở đăng kí ──▶ Đang mở đăng kí ──(Chốt người)─┘                 người theo dõi Xác nhận hoàn thành)
                                                                                   ▼
                                                                              Hoàn thành
```

### Thêm việc

Form Thêm việc có ô **Thuộc nhóm** (khác bản mẫu: bản mẫu thêm vào nhóm đang xem, không có ô này), như ô Thuộc nhóm của Thêm nguồn ([06](06-nguon.md)):

- Gồm **Cá nhân** và mọi nhóm mình đang ở. Chọn sẵn chỗ đang đứng: trang nhóm (thẻ Phân công, Lịch) → nhóm đó; Việc của tôi → Cá nhân; trang nguồn → nhóm sở hữu nguồn (nguồn cá nhân của mình: Cá nhân; mình chỉ xem nhờ nhóm được chia sẻ: nhóm được chia sẻ đầu tiên mình ở, theo tên).
- Chọn nhóm mình không có quyền Thêm việc: báo lỗi "Bạn không có quyền Thêm việc ở nhóm này.", khóa nút Thêm; người dùng đổi sang nhóm khác (vd Cá nhân).
- Nguồn đang chọn ở ô Nguồn mà nhóm đã chọn không dùng được (không phải nguồn của nhóm, không được chia sẻ cho nhóm): báo lỗi "Nhóm này không dùng được nguồn đang chọn.", khóa nút Thêm.
- Đổi nhóm thì form đổi theo quyền ở nhóm mới (bảng dưới); ô Tag, Phân công, Nguồn theo nhóm mới (Tag, Phân công về trống).
- Sửa việc: ô này hiện nhóm của việc, khóa ("Không đổi được nhóm sau khi thêm."), như mọi form Sửa ([09](09-quy-uoc-giao-dien.md), mục Form).

| Người thêm có | Kết quả |
|---|---|
| Chỉ `create` | Việc vào **Chờ duyệt**. Chọn trước được phân công như người duyệt (giao cho người hoặc cho thành viên tự đăng kí; người không bắt buộc) và thời gian (hạn chót hoặc khung thời gian). Phân công chưa có hiệu lực: người được chọn chưa thấy việc, chưa tiếp nhận, chưa ai đăng kí được; duyệt xong mới giao / mở đăng kí. Nút "Thêm, chờ duyệt". |
| `create` + `approve` | Chọn người theo dõi, người thực hiện, giao ngay. Nút "Thêm và giao". Hoặc chọn **Cho thành viên tự đăng kí** ([05](05-dang-ki-ca-va-lich.md)): mở đăng kí ngay, nút "Mở đăng kí". |
| Nhóm cá nhân | Mình làm, mình theo dõi; vào thẳng **Đang làm**. |

Người tạo tự nhận phần của mình: là người thực hiện thì đã tiếp nhận; là người theo dõi thì đã tiếp nhận theo dõi. Ai cũng đã tiếp nhận thì vào thẳng Đang làm.

Ô bắt buộc: **Tên công việc**, **Nội dung** (soạn có định dạng), **Thời gian**. Khi có ô người: **Theo dõi** (một người), **Thực hiện** (ít nhất một người).

### Ô Thời gian

Chọn một trong hai:

| Kiểu | Nghĩa |
|---|---|
| **Hạn chót** | Làm xong trước một thời điểm. Có **Cả ngày** (bỏ giờ, hạn là hết ngày 23:59; khác bản mẫu). Hiện trên Lịch như docs 05 (khác bản mẫu: bản mẫu không hiện). |

Cột **Thời hạn** của bảng việc: việc có hạn chót tính theo hạn chót, việc có khung thời gian tính theo lúc kết thúc; lọc theo ngày (bỏ giờ), sắp xếp theo cả giờ.

| **Khung thời gian** | Từ – Đến, như sự kiện của lịch, hiện trên Lịch. Hạn chót = lúc kết thúc. Có **Cả ngày** (bỏ giờ), **Lặp lại** (hằng ngày, các thứ trong tuần, hằng tháng, hằng năm). |

Lặp lại:
- Không lặp: liên tục từ lúc bắt đầu tới lúc kết thúc.
- Lặp: mỗi ngày lặp, từ giờ bắt đầu tới giờ kết thúc, trong khoảng ngày đã chọn. Phải có ít nhất một ngày lặp trong khoảng. Hạn chót là lúc kết thúc của lần cuối.
- Kiểu lặp, mốc là ngày bắt đầu (vd Thứ Bảy 05/12):

  | Kiểu | Lựa chọn | Ví dụ |
  |---|---|---|
  | Hằng ngày | | |
  | Các thứ trong tuần | chọn thứ | Thứ Hai, Thứ Tư hằng tuần |
  | Hằng tháng | Vào: cùng ngày · cùng thứ, cùng tuần thứ mấy · cùng thứ, tuần cuối (chỉ khi ngày bắt đầu ở 7 ngày cuối tháng) | Ngày 5 · Thứ Bảy đầu tiên · Thứ Hai cuối cùng |
  | Hằng năm | | Ngày 05/12 hằng năm |

  Tháng không có ngày đó (vd ngày 31) thì bỏ qua tháng đó; 29/02 chỉ lặp năm nhuận. Đổi ngày bắt đầu thì các lựa chọn đổi theo.
- Việc mới lặp lại hỏi **Tạo thành**: *một việc cho cả đợt*, hoặc *mỗi buổi một việc riêng* (tách thành nhiều việc, cùng đầu việc = tên việc).

### Ô Nguồn

Hiện khi có quyền xem nguồn. Ba thẻ: **Tệp riêng** (một tệp chỉ của việc này) · **Nguồn riêng lẻ** (đúng một nguồn) · **Tổ hợp nguồn** (một tổ hợp, việc lấy mọi nguồn của tổ hợp). Mỗi việc chỉ có một trong ba (hoặc không có); lưu theo thẻ đang mở, thứ ở thẻ khác bị bỏ. Muốn nhiều tệp thì dùng tổ hợp. Mỗi nguồn, tệp có nút **+ Thêm đoạn trích**. Có quyền Thêm, sửa nguồn thì tạo được nguồn / tổ hợp mới ngay trong form. Chi tiết: [06](06-nguon.md).

### Duyệt và giao

Trang việc Chờ duyệt có khung **Dự kiến giao việc**: người theo dõi, cách chọn người thực hiện (giao cho người: người thực hiện · cho thành viên tự đăng kí: số người cần, hạn đăng kí), thời gian (hạn chót · khung thời gian). Người thêm việc và người có `approve` thấy khung giống nhau, còn Chờ duyệt thì đổi được rồi bấm **Lưu** (chưa chốt, chưa ai phải tiếp nhận). Người chỉ thấy việc nhờ `seeAll`: xem, không đổi được.

Người có `approve` bấm **Duyệt và giao** (phải đủ người theo dõi, người thực hiện) → Đã giao, mọi người được chọn phải tiếp nhận; chọn tự đăng kí thì nút là **Duyệt và mở đăng kí** → Đang mở đăng kí. Ghi `approvedBy`, `approvedAt`, `assignedAt` (mở đăng kí: chưa có `assignedAt`).

### Tiếp nhận

Ở Đã giao, mỗi người bấm nút của mình ở đầu trang việc:
- **Tiếp nhận (theo dõi)**: người theo dõi.
- **Tiếp nhận (thực hiện)**: từng người thực hiện.

Đủ người theo dõi và mọi người thực hiện đã tiếp nhận thì chuyển **Đang làm**.

### Làm và hoàn thành

- Người thực hiện: **Báo xong phần việc của tôi** (ghi `fin[người]`).
- Người theo dõi: **Xác nhận hoàn thành**, chỉ mở khi mọi người thực hiện đã báo xong. → Hoàn thành, ghi `doneAt`.
- Ô tích ở danh sách làm cùng việc này (xem [01](01-tong-quan.md), mục Danh sách việc).
- **Báo cáo tiến độ**: người thực hiện, người theo dõi, khi Đã giao / Đang làm. Có nội dung (định dạng), tệp đính kèm, hoặc cả hai (mục dưới).

### Báo cáo tiến độ

- **Ai, khi nào**: người thực hiện, người theo dõi, khi việc Đã giao / Đang làm (kể cả Sắp tới hạn, Quá hạn). Nút **Thêm báo cáo** ở đầu mục.
- **Mục Báo cáo tiến độ** ở trang việc, dưới Nội dung: mọi người xem được việc đều thấy. Ẩn khi việc Chờ duyệt, Đang mở đăng kí; việc về Chờ duyệt vì có người rời nhóm thì vẫn hiện (4g). Mỗi báo cáo một dòng: ai, lúc nào, nội dung, tệp; cũ nhất ở trên. Chưa có thì ghi "Chưa có báo cáo."
- **Hộp Thêm báo cáo tiến độ**: tên việc, dòng "Nhập nội dung, đính kèm tệp, hoặc cả hai.", ô Nội dung báo cáo (định dạng như nội dung việc), **Tệp đính kèm** (tải lên từ máy như bản mẫu, không lấy từ Google Drive; định dạng, cỡ như tệp gốc của nguồn; tối đa 10 tệp; bấm tên để xem, gỡ được). Phải có nội dung hoặc tệp. Bấm **Gửi báo cáo** thì đóng hộp, chờ 10 giây hoàn tác rồi mới gửi.
- **Tệp đính kèm** lưu ở máy chủ như tệp tải lên khác (Mất tệp, Tệp đã sửa như tệp gốc). Ai xem được việc thì xem được tệp; xóa việc thì xóa tệp. Không tính vào thẻ Dung lượng nguồn.
- Gửi rồi không sửa, không xóa (như bản mẫu). Bản thật lưu bảng riêng (`TaskReport`), không vào Lịch sử.

### Sửa, đổi người, xóa

| Thao tác | Ai | Ghi chú |
|---|---|---|
| Sửa (cả form) | `canEditCites`: việc chưa xong; người duyệt hoặc người thêm (người theo dõi, người thực hiện thì không) | Người duyệt sửa được cả người làm |
| Sửa (chỉ tag) | Mọi người xem được việc, kể cả việc Hoàn thành | Mở cùng form Sửa: mọi ô khóa, chỉ ô **Tag cá nhân** đổi được; đầu form ghi "Bạn chỉ đổi được tag." |
| Đổi người | `approve`, việc đã giao chưa xong | Người còn giữ thì giữ mốc tiếp nhận, xong phần việc. Người mới phải tiếp nhận; chưa đủ thì về Đã giao. Đổi người theo dõi thì người mới phải tiếp nhận lại |
| Xóa | `approve`, hoặc người thêm (không phải việc AI) | Có 10 giây hoàn tác |

- Nút **Sửa** ở đầu trang việc: ai xem được việc cũng có (mục trên). **Xóa** ở đầu trang việc; **Đổi người** ở mục Người liên quan (việc Đã giao, Đang làm). Việc Chờ duyệt: người duyệt có thêm nút Sửa ở mục Nội dung; đổi người ở khung Dự kiến giao việc.
- Hộp Sửa: Thuộc nhóm (khóa), tên, nội dung, các ô tag (mục Tag công việc), thời gian, nguồn; người duyệt sửa việc đã giao thì có thêm ô Theo dõi, Thực hiện (như Đổi người). Cách chọn người làm, số người cần, hạn đăng kí không sửa ở đây.
- Sửa, đổi người không ghi vào Lịch sử (như bản mẫu). Xóa là xóa hẳn việc, kể cả Lịch sử.

## Tag công việc

Gắn tag cho việc theo mảng (VD: Khảo thí, Tốt nghiệp, Đăng ký học phần) để lọc cho dễ. Mỗi việc gắn được **nhiều tag** (tối đa 10); bỏ trống được.

| Loại | Danh sách nằm ở | Ai thấy | Ai tạo, đổi tên, xóa |
|---|---|---|---|
| Tag của nhóm | Nhóm (`taskTags`) | Mọi người thấy việc | Người có quyền **Thêm việc** (`create`) |
| Tag cá nhân | Nhóm cá nhân của mình | Chỉ mình | Chính mình |

```
Tag công việc                  3 tag
 ◆ Khảo thí            5   ✎ 🗑
 ◆ Tốt nghiệp          3   ✎ 🗑
 ◆ Đăng ký học phần    3   ✎ 🗑
 ◆ Chưa có tag         1
 [+ Tạo tag]

Ô Tag (form việc, trang việc):  [Khảo thí ×] [Tốt nghiệp ×] [gõ để tìm hoặc tạo tag…]
                                 └─ Tuyển sinh · Đăng ký học phần · + Tạo tag “Tuyển…”
```

| Chỗ | Luật |
|---|---|
| Khung **Tag công việc** | Ở thẻ Phân công (tag của nhóm) và Việc của tôi (tag cá nhân). Mỗi tag một dòng: số việc có tag đó, màu chấm theo thứ tự; dòng cuối **Chưa có tag**. Việc nhiều tag được đếm ở mỗi tag, nên khung **không có tỉ lệ %**. Bấm một dòng để lọc danh sách việc, bấm lại thì bỏ. Nút ✎ đổi tên, 🗑 xóa, **+ Tạo tag** chỉ hiện với người sửa được |
| Ô **Tag** | Các tag đang gắn hiện thành nhãn, mỗi nhãn có nút × để bỏ. Gõ vào ô để tìm trong danh sách (không phân biệt hoa thường, dấu), bấm một dòng để gắn. Người tạo được tag thì có dòng cuối **+ Tạo tag “<chữ đang gõ>”** (Enter khi không có dòng nào khớp cũng là tạo); gõ trùng tên tag đã có thì gắn tag đó. Đủ 10 tag thì không gắn thêm |
| Form việc | Trong vùng Công việc (sau Nội dung) có hai ô: **Tag nhóm <tên nhóm của việc>** (form Thêm: nhóm đang chọn ở Thuộc nhóm; khóa khi không sửa được việc: "Cần quyền sửa việc để đổi.") và **Tag cá nhân** ("Chỉ mình bạn thấy."; luôn đổi được). Việc cá nhân chỉ có ô Tag cá nhân. Tag mới chỉ lưu khi bấm Lưu / Thêm; Sửa: hết 10 giây hoàn tác thì lưu việc rồi lưu Tag cá nhân (chỉ khi có đổi) |
| Trang việc, khung Thông tin chung | Dòng **Tag nhóm <tên nhóm>** và **Tag cá nhân**, cùng tên như ô ở form; chỉ hiện nhãn (chưa có: "—"), đổi ở form Sửa |
| Danh sách việc | Dòng **Tag:** dưới dòng nguồn (không có tag thì không có dòng): mỗi tag một nhãn chỉ có viền, không nền, kèm biểu tượng tag cùng màu với tag đó ở khung Tag công việc. Các trang "của tôi" hiện tag cá nhân, trang nhóm hiện tag của nhóm |
| Bảng, lọc | Cột **Tag** (chỉ lọc, không sắp xếp): lọc một tag là các việc có tag đó; Trống là việc chưa có tag. Trang "của tôi": lọc theo tag cá nhân |
| Tên | Bắt buộc, tối đa 60 kí tự, không trùng tên tag khác trong cùng danh sách (không phân biệt hoa thường) |
| Đổi tên | Mọi việc có tag đó hiện tên mới |
| Xóa | Việc không bị xóa, chỉ bỏ tag đó khỏi việc (việc không còn tag nào thì về **Chưa có tag**); hoàn tác được. Đang lọc theo tag đó thì bỏ lọc. Xóa tag cá nhân thì bỏ luôn ở các việc của nhóm khác mình đã gắn |

- Tạo, đổi tên, xóa tag đều chờ 10 giây hoàn tác (như mọi thao tác). Đang chờ xóa thì dòng ở khung mờ đi.
- Số việc ở khung **Tag công việc** đếm mọi việc mình thấy ở trang đó, không theo lọc. Đang lọc theo một tag thì số việc ở từng nhóm của Danh sách công việc (Cần thực hiện, Quá hạn…) đếm theo lọc.
- Việc cá nhân: không có ô / dòng Tag nhóm (tag của việc cá nhân là tag cá nhân).
- Bản thật lưu ở bảng `Tag` (loại `task`, theo nhóm; tag cá nhân là tag của nhóm cá nhân) và bảng `TaskTag` (việc, tag). Tag của nhóm và tag cá nhân gắn cho một việc cùng nằm ở `TaskTag`, phân biệt bằng nhóm của tag: tag của nhóm cá nhân người nào thì chỉ người đó thấy. Tên không trùng nhờ khóa (nhóm, loại, tên chữ thường).

## Bảng việc, thống kê

Thẻ Phân công và Việc của tôi: hàng thống kê, rồi khung **Danh sách công việc** (ô tìm, Sắp xếp, Lọc, các nhóm theo trạng thái).

```
Theo trạng thái    22 việc   Theo nhóm      9 việc chưa xong   Tag công việc   3 tag
 (vành khuyên)  ■ Đã giao 3   ┌ Phòng Đào tạo  5 việc ┐            ◆ Khảo thí   5
                ■ Đang làm 6  │ ▬▬▬▬▬▬▬▬▬▬▬▬▬         │            …
                …             └ ● Đang làm 3 · ● Quá hạn 2 ┘
```

| Chỗ | Luật |
|---|---|
| Ô tìm | Tìm trong tên, nội dung, tag, người tạo, người theo dõi, người thực hiện, người đăng kí (Việc của tôi: thêm tên nhóm); không phân biệt hoa thường, dấu; chữ khớp tô vàng ở dòng việc |
| Cột (Sắp xếp, Lọc) | Công việc · Tag (chỉ lọc) · Tạo (người tạo, hoặc AI) · Ngày tạo · **Thời hạn** · Trạng thái · Theo dõi · Thực hiện (chỉ lọc) · Người liên quan (theo dõi hoặc thực hiện; chỉ lọc) · Nhóm (chỉ Việc của tôi). Nguồn, Loại nguồn thêm ở bước Nguồn. Người để lọc: thành viên nhóm (Việc của tôi: thành viên mọi nhóm của mình). Chưa sắp xếp: việc mới tạo lên trên |
| Nhóm của danh sách | Số việc ở từng nhóm (Cần thực hiện, Quá hạn…) đếm theo tìm, lọc |
| Khung **Theo trạng thái** | Vành khuyên và chú thích: số việc, tỉ lệ từng trạng thái hiện. Chờ duyệt chỉ có khi mình có quyền Duyệt và giao việc hoặc Xem mọi việc (Việc của tôi: ở bất kì nhóm nào). Di chuột lên lát hoặc dòng chú thích thì hai bên làm nổi nhau. Bấm dòng để lọc theo trạng thái, bấm lại thì bỏ |
| Khung **Theo nhóm** (chỉ Việc của tôi) | Mỗi nhóm mình ở (kể cả Cá nhân) một thẻ: số việc đang mở đăng kí của nhóm và việc chưa xong mình thực hiện hoặc theo dõi (Đang mở đăng kí, Đã giao, Đang làm, Sắp tới hạn, Quá hạn), thanh chia đoạn theo trạng thái, số từng trạng thái. Xếp nhiều việc lên trước, bằng nhau thì nhiều Quá hạn trước, rồi theo tên. Nhiều nhóm thì cuộn trong khung. Bấm thẻ để lọc theo nhóm, bấm lại thì bỏ. Tên dài bị cắt: di chuột (điện thoại: chạm một lần, chạm lại mới lọc) thì hiện đủ tên |
| Bấm để lọc | Bấm ô thống kê là thêm điều kiện "=" ở tầng ngoài của bảng Lọc (thay điều kiện cùng cột ở tầng đó); bảng Lọc thấy và sửa được điều kiện này |
| Số ở các khung thống kê | Đếm mọi việc mình thấy ở trang đó, không theo tìm, lọc |

## Người rời nhóm: giao lại

Khi một người rời nhóm (tự rời hoặc bị bỏ), mọi việc **đã giao, chưa xong** có người đó (theo dõi hoặc thực hiện) **về Chờ duyệt** (`sendBackToPending`):

```
Việc Đang làm: theo dõi An · thực hiện Bình, Chi
An rời nhóm
  → Chờ duyệt, ghi lần giao lại {at, doers: [], fol: An, from: 'doing'}
  → Bình, Chi vẫn xem được việc (chỉ xem) tới khi giao lại
  → người duyệt chọn người theo dõi mới rồi Duyệt và giao (hoặc Duyệt và mở đăng kí)
  → Đã giao: mọi người được chọn (kể cả Bình, Chi) tiếp nhận lại
```

- Lúc nào: tự rời (nhóm không duyệt lúc ra), được duyệt yêu cầu rời, bị bỏ khỏi nhóm.
- Nhiều người rời liên tiếp thì gộp vào cùng lần giao lại đang chờ (việc đang chờ giao lại mà thêm người rời cũng gộp; bản mẫu bỏ sót trường hợp này).
- Việc Chờ duyệt thường (chưa giao lần nào) có người rời trong khung Dự kiến giao việc: chỉ bỏ người đó khỏi khung, việc không đổi.
- Thông báo ở trang việc ghi rõ ai đã rời: "**Chờ duyệt.** Bình (thực hiện), An (theo dõi) đã rời nhóm. Người có quyền duyệt chọn người theo dõi, người thực hiện và hạn chót rồi bấm Duyệt và giao."
- Lịch sử thêm dòng **Về Chờ duyệt** (người: "Bình (thực hiện), An (theo dõi) rời nhóm", chấm màu Chờ duyệt); giao lại xong ghi Duyệt và giao như thường. Người phê duyệt (lần đầu) giữ nguyên.
- **Cùng một luật với Chờ duyệt thường**, không thêm luật riêng: việc như đóng băng. Người thêm việc, người có `approve` làm được như lúc đầu (sửa việc, đổi khung Dự kiến giao việc, Lưu; người có `approve` Duyệt và giao). Người còn lại (theo dõi, thực hiện) chỉ xem: vẫn thấy việc, vẫn ở Việc của tôi, mục Người liên quan, Báo cáo tiến độ vẫn hiện (vì việc đã có những thứ đó), nhưng không sửa, không gửi báo cáo được tới khi giao lại.
- Ai thấy việc cũng thấy ở nhóm **Cần giao lại** của danh sách; chỉ người có `approve` giao lại được.
- Khung **Dự kiến giao việc** điền sẵn người còn lại, chọn được cả hai cách như Chờ duyệt thường:
  - Giao cho người: Duyệt và giao → Đã giao, mọi người được chọn tiếp nhận lại, kể cả người cũ được giữ lại (mốc cũ chỉ còn ở Lịch sử). Ai không có trong danh sách mới thì không xem được việc nữa.
  - Cho thành viên tự đăng kí: Duyệt và mở đăng kí → Đang mở đăng kí, làm lại từ đầu: bỏ hết người thực hiện, mốc tiếp nhận của người theo dõi. Người cũ hết là người của việc, chỉ thấy việc như mọi thành viên; muốn làm thì đăng kí lại.
- Giao lại không xóa gì: người cũ vẫn ở Lịch sử (các mốc tiếp nhận, báo xong, dòng Về Chờ duyệt), người mới chỉ tiếp quản.

## Thông báo ở đầu trang việc

| Trạng thái | Câu |
|---|---|
| Đang mở đăng kí | N/cần người đã đăng kí, hạn đăng kí …. Hết hạn, người duyệt bấm Chốt người ở thẻ Phân công |
| Chờ duyệt | AI đề xuất từ nguồn / X thêm việc này. Người có quyền duyệt xem lại người, hạn rồi Duyệt và giao |
| Đã giao | Người theo dõi đã / chưa tiếp nhận; N/M người thực hiện đã tiếp nhận |
| Đang làm, Sắp tới hạn, Quá hạn | N/M người đã báo xong; còn / trễ bao lâu |
| Hoàn thành | Lúc nào, đúng hạn hay trễ bao lâu |

## Lịch sử việc

Mục **Lịch sử** ở khung Thông tin công việc: mỗi mốc một dòng (việc gì, ai, lúc nào), cũ nhất ở trên, chấm màu theo trạng thái việc chuyển sang. Mọi người xem được việc đều thấy.

Bản mẫu dựng lịch sử từ các mốc thời gian; bản thật ghi bảng sự kiện riêng (`TaskEvent`), mỗi thao tác ghi một dòng lúc làm:

| Sự kiện | Chữ | Chấm |
|---|---|---|
| Thêm việc, chỉ `create` | Thêm việc, chờ duyệt | Chờ duyệt |
| AI đề xuất (bước 11) | AI đề xuất | Chờ duyệt |
| Thêm và giao (cả nhóm cá nhân) | Tạo và giao | Đã giao |
| Thêm và mở đăng kí | Mở đăng kí | Đang mở đăng kí |
| Lưu khung Dự kiến giao việc | Lưu dự kiến giao việc (khác bản mẫu: bản mẫu không ghi) | — |
| Duyệt và giao | Duyệt và giao | Đã giao |
| Duyệt và mở đăng kí | Duyệt và mở đăng kí | Đang mở đăng kí |
| Tiếp nhận (cả người thêm tự nhận lúc thêm) | Tiếp nhận (theo dõi) / Tiếp nhận (thực hiện) | Đang làm |
| Báo xong phần việc | Báo xong phần việc | — |
| Xác nhận hoàn thành | Xác nhận hoàn thành | Hoàn thành đúng / trễ hạn |
| Người rời nhóm, việc về Chờ duyệt (mỗi lần giao lại một dòng) | Về Chờ duyệt · người: ai đã rời | Chờ duyệt |
| Chốt người (docs 05) | Chốt người | Đã giao |

Các mốc sau ghi thêm ở bước làm ra chúng: đăng kí, đã đọc, chốt người (bước 5). Báo cáo tiến độ có mục riêng, không vào Lịch sử.
