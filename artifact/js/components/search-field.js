/* Ô tìm kiếm chung (thanh công cụ của bảng, ô tìm ở chọn nguồn / tổ hợp): kính lúp bên trái, có chữ thì hiện nút × để xóa.
   Nút × cùng kiểu nút × bỏ dòng ở bảng Sắp xếp / Lọc; nút × mặc định của trình duyệt bị ẩn (như SearchField của cổng).
   Ô trống (đang hiện chữ mờ) thì CSS ẩn nút ×, nên không cần vẽ lại khi gõ. */

/**
 * Ô tìm kiếm có nút × xóa chữ.
 * @param attrs  thuộc tính của <input> (placeholder bắt buộc, aria-label, class, value, data-…)
 * @returns      HTML
 */
const searchField=attrs=>`<div class="search">${IC.search}<input type="search" ${attrs}><button type="button" class="tIcon removeButton searchClear" aria-label="Xóa chữ tìm kiếm" data-searchclear>×</button></div>`;

// bấm ×: xóa chữ, đưa con trỏ về ô, báo cho ô như vừa gõ (bảng lọc lại, danh sách chọn hiện lại đủ)
onClick('searchclear',(d,el,e)=>{const input=el.parentElement.querySelector('input');input.value='';input.focus();input.dispatchEvent(new Event('input',{bubbles:true}));return false});
