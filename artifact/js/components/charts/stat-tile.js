/* Thẻ số liệu nhỏ: tên + tổng, thanh chia đoạn, danh sách số theo từng phần. Dùng cho thẻ tháng của lịch năm, thẻ nhóm của Việc của tôi */

/**
 * @param o  {attrs: thuộc tính của nút (data-*, aria-*, title) · cls: lớp của thẻ · name: tên (HTML) · count: chữ tổng bên phải tên
 *            · parts: [{label, color, n}] (chỉ phần có n > 0) · empty: chữ khi không có phần nào · peek: tên dài bị cắt thì di chuột / nhấn giữ hiện đủ}
 * @returns  HTML <button>
 */
function statTile({attrs,cls,name,count,parts,empty,peek=false}){
  const head=`<span class="cyHead"><b class="${peek?'tlName':''}">${name}</b><span>${count}</span></span>`;
  const full=peek?`<span class="cyHead tlFull" aria-hidden="true"><b>${name}</b><span>${count}</span></span>`:'';
  const body=parts.length?`<span class="cyBar" aria-hidden="true">${parts.map(p=>`<i style="flex:${p.n};background:${p.color}"></i>`).join('')}</span>
    <span class="cyList">${parts.map(p=>`<span class="cyRow"><i class="cyDot" style="background:${p.color}"></i><span>${p.label}</span><b>${p.n}</b></span>`).join('')}</span>`
    :`<span class="cyBar tlEmptyBar" aria-hidden="true"></span><span class="calEmpty">${empty}</span>`;
  return `<button type="button" class="${cls}" ${attrs}${peek?' data-peek':''}>${head}${full}${body}</button>`;
}
/* các phần theo trạng thái của một danh sách việc (giữ thứ tự trạng thái như mọi nơi), bỏ phần trống */
const statusParts=(tasks,statuses=STS)=>statuses.map(([key,label,color])=>({label,color,n:tasks.filter(t=>stOf(t)===key).length})).filter(p=>p.n);
