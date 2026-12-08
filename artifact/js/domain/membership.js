/* Vào, ra nhóm: nhóm công khai / riêng tư, lời mời, yêu cầu chờ duyệt */

/* việc chờ xử lí của nhóm: lời mời ('invite'), xin vào ('join'), xin rời ('leave') */
const teamReqs=team=>teamOf(team)?.requests||[];
/* việc chờ xử lí của một người theo loại (mặc định: mình) */
const reqOf=(team,type,u=ui.me)=>teamReqs(team).find(r=>r.type===type&&r.user===u);
const isPublicTeam=T=>T.visibility==='public';
/* nhóm mình được biết tên: nhóm mình ở, hoặc nhóm công khai. Nhóm riêng tư chỉ thành viên thấy (không hiện ở tìm nhóm, ô chia sẻ…) */
const canSeeTeam=T=>!!T&&!T.personal&&(isMember(T.id)||isPublicTeam(T));
/* nhóm chia sẻ nguồn, tổ hợp tới được (trừ nhóm sở hữu) */
const shareableTeams=owner=>db.teams.filter(T=>T.id!==owner&&canSeeTeam(T));
/* vai trò cho người mới vào: vai trò chưa có quyền nào, không thì vai trò cuối */
const joinRoleOf=T=>(T.roles.find(r=>!r.perms.length)||T.roles[T.roles.length-1]).id;
/* cách vào, ra nhóm bằng chữ: Tự do · Duyệt khi vào · Duyệt khi rời · Duyệt khi vào, khi rời */
const joinModeText=T=>!T.approveIn&&!T.approveOut?'Không':[T.approveIn&&'Lúc vào',T.approveOut&&'lúc ra'].filter(Boolean).join(', ').replace(/^l/,'L');
/* nhóm đang mời mình · nhóm mình đã xin vào, chờ duyệt */
const myInvites=()=>db.teams.filter(T=>reqOf(T.id,'invite'));
const myJoinRequests=()=>db.teams.filter(T=>reqOf(T.id,'join'));
/* nhóm công khai mình chưa ở, chưa được mời, chưa xin vào */
const openTeams=()=>db.teams.filter(T=>!T.personal&&isPublicTeam(T)&&!isMember(T.id)&&!reqOf(T.id,'invite')&&!reqOf(T.id,'join'));
/* vào nhóm có phải chờ duyệt không: nhóm duyệt khi vào, trừ khi người mời có quyền Duyệt thành viên */
const needsJoinReview=(T,invite)=>!!T.approveIn&&!(invite?.by&&canApproveMembers(T.id,invite.by));
/* việc chờ xử lí mình thấy ở thẻ Thành viên: người duyệt thấy hết; người khác thấy lời mời mình gửi */
const visibleReqs=team=>teamReqs(team).filter(r=>canApproveMembers(team)||r.type==='invite'&&r.by===ui.me);
/* số yêu cầu vào, rời đang chờ mình duyệt (số trên thẻ Thành viên) */
const reqsToReview=team=>canApproveMembers(team)?teamReqs(team).filter(r=>r.type!=='invite').length:0;
/* bỏ một việc chờ xử lí khỏi nhóm */
const dropReq=(T,id)=>{T.requests=(T.requests||[]).filter(r=>r.id!==id)};
