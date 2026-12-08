/* Form Thêm / sửa vai trò, xóa vai trò */

/**
 * Form Thêm / Sửa vai trò của nhóm đang chọn: tên và các quyền.
 * @param roleId  vai trò đang sửa; bỏ trống là thêm mới
 */
function openRoleForm(roleId){
  const T=teamOf(ui.team),r=roleId&&T.roles.find(x=>x.id===roleId);
  openModal(r?'Sửa vai trò':'Thêm vai trò',`
  <form class="f" id="rolef" novalidate>${formField('Tên vai trò',`<input name="name" data-field="name" autocomplete="off" placeholder="VD: Phó nhóm" value="${esc(r?.name||'')}">`,{req:true,name:'name'})}
  ${formField('Quyền',`<div class="permGroups" data-field="perms" role="group" aria-label="Quyền">${PERM_GROUPS.map(([title,keys])=>`<div class="permGroup" role="group" aria-label="${title}"><div class="permGroupTitle">${title}</div><div class="choiceList">${PERMS.filter(p=>keys.includes(p[0])).map(([k,l,d])=>`<label class="choice"><input type="checkbox" name="perms" value="${k}" ${r?.perms.includes(k)?'checked':''}><span>${l}<ul class="permDesc">${d.map(line=>`<li>${line}</li>`).join('')}</ul></span></label>`).join('')}</div></div>`).join('')}</div>`,{tag:'div',name:'perms',hint:'Ai trong nhóm cũng làm được, kể cả vai trò không chọn quyền nào: xem việc mình làm, mình theo dõi; tiếp nhận, báo tiến độ, báo xong việc của mình; xem thẻ Thiết lập (chỉ xem, sửa cần quyền Sửa thiết lập); điền thông tin của mình cho nhóm; đọc tin, thả cảm xúc ở thẻ Tin tức.'})}
  ${formButtons(r?'Lưu':'Thêm vai trò')}</form>`);
  $('rolef').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);const name=f.get('name').trim(),perms=f.getAll('perms'),errors={};
    if(!name)errors.name='Nhập tên vai trò.';
    else if(T.roles.some(x=>x!==r&&x.name.toLowerCase()===name.toLowerCase()))errors.name='Nhóm đã có vai trò tên này.';
    if(r&&r.perms.includes('manage')&&!perms.includes('manage')&&!T.members.some(m=>m.role!==r.id&&isManagerRole(T,m.role)))errors.perms='Nhóm phải còn ít nhất một vai trò có quyền Quản lí nhóm và có người.';
    if(!showFormErrors(e.target,errors))return;
    if(r){change(()=>{r.name=name;r.perms=perms},'Đã sửa vai trò '+name,'team'+T.id);closeModal();return}
    const role={id:'r'+(db.next++),name,perms};
    change(()=>T.roles.push(role),'Đã thêm vai trò '+name,'team'+T.id);closeModal()};
}
/**
 * Xóa một vai trò của nhóm đang chọn (có hoàn tác); chỉ xóa được vai trò không còn ai.
 * @param roleId  vai trò cần xóa
 */
function removeRole(roleId){
  const T=teamOf(ui.team),r=T.roles.find(x=>x.id===roleId),n=T.members.filter(m=>m.role===roleId).length;
  const block=removeRoleBlock(T,r);if(block){toast(block+'.');return}
  change(()=>{T.roles=T.roles.filter(x=>x.id!==roleId)},'Đã xóa vai trò '+r.name,'team'+T.id);
}

// bấm các nút của module này
onClick('addrole',(d,el,e)=>{if(canEditSettings())openRoleForm();return;});
onClick('roleedit',(d,el,e)=>{if(canEditSettings())openRoleForm(d.roleedit);return;});
onClick('roledel',(d,el,e)=>{if(canEditSettings())removeRole(d.roledel);return false});
