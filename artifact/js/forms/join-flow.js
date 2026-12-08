/* Vào, ra nhóm: mời, nhận lời, xin vào, rời nhóm, duyệt; chặn trang nhóm khi còn thiếu thông tin bắt buộc */

/**
 * Vào một nhóm (nhận lời mời, hoặc vào nhóm công khai): nhóm có yêu cầu thông tin thì điền trước (đóng hộp là không vào);
 * nhóm duyệt khi vào thì gửi yêu cầu kèm thông tin, không thì vào luôn và mở trang nhóm.
 * @param teamId  nhóm muốn vào
 */
function startJoin(teamId){
  const T=teamOf(teamId);if(!T||isMember(teamId))return;
  const invite=reqOf(teamId,'invite');if(!invite&&!isPublicTeam(T))return;
  const review=needsJoinReview(T,invite);

  // điền xong (hoặc nhóm không yêu cầu gì): bỏ lời mời, rồi gửi yêu cầu hoặc vào luôn
  const finish=info=>{
    T.requests=teamReqs(teamId).filter(r=>!(r.user===ui.me&&(r.type==='invite'||r.type==='join')));
    if(review){T.requests.push({id:'q'+(db.next++),type:'join',user:ui.me,by:invite?.by,role:invite?.role,info,at:now()});save();render();toast('Đã gửi yêu cầu tham gia nhóm '+T.name);return}
    T.members.push({user:ui.me,role:invite?.role||joinRoleOf(T),info});save();toast('Đã tham gia nhóm '+T.name);location.hash='#nhom/'+T.id};
  if(teamInfoFields(teamId).length)openMemberFillForm(teamId,ui.me,'edit',false,{join:{review},onDone:finish});
  else finish({});
}
/* ra khỏi trang nhóm (vẫn là thành viên): về trang trước khi vào nhóm, không có thì Nhóm của tôi */
function leaveTeamPage(teamId){
  const prev=[...pageStack].reverse().find(h=>h!=='#nhom/'+teamId&&!h.startsWith('#nhom/'+teamId+'/'))||'#nhom';
  location.hash=prev;
}
/* chặn trang nhóm: đang ở trang nhóm mà còn thiếu thông tin bắt buộc thì mở hộp điền (gọi sau mỗi lần vẽ trang) */
function gateTeamInfo(){
  if(!ui.teamTab||ui.modal||!teamOf(ui.team)||isPersonal(ui.team)||!missingInfo(ui.team).length)return;
  openMemberFillForm(ui.team,ui.me,'edit',false,{gate:true});
}
/**
 * Rời nhóm: người quản lí cuối cùng không rời được; nhóm duyệt khi rời thì gửi yêu cầu, không thì hỏi lại rồi rời.
 * Nhóm có nguồn đang đọc tệp từ Google Drive của mình: hộp hỏi lại báo các tệp đó sẽ được chép lên máy chủ khi rời (copyDriveToServer).
 * @param teamId  nhóm muốn rời
 */
function leaveTeam(teamId){
  const T=teamOf(teamId);if(!T||T.personal||!isMember(teamId))return;
  const block=leaveTeamBlock(T,ui.me);if(block){toast(block+'.');return}
  const sendRequest=()=>{(T.requests||=[]).push({id:'q'+(db.next++),type:'leave',user:ui.me,at:now()});save();render();toast('Đã gửi yêu cầu rời nhóm')};

  // nguồn của nhóm đang đọc tệp từ Drive của mình: luôn hỏi lại, báo sẽ chép lên máy chủ (nhóm duyệt khi rời: chép lúc được duyệt)
  const driveNote=driveLeaveNote(T.id);
  if(T.approveOut&&!driveNote)return sendRequest();
  openModal(T.approveOut?'Xin rời nhóm?':'Rời nhóm?',`<form class="f" id="leavef"><p>${T.approveOut?`Gửi yêu cầu rời nhóm <b>${esc(T.name)}</b>. Rời được khi yêu cầu được duyệt.`:`Bạn sẽ rời nhóm <b>${esc(T.name)}</b>.`} Việc đã giao cho bạn giữ nguyên.</p>${driveNote}
   <div class="formButtons"><button class="btn ghost" type="button" data-mclose>Hủy</button><button class="btn ${T.approveOut?'pri':'btnDangerFill'}" type="submit">${T.approveOut?'Gửi yêu cầu':'Rời nhóm'}</button></div></form>`);
  $('leavef').onsubmit=e=>{e.preventDefault();closeModal();if(T.approveOut)return sendRequest();
    copyDriveToServer(ui.me,T.id);T.members=T.members.filter(m=>m.user!==ui.me);sendBackToPending(T.id,ui.me);T.requests=teamReqs(teamId).filter(r=>r.user!==ui.me);fixTeam();save();toast('Đã rời nhóm '+T.name);location.hash='#nhom'};
}
/**
 * Form Mời vào nhóm đang chọn: gõ địa chỉ Gmail của người được mời (chưa ở nhóm, chưa được mời, chưa xin vào); người có quyền Quản lí nhóm chọn luôn vai trò.
 */
function openInviteForm(){
  const T=teamOf(ui.team);
  const pickRole=canManageTeam();
  const note=needsJoinReview(T,{by:ui.me})?'Người được mời nhận lời, điền thông tin rồi chờ duyệt.':'Người được mời nhận lời, điền thông tin là vào nhóm.';
  openModal('Mời vào nhóm',`<form class="f" id="invf" novalidate>
   ${formField('Gmail',`<input type="email" name="email" data-field="email" autocomplete="off" spellcheck="false" placeholder="ten@gmail.com">`,{req:true,name:'email'})}
   ${pickRole?roleRadios(T,joinRoleOf(T)):''}
   <p class="infoNote">${note}</p>
   ${formButtons('Gửi lời mời')}</form>`);
  $('invf').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target),email=String(f.get('email')||'').trim().toLowerCase();
    // kiểm địa chỉ: đúng dạng Gmail, có tài khoản, chưa ở nhóm / chưa được mời / chưa xin vào
    const found=USERS.find(u=>userEmail(u.id)===email),req=found&&teamReqs(T.id).find(r=>r.user===found.id);
    const error=!email?'Nhập địa chỉ Gmail.':!/^[^\s@]+@gmail\.com$/.test(email)?'Địa chỉ Gmail không hợp lệ.':!found?'Chưa có tài khoản dùng Gmail này.'
      :isMember(T.id,found.id)?nm(found.id)+' đã ở trong nhóm.':req?(req.type==='invite'?nm(found.id)+' đã được mời, đang chờ nhận lời.':nm(found.id)+' đang xin vào nhóm, duyệt ở khung Chờ xử lí.'):'';
    if(!showFormErrors(e.target,error?{email:error}:{}))return;
    const u=found.id;
    (T.requests||=[]).push({id:'q'+(db.next++),type:'invite',user:u,by:ui.me,...(pickRole?{role:f.get('role')}:{}),at:now()});
    save();render();closeModal();toast('Đã mời '+nm(u)+' ('+email+')')};
}
/**
 * Duyệt một yêu cầu: xin vào thì thêm vào nhóm (kèm thông tin đã điền), xin rời thì bỏ khỏi nhóm (người quản lí cuối cùng thì không).
 * @param T  nhóm · @param r  yêu cầu
 */
function approveReq(T,r){
  if(r.type==='leave'&&leaveTeamBlock(T,r.user)){toast(leaveTeamBlock(T,r.user)+'.');return}
  const msg=r.type==='join'?'Đã duyệt '+nm(r.user)+' vào nhóm':'Đã duyệt '+nm(r.user)+' rời nhóm';
  change(()=>{dropReq(T,r.id);
    if(r.type==='join'&&!T.members.some(m=>m.user===r.user))T.members.push({user:r.user,role:r.role||joinRoleOf(T),info:r.info||{}});
    if(r.type==='leave'){T.members=T.members.filter(m=>m.user!==r.user);sendBackToPending(T.id,r.user);copyDriveToServer(r.user,T.id);if(r.user===ui.me)fixTeam()}},msg,'req'+r.id);render();
}
/* từ chối yêu cầu / hủy lời mời (có hoàn tác) */
function dismissReq(T,r){
  const msg=r.type==='invite'?'Đã hủy lời mời '+nm(r.user):'Đã từ chối yêu cầu của '+nm(r.user);
  change(()=>dropReq(T,r.id),msg,'req'+r.id);render();
}
/* yêu cầu theo mã trong nhóm đang chọn */
const reqById=id=>teamReqs(ui.team).find(r=>r.id===id);

// bấm các nút của module này
onClick('join',(d,el,e)=>{startJoin(d.join);return false});
onClick('declineinvite',(d,el,e)=>{const T=teamOf(d.declineinvite),r=reqOf(d.declineinvite,'invite');if(r){dropReq(T,r.id);save();toast('Đã từ chối lời mời vào '+T.name)}return true});
onClick('canceljoin',(d,el,e)=>{const T=teamOf(d.canceljoin),r=reqOf(d.canceljoin,'join');if(r){dropReq(T,r.id);save();toast('Đã hủy yêu cầu vào '+T.name)}return true});
onClick('leaveteam',(d,el,e)=>{leaveTeam(d.leaveteam);return false});
onClick('cancelleave',(d,el,e)=>{const T=teamOf(d.cancelleave),r=reqOf(d.cancelleave,'leave');if(r){dropReq(T,r.id);save();toast('Đã hủy yêu cầu rời nhóm')}return true});
onClick('invite',(d,el,e)=>{if(canInvite())openInviteForm();return false});
onClick('reqok',(d,el,e)=>{const r=reqById(d.reqok);if(r&&canApproveMembers())approveReq(teamOf(ui.team),r);return false});
onClick('reqno',(d,el,e)=>{const r=reqById(d.reqno);if(r&&(canApproveMembers()||r.type==='invite'&&r.by===ui.me))dismissReq(teamOf(ui.team),r);return false});
onClick('reqinfo',(d,el,e)=>{if(canApproveMembers()&&reqOf(ui.team,'join',d.reqinfo))openMemberFillForm(ui.team,d.reqinfo,'view');return false});
