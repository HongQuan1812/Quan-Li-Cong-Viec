# 2. Mô hình dữ liệu

Bản mẫu giữ mọi thứ trong một đối tượng `db` (lưu ở `localStorage`). Dưới đây là từng đối tượng, đúng tên trường của bản mẫu, kèm gợi ý bảng cho PostgreSQL.

```
User ─┬─< Member >── Team ──< Role
      │                │
      │                ├──< Task >──< Cite (đoạn trích)
      │                │      └──< Report, Regive, Registration, Read
      │                ├──< Source >──< File
      │                ├──< Group >──< File (tệp riêng)
      │                ├──< TeamInfoField
      │                └──< Request (mời / xin vào / xin rời)
      └── Profile ──< ProfileField ──< ProfileValue
```

Thời gian ghi dạng `YYYY-MM-DDTHH:mm`, giờ Việt Nam. Bản thật nên lưu UTC, hiện theo giờ Việt Nam.

## Người dùng

| Trường | Kiểu | Ghi chú |
|---|---|---|
| `id` | chuỗi | |
| `name` | chuỗi | Họ tên |
| email | | Bản mẫu ghép từ họ tên (`userEmail`); bản thật lấy email Google |
| `completed` | đúng / sai | Bản thật: đã qua màn Bổ sung thông tin chưa ([10](10-ban-mau-va-ban-that.md), mục Bổ sung thông tin). Tài khoản tự tạo khi đăng nhập Google lần đầu, Admin tạo: sai |

`db.admins`: danh sách mã người dùng là **Admin** của ứng dụng. Luôn còn ít nhất một Admin.

## Nhóm (`db.teams`)

| Trường | Kiểu | Ghi chú |
|---|---|---|
| `id`, `name` | chuỗi | |
| `tag` | chuỗi | Mã nhóm sau `#`: 3–10 chữ cái (có dấu được) hoặc số ([08](08-nhom-va-thanh-vien.md)); `name` + `tag` không trùng nhóm khác (không phân biệt hoa thường); nhóm cá nhân không có. Dữ liệu cũ thiếu mã thì tự cấp 4 số lúc mở |
| `by` | người dùng | Người tạo |
| `owner` | người dùng | Chủ nhóm; không có thì là `by` |
| `createdAt` | thời gian | |
| `personal` | bool | Nhóm cá nhân (mã `p-<người dùng>`) |
| `visibility` | `'public' \| 'private'` | Công khai: ai cũng thấy khi tìm, vào / xin vào được. Riêng tư: chỉ vào khi được mời |
| `approveIn`, `approveOut` | bool | Vào / rời nhóm phải được duyệt |
| `roles` | `[{id, name, perms: [mã quyền]}]` | Ít nhất một vai trò |
| `members` | `[{user, role, info}]` | `info`: thông tin đã cung cấp cho nhóm (mục Thông tin thành viên) |
| `requests` | `[{id, type, user, by, role, info, at}]` | `type`: `invite` (chờ người được mời nhận) · `join` (chờ duyệt vào) · `leave` (chờ duyệt rời) |
| `infoFields` | `[TeamInfoField]` | Thông tin thành viên phải cung cấp |
| `taskTags` | `[{id, name}]` | Tag công việc của nhóm ([04](04-cong-viec.md), mục Tag công việc); tên không trùng trong nhóm. Ở nhóm cá nhân: tag cá nhân của người đó. Bản thật: bảng `Tag` loại `task` |
| `sourceTags` | `[{id, name}]` | Tag nguồn của nhóm, dùng chung cho nguồn và tổ hợp ([06](06-nguon.md), mục Tag nguồn). Ở nhóm cá nhân: tag cá nhân. Bản thật: bảng `Tag` loại `source` |

Nhóm mới: vai trò **Trưởng nhóm** (đủ quyền) và **Thành viên** (Mời thành viên, Xem thành viên, Thêm việc); người tạo là Trưởng nhóm.

## Việc (`db.tasks`)

| Trường | Kiểu | Ghi chú |
|---|---|---|
| `id` | số | Tăng dần (`db.next`) |
| `team` | nhóm | |
| `title` | chuỗi | Bắt buộc |
| `desc` | HTML | Nội dung (soạn có định dạng). Việc AI tạo chưa có `desc` thì nội dung là các đoạn trích nối lại |
| `status` | `proposed \| signup \| assigned \| doing \| done` | Trạng thái lưu. Trạng thái hiện (Sắp tới hạn, Quá hạn, Hoàn thành đúng / trễ hạn) **tính ra**, không lưu (xem [04](04-cong-viec.md)) |
| `ai` | bool | AI tạo |
| `by` | người dùng | Người thêm (việc AI: người bấm trích) |
| `createdAt` | thời gian | |
| `fol` | người dùng | Người theo dõi (một người) |
| `folOk` | thời gian \| false | Lúc người theo dõi tiếp nhận |
| `doers` | [người dùng] | Người thực hiện |
| `acc` | `{người: thời gian}` | Lúc từng người thực hiện tiếp nhận |
| `fin` | `{người: thời gian}` | Lúc từng người báo xong phần việc |
| `due` | thời gian | Hạn chót. Việc có khung thời gian: hạn chót là giờ kết thúc |
| `start`, `end` | thời gian | Khung thời gian (hiện trên Lịch) |
| `allDay` | bool | Cả ngày |
| `repeat` | `{days: [0..6]}` · `{month: 'date'\|'nth'\|'last'}` · `{year: true}` | Lặp theo thứ (0 = Thứ Hai) · hằng tháng · hằng năm. Mốc của tháng, năm là ngày bắt đầu |
| `series` | chuỗi | Đầu việc (tên chuỗi ca) |
| `need` | số | Số người cần (việc tự đăng kí), 1–30 |
| `closeAt` | thời gian | Hạn đăng kí |
| `regs` | `[{user, at}]` | Lượt đăng kí |
| `reads` | `[{user, at}]` | Ai đã đọc (đã mở trang ca, [05](05-dang-ki-ca-va-lich.md)) |
| `arranged` | `{người: lí do}` | Lí do được xếp khi Chốt người, vd "2 buổi trong tháng · đăng kí 01/12 08:10" |
| `tags` | [mã] | Tag của nhóm gắn cho việc (mã trong `taskTags` của nhóm của việc), tối đa 10; `[]` là chưa có. Việc cá nhân: tag cá nhân |
| `myTags` | `{người: [mã]}` | Tag cá nhân từng người gắn cho việc của nhóm (mã trong `taskTags` của nhóm cá nhân người đó); chỉ người đó thấy. Bản thật: `tags`, `myTags` cùng ở bảng `TaskTag` (việc, tag) |
| `srcs` | [nguồn] | Nguồn gắn với việc |
| `grp` | tổ hợp | Việc thuộc tổ hợp (khi đó `srcs` = các nguồn của tổ hợp) |
| `cites` | `[Cite]` | Đoạn trích |
| `reports` | `[{by, at, html, files}]` | Báo cáo tiến độ |
| `regives` | `[{at, doers, fol, from, by, doneAt}]` | Các lần về Chờ duyệt vì có người rời nhóm (xem [04](04-cong-viec.md)) |
| `approvedBy`, `approvedAt`, `assignedAt`, `doneAt` | | Mốc lịch sử |

### Đoạn trích (`Cite`)

| Trường | Ghi chú |
|---|---|
| `file` | Tệp chứa đoạn trích (tệp của nguồn, hoặc tệp riêng của tổ hợp) |
| vị trí | Một trong: `page` (PDF, Word; có thể `pageEnd`) · `sheet` + `range` (Excel, vd `B2:D2`) · `start` + `end` (ghi âm, lời nói của video, `HH:mm:ss`) · `box` `[x, y, rộng, cao]` theo % (ảnh) · `at` + `box` (khung hình của video: giây thứ mấy, lẻ tới phần nghìn) |
| `text` | Nguyên văn đoạn trích (sửa được nếu máy đọc sai) |
| `by` | Người thêm; AI trích thì không có ("AI trích") |
| `at` | Lúc thêm (bản thật; giữ thứ tự đoạn trích trong việc) |

## Nguồn (`db.sources`)

| Trường | Ghi chú |
|---|---|
| `id`, `team` | Nhóm sở hữu |
| `shared` | [nhóm] được chia sẻ |
| `type` | `Văn bản` (PDF, Word, Excel) · `Ghi âm` (mp3, m4a, wav) · `Video` (mp4, mov, webm) · `Hình ảnh` (png, jpg); **tính theo tệp gốc**, người dùng không chọn |
| `title`, `issuer` (chủ thể ban hành), `date` (ngày ban hành) | Bắt buộc |
| `files` | `[{id, name, size, missing?, changedAt?, drive?}]`, **mỗi nguồn một tệp**. `missing`: tệp tải lên không còn trên máy chủ (bản mẫu đặt sẵn; Mất tệp, [06](06-nguon.md)). `changedAt`: tệp tải lên đã sửa trên máy chủ sau khi thêm (lúc sửa; Tệp đã sửa). Tệp từ Google Drive có `drive: {account, fileId, by, modifiedAt, stopped?}` (email tài khoản, id tệp trên Drive, người chọn tệp, lần sửa cuối trên Drive lúc chọn hoặc lúc bấm Đã kiểm tra, đã ngừng chia sẻ với nhóm), không lưu ở máy chủ |
| `html`, `text` | Nội dung tóm tắt (HTML và chữ thường) |
| `transcript` | Transcript người dùng tạo / dán (ghi âm, video) |
| `noTranscript` | Đã xóa transcript mẫu |
| `by`, `createdAt` | |
| `tags` | `{nhóm: [mã]}` | Tag của từng nhóm có nguồn trong Kho nguồn (mã trong `sourceTags` của nhóm đó; nhóm cá nhân: tag cá nhân của người đó), mỗi nhóm tối đa 10. Bản thật: bảng `SourceTag` (nguồn, tag) |

## Tổ hợp (`db.groups`)

| Trường | Ghi chú |
|---|---|
| `id`, `team`, `shared`, `by`, `createdAt` | Như nguồn |
| `title` | Bắt buộc |
| `desc` | HTML |
| `srcs` | [nguồn]; một nguồn nằm được trong nhiều tổ hợp |
| `files` | Tệp riêng: chỉ thuộc tổ hợp, không vào Kho nguồn, xóa tổ hợp là xóa luôn. Cùng dạng tệp như nguồn (`missing?`, `changedAt?`, `drive?`) |
| `tags` | Như nguồn. Bản thật: bảng `SourceGroupTag` (tổ hợp, tag) |

## Tin tức (`db.posts`)

| Trường | Ghi chú |
|---|---|
| `id`, `team`, `by`, `at` | Nhóm sở hữu (nhóm cá nhân `p-<người>` là tin Cá nhân), người đăng, lúc đăng |
| `shared` | [nhóm], nhóm được chia sẻ: tin hiện thêm ở Tin tức của các nhóm này |
| `text` | Chữ thường, giữ xuống dòng |
| `files` | `[{id, name, size, img?, drive?}]`, nhiều tệp (tải lên hoặc Google Drive, như tệp gốc của nguồn). `img`: ảnh thu nhỏ lưu kèm (chỉ bản mẫu) |
| `reacts` | `{người: 'like' \| 'love' \| 'haha' \| 'wow' \| 'angry'}`, mỗi người một cảm xúc |
| `reads` | Bản thật: người đã đọc tin (tin đã hiện trên màn hình), lúc đọc ([11](11-tin-tuc.md), mục Tin chưa đọc) |
| `editedAt` | Lúc sửa gần nhất |

## Thông tin thành viên

**Trường của nhóm** (`TeamInfoField`): `{id, label, kind, req, help, placeholder, options, accept, maxMB}`.

| `kind` | Tên | Kiểm |
|---|---|---|
| `text` | Trả lời ngắn | |
| `long` | Trả lời dài | |
| `amount` | Số | vd 21 hoặc 52,5; có số âm |
| `number` | Chuỗi số | chỉ chữ số, giữ số 0 đầu (CCCD, MSSV) |
| `date` | Ngày | |
| `phone` | Số điện thoại | 10–11 chữ số, bắt đầu bằng 0 |
| `email` | Email | |
| `file` | Tệp | `accept`: PDF / Ảnh / Word / Excel / Ghi âm / Video; `maxMB` mặc định 10, tối đa 50 |
| `choice` | Chọn một | `options`, chỉ ở trường của nhóm |
| `multi` | Chọn nhiều | `options`, lưu nối bằng dấu phẩy |

**Hồ sơ Tôi** (`db.profiles[người]`): `{fields: [{id, label, kind, fixed, values: [{id, v, file, note}]}]}`.
- Luôn có một trường cố định Số điện thoại (không xóa được, giá trị không bắt buộc). Thông tin khác (CCCD, MSSV…) là trường thường: nhóm nào cần thì nhóm tự đặt trường, ai muốn lưu sẵn thì tự thêm vào hồ sơ.
- Mỗi trường nhiều giá trị; **giá trị đầu tiên là giá trị chính** (★).
- Kiểu của hồ sơ không có Chọn một / Chọn nhiều (lưu vào hồ sơ thì thành Trả lời ngắn).

**Giá trị đã cung cấp cho nhóm** (`member.info[trường của nhóm]`), một trong hai:
- `{f, v}`: nối tới giá trị trong hồ sơ. Sửa ở hồ sơ thì nhóm thấy giá trị mới; xóa ở hồ sơ thì nhóm thành thiếu.
- `{own: {v, file}}`: tự điền, chỉ lưu cho nhóm này.

## Gợi ý bảng cho database

| Bảng | Từ | Ghi chú |
|---|---|---|
| `User`, `AppAdmin` | người dùng, `db.admins` | `createdAt` là cột Tham gia ở Quản lí tài khoản. Xóa tài khoản: giữ dòng (việc, nguồn, lịch sử… của nhóm còn trỏ tới), ghi `deletedAt`, tên thêm " (đã xóa)", email đổi thành địa chỉ không dùng được để email cũ tạo lại được tài khoản mới ([08](08-nhom-va-thanh-vien.md)) |
| `Team`, `Role` (perms: mảng mã quyền), `Member` (user, team, role) | nhóm | Nhóm cá nhân: một dòng `Team` có `personal = true`. Đang bầu chủ nhóm: `Team.ownerId` trống, `ownerVoteEndsAt` là giờ hết hạn |
| `TeamOwnerVote` (nhóm, người bầu, người được bầu) | phiếu bầu chủ nhóm | Mỗi người một phiếu mỗi nhóm; chốt xong thì xóa ([08](08-nhom-va-thanh-vien.md)) |
| `MembershipRequest` (team, user, kind invite / join / leave, invitedBy, role; mỗi người một việc chờ ở một nhóm) | `requests` | Không đặt tên `TeamRequest` vì trùng tên body form nhóm |
| `TeamInfoField` (kiểu Tệp: accept, maxMB), `MemberInfo` (member, field, profileValue \| ownValue, ownFile) | | Tự điền kiểu Tệp: `ownFile` trỏ tới `FileObject` |
| `ProfileField`, `ProfileValue` (thứ tự để biết giá trị chính) | `profiles` | Kiểu Tệp: `ProfileValue.file` trỏ tới `FileObject`, `value` là tên tệp |
| `Task` | việc | `doers`, `acc`, `fin` → bảng `TaskDoer` (task, user, acceptedAt, finishedAt) |
| `TaskCite` (task, file, vị trí JSONB, text, by, at) | `cites` | Xóa việc thì xóa đoạn trích. Thêm đoạn trích vào việc chưa gắn nguồn: thêm dòng `TaskSource` |
| `TaskReport`, `TaskReportFile` (report, file, thứ tự: tệp đính kèm), `TaskRegistration`, `TaskRead`, `TaskRegive` | | |
| `TaskSource` (task, source) | `srcs` | Việc không thuộc tổ hợp: tối đa một nguồn |
| `Task.fileId` (kèm lúc, người thêm) | tệp riêng của việc | Một tệp chỉ của việc (thẻ Tệp riêng của ô Nguồn, [06](06-nguon.md)); các buổi tách từ một khung lặp lại dùng chung; việc có tệp riêng thì không có nguồn, tổ hợp |
| `Source`, `SourceShare` (source, team), `SourceTag` (source, tag) | nguồn | Thôi chia sẻ cho nhóm nào thì xóa dòng `SourceTag` có tag của nhóm đó |
| `Tag` (team, kind `task` / `source`, name, nameKey), `TaskTag` (task, tag) | `taskTags`, `sourceTags` | Tên không trùng trong (team, kind, nameKey). Xóa tag thì xóa các dòng gắn |
| `SourceGroup`, `SourceGroupItem` (group, source, thứ tự, lúc thêm, người thêm), `SourceGroupFile` (group, file: tệp riêng), `SourceGroupShare` (group, team), `SourceGroupTag` (group, tag) | tổ hợp | Việc thuộc tổ hợp: cột `Task.groupId` (kèm lúc, người chọn tổ hợp); dòng `TaskSource` của việc luôn là các nguồn của tổ hợp (sửa nguồn của tổ hợp thì đổi theo) |
| `Post` (team, by, at, text, editedAt), `PostShare` (post, team), `PostFile` (post, file, thứ tự), `PostTask` (post, task, thứ tự; khóa post + task), `PostSource` (post, source, thứ tự; khóa post + source), `PostSourceGroup` (post, group, thứ tự; khóa post + group), `PostReaction` (post, user, kind; khóa post + user), `PostRead` (post, user, at; khóa post + user), `PostTeamPin` (post, team, at, người ghim; khóa post + team), `PostUserPin` (post, user, at; khóa post + user) | `posts` | Xóa nhóm thì xóa tin, bỏ nhóm khỏi `PostShare`, `PostTeamPin`. Gỡ khỏi nhóm này: xóa dòng `PostShare`, `PostTeamPin` của nhóm đó. Xóa việc, nguồn, tổ hợp thì bỏ dòng `PostTask`, `PostSource`, `PostSourceGroup`. Người đăng xóa tài khoản: tin còn, người đăng trống |
| `FileObject` | mọi tệp | Như Cổng xử lí đơn: lưu ở ổ đĩa máy chủ. Mất tệp không lưu cột riêng: máy chủ biết khi đọc tệp. Tệp Drive: thêm `driveFileId`, tài khoản (`driveUserId` người chọn tệp, `driveGoogleSub`, `driveEmail`), `driveMimeType` (Docs / Sheets / Slides: export), `driveModifiedAt` (lần sửa lúc chọn), `driveWebViewLink`, `driveLostReason` (tệp đã xóa / ngắt kết nối / thu hồi quyền / ngừng chia sẻ / người thêm rời nhóm), `driveStopped` (ngừng chia sẻ với nhóm, hoặc người thêm rời / bị bỏ khỏi nhóm: máy chủ không đọc Drive cho tệp này nữa, giữ lí do mất tệp), không có tệp trên ổ (`storagePath`, mã băm trống) |
| `DriveAccount` (user, mã tài khoản Google `sub`, email, refresh token mã hóa) | `db.drive` (`{userId: [email]}`) | Mỗi người **nhiều** tài khoản Google đã kết nối, mỗi tài khoản một dòng; khóa user + `sub` ([10](10-ban-mau-va-ban-that.md), mục Bảo mật) |
| `NotifySetting` (user, nhắc trước: các lần nhắc tính bằng phút trước hạn, loại tin × kênh JSONB, giờ yên lặng kèm tin quá hạn vẫn gửi ngay, gom tin) | `db.notify` | Mỗi người một dòng, chỉ tạo khi đổi lần đầu; chưa có dòng thì dùng mặc định ([12](12-thong-bao.md)). Xóa tài khoản thì xóa theo |
| `CalendarAccount` (user, mã tài khoản Google `sub`, email, refresh token mã hóa, id lịch Công việc, lần ghi gần nhất, vấn đề) | `db.notify[…].cal.on` | Mỗi người **một** tài khoản Google Calendar; refresh token mã hóa như `DriveAccount`. Id lịch: lịch Công việc máy chủ tạo; người dùng xóa lịch thì tạo lại. Vấn đề `revoked`: Google thu hồi quyền, ngừng ghi tới khi kết nối lại ([12](12-thong-bao.md), mục Kênh Google Calendar). Xóa tài khoản thì xóa theo |
| `CalendarEvent` (user, khóa theo việc, id sự kiện trên Google, loại tin, nội dung đã ghi) | | Sự kiện máy chủ đã ghi lên lịch Công việc; khóa `task:<id việc>` (khung thời gian / hạn chót), `close:<id việc>` (hạn đăng kí). Giữ nội dung đã ghi để biết khi nào phải sửa. Ngắt kết nối thì xóa |
| `CalendarFeed` (user, mã link, lúc tạo, lần ứng dụng lịch tải gần nhất) | | Link iCal đăng kí theo dõi lịch Công việc ([12](12-thong-bao.md), mục Kênh Link iCal): mỗi người **một** link; Tạo link mới thì đổi mã, Tắt link thì xóa dòng. Xóa tài khoản thì xóa theo |
| `PushSubscription` (user, endpoint, khóa p256dh, auth, trình duyệt, lần cuối dùng) | | Mỗi thiết bị (trình duyệt) bật thông báo một dòng, `endpoint` không trùng: máy đổi người đăng nhập thì dòng chuyển sang người mới. Đăng xuất thì xóa dòng của máy đó; dịch vụ thông báo báo hết hạn (404 / 410) thì xóa ([12](12-thong-bao.md)). Xóa tài khoản thì xóa theo |
| `Notification` (user, loại tin, việc / tin / nhóm / lời mời, yêu cầu vào ra nhóm, nội dung thông báo, tình trạng chờ gửi / đã gửi / đã bỏ, lúc gửi) | | Tin gửi theo sự việc: mỗi sự việc, mỗi người nhận một dòng; lúc gửi kiểm lại người nhận còn thấy việc / tin, lời mời / yêu cầu còn chờ ([12](12-thong-bao.md), mục Gửi tin). Xóa việc, tin, nhóm, lời mời / yêu cầu, tài khoản thì xóa theo; tin đã gửi / đã bỏ xóa sau 30 ngày |
| `Task`: `dueSoonRemindedFor`, `dueSoonCheckedAt`, `overdueRemindedFor`, `signupCloseRemindedFor`, `signupCloseCheckedAt` | | Nhắc định kì: hạn chót / hạn đăng kí đã xét của từng loại (Sắp tới hạn chót, Hạn đăng kí sắp đóng thêm lần kiểm gần nhất, vì mỗi người nhắc theo Nhắc trước của mình), để mỗi lần nhắc một lần, restart không nhắc trùng, đổi hạn thì nhắc lại ([12](12-thong-bao.md), mục Nhắc định kì) |
| `BackupTarget` (tên, kiểu thư mục máy chủ / Google Drive, thư mục, giữ N bản; Drive: email, refresh token mã hóa, id thư mục), `BackupSchedule` (bật, hằng ngày / hằng tuần, thứ, giờ, các nơi lưu), `BackupRun` (lúc, cách chạy, người bấm, nơi lưu: id + tên, kiểu chép lại, tên tệp, dung lượng, tình trạng, câu lỗi, chỗ lưu trên máy chủ / id tệp Drive, đã xóa vì quá số bản giữ) | | Trang Sao lưu của Admin ([13](13-sao-luu.md)), chép Cổng xử lí đơn. Bỏ nơi lưu: lịch sử giữ, `BackupRun.targetId` thành trống. Người bấm xóa tài khoản: lịch sử giữ, người bấm trống |
| `TaskEvent` (task, kind, by, at) | | Lịch sử việc: mỗi thao tác một dòng ([04](04-cong-viec.md), mục Lịch sử việc). Bản mẫu dựng từ các mốc thời gian |

## Cấu hình thông báo (`db.notify`)

Mỗi người một mục `db.notify[<người dùng>]`, tạo theo mặc định khi mở trang Thông báo lần đầu ([12](12-thong-bao.md)).

| Trường | Kiểu | Ghi chú |
|---|---|---|
| `cal` | `{on, remind}` | Google Calendar: đã kết nối chưa; nhắc trước `15m` · `1h` · `1d` · `1d1h` (mặc định) |
| `types` | `{loại tin: {cal, push}}` | Loại tin nào đi kênh nào |
| `quiet` | `{on, from, to, weekend}` | Giờ yên lặng; mặc định bật, 18:00–07:30, không tính cả ngày thứ Bảy, Chủ nhật |
| `batch` | bool | Gom tin trong 10 phút; mặc định bật |

## Tài khoản (`db.accounts`)

Tài khoản Admin đã tạo / sửa ở Quản lí tài khoản: `{<mã người dùng>: {name, email}}`, nạp vào danh sách người dùng khi mở app (tài khoản mẫu: sửa họ tên; tài khoản mới: thêm vào, kèm nhóm cá nhân). Email không đổi sau khi tạo; tài khoản mẫu giữ email ghép từ họ tên ban đầu. SĐT của tài khoản là giá trị đầu tiên của trường Số điện thoại ở hồ sơ Tôi (`db.profiles`).
