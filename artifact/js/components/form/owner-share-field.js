/* Hai ô dùng chung của form Thêm nguồn và Đăng tin: Thuộc nhóm (gồm Cá nhân) · Chia sẻ cho (các nhóm khác) */

/* tên một nhóm trong ô Thuộc nhóm: nhóm cá nhân ghi Cá nhân */
const ownerName=T=>T.personal?'Cá nhân':T.name;
/**
 * Ô Chia sẻ cho theo nhóm sở hữu đang chọn: không có quyền chia sẻ ở nhóm đó, hoặc không còn nhóm nào khác thì không hiện.
 * @param o        cấu hình (xem ownerShareFields) · @param owner  nhóm sở hữu đang chọn
 * @param checked  các nhóm đang tích
 */
function shareField(o,owner,checked){
  const list=o.canShare(owner)?o.targets(owner):[];
  if(!list.length)return '';
  return formField('Chia sẻ cho',`<div class="choiceList" role="group" aria-label="Chia sẻ cho">${list.map(T=>`<label class="choice"><input type="checkbox" name="shared" value="${esc(T.id)}" ${checked.includes(T.id)?'checked':''}>${esc(T.name)}</label>`).join('')}</div>`,{tag:'div',hint:o.shareHint});
}
/**
 * Ô Thuộc nhóm và ô Chia sẻ cho.
 * @param o  {owners: [nhóm] chọn được · value: nhóm chọn sẵn · locked: chỉ xem, không đổi được nhóm (sửa tin, thêm nguồn từ form việc)
 *            · shared: [nhóm] đang tích · targets(owner): các nhóm chia sẻ được · canShare(owner): có được chia sẻ không
 *            · ownerHint, shareHint: dòng gợi ý dưới hai ô}
 * @returns  HTML
 */
function ownerShareFields(o){
  const owners=o.owners.map(T=>`<option value="${esc(T.id)}" ${T.id===o.value?'selected':''}>${esc(ownerName(T))}</option>`).join('');
  return `${formField('Thuộc nhóm',`<select name="team" data-field="team" data-ownersel ${o.locked?'disabled':''}>${owners}</select>`,{req:true,name:'team',hint:o.ownerHint})}
  <div class="shareBox" data-sharebox>${shareField(o,o.value,o.shared||[])}</div>`;
}
/* đổi nhóm sở hữu: vẽ lại ô Chia sẻ cho (bỏ chính nhóm đó, giữ các nhóm đang tích) */
function bindOwnerShare(form,o){
  const sel=form.querySelector('[data-ownersel]'),box=form.querySelector('[data-sharebox]');if(!sel||o.locked)return;
  sel.addEventListener('change',()=>{const keep=[...box.querySelectorAll('[name=shared]:checked')].map(x=>x.value);box.innerHTML=shareField(o,sel.value,keep)});
}
/**
 * Đọc hai ô khi lưu: nhóm sở hữu (ô khóa thì theo giá trị đặt sẵn), các nhóm được chia sẻ (chỉ giữ nhóm được phép).
 * @returns  {team, shared}
 */
function readOwnerShare(form,o){
  const data=new FormData(form),team=o.locked?o.value:data.get('team');
  const allowed=o.canShare(team)?o.targets(team).map(T=>T.id):[];
  return {team,shared:data.getAll('shared').filter(id=>allowed.includes(id))};
}
