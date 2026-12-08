/* Trang Nhóm của tôi: lời mời, nhóm đang ở, yêu cầu đang chờ duyệt, tìm nhóm công khai (chỉ hiện khi tìm) */

/* nhãn công khai / riêng tư, cách vào của một nhóm */
const joinChips=T=>`<span class="chip">${isPublicTeam(T)?'Công khai':'Riêng tư'}</span><span class="chip">${T.approveIn?'Duyệt khi vào':'Vào tự do'}</span>`;
/**
 * Thẻ một nhóm mình chưa ở (lời mời, đang chờ duyệt, nhóm công khai): tên, nhãn, dòng mô tả, nút.
 * @param T  nhóm · @param o  {desc: HTML dòng mô tả · foot: HTML chữ bên trái chân thẻ · actions: HTML nút}
 */
const joinCard=(T,{desc,foot,actions})=>`<div class="grpCard teamCard joinCard">
   <div class="grpHead"><span class="setIcon">${icon('team',20)}</span><strong class="grpTitle">${esc(T.name)}${teamTagHtml(T)}</strong><div class="chips">${joinChips(T)}</div></div>
   <span class="grpDesc">${desc}</span>
   <div class="grpFoot"><span>${foot}</span><span class="joinActs">${actions}</span></div></div>`;
/* một mục của trang: tiêu đề nhỏ + số, lưới thẻ */
const teamSection=(title,cards)=>cards.length?`<section class="teamSec"><h2 class="teamSecTitle">${title}<span class="tabCount">${cards.length}</span></h2><div class="grpGrid teamGrid">${cards.join('')}</div></section>`:'';

function teamsPage(){
  const teams=realTeams();
  const card=T=>{const open=teamTasks(T.id).filter(t=>t.status!=='done').length,mine=teamTasks(T.id).filter(t=>t.status!=='done'&&!unassigned(t)&&(isDoer(t)||t.fol===ui.me)).length;
    return `<a class="grpCard teamCard" href="#nhom/${T.id}">
     <div class="grpHead"><span class="setIcon">${icon('team',20)}</span><strong class="grpTitle">${esc(T.name)}${teamTagHtml(T)}</strong><div class="chips"><span class="chip">${esc(roleName(T.id))}</span>${reqOf(T.id,'leave')?'<span class="pill s-late">Chờ duyệt rời</span>':''}</div></div>
     <span class="grpDesc">${T.members.length} thành viên · ${open} việc chưa xong · ${mine} việc của bạn</span>
     <div class="grpFoot"><span>Tạo bởi ${esc(nm(T.by))}</span><span>${fmt(T.createdAt)}</span></div></a>`};

  // lời mời: Nhận lời (điền thông tin nếu nhóm yêu cầu) · Từ chối
  const invites=myInvites().map(T=>{const r=reqOf(T.id,'invite'),review=needsJoinReview(T,r);
    return joinCard(T,{desc:`<b>${esc(nm(r.by))}</b> mời bạn vào nhóm · ${T.members.length} thành viên${review?' · nhận lời xong chờ duyệt':''}`,foot:fmt(r.at),
      actions:`<button type="button" class="btn sm ghost btnDanger" data-declineinvite="${T.id}">Từ chối</button><button type="button" class="btn sm pri" data-join="${T.id}">Nhận lời</button>`})});
  // đã xin vào, chờ duyệt
  const waiting=myJoinRequests().map(T=>{const r=reqOf(T.id,'join');
    return joinCard(T,{desc:`Đã gửi yêu cầu tham gia nhóm · ${T.members.length} thành viên`,foot:fmt(r.at),actions:`<button type="button" class="btn sm ghost btnDanger" data-canceljoin="${T.id}">Hủy yêu cầu</button>`})});
  // nhóm công khai: chỉ hiện khi tìm theo tên, tên#mã hoặc #mã (từ 2 kí tự) · Tham gia (tự do hoặc chờ duyệt)
  const typed=normalizeText((ui.teamSearch||'').trim());
  const found=typed.length<2?[]:openTeams().filter(T=>teamMatches(T,typed)).map(T=>joinCard(T,{desc:`${T.members.length} thành viên · tạo bởi ${esc(nm(T.by))}`,foot:fmt(T.createdAt),
    actions:`<button type="button" class="btn sm ${T.approveIn?'':'pri'}" data-join="${T.id}">Tham gia</button>`}));
  // hàng đầu trang: ô tìm dài hết trang, nút Tạo nhóm bên phải
  const searchSec=`<section class="teamSec teamSearch">
    <div class="teamSearchBar">${searchField(`data-teamsearch data-fk="teamsearch" placeholder="Tìm nhóm công khai theo tên hoặc #mã" aria-label="Tìm nhóm công khai" autocomplete="off" value="${esc(ui.teamSearch||'')}"`)}<button class="btn pri" data-newteam>+ Tạo nhóm</button></div>
    ${found.length?`<h2 class="teamSecTitle">Kết quả<span class="tabCount">${found.length}</span></h2><div class="grpGrid teamGrid">${found.join('')}</div>`:typed.length>=2?'<p class="grpEmpty">Không có nhóm công khai khớp tìm kiếm.</p>':''}</section>`;

  const mineSec=teams.length?teamSection('Nhóm của bạn',teams.map(card)):'<p class="grpEmpty">Bạn chưa ở nhóm nào.</p>';
  return `${pageHead('Nhóm của tôi','Các nhóm bạn đang ở và lời mời.')}
  ${searchSec}
  ${teamSection('Lời mời',invites)}
  ${mineSec}
  ${teamSection('Đang chờ duyệt',waiting)}`;
}

// gõ ô tìm nhóm: nhớ chữ, vẽ lại kết quả
document.addEventListener('input',e=>{if(!e.target.closest?.('[data-teamsearch]'))return;ui.teamSearch=e.target.value;render()});
