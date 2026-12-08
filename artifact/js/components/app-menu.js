/* Menu ứng dụng: các trang, ô chọn nhóm, thu gọn theo bề ngang */

function nav(){
  // thanh trên: các trang "của tôi", Nhóm, Tôi; Cấu hình chỉ ở menu trượt (bấm ☰)
  const items=[['tintoi','Tin của tôi'],['cuatoi','Việc của tôi'],['lichtoi','Lịch của tôi'],['nhom','Nhóm của tôi'],['nguon','Nguồn của tôi'],['toi','Tôi']],narrow=$('shell').dataset.menu==='drawer';
  const scopeKey=ui.view==='lichtoi'||ui.view==='tintoi'?ui.view:{mine:'cuatoi',all:'nguon',teams:'nhom'}[ui.scope]||'nhom';
  const cur=k=>(['cauhinh','giaodien','nguoidung','thongbao'].includes(ui.view)?k==='cauhinh':ui.view==='toi'?k==='toi':k===scopeKey)?'aria-current="page"':'';
  const link=([k,l])=>`<a href="#${k}" ${cur(k)}>${IC[k]}<span>${l}</span></a>`;
  $('nav').innerHTML=items.map(link).join('')+(narrow?link(['cauhinh','Cấu hình']):'');
  $('iconNav').innerHTML=items.map(([k,l])=>`<a href="#${k}" aria-label="${l}" title="${l}" ${cur(k)}>${IC[k]}</a>`).join('');
  $('meSel').value=ui.me;
  $('meName').textContent=ME().name;
  $('meRolesText').textContent=(isAppAdmin()?'Admin · ':'')+realTeams().length+' nhóm';
  // menu tài khoản: vai trò của mình trong từng nhóm
  const acct=`<button type="button" class="trigger" data-acct aria-label="Tài khoản" aria-expanded="${ui.acct}"><span class="avatar">${initials(ME().name)}</span></button>
   ${ui.acct?`<div class="acctPanel" role="dialog" aria-label="Tài khoản">
    <div class="acctHead"><span class="avatar">${initials(ME().name)}</span><div><strong>${esc(ME().name)}</strong><div class="acctTeam">${isAppAdmin()?'Admin':'Người dùng'}</div>${realTeams().map(T=>`<div class="acctTeam">${esc(T.name)}: ${esc(roleName(T.id))}</div>`).join('')}</div></div>
    <a class="acctLabel" href="#toi" style="text-decoration:none;color:var(--accent);font-size:13px">Hồ sơ của tôi (trang Tôi) ›</a>
    <a class="acctLabel" href="#cauhinh/giao-dien" style="text-decoration:none;color:var(--accent);font-size:13px">Đổi nền sáng / tối trong Cấu hình ›</a>
    <a class="acctLabel" href="#cauhinh/thong-bao" style="text-decoration:none;color:var(--accent);font-size:13px">Cài đặt thông báo ›</a>
    <button type="button" class="linkbtn acctLabel" data-resetdemo style="font-size:13px;text-align:left;padding:0" title="Đưa cả app về dữ liệu mẫu ban đầu. Mọi thay đổi trong trình duyệt này mất hết.">Khôi phục dữ liệu mẫu</button>
   </div>`:''}`;
  $('acctTop').innerHTML=narrow?acct:'';
  $('acctSide').innerHTML=narrow?`<span class="avatar">${initials(ME().name)}</span>`:acct;
}
/* nút ☰ ở màn hình rộng: mở chính menu trượt của màn hình hẹp (một menu trượt duy nhất) */
function openSideMenu(){ui.forceDrawer=true;applyStage('drawer');nav();setMenu(true)}
/* Thu gọn menu theo chỗ trống, như cổng: menu ngang đủ cả → gọn (ẩn tên, nhãn) → menu trượt → ẩn dải icon → ẩn tên ứng dụng */
const STAGES=['full','compact','drawer','drawerNoIcons','drawerMinimal'];
function applyStage(s){
  const shell=$('shell');
  shell.dataset.menu=s==='full'?'bar':s==='compact'?'compact':'drawer';
  shell.dataset.topbar=s==='drawerNoIcons'?'noIcons':s==='drawerMinimal'?'minimal':'full';
}
function measureMenu(){
  const wasDrawer=$('shell').dataset.menu==='drawer';
  let i=0;applyStage(ui.forceDrawer?'drawer':STAGES[0]);
  while(!ui.forceDrawer&&i<STAGES.length-1){
    const el={full:$('nav'),compact:$('nav'),drawer:$('iconNav'),drawerNoIcons:$('topName')}[STAGES[i]];
    if(el&&el.scrollWidth>el.clientWidth){i++;applyStage(STAGES[i])}else break;
  }
  const isDrawer=$('shell').dataset.menu==='drawer';
  if(!isDrawer&&ui.menuOpen)setMenu(false);
  $('menu').inert=isDrawer&&!ui.menuOpen;
  if(wasDrawer!==isDrawer)nav();
}
function setMenu(open){
  ui.menuOpen=open;$('menu').classList.toggle('open',open);$('backdrop').hidden=!open;
  $('menuBtn').setAttribute('aria-expanded',open);$('menu').inert=$('shell').dataset.menu==='drawer'&&!open;
  if(open){$('nav').querySelector('a')?.focus();return}
  // đóng menu mở bằng ☰ ở màn hình rộng: trả lại thanh menu ngang
  if(ui.forceDrawer){ui.forceDrawer=false;measureMenu();$('sideBtn').focus()}else $('menuBtn').focus();
}
$('menuBtn').onclick=()=>setMenu(true);
$('menuClose').onclick=()=>setMenu(false);
$('backdrop').onclick=()=>setMenu(false);
$('scrim').onclick=closeDrawer;
$('sideBtn').onclick=openSideMenu;
window.addEventListener('resize',measureMenu);
document.fonts?.ready.then(measureMenu);

// bấm các nút của module này
onClick('acct',(d,el,e)=>{ui.acct=!ui.acct;return true});
