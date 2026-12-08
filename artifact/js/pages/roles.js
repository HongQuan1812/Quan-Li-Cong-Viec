/* Thẻ Thiết lập của nhóm: vai trò, thông tin thành viên phải cung cấp */

function rolesPage(){
  const T=teamOf(ui.team);if(!T)return noTeam();
  const canEdit=canEditSettings();
  return `${teamHeader('thietlap')}
  ${rolesCard(T,canEdit)}
  ${teamInfoCard(T,canEdit)}
  <p class="foot2">Xóa nhóm, chuyển chủ nhóm: chỉ chủ nhóm (${esc(nm(teamOwner(T)))}). Người theo dõi, thực hiện rời nhóm: việc chưa xong về Chờ duyệt.${canEdit?'':' Chỉ xem. Cần quyền Sửa thiết lập để sửa.'}</p>`;
}
/**
 * Khung Vai trò ở thẻ Thiết lập: mỗi vai trò một dòng, các quyền, số người; người có quyền Sửa thiết lập thêm, sửa, xóa được.
 * @param T  nhóm · @param admin  mình có quyền Sửa thiết lập không
 * @returns  HTML khung
 */
function rolesCard(T,admin){
  const count=r=>T.members.filter(m=>m.role===r.id).length;
  const permNames=r=>PERMS.filter(p=>r.perms.includes(p[0])).map(p=>p[1]);
  const rows=listRows(T.roles,r=>[r.name,...permNames(r)]);
  const row=r=>`<tr><td class="nameCell">${hl(r.name)}</td>
    <td>${r.perms.length?`<div class="chips">${permNames(r).map(l=>`<span class="chip">${hl(l)}</span>`).join('')}</div>`:'<span class="you">Chỉ việc của mình</span>'}</td>
    <td>${count(r)}</td>
    <td class="goCell">${admin?`<span class="memberActions"><button type="button" class="linkbtn" data-roleedit="${r.id}">Sửa</button>${removeRoleBlock(T,r)?`<button type="button" class="linkbtn dangerLink" disabled title="${removeRoleBlock(T,r)}">Xóa</button>`:`<button type="button" class="linkbtn dangerLink" data-roledel="${r.id}">Xóa</button>`}</span>`:''}</td></tr>`;
  return listCard({title:'Danh sách vai trò',refresh:'danh sách vai trò',actions:admin?'<button class="btn pri" data-addrole>+ Thêm vai trò</button>':'',
    tools:tableTools('Tìm theo tên vai trò, quyền','Tìm vai trò'),
    body:dataTable({columns:[['Vai trò',['name']],['Quyền',['perm']],['Số người',['count']]],actions:'Thao tác',rows,render:row,empty:'Không có vai trò nào khớp tìm kiếm hoặc bộ lọc.'})});
}

/* ô biểu tượng theo kiểu trường: chữ ngắn hoặc hình */
const KIND_GLYPH={text:'Aa',long:'¶',amount:'1,5',number:'123',email:'@',date:icon('kDate',16),phone:icon('kPhone',16),file:icon('kFile',16),choice:icon('kChoice',16),multi:icon('kMulti',16)};
const kindTile=kind=>`<span class="kindTile k-${kind}" aria-hidden="true">${KIND_GLYPH[kind]||KIND_GLYPH.text}</span>`;
/**
 * Một dòng của khung Thông tin thành viên phải cung cấp.
 * @param o  {kind, label, sub: HTML dòng dưới tên, badge: HTML nhãn bên phải, actions: HTML nút, locked: mục luôn có}
 * @returns  HTML <li>
 */
const reqItem=({kind,label,sub,badge,actions='',locked=false})=>`<li class="reqItem${locked?' locked':''}">${kindTile(kind)}
  <div class="reqMain"><strong>${label}</strong><div class="reqSub">${sub}</div></div>
  <div class="reqSide">${badge}${actions?`<span class="reqActs">${actions}</span>`:''}</div></li>`;
/**
 * Khung Thông tin thành viên phải cung cấp ở thẻ Thiết lập: Họ tên, Email luôn có; các trường nhóm yêu cầu
 * (kiểu, các lựa chọn, bắt buộc). Ai trong nhóm cũng xem được; người được sửa thì thêm, sửa, bỏ.
 * @param T  nhóm · @param canEdit  được thêm, sửa, bỏ trường không
 * @returns  HTML khung
 */
function teamInfoCard(T,canEdit){
  const fields=teamInfoFields(T.id),reqCount=fields.filter(tf=>tf.req).length;

  // dòng dưới tên: kiểu; câu chọn thì kèm các lựa chọn
  const sub=tf=>`<span>${kindLabel(tf.kind)}</span>${tf.kind==='file'?`<span>${acceptText(tf.accept||DEFAULT_FILE_ACCEPT)} · tối đa ${tf.maxMB||DEFAULT_MAX_MB} MB</span>`:''}${tf.help?`<span>${esc(tf.help)}</span>`:''}${isChoiceKind(tf.kind)&&tf.options?.length?`<span class="reqOpts">${tf.options.map(o=>`<span class="chip">${esc(o)}</span>`).join('')}</span>`:''}`;
  const badge=tf=>tf.req?'<span class="reqBadge must">Bắt buộc</span>':'<span class="reqBadge">Không bắt buộc</span>';
  const actions=tf=>canEdit?`<button type="button" class="x" data-teamfieldedit="${tf.id}" aria-label="Sửa trường ${esc(tf.label)}" title="Sửa">${icon('edit',16)}</button><button type="button" class="x isDanger" data-teamfieldrm="${tf.id}" aria-label="Bỏ trường ${esc(tf.label)}" title="Bỏ">${icon('trash',16)}</button>`:'';

  // hai mục luôn có, rồi các trường của nhóm
  const lockBadge=`<span class="reqBadge lockBadge">${icon('lock',13)}Luôn có</span>`;
  const items=[reqItem({kind:'text',label:'Họ tên',sub:'<span>Lấy từ tài khoản</span>',badge:lockBadge,locked:true}),
    reqItem({kind:'email',label:'Email',sub:'<span>Lấy từ tài khoản</span>',badge:lockBadge,locked:true}),
    ...fields.map(tf=>reqItem({kind:tf.kind,label:esc(tf.label),sub:sub(tf),badge:badge(tf),actions:actions(tf)}))];
  const empty=fields.length?'':`<div class="reqEmpty">Chưa có trường nào.</div>`;

  return listCard({title:'Thông tin thành viên phải cung cấp',refresh:'thông tin thành viên phải cung cấp',
    actions:canEdit?'<button class="btn pri" data-addteamfield>+ Thêm trường</button>':'',
    body:`<p class="infoCardNote">${fields.length?`${fields.length} trường · ${reqCount} bắt buộc. `:''}Giá trị lấy từ hồ sơ của từng thành viên.</p>
     <ul class="reqList">${items.join('')}</ul>${empty}`});
}
