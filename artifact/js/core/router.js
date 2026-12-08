/* Điều hướng: đọc đường dẫn (#...) rồi chọn trang, ghi lại trang đã đi qua */

/* đọc đường dẫn (#bang, #nguon, #viec/9, #nguon/s1, #cauhinh…) rồi vẽ trang tương ứng; ghi lại trang đã đi qua để quay lại */
/* mở việc, nguồn, tổ hợp của nhóm khác (mình cũng ở nhóm đó) thì chuyển sang nhóm đó */
const followTeam=x=>{if(!x)return;if(ui.scope==='all'&&isMember(x.team)&&canSources(x.team))return setTeam(x.team);if(!inTeam(x)){const T=myTeams().find(T=>inTeam(x,T.id));if(T)setTeam(T.id)}};
/* đổi phạm vi đang xem; đổi sang phạm vi khác thì bảng nguồn, tổ hợp về trạng thái ban đầu */
const setScope=s=>{if(ui.scope!==s)Object.assign(ui.ts,freshTables(['sources','groups']));ui.scope=s};
function route(){
  const h=location.hash.slice(1)||'cuatoi';let m;fixTeam();
  const leftTask=ui.view==='viec'?ui.sel:null; // đang ở trang chi tiết việc nào (rời đi thì việc đó chớp ở trang mới)
  // thẻ Tổng kết cũ đã gộp vào thẻ Thành viên
  if((m=h.match(/^nhom\/([^/]+)(?:\/(nguon|tohop|thanhvien|vaitro|thietlap|lich|tintuc|tongket))?$/))&&isMember(m[1])){setTeam(m[1]);setScope(m[1]);const tab=m[2]==='tongket'?'thanhvien':m[2]==='vaitro'?'thietlap':m[2];
    ui.view=tab&&(tab==='thietlap'||tab==='lich'||(tab==='tintuc'?hasNews():tab==='thanhvien'?canMembersTab():canSources()))?tab:'bang'}
  else if((m=h.match(/^viec\/(\d+)$/))){ui.view='viec';ui.sel=+m[1];const t=db.tasks.find(x=>x.id===ui.sel);if(t&&isMember(t.team))setTeam(t.team)}
  else if((m=h.match(/^nguon\/([^/]+)(?:\/viec\/(\d+))?$/))){ui.view='nguonct';if(ui.src!==decodeURIComponent(m[1]))ui.ts.linked=newTable();ui.src=decodeURIComponent(m[1]);ui.fromTask=m[2]?+m[2]:null;ui.openQuotes=new Set(ui.fromTask?[ui.fromTask]:[]);followTeam(srcOf(ui.src))}
  else if((m=h.match(/^tohop\/([^/]+)$/))){ui.view='tohopct';if(ui.grp!==decodeURIComponent(m[1]))ui.ts.linked=newTable();ui.grp=decodeURIComponent(m[1]);followTeam(grpOf(ui.grp))}
  else if(h==='nguon'||h==='tohop'){setScope('all');ui.view=h}
  else if(h==='bang'||h==='thanhvien'){if(teamOf(ui.team))setScope(ui.team);ui.view=teamOf(ui.team)?h:'nhom';if(!teamOf(ui.team))setScope('teams')}
  else if(h==='nhom'){setScope('teams');ui.view='nhom'}
  else if(h==='toi')ui.view='toi';
  else if(h==='lichtoi'){setScope('mine');ui.view='lichtoi'}
  else if(h==='tintoi'){setScope('mine');ui.view='tintoi'}
  else if(h==='cauhinh'||h==='cauhinh/giao-dien'||h==='cauhinh/nguoi-dung'||h==='cauhinh/tai-khoan'||h==='cauhinh/thong-bao')ui.view=h==='cauhinh'?'cauhinh':h==='cauhinh/giao-dien'?'giaodien':h==='cauhinh/thong-bao'?'thongbao':'nguoidung';
  else{setScope('mine');ui.view='cuatoi'}
  const here='#'+h;
  if(pageStack.length>=2&&pageStack[pageStack.length-2]===here)pageStack.pop();
  else if(pageStack[pageStack.length-1]!==here)pageStack.push(here);
  if(ui.view==='viec'||ui.view==='nguonct'||ui.view==='tohopct')scrollTo(0,0);ui.pop=null;ui.acct=false;closeFilePreview();closeModal(true);closeDrawer();if(ui.menuOpen)setMenu(false);
  if(leftTask&&ui.view!=='viec')flashTasks([leftTask],true);
  render();measureMenu();}
window.addEventListener('hashchange',route);
