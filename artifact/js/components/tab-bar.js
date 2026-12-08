/* Hàng thẻ chuyển trang (Kho nguồn: Nguồn · Tổ hợp nguồn; trang nhóm: Phân công · Lịch · …) */

/**
 * @param o  {label: tên đọc của hàng thẻ · items: [{key, label, href, count}] (count bỏ trống được) · current: thẻ đang mở · cls: lớp thêm}
 * @returns  HTML <nav>
 */
const tabBar=({label,items,current,cls=''})=>`<nav class="tabs${cls?' '+cls:''}" aria-label="${label}">${items.map(x=>`<a href="${x.href}" class="tab" ${x.key===current?'aria-current="page"':''}>${x.label}${x.count!==undefined?`<span class="tabCount">${x.count}</span>`:''}</a>`).join('')}</nav>`;
