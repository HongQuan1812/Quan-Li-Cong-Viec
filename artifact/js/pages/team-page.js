/* Khung trang của một nhóm: tên nhóm, hàng thẻ, khung Thông tin nhóm; trang khi chưa có nhóm / không xem được nguồn */

/* Nguồn của tôi khi không nhóm nào cho xem Kho nguồn */
const noSources=()=>`${pageHead('Nguồn của tôi','Bạn chưa có quyền xem Kho nguồn ở nhóm nào. Nhóm cho vai trò của bạn quyền Xem nguồn thì mới xem được.')}`;
/* chưa ở nhóm nào: mời tạo nhóm */
const noTeam=()=>`${pageHead('Chưa có nhóm','Bạn chưa ở nhóm nào. Tạo nhóm mới, nhận lời mời, hoặc vào một nhóm công khai ở Nhóm của tôi.')}<div><button class="btn pri" data-newteam>+ Tạo nhóm mới</button></div>`;
/* đầu trang của một nhóm: quay lại Nhóm của tôi, tên nhóm, vai trò của mình, hàng thẻ Phân công · Kho nguồn · Thành viên */
function teamHeader(cur){
  ui.teamTab=cur;return '';
}
/**
 * Khung trang của một nhóm, cùng kiểu trang chi tiết nguồn / công việc:
 * nút Quay lại, nhãn Nhóm, tên nhóm, Sửa · Xóa, hàng thẻ Phân công · Lịch · Thành viên · Kho nguồn · Thiết lập (vai trò, thông tin thành viên), khung Thông tin nhóm.
 * @param body  HTML nội dung thẻ đang mở
 * @returns     HTML cả trang
 */
function teamPage(body){
  const T=teamOf(ui.team),cur=ui.teamTab,admin=canManageTeam();
  const tabs=(hasNews(T.id)?[['tintuc','Tin tức','#nhom/'+T.id+'/tintuc']]:[]).concat([['bang','Phân công','#nhom/'+T.id],['lich','Lịch','#nhom/'+T.id+'/lich']],canMembersTab()?[['thanhvien','Thành viên','#nhom/'+T.id+'/thanhvien',reqsToReview(T.id)||undefined]]:[],canSources()?[['nguon','Kho nguồn','#nhom/'+T.id+'/nguon']]:[],[['thietlap','Thiết lập','#nhom/'+T.id+'/thietlap']]);
  const tasks=teamTasks(T.id);
  // Sửa (người quản lí nhóm), Xóa (chỉ chủ nhóm)
  const manageButtons=(admin?editButton('data-renameteam'):'')+(canDeleteTeam(T.id)?deleteButton({attr:`data-delteam="${T.id}"`,what:'nhóm',name:T.name,pending:isPendingDel('Team',T.id)}):'');
  // Rời nhóm: mọi thành viên, trừ nhóm cá nhân và khi đã gửi yêu cầu rời (dải nhắc có Hủy yêu cầu); chủ nhóm, người quản lí cuối cùng thấy nút khóa kèm lí do
  const leaveBlock=leaveTeamBlock(T,ui.me);
  const leaveButton=T.personal||reqOf(T.id,'leave')?'':`<button type="button" class="btn btnDanger" data-leaveteam="${T.id}" ${leaveBlock?`disabled title="${leaveBlock}"`:`title="${T.approveOut?'Cần được duyệt mới rời được':'Rời ngay'}"`}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/></svg>Rời nhóm</button>`;
  const open=tasks.filter(t=>t.status!=='done').length;
  const history=[['Tạo nhóm',nm(T.by)||'—',T.createdAt,'var(--accent)']];
  // Quay lại: trang trước khi vào nhóm (bỏ qua các thẻ của chính nhóm này)
  const prev=[...pageStack].reverse().find(h=>h!=='#nhom/'+T.id&&!h.startsWith('#nhom/'+T.id+'/'))||'#nhom';
  return `${backLink(prev)}
  ${detailHead({kind:'Grp',icon:icon('team',14,2.2),label:'Nhóm',title:T.name,after:teamTagHtml(T),actions:panelToggle('team','Thông tin nhóm')+leaveButton+manageButtons,
    below:tabBar({label:'Trang của nhóm',cls:'teamTabs',current:cur,items:tabs.map(([key,label,href,count])=>({key,label,href,count}))})})}
  ${leaveBanner(T)}
  ${detailLayout('team','Thông tin nhóm',body,`
   ${psec('teamGeneral','Thông tin chung',meta([['Chủ nhóm',esc(nm(teamOwner(T)))],['Hiển thị',isPublicTeam(T)?'Công khai':'Riêng tư'],['Duyệt vào, ra',joinModeText(T)]]))}
   ${psec('teamStats','Số liệu',meta([['Thành viên',String(T.members.length)],['Vai trò',String(T.roles.length)],['Việc chưa xong',String(open)]]))}
   ${psec('teamHistory','Lịch sử',timeline(history),{count:history.length})}`)}`;
}

/* đã xin rời nhóm, chờ duyệt: dải nhắc ngay dưới hàng thẻ, nút Hủy yêu cầu */
function leaveBanner(T){
  const r=reqOf(T.id,'leave');if(!r)return '';
  return `<div class="infoBanner" role="status">${icon('info',16)}<span>Đã gửi yêu cầu rời nhóm lúc ${fmt(r.at)}. Chờ duyệt.</span><button type="button" class="btn btnDanger" data-cancelleave="${T.id}">Hủy yêu cầu</button></div>`;
}

// bấm các nút của module này
/* nguồn của nhóm đang được việc ở nhóm khác trích dẫn: không xóa, luôn chuyển về cá nhân */
const citedElsewhere=(x,id)=>srcTasks(x).some(t=>t.team!==id);
/**
 * Hộp hỏi khi xóa nhóm: kể những gì xóa theo (mọi việc, kể cả chưa xong); nhóm có nguồn, tổ hợp thì chọn Chuyển về cá nhân (người tạo) hoặc Xóa cùng nhóm.
 * @param id  mã nhóm
 */
function openDeleteTeam(id){
  const T=teamOf(id),srcs=db.sources.filter(x=>x.team===id),grps=db.groups.filter(x=>x.team===id),tasks=teamTasks(id),undone=tasks.filter(t=>t.status!=='done').length;
  const kept=srcs.filter(x=>citedElsewhere(x,id)).length;
  const what=[srcs.length?srcs.length+' nguồn':'',grps.length?grps.length+' tổ hợp':''].filter(Boolean).join(', ');
  const pick=what?formField('Nguồn, tổ hợp của nhóm ('+what+')',`<div class="choiceList" role="radiogroup" aria-label="Nguồn, tổ hợp của nhóm">${choiceOpt('radio','keep','personal','Chuyển về cá nhân','Về mục Cá nhân của người tạo.',true)}${choiceOpt('radio','keep','delete','Xóa cùng nhóm',kept?kept+' nguồn đang được trích dẫn ở nhóm khác vẫn chuyển về cá nhân.':'Xóa hẳn.',false)}</div>`,{tag:'div'}):'';
  openModal('Xóa nhóm '+esc(T.name),`<form class="f" id="delteamf" novalidate>
  <p class="demo">Xóa theo nhóm: ${tasks.length?tasks.length+' việc'+(undone===tasks.length?' chưa xong':undone?' ('+undone+' chưa xong)':'')+', cả lịch, ':''}vai trò, thành viên, tin tức.</p>${pick}
  ${formButtons('Xóa nhóm',{cls:'btnDangerFill'})}</form>`);
  $('delteamf').onsubmit=e=>{e.preventDefault();const keep=new FormData(e.target).get('keep')||'personal';closeModal();
    change(()=>{
      // nguồn, tổ hợp của nhóm: chuyển về cá nhân người tạo, hoặc xóa (trừ nguồn được trích dẫn ở nhóm khác)
      const toPersonal=x=>{x.team=personalId(x.by);x.shared=(x.shared||[]).filter(s=>s!==id&&s!==x.team)};
      const gone=new Set(keep==='delete'?db.sources.filter(x=>x.team===id&&!citedElsewhere(x,id)).map(x=>x.id):[]);
      db.sources=db.sources.filter(x=>!gone.has(x.id));
      if(keep==='delete')db.groups=db.groups.filter(g=>g.team!==id);
      db.sources.concat(db.groups).forEach(x=>{if(x.team===id)toPersonal(x);x.shared=(x.shared||[]).filter(s=>s!==id)});
      db.groups.forEach(g=>{g.srcs=g.srcs.filter(s=>!gone.has(s))});

      // nhóm và mọi việc của nhóm (cả việc chưa xong)
      db.teams=db.teams.filter(x=>x.id!==id);db.tasks=db.tasks.filter(t=>t.team!==id);db.posts=(db.posts||[]).filter(p=>p.team!==id);
      // nguồn, tổ hợp, tin của nhóm khác từng chia sẻ cho nhóm này: bỏ nhóm này khỏi danh sách chia sẻ
      [...db.sources,...db.groups,...db.posts].forEach(x=>{if(x.shared?.includes(id))x.shared=x.shared.filter(s=>s!==id)});fixTeam();
    },'Đã xóa nhóm.','team'+id,{delTeam:id})};
}
// Xóa nhóm: kiểm lại quyền rồi mở hộp hỏi (10 giây hoàn tác sau khi bấm Xóa nhóm)
onClick('delteam',(d,el,e)=>{const id=d.delteam;if(!canDeleteTeam(id))return false;
  openDeleteTeam(id);return false});
