/* Nhóm: nhóm của tôi, nhóm cá nhân, vai trò của một người, nhóm đang chọn */

const teamOf=id=>db.teams.find(x=>x.id===id);
/* các nhóm người dùng đang ở */
const myTeams=(u=ui.me)=>db.teams.filter(x=>x.members.some(m=>m.user===u));
/* nhóm cá nhân của mình · có phải nhóm cá nhân không · các nhóm thật (bỏ nhóm cá nhân), hiện ở Nhóm của tôi, ô chọn nhóm */
const personalId=(u=ui.me)=>'p-'+u;
const isPersonal=id=>!!teamOf(id)?.personal;
const realTeams=(u=ui.me)=>myTeams(u).filter(T=>!T.personal);
/* mã nhóm sau dấu # (như Tên#VN2): 3–10 chữ cái (có dấu được) hoặc số, người tạo tự đặt; tên + mã không trùng nhóm khác (không phân biệt hoa thường) */
const TEAM_TAG_RE=/^[\p{L}\p{N}]{3,10}$/u;
const sameText=(a,b)=>String(a||'').trim().toLowerCase()===String(b||'').trim().toLowerCase();
/* tên + mã đã có nhóm khác dùng chưa · @param skipId  nhóm đang sửa (bỏ qua chính nó) */
const teamTagTaken=(name,tag,skipId,teams=db.teams)=>teams.some(T=>T.id!==skipId&&!T.personal&&sameText(T.name,name)&&sameText(T.tag,tag));
/* mã gợi ý sẵn: 4 số ngẫu nhiên chưa nhóm nào cùng tên dùng */
const newTeamTag=(name='',teams=db.teams)=>{let tag;do tag=String(1000+Math.floor(Math.random()*9000));while(teamTagTaken(name,tag,null,teams));return tag};
/* mã của nhóm, kiểu chữ mờ sau tên (HTML) */
const teamTagHtml=T=>T?.tag?`<span class="teamTag">#${esc(T.tag)}</span>`:'';
/* tìm nhóm theo chữ gõ: "tên", "tên#mã" hoặc "#mã" (chữ đã bỏ dấu, chữ thường) */
const teamMatches=(T,typed)=>{const [namePart,tagPart]=typed.split('#');return normalizeText(T.name).includes(namePart.trim())&&(tagPart===undefined||normalizeText(T.tag).startsWith(tagPart.trim()))};
/* tên nhóm để hiện: nhóm cá nhân của người khác ghi kèm tên người đó */
const teamLabel=id=>{const T=teamOf(id);return !T?'':T.personal&&T.by!==ui.me?'Cá nhân của '+nm(T.by):T.name};
/* vai trò của người dùng trong một nhóm (không ở nhóm thì null), tên vai trò */
const roleIn=(team,u=ui.me)=>{const T=teamOf(team),m=T?.members.find(x=>x.user===u);return m?T.roles.find(r=>r.id===m.role)||null:null};
const roleName=(team,u=ui.me)=>roleIn(team,u)?.name||'Chưa có vai trò';
const isMember=(team,u=ui.me)=>!!teamOf(team)?.members.some(m=>m.user===u);
/* nhóm đang chọn còn hợp lệ không; không thì chọn nhóm đầu tiên người dùng đang ở */
const fixTeam=()=>{if(!isMember(ui.team))ui.team=realTeams()[0]?.id||myTeams()[0]?.id||''};
/* đổi nhóm đang chọn, nhớ lại; bảng của trang nhóm về trạng thái ban đầu */
function setTeam(id){
  if(ui.team===id)return;
  ui.team=id;Object.assign(ui.ts,freshTables(TEAM_TABLE_KEYS));
  try{localStorage.setItem(KEY+'-team',id)}catch(e){}
}
/* thành viên của nhóm, dạng người dùng */
const teamUsers=(team=ui.team)=>(teamOf(team)?.members||[]).map(m=>user(m.user)).filter(Boolean);
const teamTasks=(team=ui.team)=>db.tasks.filter(t=>t.team===team);
/* nhóm công việc: mỗi nhóm tự có danh sách (T.workGroups: [{id, name}]), ai thêm việc cũng tạo được; mỗi việc thuộc tối đa một (t.wg) */
const teamWorkGroups=(team=ui.team)=>teamOf(team)?.workGroups||[];
const wgOf=t=>t?.wg?teamWorkGroups(t.team).find(w=>w.id===t.wg)||null:null;
const newWgId=()=>'wg'+Date.now().toString(36)+Math.random().toString(36).slice(2,5);
/* nhóm công việc của riêng tôi (Việc của tôi, Lịch của tôi): danh sách nằm ở nhóm cá nhân; gắn cho việc nào của mình cũng được, chỉ mình thấy.
   Việc cá nhân lưu ở t.wg (như việc của nhóm), việc của nhóm lưu ở t.myWg[người dùng] (không đụng nhóm công việc của nhóm) */
const myWorkGroups=()=>teamWorkGroups(personalId());
const myWgOf=t=>{const id=t?.team===personalId()?t.wg:t?.myWg?.[ui.me];return id?myWorkGroups().find(w=>w.id===id)||null:null};
function setMyWg(t,id){if(t.team===personalId()){t.wg=id;return}t.myWg={...(t.myWg||{})};if(id)t.myWg[ui.me]=id;else delete t.myWg[ui.me]}
/* trang đang xem dùng nhóm công việc riêng của tôi không (các trang "của tôi") · nhóm công việc của việc theo trang đang xem */
const mineWgView=()=>ui.scope==='mine';
const wgShown=t=>mineWgView()?myWgOf(t):wgOf(t);
/* lựa chọn của ô lọc Nhóm công việc: nhóm đang chọn; các trang "của tôi" thì nhóm công việc riêng của mình; Tất cả thì mọi nhóm (ghi kèm tên nhóm khi có từ hai nhóm) */
function wgFilterOpts(){
  if(mineWgView())return [...myWorkGroups().map(w=>[w.id,w.name]),['_none','Chưa có nhóm công việc']];
  const teams=ui.scope==='mine'||ui.scope==='all'?myTeams():[teamOf(ui.team)].filter(Boolean);
  const many=teams.filter(T=>(T.workGroups||[]).length).length>1;
  return [...teams.flatMap(T=>(T.workGroups||[]).map(w=>[w.id,many?`${w.name} · ${teamLabel(T.id)}`:w.name])),['_none','Chưa có nhóm công việc']];
}
