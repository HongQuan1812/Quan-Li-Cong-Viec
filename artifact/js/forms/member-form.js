/* Form Đổi vai trò, bỏ thành viên (người mới vào nhóm qua lời mời / xin vào: join-flow.js) */

/* chọn một vai trò của nhóm */
const roleRadios=(T,sel)=>formField('Vai trò',`<div class="choiceList" data-field="role" role="radiogroup" aria-label="Vai trò">${T.roles.map(r=>`<label class="choice"><input type="radio" name="role" value="${r.id}" ${r.id===sel?'checked':''}>${esc(r.name)}</label>`).join('')}</div>`,{req:true,name:'role',tag:'div'});
/**
 * Form Đổi vai trò của một thành viên trong nhóm đang chọn.
 * @param userId  thành viên đang sửa
 */
function openMemberForm(userId){
  const T=teamOf(ui.team),m=T.members.find(x=>x.user===userId);if(!m)return;
  openModal('Đổi vai trò',`
  <form class="f" id="memf" novalidate><b>${esc(nm(m.user))}</b>
  ${roleRadios(T,m.role)}
  ${formButtons('Lưu')}</form>`);
  $('memf').onsubmit=e=>{e.preventDefault();const role=new FormData(e.target).get('role'),errors={};
    if(!role)errors.role='Chọn vai trò.';
    else if(isManagerRole(T,m.role)&&!isManagerRole(T,role)&&!otherManager(T,m.user))errors.role='Nhóm phải còn ít nhất một người có quyền Quản lí nhóm.';
    if(!showFormErrors(e.target,errors))return;
    change(()=>{m.role=role},'Đã đổi vai trò của '+nm(m.user),'team'+T.id);closeModal()};
}
/**
 * Bỏ một thành viên khỏi nhóm đang chọn (có hoàn tác); không bỏ được người quản lí cuối cùng. Việc người đó đang làm, đang theo dõi về Chờ duyệt để giao lại.
 * Tệp Drive của người đó mà nguồn, tổ hợp của nhóm đang đọc: chép lên máy chủ (copyDriveToServer).
 * @param userId  thành viên cần bỏ
 */
function removeMember(userId){
  const T=teamOf(ui.team);
  const block=removeMemberBlock(T,userId);if(block){toast(block+'.');return}
  change(()=>{T.members=T.members.filter(x=>x.user!==userId);sendBackToPending(T.id,userId);copyDriveToServer(userId,T.id);if(userId===ui.me)fixTeam()},'Đã bỏ '+nm(userId)+' khỏi nhóm','team'+T.id);
}

/**
 * Chuyển chủ nhóm cho một thành viên khác (có hoàn tác). Chủ nhóm mới được xóa nhóm, chuyển chủ nhóm tiếp; vai trò giữ nguyên.
 * @param userId  thành viên nhận chủ nhóm
 */
function transferOwner(userId){
  const T=teamOf(ui.team);if(!isOwner(T.id)||!isMember(T.id,userId)||userId===ui.me)return;
  openModal('Chuyển chủ nhóm?',`<form class="f" id="ownf"><p>Chuyển chủ nhóm <b>${esc(T.name)}</b> cho <b>${esc(nm(userId))}</b>. Bạn sẽ không còn quyền xóa nhóm, chuyển chủ nhóm.</p>
   <div class="formButtons"><button class="btn ghost" type="button" data-mclose>Hủy</button><button class="btn pri" type="submit">Chuyển</button></div></form>`);
  $('ownf').onsubmit=e=>{e.preventDefault();closeModal();change(()=>{T.owner=userId},'Đã chuyển chủ nhóm cho '+nm(userId),'team'+T.id)};
}

// bấm các nút của module này
onClick('memedit',(d,el,e)=>{if(canManageTeam())openMemberForm(d.memedit);return;});
onClick('memowner',(d,el,e)=>{if(isOwner())transferOwner(d.memowner);return false});
onClick('memrm',(d,el,e)=>{if(canManageTeam())removeMember(d.memrm);return false});
