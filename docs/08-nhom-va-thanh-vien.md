# 8. Nhóm và thành viên

## Tạo, sửa nhóm

| Ô | Luật |
|---|---|
| Tên nhóm | Bắt buộc, đặt tùy ý (trùng tên nhóm khác được) |
| Mã | Bắt buộc, đứng cạnh tên, sau dấu `#`: 3–10 chữ cái (có dấu được) hoặc số, không có khoảng trắng, kí hiệu. Tạo nhóm thì gợi ý sẵn 4 số ngẫu nhiên. **Tên + mã** không trùng nhóm khác (không phân biệt hoa thường), trùng thì báo "Đã có nhóm <tên>#<mã>." |
| Hiển thị | **Riêng tư**: chỉ vào khi được mời; **chỉ thành viên thấy nhóm** (người ngoài tìm không ra, không thấy tên ở bất kì danh sách nào, trừ khi được mời) · **Công khai**: ai cũng tìm thấy, vào hoặc xin vào được |
| Duyệt | Chọn nhiều: **Lúc vào**, **Lúc ra**; không chọn là vào, ra tự do |

- **Mã nhóm**: phần sau dấu `#`, như `Phòng Đào tạo#2611`, `CLB Pháp luật cộng đồng#CLB`, `Phòng Đào tạo#HồChíMinh`. Để phân biệt các nhóm trùng tên. Sửa nhóm (`manage`) đổi được cả tên lẫn mã. Nhóm cá nhân không có mã.

  ```
  Tên nhóm *                         Mã *
  [Phòng Đào tạo                ]    [# VN2 ]
                                     3–10 chữ cái hoặc số, có dấu được.

  Phòng Đào tạo #2611      ← mã chữ mờ, sau tên
  Phòng Đào tạo #VN2       ← nhóm khác, cùng tên
  ```

  Hiện ở: đầu trang nhóm, thẻ nhóm ở Nhóm của tôi (nhóm của bạn, lời mời, chờ duyệt, kết quả tìm), hộp Sửa nhóm (dòng gợi ý), câu báo Đã tạo nhóm. Chỗ khác (ô chọn nhóm, menu, tên nhóm trên tin) chỉ ghi tên.
- Ai cũng tạo được nhóm. Người tạo là chủ nhóm, vai trò Trưởng nhóm (đủ quyền).
- Sửa nhóm: `manage`. Xóa nhóm: chủ nhóm ([06](06-nguon.md), mục Xóa).
- **Chuyển chủ nhóm**: chủ nhóm chọn thành viên khác. Vai trò giữ nguyên; chủ nhóm mới được xóa nhóm, chuyển tiếp.
- **Bầu chủ nhóm**: khi tài khoản của chủ nhóm bị xóa (mục Xóa tài khoản dưới).

  ```
  Chủ nhóm bị xóa tài khoản
     │
     ▼
  Nhóm chưa có chủ nhóm, mở bầu 1 ngày
     │   thành viên vào trang nhóm → hộp "Bầu chủ nhóm" chặn trang (như hộp "Nhóm cần thông tin của bạn"), bầu xong mới dùng tiếp
     ▼
  Chốt khi mọi thành viên đã bầu, hoặc hết 1 ngày
     → người nhiều phiếu nhất làm chủ nhóm; hòa (kể cả không ai bầu: mọi người 0 phiếu) thì bốc ngẫu nhiên trong số người hòa
  ```

  | Mục | Luật |
  |---|---|
  | Bầu ai | Mọi thành viên, bầu cho chính mình được. Mỗi người một phiếu, bầu rồi không đổi |
  | Hộp Bầu chủ nhóm | Ô tìm thành viên theo tên (không phân biệt hoa thường, dấu), danh sách thành viên (họ tên, vai trò), số người đã bầu / tổng, giờ hết hạn. Không hiện ai được bao nhiêu phiếu. Chọn một người · **Bầu**. Lưu ngay, không hoàn tác. Chỉ chặn trang nhóm, như hộp thông tin |
  | Người vào nhóm khi đang bầu | Cũng phải bầu; tính vào tổng số người |
  | Người rời / bị bỏ khi đang bầu | Phiếu của họ và phiếu bầu cho họ bị bỏ; rời xong mà mọi người còn lại đã bầu thì chốt luôn |
  | Đang bầu | Chưa có chủ nhóm nên không ai xóa nhóm, chuyển chủ nhóm được; thông tin nhóm ghi Chủ nhóm "Đang bầu". Máy chủ kiểm hết hạn mỗi 10 phút (cùng lúc nhắc hạn, [12](12-thong-bao.md)) |
  | Chốt xong | Báo mọi thành viên "<Tên> là chủ nhóm mới" ([12](12-thong-bao.md)) |
- **Chủ nhóm tạm giữ quyền quản lí**: nhóm không còn ai có quyền Quản lí nhóm (người quản lí cuối cùng bị xóa tài khoản) thì chủ nhóm tạm có quyền Quản lí nhóm dù vai trò không có, và mọi thành viên được báo. Hết tạm khi có thành viên mang vai trò có Quản lí nhóm (chủ nhóm đổi vai trò cho người khác hoặc cho mình). Đang bầu thì chủ nhóm mới tạm giữ khi bầu xong.

## Vào nhóm

```
Được mời ──(Nhận lời)──┐
                       ├──▶ nhóm yêu cầu thông tin? ──có──▶ điền (đóng hộp = không vào)
Nhóm công khai         │                                         │
 ──(Tham gia)──────────┘                                         ▼
                                    nhóm Duyệt lúc vào? ──có──▶ yêu cầu chờ duyệt (kèm thông tin đã điền)
                                            │                    (kể cả được mời, ai mời cũng vậy)
                                            └──không──▶ vào luôn, mở trang nhóm
```

| Bước | Luật |
|---|---|
| Mời | `invite` hoặc `manage`, không ở nhóm cá nhân. Gõ **email** của tài khoản (mọi tên miền, vd `@gmail.com`, `@hcmulaw.edu.vn`): đúng dạng, có tài khoản, chưa ở nhóm / chưa được mời / chưa xin vào. Người có `manage` chọn luôn vai trò |
| Nhóm của tôi | Hiện lời mời (Nhận lời · Từ chối), yêu cầu đang chờ duyệt. Thẻ nhóm mình chưa ở ghi số thành viên, trừ nhóm riêng tư (người ngoài không biết nhóm riêng tư có bao nhiêu người; máy chủ không gửi số). Ô **tìm nhóm** (từ 2 kí tự) lọc mọi mục trên trang (lời mời, nhóm mình đang ở kể cả riêng tư, đang chờ duyệt) và tìm nhóm công khai mình chưa ở, chưa được mời, chưa xin vào; nhóm riêng tư chỉ thành viên tìm thấy. Lọc các mục trên trang: gõ tên, `#mã` hoặc cả hai `Phòng Đào tạo #2611` (tên chứa chữ gõ, mã khớp phần đầu). Nhóm công khai mình chưa ở: phải gõ **đủ tên và mã** `Phòng Đào tạo #2611` (tên, mã bằng đúng), gõ đại vài chữ không ra. Không phân biệt hoa thường, dấu. Nhóm công khai mình chưa ở chỉ hiện khi tìm, cuộn tới đâu tải tới đó. Bấm vào ô tìm mà chưa gõ gì: xổ xuống **Tìm kiếm gần đây** (tối đa 5 nhóm đã bấm vào khi đang tìm: mở trang nhóm, Nhận lời, Tham gia; lưu trên trình duyệt, riêng từng tài khoản; nút × bỏ một nhóm). Bấm nhóm mình đang ở thì mở trang nhóm, nhóm khác thì điền `Tên #mã` vào ô tìm |
| Vai trò người mới | Vai trò người mời chọn; không có thì vai trò chưa có quyền nào; không có nữa thì vai trò cuối |
| Hủy lời mời | Người mời (lời mời của mình), người duyệt (mọi lời mời) |
| Duyệt / Từ chối | `approveMembers` hoặc `manage`. Người duyệt xem được thông tin người xin vào đã điền |

**Chặn trang nhóm**: thành viên còn thiếu thông tin **bắt buộc** (vd nhóm vừa thêm trường mới) thì vào trang nhóm sẽ bị hộp "Nhóm cần thông tin của bạn" chặn, điền xong mới dùng tiếp. **Chỉ chặn trang nhóm**: các trang "của tôi" (Tin của tôi, Việc của tôi) vẫn hiện tin, việc của nhóm đó; đăng tin vào nhóm đó từ Tin của tôi vẫn được (để không bỏ lỡ tin, việc).

## Rời nhóm, bỏ khỏi nhóm

| Thao tác | Luật |
|---|---|
| Rời nhóm | Mọi thành viên (trừ nhóm cá nhân). Nhóm duyệt lúc ra thì gửi yêu cầu (dải nhắc có **Hủy yêu cầu**); không thì hỏi lại rồi rời |
| Bỏ khỏi nhóm | `manage`, có hoàn tác |
| Chặn | Chủ nhóm, người quản lí cuối cùng không rời / bị bỏ được ([03](03-quyen.md)) |
| Hệ quả | Việc đã giao, chưa xong của người đó về Chờ duyệt để giao lại ([04](04-cong-viec.md)) |
| Nguồn đọc tệp Drive của người rời / bị bỏ | Thành **Mất tệp** ở nhóm đó (nhóm duyệt khi rời: lúc được duyệt; bị bỏ: hết 10 giây hoàn tác). Hộp Rời nhóm báo trước ([06](06-nguon.md), mục Trang Tôi, rời nhóm). Có tệp thành Mất tệp thì báo thành viên còn lại "<Tên> đã rời nhóm · N tệp Drive thành Mất tệp" ([12](12-thong-bao.md)) |

## Thẻ Thành viên

**Danh sách thành viên** (`viewMembers` hoặc `manage`):

| Cột | Ghi chú |
|---|---|
| Họ tên | Kèm nhãn Bạn, Chủ nhóm |
| Vai trò | |
| Việc chưa xong | Số việc người đó thực hiện hoặc theo dõi, chưa xong (Đã giao, Đang làm; như khung Theo nhóm của Việc của tôi) |
| Thông tin | Chỉ khi có `viewInfo`: **Đủ** / **Thiếu N** (nhóm không yêu cầu gì: —) |

- Ô thao tác: link **Xem thông tin** (`viewInfo`) / **Điền thông tin** (dòng của mình, không cần quyền); nút **⋯** gồm Đổi vai trò (`manage`), Chuyển chủ nhóm (chủ nhóm, dòng người khác), Bỏ khỏi nhóm (`manage`; chủ nhóm, người quản lí cuối cùng thì khóa kèm lí do). Không có mục nào thì không có nút ⋯.
  - **Đổi vai trò**: hộp chọn một vai trò của nhóm. Người quản lí cuối cùng đổi sang vai trò không có Quản lí nhóm thì báo dưới ô "Nhóm phải còn ít nhất một người có quyền Quản lí nhóm."
  - **Chuyển chủ nhóm**: hộp hỏi lại "Chuyển chủ nhóm?".
  - Cả ba chờ 10 giây hoàn tác; trong lúc chờ dòng mờ đi, xong thì dòng chớp sáng. Tự bỏ mình khỏi nhóm thì xong về Nhóm của tôi.
- Tìm (theo họ tên, vai trò), lọc, sắp xếp, phân trang ở máy chủ. Mặc định xếp theo vai trò (thứ tự ở thẻ Thiết lập), rồi họ tên A → Z. Nút **Mời thành viên**.
- Người không có `manage`: dòng ghi chú cuối khung "Chỉ vai trò có quyền Quản lí nhóm mới bỏ người khỏi nhóm, đổi vai trò được."
- **Xuất Excel**: đúng các dòng đang khớp tìm / lọc, theo thứ tự đang sắp, mọi trang. Không có dòng nào khớp thì nút khóa.
  - Đầu sheet: Nhóm, Tìm kiếm, Bộ lọc, Số thành viên x/y, Xuất bởi.
  - Cột: STT, Họ tên (+ "(Chủ nhóm)"), Email, Vai trò, Việc chưa xong.
  - Có `viewInfo`: thêm cột Thông tin và mỗi trường thông tin một cột (ngày dd/mm/yyyy, tệp ghi tên tệp, nhãn trong ngoặc; CCCD ghi đủ số).
  - Tên tệp `thanh-vien-<tên nhóm bỏ dấu, nối gạch ngang>.xlsx`, vd `thanh-vien-phong-dao-tao.xlsx`. Máy chủ dựng file; bấm là mở trình xem tệp (xem trước gần đúng, chỉ hiện chữ trong ô), nút **Tải về** ở trình xem.

**Chờ xử lí** (chỉ hiện khi có việc chờ): xin vào, xin rời (Duyệt / Từ chối), lời mời chưa nhận (Hủy lời mời). Cũ trước; cuộn tới đâu tải tới đó. Người chỉ mời / duyệt được mà không xem được danh sách thì thẻ chỉ có khung này.

**Công việc theo thành viên** (`viewMembers`): lưới nhiệt người × thời gian.
- Kì: Năm (cột tháng) · Tháng (cột tuần, hoặc theo ngày) · Tuần (cột ngày).
- Đếm vai trò: Thực hiện · Theo dõi · Cả hai (vừa làm vừa theo dõi một việc tính 1).
- Trạng thái: Tất cả · Chưa xong · Đã xong. Chọn được từng tên việc.
- Việc tính theo ngày kết thúc (hạn chót, hoặc lúc kết thúc của khung thời gian). Việc lặp mỗi lần tính một, nên "một việc cả đợt" hay "mỗi buổi một việc" ra cùng số.
- Cột **Lượt đăng kí** sau Tổng việc (chỉ khi đếm Thực hiện / Cả hai): số việc tự đăng kí đang xem (theo Trạng thái, ô Việc) mà người đó đã bấm Đăng kí, có lần (ngày kết thúc) trong kì; kể cả việc đã chốt người.
- Hàng xếp: nhiều việc trước, bằng nhau thì nhiều lượt đăng kí trước, rồi theo tên.
- Chỉ là số liệu, đếm mọi việc của nhóm. Mở được việc nào vẫn theo quyền xem việc.
- Bấm tên một người: sang Phân công, lọc việc của người đó.
- Xuất Excel: sheet đầu là tổng, mỗi việc đang chọn một sheet; ô tô màu như lưới nhiệt. Xuất xong mở trình xem tệp như Danh sách thành viên.

## Thẻ Thiết lập

Mọi thành viên xem được; sửa cần `settings`.

**Vai trò**: bảng Vai trò · Quyền · Số người (tìm theo tên vai trò, quyền; Sắp xếp, Lọc, phân trang; chưa sắp xếp thì theo thứ tự vai trò của nhóm). Vai trò không có quyền nào ghi "Chỉ việc của mình". Cuối dòng: Sửa · Xóa.
Form vai trò: tên (không trùng vai trò khác của nhóm, không phân biệt hoa thường), chọn quyền theo bốn mục Nhóm / Công việc / Nguồn / Tin tức, mỗi quyền có mô tả; dưới cùng ghi việc ai trong nhóm cũng làm được.
Bỏ Quản lí nhóm ở vai trò quản lí cuối cùng còn người thì báo "Nhóm phải còn ít nhất một vai trò có quyền Quản lí nhóm và có người."
Xóa: chỉ vai trò không còn ai, nhóm còn ít nhất một vai trò (nút Xóa khóa kèm lí do). Lời mời đang chọn vai trò bị xóa thì dùng vai trò mặc định lúc vào.
Thêm, sửa, xóa vai trò chờ 10 giây hoàn tác.

**Thông tin thành viên phải cung cấp**: Họ tên, Email luôn có; rồi các trường của nhóm. Thêm / sửa trường như soạn câu hỏi:

| Ô | Luật |
|---|---|
| Tên trường | Bắt buộc |
| Kiểu | 10 kiểu ([02](02-mo-hinh-du-lieu.md)) |
| Mô tả ngắn | Không bắt buộc |
| Chữ gợi ý | Kiểu gõ chữ |
| Các lựa chọn | Chọn một / Chọn nhiều: ít nhất 2. Enter thêm dòng, dán nhiều dòng = nhiều lựa chọn |
| Tệp | Định dạng cho phép (PDF · Ảnh PNG, JPG · Word · Excel · Ghi âm · Video; ít nhất một, mặc định PDF và Ảnh), tối đa mỗi tệp (MB, từ 1 đến 50, mặc định 10) |
| Bắt buộc | Công tắc |

Máy chủ chỉ giữ cài đặt hợp với kiểu: chữ gợi ý chỉ ở kiểu gõ chữ, các lựa chọn chỉ ở Chọn một / Chọn nhiều (cắt khoảng trắng, bỏ ô trống, bỏ trùng; không có dấu phẩy), định dạng và dung lượng chỉ ở Tệp.
Dòng trường kiểu Tệp ghi thêm định dạng, dung lượng, vd "PDF, Ảnh PNG, JPG · tối đa 10 MB". Nhóm đổi định dạng / dung lượng sau khi đã có người nộp: tệp đã nộp giữ nguyên.
Mỗi trường một dòng: ô kiểu, tên, kiểu, mô tả ngắn, các lựa chọn; nhãn Bắt buộc / Không bắt buộc; sửa, bỏ. Thêm, sửa trường lưu ngay; bỏ trường chờ 10 giây hoàn tác.

Bỏ trường: giá trị trong hồ sơ của thành viên giữ nguyên, chỉ bỏ liên kết với nhóm.

## Hồ sơ Tôi và điền thông tin cho nhóm

**Trang Tôi**:
- Họ tên sửa được (ít nhất 2 chữ, như Cổng xử lí đơn); Email lấy từ tài khoản Google, không sửa được.
- Các trường, mỗi trường nhiều giá trị (vd 2 số điện thoại), có **nhãn** (Cá nhân, Công việc). ★ chọn **giá trị chính**.
- Mỗi giá trị ghi nhóm nào đang dùng.
- Xóa giá trị / trường đang được nhóm dùng thì báo trường nào ở nhóm nào sẽ thiếu.
- Khung bên phải, mục **Nhóm**: các nhóm mình đang ở (không có nhóm cá nhân), mỗi nhóm một mục: tên nhóm (bấm để mở trang nhóm), vai trò của mình, thông tin đã cung cấp cho nhóm. Các mục cách nhau bằng đường kẻ ngang, **không viền khung**; không có thanh tiến độ, không ghi số x/y. Vai trò ở từng nhóm chỉ hiện ở đây, không hiện ở menu tài khoản (ở nhiều nhóm thì menu dài).

```
Phòng Đào tạo                 Xem / đổi
Trưởng phòng                                vai trò của mình
● Đủ 1 trường bắt buộc                      chấm xanh
───────────────────────────────────────
Cộng tác viên                 Điền ngay
Điều phối
● Thiếu Số tài khoản nhận thù lao           chấm đỏ, kể tên trường thiếu
Chưa điền 3 trường không bắt buộc           chỉ khi có
```
  Nhóm không có trường nào: "Nhóm không yêu cầu thông tin", không có nút.
- Mục **Google Drive** (luôn có, nút **+ Thêm tài khoản**): mỗi tài khoản một mục, cùng kiểu với mục nhóm (email, "N nguồn · M nhóm", nút rút phích cắm = Ngắt kết nối); mở ra thì danh sách nhóm thụt vào, có vạch dọc bên trái, mỗi nhóm một dòng có **Ngừng chia sẻ**, nhóm đã ngừng có **Chia sẻ lại** ([06](06-nguon.md)).

```
▲ leminhanh@gmail.com
1 nguồn, 1 tổ hợp · 1 nhóm ⌃          🔌
│ Phòng Đào tạo         Ngừng chia sẻ
│ 1 nguồn, 1 tổ hợp
```

**Điền thông tin cho nhóm**: mỗi trường chọn nguồn giá trị:

| Nguồn | Lưu | Khi sửa ở trang Tôi |
|---|---|---|
| **Từ trang Tôi** | Liên kết tới một giá trị trong hồ sơ | Nhóm thấy giá trị mới; xóa thì nhóm thành thiếu |
| **Tự điền** | Chỉ cho nhóm này, không vào trang Tôi | Không ảnh hưởng |
| **+ Thêm giá trị mới** / **+ Tạo trường mới** | Thêm vào trang Tôi rồi liên kết | |

Câu Chọn một / Chọn nhiều: giá trị trong hồ sơ chỉ dùng được khi chữ trùng lựa chọn của nhóm.

**Gợi ý giá trị** lần đầu điền (`suggestInfo`):
1. Trường cùng tên, cùng kiểu ở nhóm khác đã liên kết giá trị nào thì lấy giá trị đó.
2. Trường cùng kiểu, tên gần giống trong hồ sơ (bỏ dấu; SĐT ~ Số điện thoại, Căn cước ~ CCCD, Năm sinh ~ Ngày sinh) → giá trị đầu tiên dùng được.
3. Hồ sơ chỉ có một trường cùng kiểu, và kiểu đó là Số điện thoại / Email → lấy giá trị đầu tiên dùng được. Kiểu khác phải trùng tên (tránh gợi ý CCCD cho Số tài khoản).

**Trường kiểu Tệp** (trang Tôi và điền cho nhóm): giá trị là **một tệp**.
- Chọn bằng khung kéo thả như form nguồn; chọn xong hiện dòng tệp (bấm tên để mở trình xem tệp, nút gỡ). Chọn tệp khác thì thay tệp cũ.
- Trang Tôi nhận mọi định dạng của nguồn (PDF, Word, Excel, ghi âm, video, ảnh), tối đa 50 MB. Điền cho nhóm: theo định dạng, dung lượng của trường; **Từ trang Tôi** chỉ hiện các tệp hợp định dạng, dung lượng.
- Trang Tôi, hộp xem thông tin: giá trị hiện là dòng tệp, bấm để xem. Xuất Excel danh sách thành viên ghi tên tệp.
- Chọn tệp thì tệp chỉ nằm ở trình duyệt (xem trước được); bấm lưu thì gửi một lần cùng giá trị / câu trả lời, như mọi chỗ có tệp trong ứng dụng (nguồn, tổ hợp, báo cáo tiến độ). Tệp không còn dùng ở đâu (thay tệp, xóa giá trị, rời nhóm, bỏ trường…) thì máy chủ xóa.
- **Ai xem được tệp**: chính chủ; người xem được thông tin của người đó ở nhóm đang dùng tệp (xem dưới). Người khác: 404 như tệp không có.

**Xem thông tin một thành viên**: như xem lá đơn. Câu trả lời trong khung xám; câu chọn hiện các lựa chọn (khóa). Thông tin của mình ghi nguồn giá trị và có nút Sửa. Thông tin người khác **không ai sửa được**. CCCD che mặc định (chỉ 4 số cuối), bấm **Hiện CCCD** để xem đủ ([10](10-ban-mau-va-ban-that.md)). Người duyệt xem được thông tin người xin vào (link Xem thông tin ở khung Chờ xử lí).

Rời nhóm, bị bỏ khỏi nhóm, yêu cầu vào bị từ chối / hủy: thông tin đã cung cấp cho nhóm bị xóa (giá trị trong hồ sơ Tôi giữ nguyên).

## Quản lí tài khoản

Trang **Cấu hình › Quản lí tài khoản** (`#cauhinh/tai-khoan`; đường dẫn cũ `#cauhinh/nguoi-dung` vẫn mở được), chỉ Admin. Giống trang Quản lí tài khoản của Cổng xử lí đơn.

```
‹ Quay lại Cấu hình
┌ Quản lí tài khoản ↻ ─────────────────────────────── [+ Tạo tài khoản] ┐
│ [🔍 Tìm theo họ tên, email, vai trò, số điện thoại, CCCD] [Sắp xếp] [Lọc] [Hiện CCCD] │
│ HỌ TÊN           EMAIL                 VAI TRÒ      SỐ ĐIỆN THOẠI  CCCD          THAM GIA          │
│ Lê Minh Anh Bạn  leminhanh@gmail.com   (Admin)      0911234567     ••••••••0137  02/03/2026  [Sửa] [Xóa] │
│ Bùi Gia Bảo      buigiabao@gmail.com   (Người dùng) 0918641969     ••••••••0959  Chưa đăng nhập [Sửa] [Xóa] │
└───────────────────────────────────────────────────────────────────────┘
```

| Phần | Luật |
|---|---|
| Bảng | Họ tên (tài khoản của mình có nhãn **Bạn**), Email, Vai trò (nhãn: Người dùng xám, Admin xanh đậm), Số điện thoại, CCCD, **Tham gia**; ô trống ghi "—". Tìm, sắp xếp, lọc (chọn sẵn cột Vai trò), phân trang như các bảng khác; mặc định xếp theo Tham gia mới nhất lên đầu, cùng lúc thì họ tên A → Z |
| SĐT, CCCD | Giá trị đầu tiên của trường Số điện thoại, CCCD ở hồ sơ Tôi |
| **Tham gia** | Giờ, ngày tạo tài khoản (`hh:mm · dd/mm/yyyy`): tự đăng nhập Google lần đầu thì là ngày vào app, Admin tạo thì là ngày tạo. Admin tạo mà người đó chưa đăng nhập lần nào: "Chưa đăng nhập". Sắp xếp theo ngày được |
| **Hiện CCCD** | CCCD mặc định che, chỉ hiện 4 số cuối; bấm để hiện đủ (tìm được theo CCCD khi đang hiện), bấm lại **Ẩn CCCD** |
| **+ Tạo tài khoản** | Hộp **Tạo tài khoản mới**: Họ và tên (bắt buộc, "Ghi đầy đủ, có dấu, đúng như trên CCCD"), Email (bắt buộc, không trùng tài khoản khác, không đổi được sau khi tạo), Số CCCD (12 chữ số), Số điện thoại (không bắt buộc), Vai trò (mặc định Người dùng). Lần đầu đăng nhập, người được tạo vẫn qua màn Bổ sung thông tin để xác nhận ([10](10-ban-mau-va-ban-that.md)) |
| Nút **Sửa** cuối dòng | Hộp **Sửa thông tin tài khoản**: như trên; email khóa ("Lấy từ tài khoản Google, không sửa được"). Vai trò khóa khi là tài khoản của mình, hoặc là Admin cuối cùng (ghi lí do dưới ô) |
| Lưu | 10 giây hoàn tác. Xóa SĐT / CCCD: bỏ giá trị đầu ở hồ sơ, trừ khi giá trị đó đang cung cấp cho nhóm |
| Nút **Xóa** cuối dòng | Không hỏi lại, 10 giây hoàn tác (mục Xóa tài khoản dưới). Khóa ở tài khoản của mình: "Không xóa được tài khoản của chính mình" |
| Không phải Admin | Không thấy thẻ ở Cấu hình; mở thẳng đường dẫn thì báo "Chỉ Admin xem được trang này." |

Khác Cổng: không bấm dòng để mở trang thông tin người đó (app chưa có trang thông tin người khác); vai trò chỉ có Admin / Người dùng; có cột Tham gia; xóa được tài khoản.

### Xóa tài khoản

Bấm **Xóa** là chờ 10 giây hoàn tác (dòng mờ, "Đang chờ xóa"), không hỏi lại; hết 10 giây thì xóa:

| Phần | Luật |
|---|---|
| Ở mỗi nhóm | Như bị bỏ khỏi nhóm: bỏ khỏi thành viên, thông tin đã cung cấp, lời mời / yêu cầu; việc đã giao chưa xong về Chờ duyệt; tệp Drive thành Mất tệp |
| Chủ nhóm | Nhóm còn người khác: mở **Bầu chủ nhóm** (trên); còn đúng một người thì người đó làm chủ nhóm luôn. Nhóm chỉ còn mỗi người bị xóa: xóa nhóm (như Xóa nhóm, xóa cùng nhóm) |
| Người quản lí cuối cùng | Chủ nhóm tạm giữ quyền quản lí (trên) |
| Dữ liệu của nhóm | Giữ: việc, nguồn, tổ hợp, tin, lịch sử, báo cáo tiến độ, đoạn trích, tệp đã tải lên máy chủ. Tên người bị xóa hiện "<Tên> (đã xóa)" |
| Dữ liệu cá nhân | Xóa: nhóm cá nhân (việc, nguồn, tổ hợp, tin cá nhân), hồ sơ Tôi, tài khoản Google Drive, Google Calendar, link iCal, thiết bị nhận thông báo, thông báo |
| Nguồn, tổ hợp cá nhân đã chia sẻ, đang được nhóm khác dùng (gắn vào việc, nằm trong tổ hợp của nhóm đó) | Chuyển sang thuộc nhóm đó (nhiều nhóm dùng: nhóm dùng trước; nhóm còn lại vẫn trong danh sách chia sẻ). Chưa ai dùng: xóa cùng nhóm cá nhân |
| Tin cá nhân đã chia sẻ | Xóa |
| Email | Dùng lại được: đăng nhập Google bằng email đó, hoặc Admin tạo lại, thì là tài khoản mới |
| Báo | Mỗi nhóm bị ảnh hưởng một tin gộp cho mọi thành viên còn lại, chỉ ghi dòng có xảy ra ở nhóm đó ([12](12-thong-bao.md)). Tin "Có việc cần giao lại" vẫn gửi như rời nhóm |

```
Tài khoản Lê Văn An đã bị xóa
Nhóm Phòng Đào tạo:
· Đang bầu chủ nhóm mới (hết hạn 13/12 09:00)
· Chủ nhóm Bùi Gia Bảo tạm giữ quyền quản lí
· 2 việc về Chờ duyệt
· 3 tệp Drive thành Mất tệp
· 1 nguồn chuyển sang thuộc nhóm
· Bỏ 2 nguồn, 1 tin được chia sẻ cho nhóm
```
