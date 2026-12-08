/* Dữ liệu lưu trên trình duyệt: đọc (kèm chuyển dữ liệu cũ), dữ liệu mẫu ban đầu, ghi */

/**
 * Đọc dữ liệu đã lưu; việc gắn một nguồn (src) đổi sang danh sách nguồn (srcs); loại nguồn cũ (Giao ban, Kết luận…) đổi thành Văn bản, nguồn mẫu mới còn thiếu thì thêm vào.
 * @returns  {tasks, sources, next}
 */
const load=()=>{
  let v=null;try{v=JSON.parse(localStorage.getItem(KEY))}catch(e){}
  if(!(v&&v.tasks&&v.sources))return seedDb();
  v.sources.forEach(x=>{delete x.status;if(!SRC_TYPES.some(([k])=>k===x.type))x.type='Văn bản';
    const seed=SEED_SOURCES.find(y=>y.id===x.id);if(!v.seedFilesOnce&&seed?.files&&!seed.files.some(f=>f.drive))x.files=JSON.parse(JSON.stringify(seed.files));x.files=(x.files||[]).slice(0,1);if(x.files.length)x.type=srcTypeOf(x.files[0]);if(!x.by)x.by=seed?.by||'u2';if(x.ai===undefined)x.ai=!!seed?.ai;if(!x.createdAt)x.createdAt=seed?.createdAt||x.date});
  // tệp mẫu chỉ chép lại từ bản mẫu một lần (trước đây chép mỗi lần mở, làm mất Thay tệp / Đã kiểm tra của nguồn mẫu)
  v.seedFilesOnce=true;
  // nguồn ghi âm mẫu: nội dung tóm tắt cũ còn là transcript (dòng mở đầu bằng [00:…]) thì đổi sang bản tóm tắt
  v.sources.forEach(x=>{const seed=SEED_SOURCES.find(y=>y.id===x.id);if(seed&&!x.html&&/^\[\d{2}:\d{2}/.test(x.text||''))x.text=seed.text});
  SEED_SOURCES.forEach(x=>{if(!v.sources.some(y=>y.id===x.id))v.sources.push(clone(x))});
  // chủ thể ban hành: nguồn mẫu cũ chưa có thì lấy theo dữ liệu mẫu
  v.sources.forEach(x=>{if(!x.issuer){const seed=SEED_SOURCES.find(y=>y.id===x.id);if(seed?.issuer)x.issuer=seed.issuer}});
  v.tasks.forEach(t=>{if(!t.ai&&!t.by)t.by='u2';
    const seedTask=SEED_TASKS.find(y=>y.id===t.id);if(t.ai&&!t.approvedBy&&seedTask?.approvedBy)Object.assign(t,{approvedBy:seedTask.approvedBy,approvedAt:seedTask.approvedAt});if(!t.srcs)t.srcs=t.src?[t.src]:[];delete t.src;if(t.grp===undefined&&seedTask?.grp)t.grp=seedTask.grp;
    if(!t.reports)t.reports=clone(seedTask?.reports||[]);if(!t.files)t.files=clone(seedTask?.files||[]);if(!t.cites)t.cites=seedTask?.cites?clone(seedTask.cites):t.quote?[{...(t.cite||{}),text:t.quote}]:[];
    t.cites.forEach(c=>{const owner=v.sources.find(x=>x.files?.some(file=>file.id===c.file));if(owner&&!t.srcs?.includes(owner.id))(t.srcs=t.srcs||[]).push(owner.id)});
    t.cites.forEach(c=>{if(!c.para)return;const pages=FILE_MOCK[c.file]?.pages||[];let count=0;c.page=Math.max(1,pages.findIndex(paras=>(count+=paras.length)>=c.para)+1);delete c.para});delete t.cite;delete t.quote;delete t.at});
  SEED_TASKS.forEach(x=>{if(x.id>=11&&!v.tasks.some(y=>y.id===x.id))v.tasks.push(clone(x))});
  if(!v.groups)v.groups=clone(SEED_GROUPS);

  // tệp riêng chuyển từ công việc sang tổ hợp: thêm tổ hợp mẫu còn thiếu, tệp riêng cũ của việc dời vào tổ hợp của việc
  SEED_GROUPS.forEach(x=>{if(!v.groups.some(y=>y.id===x.id))v.groups.push(clone(x))});
  v.groups.forEach(g=>{if(!g.files)g.files=clone(SEED_GROUPS.find(y=>y.id===g.id)?.files||[])});
  v.tasks.forEach(t=>{const seedTask=SEED_TASKS.find(y=>y.id===t.id);if(!t.grp&&seedTask?.grp&&t.files?.length)t.grp=seedTask.grp;
    if(t.files?.length){const g=v.groups.find(x=>x.id===t.grp);if(g)t.files.forEach(file=>{if(!g.files.some(f=>f.id===file.id))g.files.push(file)})}delete t.files});

  // việc theo tổ hợp: nguồn của việc là đủ các nguồn của tổ hợp; tổ hợp đã xóa thì bỏ
  v.tasks.forEach(t=>{if(!t.grp)return;const group=v.groups.find(g=>g.id===t.grp);if(group)t.srcs=[...group.srcs];else t.grp=''});

  // nhóm: dữ liệu cũ chưa có nhóm thì việc, nguồn, tổ hợp thuộc nhóm theo mẫu (không có trong mẫu thì nhóm đầu tiên)
  if(!v.teams)v.teams=clone(SEED_TEAMS);
  if(!v.admins)v.admins=[...SEED_ADMINS];
  v.tasks.forEach(t=>{if(!t.team)t.team=SEED_TASKS.find(y=>y.id===t.id)?.team||'t1'});
  [[v.sources,SEED_SOURCES],[v.groups,SEED_GROUPS]].forEach(([list,seeds])=>list.forEach(x=>{const seed=seeds.find(y=>y.id===x.id);if(!x.team)x.team=seed?.team||'t1';if(!x.shared)x.shared=clone(seed?.shared||[])}));
  // quyền Xem thành viên mới có: trước đây ai cũng vào được thẻ Thành viên, nên mọi vai trò đã lưu được thêm quyền này một lần
  // mất tệp chung (cả tệp tải lên): dữ liệu đã lưu trước đó thêm một lần các tệp mẫu đã mất, tệp riêng mẫu lấy từ Drive
  if(!v.lostSeed){[[v.sources,SEED_SOURCES],[v.groups,SEED_GROUPS]].forEach(([list,seeds])=>seeds.forEach(seed=>{const x=list.find(y=>y.id===seed.id);if(!x)return;
    (seed.files||[]).forEach(sf=>{const f=(x.files||[]).find(y=>y.id===sf.id);if(f&&sf.missing)f.missing=true;if(!f&&sf.drive&&list===v.groups)(x.files=x.files||[]).push(clone(sf))})}));v.lostSeed=true}
  // tệp tải lên mẫu đã sửa trên máy chủ (một lần): đánh dấu changedAt như bản mẫu
  if(!v.editedSeed){SEED_SOURCES.forEach(seed=>{const x=v.sources.find(y=>y.id===seed.id);(seed.files||[]).forEach(sf=>{const f=x?.files?.find(y=>y.id===sf.id);if(f&&sf.changedAt)f.changedAt=sf.changedAt})});v.editedSeed=true}
  if(!v.viewMembersPerm){v.teams.forEach(T=>T.roles.forEach(r=>{if(!r.perms.includes('viewMembers'))r.perms.push('viewMembers')}));v.viewMembersPerm=true}
  // tách quyền Sửa thiết lập khỏi Quản lí nhóm: vai trò đang quản lí nhóm giữ được việc sửa thiết lập
  if(!v.settingsPerm){v.teams.forEach(T=>T.roles.forEach(r=>{if(r.perms.includes('manage')&&!r.perms.includes('settings'))r.perms.push('settings')}));v.settingsPerm=true}
  // tách quyền Chia sẻ nguồn khỏi Thêm, sửa nguồn: vai trò đang thêm, sửa nguồn giữ được việc chia sẻ
  if(!v.sharePerm){v.teams.forEach(T=>T.roles.forEach(r=>{if(r.perms.includes('editSources')&&!r.perms.includes('shareSources'))r.perms.push('shareSources')}));v.sharePerm=true}
  // thẻ Tin tức (một lần): tin mẫu; mọi vai trò được Đăng tin, vai trò quản lí nhóm được Quản lí tin
  if(!v.newsSeeded){v.posts=clone(SEED_POSTS);v.teams.forEach(T=>T.roles.forEach(r=>{if(!r.perms.includes('postNews'))r.perms.push('postNews');if(r.perms.includes('manage')&&!r.perms.includes('manageNews'))r.perms.push('manageNews')}));v.newsSeeded=true}
  // tài khoản Google Drive mẫu (một lần): người thêm các nguồn Drive mẫu
  if(!v.driveSeeded){v.drive={...SEED_DRIVE,...(v.drive||{})};v.driveSeeded=true}
  // nhóm công việc (một lần): nhóm mẫu chưa có thì lấy danh sách theo mẫu; việc mẫu chưa xếp nhóm công việc thì xếp theo mẫu
  if(!v.wgSeeded){v.teams.forEach(T=>{const seed=SEED_TEAMS.find(x=>x.id===T.id);if(seed?.workGroups&&!T.workGroups)T.workGroups=clone(seed.workGroups)});
    v.tasks.forEach(t=>{const seed=SEED_TASKS.find(x=>x.id===t.id);if(seed?.wg&&!t.wg&&t.team===(seed.team||'t1'))t.wg=seed.wg});v.wgSeeded=true}
  addTeamJoining(v);
  loadAccounts(v);
  addTeamTags(v);
  addPersonalTeams(v);
  seedMemberInfo(v);
  return v;};
/**
 * Vào, ra nhóm (một lần): nhóm mẫu mới còn thiếu thì thêm; nhóm đã lưu lấy chế độ công khai, duyệt, việc chờ xử lí theo mẫu (không có trong mẫu: riêng tư, tự do);
 * vai trò đang có quyền Quản lí nhóm thêm quyền Duyệt thành viên; mọi vai trò thêm quyền Mời thành viên.
 * @param v  dữ liệu đã đọc
 */
function addTeamJoining(v){
  if(v.joinSeeded)return;v.joinSeeded=true;
  SEED_TEAMS.forEach(x=>{if(!v.teams.some(y=>y.id===x.id))v.teams.push(clone(x))});
  v.teams.forEach(T=>{if(T.personal)return;const seed=SEED_TEAMS.find(x=>x.id===T.id);
    Object.assign(T,{visibility:seed?.visibility||'private',approveIn:!!seed?.approveIn,approveOut:!!seed?.approveOut,requests:clone(seed?.requests||[])});
    T.roles.forEach(r=>{if(!r.perms.includes('invite'))r.perms.push('invite');if(r.perms.includes('manage')&&!r.perms.includes('approveMembers'))r.perms.push('approveMembers')})});
}
/**
 * Nhóm cá nhân: mỗi người luôn có một nhóm chỉ mình mình (đủ mọi quyền), giữ việc và nguồn riêng.
 * Không hiện ở Nhóm của tôi; việc ở Việc của tôi, nguồn ở Nguồn của tôi.
 * @param v  dữ liệu đã đọc; thêm nhóm cá nhân còn thiếu vào v.teams
 */
/* nhóm chưa có mã # (dữ liệu cũ): nhóm mẫu lấy mã theo mẫu, nhóm tự tạo cấp mã 4 số (sửa được ở Sửa nhóm); nhóm cá nhân không có mã */
function addTeamTags(v){v.teams.forEach(T=>{if(T.tag||T.personal)return;T.tag=SEED_TEAMS.find(y=>y.id===T.id)?.tag||newTeamTag(T.name,v.teams)})}
/* tài khoản Admin đã tạo / sửa ở Quản lí tài khoản: thêm vào danh sách người dùng, sửa họ tên, email */
function loadAccounts(v){Object.entries(v.accounts||{}).forEach(([id,a])=>{const u=USERS.find(x=>x.id===id);if(u)Object.assign(u,{name:a.name,email:a.email});else USERS.push({id,name:a.name,email:a.email})})}
function addPersonalTeams(v){
  USERS.forEach(u=>{if(!v.teams.some(T=>T.id==='p-'+u.id))v.teams.push({id:'p-'+u.id,name:'Cá nhân',personal:true,by:u.id,createdAt:'2026-11-01T08:00',roles:[{id:'r1',name:'Chủ',perms:[...ALL_PERMS]}],members:[{user:u.id,role:'r1'}]})});
}
/* dữ liệu mẫu ban đầu: việc, nguồn, tổ hợp chưa ghi nhóm thì thuộc nhóm đầu tiên */
function seedDb(){
  const withTeam=list=>clone(list).map(x=>({team:'t1',shared:[],...x}));
  const v={admins:[...SEED_ADMINS],teams:clone(SEED_TEAMS),tasks:clone(SEED_TASKS).map(t=>({team:'t1',...t})),sources:withTeam(SEED_SOURCES),groups:withTeam(SEED_GROUPS),drive:{...SEED_DRIVE},driveSeeded:true,posts:clone(SEED_POSTS),newsSeeded:true,next:100,viewMembersPerm:true,settingsPerm:true,sharePerm:true,joinSeeded:true,wgSeeded:true,seedFilesOnce:true,lostSeed:true,editedSeed:true};
  addPersonalTeams(v);seedMemberInfo(v);return v;
}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(db))}catch(e){}};
let db=load();
