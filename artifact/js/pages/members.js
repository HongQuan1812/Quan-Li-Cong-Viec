/* Thẻ Thành viên của nhóm */

function membersPage(){
  const T=teamOf(ui.team);if(!T)return noTeam();
  const admin=canManageTeam(),owner=isOwner(T.id),seeInfo=canViewInfo(),invite=canInvite()?'<button class="btn pri" data-invite>+ Mời thành viên</button>':'';
  // chỉ mời / duyệt được, không xem được danh sách: chỉ hiện khung Chờ xử lí
  if(!canViewMembers())return `${teamHeader('thanhvien')}${pendingCard(T,invite)||listCard({title:'Chờ xử lí',refresh:'việc chờ xử lí',actions:invite,body:'<div class="reqEmpty">Không có gì chờ xử lí.</div>'})}`;
  // dòng của mình: nút Điền thông tin (khi nhóm có yêu cầu thông tin), không cần quyền
  const mine=m=>m.user===ui.me&&teamInfoFields(T.id).length>0;
  const rows=listRows(T.members,m=>[nm(m.user),roleName(T.id,m.user)]);

  const row=m=>`<tr><td class="nameCell"><span class="memberName"><span class="avatar sm">${initials(nm(m.user))}</span>${hl(nm(m.user))}${m.user===teamOwner(T)?'<small class="reqType">Chủ nhóm</small>':''}${m.user===ui.me?'<small class="youTag">Bạn</small>':''}</span></td>
    <td><span class="chip">${hl(roleName(T.id,m.user))}</span></td>
    <td>${memberOpen(m.user)}</td>
    ${seeInfo?`<td>${infoStatus(T.id,m.user)}</td>`:''}
    <td class="goCell">${memberActions(T,m,{admin,owner,seeInfo,mine:mine(m)})}</td></tr>`;
  // nút Mời thành viên luôn ở Danh sách thành viên; khung Chờ xử lí chỉ hiện khi có việc chờ
  const pending=pendingCard(T,'');
  return `${teamHeader('thanhvien')}
  ${pending}
  ${listCard({title:'Danh sách thành viên',refresh:'danh sách thành viên',actions:membersExportButton(rows.length,seeInfo)+invite,
    tools:tableTools('Tìm theo họ tên, vai trò','Tìm thành viên'),
    body:dataTable({columns:[['Họ tên',['name']],['Vai trò',['role']],['Việc chưa xong',['open']],...(seeInfo?[['Thông tin',['info']]]:[])],actions:'Thao tác',rows,render:row,empty:'Không có thành viên nào khớp tìm kiếm hoặc bộ lọc.'})})}
  ${admin?'':'<p class="foot2">Chỉ vai trò có quyền Quản lí nhóm mới bỏ người khỏi nhóm, đổi vai trò được.</p>'}
  ${memberWork()}`;
}

/**
 * Nút Xuất Excel của Danh sách thành viên: ai xem được danh sách đều xuất được; không có dòng nào khớp thì khóa.
 * @param count    số dòng đang khớp tìm kiếm, bộ lọc · @param seeInfo  có kèm các cột thông tin không
 * @returns        HTML nút
 */
function membersExportButton(count,seeInfo){
  const tip=count?(seeInfo?'Các dòng đang khớp tìm kiếm, bộ lọc, kèm thông tin đã cung cấp':'Các dòng đang khớp tìm kiếm, bộ lọc'):'Không có thành viên nào khớp tìm kiếm hoặc bộ lọc';
  return `<button type="button" class="btn" ${count?'data-memexport':'disabled'} title="${tip}">${icon('sheet')}Xuất Excel</button>`;
}
let lastMembersExportId=null;
/**
 * Xuất Danh sách thành viên ra file Excel: đúng các dòng đang khớp tìm kiếm, bộ lọc, theo thứ tự đang sắp (mọi trang), rồi mở trình xem có nút Tải về.
 * Cột: STT, Họ tên, Email, Vai trò, Việc chưa xong; có quyền Xem thông tin thành viên thì thêm cột Thông tin (Đủ / Thiếu N) và mỗi trường thông tin một cột.
 */
function exportMembers(){
  const T=teamOf(ui.team);if(!T||!canViewMembers())return;
  const seeInfo=canViewInfo(),fields=seeInfo?teamInfoFields(T.id):[];
  const members=listRows(T.members,m=>[nm(m.user),roleName(T.id,m.user)]);
  if(!members.length){toast('Không có thành viên nào khớp tìm kiếm hoặc bộ lọc.');return}
  const exportedAt=now(),query=tb().q.trim(),filters=activeRules().length;

  // đầu sheet: tên nhóm, tìm kiếm / bộ lọc đang dùng, người xuất
  const headRows=[['Nhóm',T.name],...(query?[['Tìm kiếm',query]]:[]),...(filters?[['Bộ lọc',filters+' điều kiện']]:[]),
    ['Số thành viên',`${members.length}/${T.members.length}`],['Xuất bởi',`${ME().name} lúc ${exportedAt.slice(11,16)} ${fmtDate(exportedAt)}`]];

  // bảng: tiêu đề cột, rồi từng người; giá trị thông tin như ở Xem thông tin (ngày dd/mm/yyyy, tệp ghi tên tệp, ghi chú trong ngoặc)
  const infoText=(u,tf)=>{const got=memberInfo(T.id,u,tf);return got?showInfo(tf.kind,got.value.v)+(got.value.note?` (${got.value.note})`:''):''};
  const infoState=u=>{const n=missingInfo(T.id,u).length;return n?'Thiếu '+n:'Đủ'};
  const heads=['STT','Họ tên','Email','Vai trò','Việc chưa xong',...(fields.length?['Thông tin',...fields.map(tf=>tf.label)]:[])];
  const sheetRows=[[{v:'DANH SÁCH THÀNH VIÊN',s:'title'}],...headRows.map(([label,value])=>[{v:label,s:'bold'},value]),[],
    heads.map(h=>({v:h,s:'head'})),
    ...members.map((m,i)=>[i+1,nm(m.user)+(m.user===teamOwner(T)?' (Chủ nhóm)':''),userEmail(m.user),roleName(T.id,m.user),memberOpen(m.user),
      ...(fields.length?[infoState(m.user),...fields.map(tf=>infoText(m.user,tf))]:[])])];
  const lastCol=colName(heads.length-1);
  const sheet={name:'Thành viên',rows:sheetRows,widths:[6,28,30,18,15,...(fields.length?[12,...fields.map(()=>22)]:[])],
    merges:[`A1:${lastCol}1`,...headRows.map((_,i)=>`B${i+2}:${lastCol}${i+2}`)],freezeRow:headRows.length+3};
  const blob=xlsxBlob([sheet]);

  // trình xem: chữ trong từng ô (bản xem gần đúng), nút Tải về lấy đúng file vừa tạo
  if(lastMembersExportId){fileBlobs.delete(lastMembersExportId);delete FILE_MOCK[lastMembersExportId]}
  const id=lastMembersExportId='export-members-'+Date.now();
  fileBlobs.set(id,blob);
  FILE_MOCK[id]={kind:'excel',spanRows:[0,...headRows.map((_,i)=>[i+1,1])],sheets:{[sheet.name]:sheetRows.map(row=>row.map(c=>String(c!==null&&typeof c==='object'?c.v:c)))}};
  openFilePreview({id,name:`thanh-vien-${fileSlug(T.name)}.xlsx`,size:blob.size});
  fvOpen?.box.querySelector('.fvMeta')?.append(' · Xem trước gần đúng, chỉ hiện chữ trong ô');
}

/**
 * Ô Thao tác của một dòng thành viên: một link xem / điền thông tin, các việc quản lí gom vào nút ⋯ (hai ô cố định để các dòng thẳng cột).
 * @param T  nhóm · @param m  thành viên · @param o  {admin, owner, seeInfo, mine}
 * @returns  HTML
 */
function memberActions(T,m,{admin,owner,seeInfo,mine}){
  const link=mine?`<button type="button" class="linkbtn" data-fillinfo="${T.id}">Điền thông tin</button>`:seeInfo?`<button type="button" class="linkbtn" data-memberinfo="${m.user}">Xem thông tin</button>`:'';
  const items=[admin&&`<button type="button" data-memedit="${m.user}">Đổi vai trò</button>`,
    owner&&m.user!==ui.me&&`<button type="button" data-memowner="${m.user}">Chuyển chủ nhóm</button>`,
    admin&&(removeMemberBlock(T,m.user)?`<button type="button" class="danger" disabled title="${removeMemberBlock(T,m.user)}">Bỏ khỏi nhóm</button>`:`<button type="button" class="danger" data-memrm="${m.user}">Bỏ khỏi nhóm</button>`)].filter(Boolean);
  const pop='mem-'+m.user,open=ui.pop===pop;
  const menu=items.length?`<div class="popWrap"><button type="button" class="x rowMenuBtn" data-pop="${pop}" aria-haspopup="menu" aria-expanded="${open}" aria-label="Thao tác với ${esc(nm(m.user))}" title="Thao tác">${icon('more',18,2)}</button>
    ${open?`<div class="rowMenu" role="menu" style="top:${ui.popAt?.top||0}px;right:${ui.popAt?.right||0}px">${items.join('')}</div>`:''}</div>`:'<span></span>';
  return `<span class="memberActions">${link||'<span></span>'}${menu}</span>`;
}
/**
 * Khung Chờ xử lí ở thẻ Thành viên: xin vào, xin rời (người duyệt: Duyệt / Từ chối), lời mời chưa nhận (người mời, người duyệt: Hủy lời mời).
 * @param T  nhóm · @param actions  HTML nút trên đầu khung (Mời thành viên)
 * @returns  HTML khung, không có gì chờ thì ''
 */
function pendingCard(T,actions){
  const reqs=visibleReqs(T.id);if(!reqs.length)return '';
  const approver=canApproveMembers(),hasFields=teamInfoFields(T.id).length>0;
  const what=r=>r.type==='join'?(r.by?`Yêu cầu tham gia · ${esc(nm(r.by))} mời`:'Yêu cầu tham gia'):r.type==='leave'?'Xin rời nhóm':`${esc(userEmail(r.user))} · ${esc(nm(r.by))} mời · chờ nhận lời`;
  // nhãn loại yêu cầu, đứng sau tên (xa các nút): Vào xanh lá · Rời vàng · Lời mời xám
  const badge=r=>`<small class="reqType t-${r.type}">${r.type==='join'?'Vào':r.type==='leave'?'Rời':'Lời mời'}</small>`;
  const buttons=r=>r.type==='invite'?`<button type="button" class="btn sm ghost btnDanger" data-reqno="${r.id}">Hủy lời mời</button>`
    :approver?`${r.type==='join'&&hasFields?`<button type="button" class="linkbtn" data-reqinfo="${r.user}">Xem thông tin</button>`:''}<button type="button" class="btn sm ghost btnDanger" data-reqno="${r.id}">Từ chối</button>${r.type==='leave'&&leaveTeamBlock(T,r.user)?`<button type="button" class="btn sm pri" disabled title="${leaveTeamBlock(T,r.user)}">Duyệt</button>`:`<button type="button" class="btn sm pri" data-reqok="${r.id}">Duyệt</button>`}`:'';
  const item=r=>`<li class="reqItem${isPendingKey('req'+r.id)?' isPendingDel':''}"><span class="avatar">${initials(nm(r.user))}</span>
    <div class="reqMain"><strong>${esc(nm(r.user))}${badge(r)}${r.user===ui.me?'<small class="youTag">Bạn</small>':''}</strong><div class="reqSub"><span>${what(r)}</span><span>${fmt(r.at)}</span></div></div>
    <div class="reqSide"><span class="reqActs">${buttons(r)}</span></div></li>`;
  return listCard({title:`Chờ xử lí <span class="tabCount">${reqs.length}</span>`,refresh:'việc chờ xử lí',actions,
    body:`<ul class="reqList">${reqs.map(item).join('')}</ul>`});
}
/* tình trạng thông tin của một thành viên: Đủ / Thiếu N (nhóm không yêu cầu gì thì —) */
const infoStatus=(team,u)=>{if(!teamInfoFields(team).length)return '<span class="you">—</span>';const n=missingInfo(team,u).length;return n?`<span class="pill s-late">Thiếu ${n}</span>`:'<span class="pill s-ontime">Đủ</span>'};

// Xuất Excel danh sách thành viên
onClick('memexport',()=>{exportMembers();return false});
// menu ⋯ của dòng thành viên: bấm một mục thì đóng menu; cuộn trang thì đóng (menu đặt cố định theo nút)
document.addEventListener('click',e=>{const menu=e.target.closest?.('.rowMenu');if(!menu||!e.target.closest('button'))return;ui.pop=null;setTimeout(()=>menu.isConnected&&menu.remove())},true);
addEventListener('scroll',()=>{if(ui.pop?.startsWith?.('mem-')){ui.pop=null;render()}},true);
