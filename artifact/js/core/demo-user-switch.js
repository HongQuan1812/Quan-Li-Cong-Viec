/* JUST FOR DEMO: ô chọn người dùng thử nghiệm trong menu (bản thật: đăng nhập) */

$('meSel').innerHTML=USERS.map(u=>`<option value="${u.id}">${esc(u.name)} · ${realTeams(u.id).length} nhóm</option>`).join('');
$('meSel').onchange=e=>{ui.me=e.target.value;ui.ts=freshTables();ui.scope=null;try{localStorage.setItem(KEY+'-me',ui.me)}catch(er){}route()};
