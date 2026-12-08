/* Nút Xóa: nút thùng rác trên hàng / thẻ (delBtn) và nút Xóa ở đầu trang chi tiết (deleteButton); khóa khi còn thứ gắn vào, ghi "Đang chờ xóa" khi đang đếm ngược hoàn tác */

const delBtn=(attr,id,what,title,n)=>n?`<button type="button" class="rowDel" disabled aria-label="Không xóa được ${what} ${esc(title)}: đang có công việc gắn vào" title="Đang có công việc gắn ${what} này nên chưa xóa được">${icon('trash',16,1.8)}</button>`
  :`<button type="button" class="rowDel" ${attr}="${esc(id)}" aria-label="Xóa ${what} ${esc(title)}" title="Xóa ${what}">${icon('trash',16,1.8)}</button>`;
/**
 * Nút Xóa ở đầu trang chi tiết: đang chờ xóa (hoàn tác được) thì ghi "Đang chờ xóa"; còn thứ gắn vào thì khóa, ghi lí do.
 * @param o  {attr: data-* để xóa · what: 'nguồn' | 'tổ hợp' | 'nhóm' | 'công việc' · name: tên · pending: đang chờ xóa · blocked: lí do chưa xóa được (bỏ trống: xóa được)}
 * @returns  HTML
 */
const deleteButton=({attr,what,name,pending,blocked})=>pending?'<span class="pendingLabel">Đang chờ xóa</span>'
  :blocked?`<button class="btn btnDanger" disabled title="${blocked} nên chưa xóa được" aria-label="Không xóa được ${what}: ${blocked.charAt(0).toLowerCase()+blocked.slice(1)}">${icon('trash',16,1.8)}Xóa</button>`
  :`<button class="btn btnDanger" ${attr} aria-label="Xóa ${what} ${esc(name)}">${icon('trash',16,1.8)}Xóa</button>`;
