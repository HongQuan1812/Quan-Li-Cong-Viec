/* Cột của từng bảng: tên, cách lấy giá trị, sắp xếp, lọc */

const SORT_DIR={text:['A → Z','Z → A'],select:['A → Z','Z → A'],date:['Cũ → mới','Mới → cũ'],number:['Ít → nhiều','Nhiều → ít']};
const FIELDS=[
 {key:'title',label:'Công việc',type:'text',sort:true,get:t=>t.title},
 // nhóm công việc: việc chưa thuộc nhóm nào (hoặc nhóm đã bị xóa) là "Chưa có nhóm công việc", xếp cuối
 {key:'wg',label:'Nhóm công việc',type:'select',sort:true,get:t=>wgShown(t)?.id||'_none',sortVal:t=>wgShown(t)?.name||'',options:wgFilterOpts},
 // lọc theo tên (gõ chữ), không liệt kê mọi nguồn: so tên tổ hợp và tên các nguồn của việc
 {key:'src',label:'Nguồn',type:'text',sort:true,texts:t=>[grpOf(t.grp)?.title,...t.srcs.map(id=>srcOf(id)?.title)].filter(Boolean),
  sortVal:t=>taskOrigin(t)?.title||''},
 {key:'otype',label:'Loại nguồn',type:'select',sort:true,
  // tổ hợp cũng là một loại nguồn: việc thuộc tổ hợp có loại "Tổ hợp"
  get:t=>originType(t),sortVal:t=>String(ORIGIN_TYPES.indexOf(originType(t))+1||9),
  options:()=>[...ORIGIN_TYPES.map(k=>[k,k]),['_none','Không có nguồn']]},
 {key:'by',label:'Tạo',type:'select',sort:true,get:t=>t.ai?'_ai':t.by,sortVal:t=>creatorOf(t),options:()=>[['_ai','AI'],...peopleOpts4Filter()]},
 {key:'createdAt',label:'Ngày tạo',type:'date',sort:true,get:t=>t.createdAt},
 // Thời hạn: việc có hạn chót tính theo hạn chót, việc có khung thời gian tính theo ngày kết thúc; lọc theo ngày (bỏ giờ), sắp xếp theo cả giờ
 {key:'due',label:'Thời hạn',type:'date',sort:true,get:t=>taskDeadline(t).slice(0,10),sortVal:taskDeadline},
 {key:'status',label:'Trạng thái',type:'select',sort:true,get:stOf,sortVal:t=>String(ORD[stOf(t)]),options:()=>visibleStatuses().map(([k,l])=>[k,l])},
 {key:'fol',label:'Theo dõi',type:'select',sort:true,get:t=>t.fol,sortVal:t=>t.fol?nm(t.fol):'',options:peopleOpts4Filter},
 {key:'doer',label:'Thực hiện',type:'select',match:(t,v)=>(t.doers||[]).includes(v),options:peopleOpts4Filter},
 {key:'person',label:'Người liên quan',type:'select',match:(t,v)=>t.fol===v||(t.doers||[]).includes(v),options:peopleOpts4Filter}];
/* mốc thời hạn của việc: hạn chót, hoặc lúc kết thúc của khung thời gian; không có thì '' */
function taskDeadline(t){return t.due||(t.start?endOf(t):'')||''}
/* người trong ô lọc: thành viên nhóm đang chọn; Việc của tôi, Lịch của tôi thì thành viên mọi nhóm của mình */
function peopleOpts4Filter(){
  const ids=ui.scope==='mine'||ui.scope==='all'?[...new Set(myTeams().flatMap(x=>x.members.map(m=>m.user)))]:(teamOf(ui.team)?.members||[]).map(m=>m.user);
  return USERS.filter(u=>ids.includes(u.id)).map(u=>[u.id,u.name]);
}
/* Việc của tôi, Lịch của tôi: thêm cột Nhóm để lọc, sắp xếp */
const MINE_FIELDS=[...FIELDS,{key:'team',label:'Nhóm',type:'select',sort:true,get:t=>t.team,sortVal:t=>teamOf(t.team)?.name||'',options:()=>myTeams().map(x=>[x.id,x.name])}];
/* loại nguồn của việc: loại của nguồn đó, hoặc "Tổ hợp" nếu việc thuộc tổ hợp; không có nguồn → '_none' */
const ORIGIN_TYPES=[...SRC_TYPES.map(([k])=>k),'Tổ hợp'];
const SRC_FIELDS=[
 {key:'title',label:'Tên nguồn',type:'text',sort:true,get:s=>s.title},
 {key:'type',label:'Loại',type:'select',sort:true,get:s=>s.type,options:()=>SRC_TYPES.map(([k])=>[k,k])},
 {key:'store',label:'Tệp gốc',type:'select',sort:true,get:s=>(s.files||[]).some(f=>f.drive)?'drive':'local',
  match:(s,v)=>v==='lost'?srcFileLost(s):v==='edited'?srcFileEdited(s):v==='drive'?(s.files||[]).some(f=>f.drive):!!(s.files||[]).length&&!(s.files||[]).some(f=>f.drive),
  options:()=>[['local','Tải lên'],['drive','Google Drive'],['lost','Mất tệp'],['edited','Tệp đã sửa']]},
 {key:'date',label:'Ngày ban hành',type:'date',sort:true,get:s=>s.date},
 {key:'issuer',label:'Chủ thể ban hành',type:'text',get:s=>s.issuer||''},
 {key:'createdAt',label:'Ngày tạo',type:'date',sort:true,get:s=>s.createdAt},
 {key:'status',label:'Trích việc',type:'select',sort:true,get:srcStatus,options:()=>SRC_STS.map(([k,l])=>[k,l])},
 {key:'by',label:'Tạo',type:'select',sort:true,get:s=>s.ai?'ai':s.by,sortVal:s=>s.ai?'AI':nm(s.by),options:()=>[['ai','AI'],...peopleOpts4Filter()]},
 {key:'owner',label:'Thuộc',type:'select',get:s=>s.team===ui.team?'own':'shared',options:()=>[['own','Của nhóm'],['shared','Nhóm khác chia sẻ']],get filter(){return ui.scope!=='all'}},
 {key:'team',label:'Nhóm',type:'select',match:(s,v)=>inTeam(s,v),options:()=>sourceTeams().map(T=>[T.id,T.name]),get filter(){return ui.scope==='all'}},
 {key:'group',label:'Tổ hợp',type:'text',texts:s=>srcGroups(s).map(g=>g.title)}];
const GROUP_FIELDS=[
 {key:'title',label:'Tên tổ hợp',type:'text',sort:true,get:g=>g.title},
 {key:'count',label:'Số nguồn',type:'number',sort:true,filter:false,get:g=>String(groupSrcs(g).length)},
 {key:'status',label:'Trích việc',type:'select',sort:true,get:groupStatus,options:()=>SRC_STS.map(([k,l])=>[k,l])},
 {key:'src',label:'Nguồn',type:'text',texts:g=>groupSrcs(g).map(x=>x.title)},
 {key:'owner',label:'Thuộc',type:'select',get:g=>g.team===ui.team?'own':'shared',options:()=>[['own','Của nhóm'],['shared','Nhóm khác chia sẻ']],get filter(){return ui.scope!=='all'}},
 {key:'team',label:'Nhóm',type:'select',match:(g,v)=>inTeam(g,v),options:()=>sourceTeams().map(T=>[T.id,T.name]),get filter(){return ui.scope==='all'}},
 {key:'files',label:'Tệp riêng',type:'select',get:g=>srcFileLost(g)?'lost':srcFileEdited(g)?'edited':(g.files||[]).length?'has':'none',
  match:(g,v)=>v==='lost'?srcFileLost(g):v==='edited'?srcFileEdited(g):v==='has'?!!(g.files||[]).length:!(g.files||[]).length,options:()=>[['has','Có tệp riêng'],['none','Không có tệp riêng'],['lost','Mất tệp riêng'],['edited','Tệp riêng đã sửa']]},
 {key:'by',label:'Tạo',type:'select',sort:true,get:g=>g.by,sortVal:g=>nm(g.by),options:peopleOpts4Filter},
 {key:'createdAt',label:'Ngày tạo',type:'date',sort:true,get:g=>g.createdAt}];
/* bảng Thành viên: mỗi dòng {user, role} của nhóm đang chọn */
const MEMBER_FIELDS=[
 {key:'name',label:'Họ tên',type:'text',sort:true,get:m=>nm(m.user)},
 {key:'role',label:'Vai trò',type:'select',sort:true,get:m=>m.role,sortVal:m=>roleName(ui.team,m.user),options:()=>(teamOf(ui.team)?.roles||[]).map(r=>[r.id,r.name])},
 {key:'open',label:'Việc chưa xong',type:'number',sort:true,filter:false,get:m=>String(memberOpen(m.user)).padStart(4,'0')},
 {key:'info',label:'Thông tin',type:'select',sort:true,get:m=>missingInfo(ui.team,m.user).length?'miss':'ok',sortVal:m=>String(missingInfo(ui.team,m.user).length).padStart(4,'0'),options:()=>[['miss','Thiếu thông tin'],['ok','Đủ thông tin']],get filter(){return canViewInfo()}}];
/* bảng Vai trò: mỗi dòng một vai trò của nhóm đang chọn */
const ROLE_FIELDS=[
 {key:'name',label:'Vai trò',type:'text',sort:true,get:r=>r.name},
 {key:'perm',label:'Quyền',type:'select',match:(r,v)=>v==='_none'?!r.perms.length:r.perms.includes(v),options:()=>[...PERMS.map(([k,l])=>[k,l]),['_none','Chỉ việc của mình']]},
 {key:'count',label:'Số người',type:'number',sort:true,filter:false,get:r=>String((teamOf(ui.team)?.members||[]).filter(m=>m.role===r.id).length).padStart(4,'0')}];
/* bảng Người dùng (Cấu hình, Admin): mỗi dòng một người dùng */
const USER_FIELDS=[
 {key:'name',label:'Họ tên',type:'text',sort:true,get:u=>u.name},
 {key:'email',label:'Email',type:'text',sort:true,get:u=>userEmail(u.id)},
 {key:'role',label:'Vai trò',type:'select',sort:true,get:u=>roleOfUser(u.id),options:()=>ACCOUNT_ROLES},
 {key:'phone',label:'Số điện thoại',type:'text',sort:true,get:u=>accountPhone(u.id)},
 {key:'cccd',label:'CCCD',type:'text',get:u=>accountCccd(u.id)}];
/* bảng tin (thẻ Tin tức): mỗi dòng một tin của nhóm đang chọn; luôn xếp tin mới lên trên, không có Sắp xếp */
const NEWS_FIELDS=[
 {key:'by',label:'Người đăng',type:'select',get:p=>p.by,options:peopleOpts4Filter},
 {key:'at',label:'Ngày đăng',type:'date',get:p=>p.at},
 {key:'attach',label:'Đính kèm',type:'select',options:()=>[['image','Có ảnh'],['file','Có tệp'],['none','Không đính kèm']],
  match:(p,v)=>{const files=p.files||[],img=f=>previewKindOf(f.name)==='image';return v==='image'?files.some(img):v==='file'?files.some(f=>!img(f)):!files.length}},
 {key:'react',label:'Cảm xúc của bạn',type:'select',options:()=>[...REACTIONS.map(([k,l])=>[k,l]),['_none','Chưa thả']],
  match:(p,v)=>{const mine=(p.reacts||{})[ui.me];return v==='_none'?!mine:mine===v}}];
/* Tin của tôi: thêm cột Nhóm (các nhóm có Tin tức mình đang ở) */
const MY_NEWS_FIELDS=[{key:'team',label:'Nhóm',type:'select',match:(p,v)=>postIn(p,v),options:()=>[...newsTeams().map(T=>[T.id,T.name]),[personalId(),'Cá nhân']]},...NEWS_FIELDS];
/* mỗi bảng: các cột, cách xếp khi chưa chọn, cột lọc mặc định, đơn vị đếm */
const TABLES={
 mine:{fields:MINE_FIELDS,defaultSort:{id:'createdAt',desc:true},defaultFilter:'status',unit:'việc',emptySort:'Chưa sắp xếp. Bảng đang xếp việc mới tạo lên trên.'},
 linked:{fields:MINE_FIELDS,defaultSort:{id:'createdAt',desc:true},defaultFilter:'status',unit:'việc',emptySort:'Chưa sắp xếp. Bảng đang xếp việc mới tạo lên trên.'},
 tasks:{fields:FIELDS,defaultSort:{id:'createdAt',desc:true},defaultFilter:'status',unit:'việc',emptySort:'Chưa sắp xếp. Bảng đang xếp việc mới tạo lên trên.'},
 sources:{fields:SRC_FIELDS,defaultSort:{id:'date',desc:true},defaultFilter:'type',unit:'nguồn',emptySort:'Chưa sắp xếp. Bảng đang xếp nguồn có ngày ban hành mới nhất lên trên.'},
 groups:{fields:GROUP_FIELDS,defaultSort:{id:'createdAt',desc:true},defaultFilter:'src',unit:'tổ hợp',emptySort:'Chưa sắp xếp. Bảng đang xếp tổ hợp mới tạo lên trên.'},
 members:{fields:MEMBER_FIELDS,defaultSort:{id:'name',desc:false},defaultFilter:'role',unit:'thành viên',emptySort:'Chưa sắp xếp. Bảng đang xếp theo họ tên.'},
 roles:{fields:ROLE_FIELDS,defaultSort:{id:'count',desc:true},defaultFilter:'perm',unit:'vai trò',emptySort:'Chưa sắp xếp. Bảng đang xếp vai trò nhiều người lên trên.'},
 calendar:{fields:FIELDS.filter(f=>f.key!=='createdAt'),defaultSort:{id:'createdAt',desc:true},defaultFilter:'status',unit:'việc',emptySort:''},
 myCalendar:{fields:MINE_FIELDS.filter(f=>f.key!=='createdAt'),defaultSort:{id:'createdAt',desc:true},defaultFilter:'status',unit:'việc',emptySort:''},
 news:{fields:NEWS_FIELDS,defaultSort:{id:'at',desc:true},defaultFilter:'by',unit:'tin',emptySort:''},
 myNews:{fields:MY_NEWS_FIELDS,defaultSort:{id:'at',desc:true},defaultFilter:'team',unit:'tin',emptySort:''},
 users:{fields:USER_FIELDS,defaultSort:{id:'name',desc:false},defaultFilter:'role',unit:'tài khoản',emptySort:'Chưa sắp xếp. Bảng đang xếp theo họ tên A → Z.'}};
