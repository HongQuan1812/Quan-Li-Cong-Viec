/* Ô nhập có nhãn, nhóm ô, chọn người, báo lỗi form */

/**
 * Một ô nhập có nhãn, như Field của cổng.
 * @param label    tên ô · @param control  HTML ô nhập (có name)
 * @param opts     req: bắt buộc (dấu * đỏ) · hint: dòng ghi chú · name: tên ô để hiện lỗi · tag: 'div' khi bên trong có nhiều ô (danh sách chọn)
 * @returns        HTML: nhãn, ô nhập, ghi chú, chỗ hiện câu báo lỗi
 */
const formField=(label,control,{req=false,hint='',name='',tag='label'}={})=>`<${tag} class="field"><span>${label}${req?'<span class="reqMark" aria-hidden="true"> *</span>':''}</span>${control}${hint?`<small>${hint}</small>`:''}<span class="fieldError" role="alert" data-err="${name}" hidden></span></${tag}>`;
/* dòng giữ chỗ "— Chọn —" đứng đầu ô chọn, như SelectPlaceholder của cổng */
const SELECT_PLACEHOLDER='<option value="" disabled hidden>— Chọn —</option>';
/* người chọn được trong form việc: thành viên nhóm đang chọn */
/* người đã chọn không còn trong nhóm thì về ô trống, không tự chọn người đầu danh sách */
const peopleOpts=sel=>`${SELECT_PLACEHOLDER.replace('<option','<option '+(teamUsers().some(u=>u.id===sel)?'':'selected'))}${teamUsers().map(u=>`<option value="${u.id}" ${u.id===sel?'selected':''}>${esc(u.name)}</option>`).join('')}`;
/**
 * Vùng gom các ô liên quan của form (khung viền, tiêu đề nhỏ ở trên).
 * @param title  tiêu đề vùng · @param html  các ô bên trong
 * @param solo   vùng chỉ có một ô: tiêu đề vùng thay cho nhãn của ô (nhãn ô chỉ còn cho trình đọc màn hình) · @param req  ô bắt buộc
 * @returns      HTML vùng
 */
const fieldGroup=(title,html,{solo=false,req=false}={})=>`<fieldset class="fieldGroup${solo?' solo':''}"><legend>${title}${req?'<span class="reqMark" aria-hidden="true"> *</span>':''}</legend>${html}</fieldset>`;
const doerChecks=sel=>formField('Thực hiện',`<div class="choiceList" data-field="doers" role="group" aria-label="Thực hiện">${teamUsers().map(u=>`<label class="choice"><input type="checkbox" name="doers" value="${u.id}" ${(sel||[]).includes(u.id)?'checked':''}>${esc(u.name)}</label>`).join('')}</div>`,{req:true,hint:'Chọn một hoặc nhiều người',name:'doers',tag:'div'});
/**
 * Hiện lỗi của form như cổng (không dùng bong bóng báo lỗi của trình duyệt): câu lỗi đỏ dưới ô, viền đỏ, con trỏ tới ô sai đầu tiên.
 * @param form    thẻ form · @param errors  {tên ô: câu lỗi}; ô không có trong đây là hợp lệ
 * @returns       true nếu không có lỗi nào
 */
function showFormErrors(form,errors){
  // xóa lỗi cũ
  form.querySelectorAll('[data-err]').forEach(el=>{el.textContent='';el.hidden=true});
  form.querySelectorAll('[aria-invalid]').forEach(el=>el.removeAttribute('aria-invalid'));

  // hiện lỗi mới, đưa con trỏ tới ô sai đầu tiên
  let first=null;
  Object.entries(errors).forEach(([name,message])=>{
    const box=form.querySelector(`[data-err="${name}"]`),target=form.querySelector(`[data-field="${name}"]`);
    if(box){box.textContent=message;box.hidden=false}
    if(target){target.setAttribute('aria-invalid','true');first=first||target}
  });
  if(first)(first.matches('input,select,textarea')?first:first.querySelector('.rich,input'))?.focus();
  return !first;
}
/* sửa một ô đang báo lỗi thì bỏ lỗi của ô đó */
['input','change'].forEach(type=>document.addEventListener(type,e=>{
  const box=e.target.closest('.field');if(!box)return;
  const err=box.querySelector(':scope>[data-err]');if(err&&!err.hidden){err.hidden=true;err.textContent='';box.querySelector('[aria-invalid]')?.removeAttribute('aria-invalid')}
}));
