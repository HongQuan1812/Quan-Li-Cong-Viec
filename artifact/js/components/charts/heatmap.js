/* Lưới nhiệt: người × đơn vị thời gian, ô đậm theo số lượng, hai cột tổng ở cuối. Chỉ dùng cho khung Công việc theo thành viên */

/**
 * @param o  {dense: cột hẹp (nhiều cột, vd 31 ngày) · cols: [{head: HTML tiêu đề cột}] · rows: [{name: HTML tên dòng, cells: [số], totals: [HTML ô tổng]}] · totalHeads: tên các cột tổng · unit: đơn vị trong chú thích ô}
 * @returns  HTML bảng + thang màu (dùng trong chartKey qua heatScale)
 */
function heatmap({cols,rows,totalHeads,unit,dense}){
  const max=Math.max(1,...rows.flatMap(r=>r.cells));
  const level=n=>n?Math.ceil(n/max*4):0;
  return `<div class="heatWrap"><table class="heat${dense?' dense':''}"><thead><tr><th class="heatName">Thành viên</th>${cols.map(c=>`<th>${c.head}</th>`).join('')}${totalHeads.map(h=>`<th>${h}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(r=>`<tr><th class="heatName" scope="row">${r.name}</th>${r.cells.map(n=>`<td><span class="heatCell l${level(n)}" title="${n} ${unit}">${n||''}</span></td>`).join('')}${r.totals.map(x=>`<td class="heatTotal">${x}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
/* thang màu của lưới nhiệt, đặt trong dòng chú thích */
const heatScale=()=>`<span class="heatScale">${[1,2,3,4].map(l=>`<i class="heatCell l${l}"></i>`).join('')}</span>`;
