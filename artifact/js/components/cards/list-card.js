/* Khung danh sách: hàng thẻ (nếu có), tiêu đề + nút ↻ + nút thao tác, thanh tìm / sắp xếp / lọc, rồi danh sách */

/**
 * Khung một danh sách (bảng, lưới thẻ, to-do, lịch).
 * @param o  {tabs: HTML hàng thẻ trên cùng · title · refresh: tên đọc cho nút ↻ · actions: HTML các nút bên phải tiêu đề
 *            · tools: HTML thanh tìm / lọc (tableTools) · body: HTML danh sách}
 * @returns  HTML <section>
 */
const listCard=({tabs='',title,refresh,actions='',tools='',body})=>`<section class="card tableCard">
   ${tabs}<div class="sectionHead"><div class="titleGroup"><h2>${title}</h2>${refreshBtn(refresh)}</div>${actions?`<div class="listActions">${actions}</div>`:''}</div>
   ${tools}
   ${body}
  </section>`;
