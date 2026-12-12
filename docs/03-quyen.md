# 3. Quyền

Có ba tầng, độc lập nhau:

| Tầng | Ai | Làm gì |
|---|---|---|
| **Admin ứng dụng** | `db.admins` | Chỉ trang **Quản lí tài khoản** (tạo, sửa, xóa tài khoản, đặt / bỏ Admin) và trang **Sao lưu** ([13](13-sao-luu.md)). Không có quyền gì đặc biệt trong nhóm. |
| **Chủ nhóm** | `team.owner` (mặc định người tạo; chủ nhóm bị xóa tài khoản thì nhóm bầu lại, [08](08-nhom-va-thanh-vien.md)) | **Xóa nhóm**, **chuyển chủ nhóm**. Không theo vai trò. Nhóm không còn ai có quyền Quản lí nhóm thì chủ nhóm tạm có quyền đó. |
| **Vai trò trong nhóm** | `member.role` | 14 quyền dưới đây, nhóm tự chọn cho từng vai trò. |

Mọi người dùng đều tạo được nhóm.

## 14 quyền

Code: `PERMS` trong `js/domain/permissions.js`. Mô tả dưới đây hiện đúng như trong form vai trò.

### Nhóm

| Mã | Tên | Được làm |
|---|---|---|
| `manage` | Quản lí nhóm | Bỏ người khỏi nhóm (trừ chủ nhóm); đổi vai trò từng người · Đổi tên nhóm; đặt công khai / riêng tư, duyệt vào, ra · Làm được mọi thứ của Mời thành viên, Duyệt thành viên · Luôn xem được thành viên và thông tin thành viên |
| `invite` | Mời thành viên | Mời bằng email của tài khoản; người được mời nhận lời, điền thông tin nhóm yêu cầu rồi mới vào · Nhóm duyệt khi vào: người được mời nhận lời rồi vẫn chờ duyệt · Hủy lời mời mình đã gửi |
| `approveMembers` | Duyệt thành viên | Duyệt, từ chối yêu cầu vào, rời (khi nhóm bật duyệt) · Xem thông tin người xin vào đã điền · Hủy mọi lời mời đang chờ |
| `viewMembers` | Xem thành viên | Thẻ Thành viên: danh sách, vai trò · Xuất Excel danh sách · Khung Công việc theo thành viên (chỉ số liệu; mở được việc nào vẫn theo Xem mọi việc) |
| `viewInfo` | Xem thông tin thành viên | Xem thông tin từng người đã cung cấp (chỉ xem) · Cột Thông tin (Đủ / Thiếu N) · Xuất Excel kèm thông tin · Cần thêm Xem thành viên để vào thẻ · Thông tin của chính mình thì luôn xem, điền được; thông tin người khác không ai sửa được |
| `settings` | Sửa thiết lập | Sửa thẻ Thiết lập: vai trò và quyền; thông tin thành viên phải cung cấp. Không có thì chỉ xem |

### Công việc

| Mã | Tên | Được làm |
|---|---|---|
| `seeAll` | Xem mọi việc | Thấy và mở mọi việc của nhóm, kể cả Chờ duyệt (chỉ xem, không duyệt). Không có thì chỉ thấy việc mình làm, theo dõi hoặc mình thêm |
| `create` | Thêm việc | Thêm việc bằng tay, hoặc AI trích việc từ nguồn (việc được giao trong nguồn, hoặc việc làm trên nguồn theo yêu cầu) · Chỉ có quyền này: việc vào Chờ duyệt, chọn trước được phân công, thời gian (chưa có hiệu lực, duyệt xong mới giao); đổi được ở khung Phân công khi còn Chờ duyệt · Có cả Duyệt và giao việc: tự chọn người, hạn và giao ngay · Gắn nguồn cần thêm Xem nguồn · Tạo, đổi tên, xóa **tag công việc** của nhóm ([04](04-cong-viec.md)) |
| `approve` | Duyệt và giao việc | Duyệt việc Chờ duyệt (cả việc về Chờ duyệt vì có người rời nhóm): đổi phân công, thời gian ở khung Phân công rồi Duyệt và giao · Sửa việc Chờ duyệt; đổi người của việc đã giao · Xóa việc người khác thêm; thêm, bớt đoạn trích |

### Nguồn

| Mã | Tên | Được làm |
|---|---|---|
| `viewSources` | Xem nguồn | Kho nguồn của nhóm, Nguồn của tôi · Xem nguồn, tổ hợp, tệp gốc · Gắn nguồn, tổ hợp có sẵn vào việc (không tạo mới) |
| `editSources` | Thêm, sửa nguồn | Mọi thứ của Xem nguồn · Thêm, sửa, xóa nguồn và tổ hợp · AI tóm tắt nguồn; sửa, xóa transcript · Tạo nguồn, tổ hợp mới ngay lúc thêm việc · Gắn, tạo, đổi tên, xóa **tag nguồn** của nhóm cho mọi nguồn, tổ hợp ở Kho nguồn của nhóm, kể cả của nhóm khác chia sẻ cho ([06](06-nguon.md)) · Chia sẻ cần thêm Chia sẻ nguồn |
| `shareSources` | Chia sẻ nguồn | Mọi thứ của Xem nguồn · Chọn nhóm khác được xem, trích dẫn nguồn và tổ hợp của nhóm · Nhóm được chia sẻ chỉ xem, trích dẫn vào việc; không sửa, xóa, chia sẻ tiếp được |

### Tin tức

| Mã | Tên | Được làm |
|---|---|---|
| `postNews` | Đăng tin | Viết tin ở thẻ Tin tức, kèm ảnh, PDF, Word, Excel, ghi âm, video; tệp hiện ngay trên tin · Sửa, xóa tin của mình · Chia sẻ tin (của nhóm khác hoặc cá nhân) vào nhóm này · Đọc tin, thả cảm xúc không cần quyền: ai trong nhóm cũng làm được · Tin Cá nhân không cần quyền |
| `manageNews` | Quản lí tin | Xóa tin của người khác (tin sai, tin cũ) · Gỡ tin nhóm khác / cá nhân chia sẻ vào nhóm này · Ghim tin vào nhóm, bỏ ghim · Không sửa được tin của người khác |

Nhóm mới: vai trò Thành viên có sẵn Đăng tin. Dữ liệu cũ: mọi vai trò được thêm Đăng tin, vai trò có Quản lí nhóm được thêm Quản lí tin (một lần).

## Quyền gộp (ai làm được gì)

| Việc | Điều kiện | Hàm |
|---|---|---|
| Vào Kho nguồn | `viewSources` hoặc `editSources` hoặc `shareSources` | `canSources` |
| Mời | Nhóm không phải nhóm cá nhân, và `invite` hoặc `manage` | `canInvite` |
| Duyệt vào / rời, hủy mọi lời mời | `approveMembers` hoặc `manage` | `canApproveMembers` |
| Xem danh sách thành viên | `viewMembers` hoặc `manage` | `canViewMembers` |
| Thẻ Thành viên hiện | Xem thành viên, hoặc mời / duyệt được | `canMembersTab` |
| Xem thông tin thành viên | `viewInfo` hoặc `manage` | `canViewInfo` |
| Xóa việc | `approve`, hoặc mình thêm việc đó (không phải việc AI) | `canDeleteTask` |
| Sửa việc, thêm / xóa đoạn trích | Việc chưa hoàn thành, và: `approve`; hoặc mình thêm việc (không phải việc AI). Người theo dõi, người thực hiện như nhau: không sửa (chỉ khác vai trò trong việc) | `canEditCites` |
| Sửa, xóa nguồn / tổ hợp | Của nhóm mình và `editSources` ở nhóm đó | `canEditItem` |
| Chia sẻ nguồn / tổ hợp | Của nhóm mình và `shareSources` ở nhóm đó | `canShareItem` |
| Xóa nhóm, chuyển chủ nhóm | Chủ nhóm (đang bầu chủ nhóm: chưa ai) | `canDeleteTeam` |
| Thẻ Tin tức | Nhóm không phải nhóm cá nhân | `hasNews` |
| Sửa tin | Mình đăng, và `postNews` | `canEditPost` |
| Xóa tin | Sửa được tin đó, hoặc `manageNews` | `canDeletePost` |

## Ai thấy việc nào

```
canSee(việc) = là thành viên nhóm của việc
           VÀ ( Xem mọi việc
              hoặc việc đang mở / đã mở đăng kí (có regs)
              hoặc mình là người thực hiện / người theo dõi
              hoặc việc Chờ duyệt và (mình duyệt được, hoặc mình thêm, không phải việc AI) )
```

- **Không ở nhóm của việc thì không thấy**, kể cả khi việc trích dẫn nguồn của nhóm mình (nguồn được chia sẻ).
- Việc không thấy thì **coi như không có**: không hiện ở trang nguồn, không đếm, không tính vào trạng thái "Đã trích việc".
- Ngoại lệ: chặn xóa vẫn tính mọi việc (vd không xóa được nguồn khi còn việc gắn, dù việc ở nhóm khác). Lúc đó chỉ báo "Đang có công việc gắn nguồn này", không lộ tên việc.

**Việc của tôi** (`isMine`): việc mình thực hiện, theo dõi; ca mình đã đọc / đăng kí; việc Chờ duyệt mình duyệt được hoặc mình thêm. Gom từ mọi nhóm.

**Trạng thái Chờ duyệt** chỉ hiện ở thống kê, bộ lọc cho người có `approve` hoặc `seeAll`.

## Nhóm cá nhân

- Mỗi người một nhóm, đủ mọi quyền, chỉ mình mình.
- Không mời được ai, không hiện ở Nhóm của tôi.
- Thêm việc ở Việc của tôi (cả cách xem Lịch) là việc cá nhân: mình tự làm, tự theo dõi, vào thẳng Đang làm.
- Việc cá nhân gắn được mọi nguồn mình xem được ở mọi nhóm (Nguồn của tôi).

## Luật giữ nhóm luôn dùng được

| Chặn | Lí do hiện ở nút |
|---|---|
| Chủ nhóm rời nhóm / bị bỏ | "Bạn là chủ nhóm. Chuyển chủ nhóm cho người khác trước" |
| Người quản lí cuối cùng rời / bị bỏ | "Bạn là người quản lí cuối cùng. Giao quyền Quản lí nhóm cho người khác trước" |
| Xóa vai trò còn người giữ | "Còn N người giữ vai trò này" |
| Xóa vai trò cuối cùng | "Nhóm phải còn ít nhất một vai trò" |
| Bỏ Admin cuối cùng | "Ứng dụng phải còn ít nhất một Admin" |
| Xóa tài khoản của mình | "Không xóa được tài khoản của chính mình" |

Xóa tài khoản không bị các luật trên chặn: chủ nhóm thì nhóm bầu lại, người quản lí cuối cùng thì chủ nhóm tạm giữ quyền quản lí ([08](08-nhom-va-thanh-vien.md), mục Xóa tài khoản).

## Ví dụ: Phòng Đào tạo (dữ liệu mẫu)

| Vai trò | Quyền |
|---|---|
| Trưởng phòng | Tất cả |
| Người phê duyệt | Mời, Duyệt thành viên, Xem thành viên, Thêm việc, Duyệt và giao việc, Xem nguồn, Thêm, sửa nguồn, Chia sẻ nguồn, Đăng tin, Quản lí tin |
| Chuyên viên | Mời, Xem thành viên, Thêm việc, Xem nguồn, Đăng tin |

## Khi thêm chức năng trong nhóm

Cùng lần sửa phải cập nhật: chức năng thuộc quyền nào (hoặc thêm quyền mới vào `PERMS`, `PERM_GROUPS`), mô tả quyền, hàm `can…()`, chặn cả ở nút lẫn ở API.
