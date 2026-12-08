/* Dòng chú thích dưới biểu đồ: số đếm bên trái, các mẫu màu bên phải. Mọi biểu đồ và lịch dùng chung */

/**
 * @param o  {count: [số, đơn vị] bên trái (bỏ trống được) · items: [{color, label, mark: 'square' | 'bar', style}] mẫu màu
 *            · before / after: chữ trước / sau dãy mẫu màu (vd thang Ít … Nhiều) · scale: HTML thang màu đặt giữa before và after}
 * @returns  HTML
 */
const chartKey=({count,items=[],before='',scale='',after=''})=>`<div class="wkey">${count?`<span class="wcount total"><b>${count[0]}</b> ${count[1]}</span>`:''}${before?`<span>${before}</span>`:''}${scale}${after?`<span>${after}</span>`:''}${items.map(x=>`<span><i class="${x.mark==='bar'?'keyBar':''}" style="background:${x.color}${x.style?';'+x.style:''}"></i>${x.label}</span>`).join('')}</div>`;
/* chú thích màu theo trạng thái việc (lịch, biểu đồ theo trạng thái) */
const statusKey=(mark='square')=>chartKey({items:visibleStatuses().map(([,label,color])=>({color,label,mark}))});
