/* Chú thích biểu đồ bấm để lọc */

/* Một mẫu chú thích dùng chung cho các biểu đồ có lọc nhanh. */
function legendButton({attribute,value,selected,color,label,amount,percentage}){
  const active=selected===value;
  return `<button type="button" class="li ${active?'on':''}" ${attribute}="${esc(value)}" data-hk="${esc(value)}" aria-pressed="${active}"><i style="background:${color}"></i><span>${esc(label)}</span><b>${esc(String(amount))}</b><small>${percentage}%</small></button>`;
}
