# Quản lý công việc: cấu trúc mã

Bản mẫu chạy thẳng trong trình duyệt: HTML + CSS + JavaScript thường, không có bước build.
Các tệp JS dùng chung một phạm vi toàn cục, nạp lần lượt theo thứ tự trong `index.html`.
Dữ liệu lưu ở `localStorage` của trình duyệt (khóa `KEY` ở `js/core/config.js`).

Mỗi tệp chỉ lo **một** việc. Mỗi kiểu giao diện chỉ viết **một** lần ở `components/`, các trang gọi lại.
Sửa một chỗ là đúng ở mọi nơi.

## Thư mục

| Thư mục | Chứa | Khi làm thành ứng dụng thật |
|---|---|---|
| `js/core/` | tiện ích, cấu hình, ngày giờ, dữ liệu lưu, trạng thái giao diện, hoàn tác, điều hướng, vẽ trang, sự kiện | router, store, providers |
| `js/domain/` | luật nghiệp vụ: quyền, trạng thái việc, nhóm, nguồn, tin tức, khung thời gian, đăng kí. **Không vẽ giao diện** | dùng chung frontend và backend (`shared/`) |
| `js/data/` | dữ liệu mẫu, nội dung tệp mô phỏng, kết quả AI mô phỏng | seed của database, API giả |
| `js/components/` | thành phần giao diện dùng chung (xem bảng dưới) | component React |
| `js/features/` | tính năng lớn nhiều phần: xem tệp, chọn đoạn trích, transcript, AI | thư mục `features/` |
| `js/forms/` | mỗi hộp thoại nhập liệu một tệp | component form |
| `js/pages/` | mỗi trang một tệp (lịch: `pages/calendar/`) | thư mục `pages/` |
| `css/base/`, `css/layout/` | biến màu, nền tảng, khung ứng dụng, khung trang | `tokens.css`, `global.css` |
| `css/components/`, `css/features/`, `css/pages/` | CSS đi theo đúng module JS cùng tên | CSS Modules |

## Thành phần dùng chung

| Cần vẽ | Dùng | Tệp |
|---|---|---|
| Đầu trang danh sách | `pageHead(tiêu đề, giới thiệu, nút)` | `components/page-head.js` |
| Khung biểu đồ | `chartCard({title, refresh, aside, body, key})`, `chartTotal` | `components/cards/chart-card.js` |
| Khung danh sách (bảng, thẻ, to-do, lịch) | `listCard({tabs, title, refresh, actions, tools, body})` | `components/cards/list-card.js` |
| Bảng dữ liệu có sắp xếp, lọc, phân trang | `dataTable({columns, actions, rows, render, empty})` | `components/table/data-table.js` |
| Thanh tìm / sắp xếp / lọc (Lọc dạng cây Và / Hoặc) | `tableTools(...)` | `components/table/table-tools.js` |
| Ô tìm kiếm có nút × | `searchField(thuộc tính input)` | `components/search-field.js` |
| Dòng chú thích dưới biểu đồ, lịch | `chartKey({count, items, before, scale, after})`, `statusKey()` | `components/charts/chart-key.js` |
| Thẻ số liệu (thẻ tháng, thẻ nhóm) | `statTile({...})`, `statusParts(việc)` | `components/charts/stat-tile.js` |
| Biểu đồ và chú thích làm nổi nhau khi di chuột | gắn `data-hk="<khóa>"` cho phần biểu đồ và dòng chú thích trong cùng `.dwrap` | `components/charts/chart-hover.js` |
| Khung Theo trạng thái | `statusCard(việc)` | `components/charts/status-card.js` |
| Chọn kì Năm / Tháng / Tuần, ‹ Hôm nay › | `makePeriod(...)`, `periodNav(kì, tên)`, `onPeriodClick` | `components/period-nav.js` |
| Nút chọn một trong vài lựa chọn | `segmented({label, attr, options, value})` | `components/segmented.js` |
| Ô chọn một trong nhiều lựa chọn, có ô tìm | `pickMenu({pop, label, attr, options, value, all})` | `components/pick-menu.js` |
| Hàng thẻ chuyển trang | `tabBar({label, items, current})` | `components/tab-bar.js` |
| Đầu trang chi tiết, nút Sửa, mục nội dung, quay lại | `detailHead`, `editButton`, `detailSection`, `emptyNote`, `backLink` | `components/detail-head.js` |
| Nút Xóa (hàng / đầu trang chi tiết) | `delBtn`, `deleteButton` | `components/delete-button.js` |
| Hàng nút cuối form | `formButtons(chữ nút chính)` | `components/form/form-buttons.js` |
| Biểu tượng | `icon(tên, cỡ, nét)`; thêm biểu tượng mới vào `ICON_PATHS` | `components/icons.js` |
| Mở tệp, xem / thêm đoạn trích (Trình Preview) | `openPreview({file, task, cite, mode})`; lối cũ `openFilePreview`, `openCite`, `openCitePicker` đều mở nó | `features/citations/citation-picker.js`, `features/files/file-viewer.js` |
| Nhấn giữ để xem đủ (cảm ứng) | thêm thuộc tính `data-peek` vào khối | `components/peek.js` |

## Bấm nút

Không có hàm xử lí bấm chung chứa mọi nút.
Module nào vẽ ra nút thì đăng kí hành động của nút đó, ở cuối chính tệp ấy:

```js
onClick('calnav', d => { calPeriod.step(+d.calnav); return true });  // nút có data-calnav
onClick(el => el.id === 'addSrc', () => { openSrcForm() });           // nút theo id
```

Giá trị trả về: `true` thì vẽ lại trang, `false` thì không vẽ lại, không trả gì thì chỉ vẽ lại khi vừa đóng bảng nổi.
`core/click-events.js` chỉ đóng bảng nổi khi bấm ra ngoài, rồi gọi đúng hành động.

## Thêm một trang

1. Tạo `js/pages/<tên>.js`: một hàm trả về HTML, ghép từ các thành phần ở trên; các `onClick` của trang đặt ở cuối tệp.
2. Thêm đường dẫn ở `core/router.js` và chọn hàm vẽ ở `core/render.js`.
3. CSS riêng của trang (nếu có) đặt ở `css/pages/<tên>.css`.
4. Thêm `<script>` / `<link>` vào `index.html` đúng nhóm.

## Thứ tự nạp

`index.html` chia nhóm: nền → luật nghiệp vụ → dữ liệu mẫu → trạng thái → thành phần → tính năng → form → trang → điều hướng, sự kiện → khởi động.
Tệp nào chạy code ngay lúc nạp (vd `makePeriod(...)`, `onClick(...)`) thì phải đứng sau tệp khai báo thứ nó dùng.
Hàm chỉ được gọi sau khi trang đã nạp xong thì không phụ thuộc thứ tự.
