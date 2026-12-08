/* Vẽ lại trang đang xem, giữ con trỏ ở ô đang gõ */

/* vẽ lại trang; giữ con trỏ ở ô đang gõ / đang chọn (ô có data-fk) */
function render(){
  const a=document.activeElement;const fk=a&&a.dataset?a.dataset.fk:null;
  let sel=null;try{sel=fk&&a.selectionStart!=null?[a.selectionStart,a.selectionEnd]:null}catch(e){}
  ui.panel=null;ui.teamTab=null;ui.stats=null;
  nav();const pageHtml=ui.view==='cuatoi'?myTasks():ui.view==='thanhvien'?membersPage():ui.view==='thietlap'?rolesPage():ui.view==='tintuc'||ui.view==='tintoi'?newsPage():ui.view==='lich'||ui.view==='lichtoi'?calendarPage():ui.view==='viec'?taskPage():ui.view==='nguonct'?sourcePage():ui.view==='tohopct'?groupPage():ui.view==='nhom'?teamsPage():ui.view==='nguon'&&canKho()?sources():ui.view==='tohop'&&canKho()?groups():(ui.view==='nguon'||ui.view==='tohop')?noSources():ui.view==='cauhinh'?settings():ui.view==='nguoidung'?usersPage():ui.view==='giaodien'?themePage():ui.view==='thongbao'?notifyPage():ui.view==='toi'?mePage():board();
  $('app').innerHTML=ui.teamTab&&teamOf(ui.team)?teamPage(pageHtml):pageHtml;
  if(ui.view==='viec')bindApprove();
  if(ui.drawer==='panel'){if(ui.panel&&PANEL_NARROW.matches)$('drawer').querySelector('.panelSheet').innerHTML=ui.panel.html;else closeDrawer()}
  // khung trượt Thống kê đang mở: vẽ lại theo số liệu mới (vd vừa bấm lọc); trang mới không có thống kê thì đóng
  if(ui.drawer==='stats'){if(ui.stats)$('drawer').querySelector('.sheetBody').innerHTML=statsSheet();else closeDrawer()}
  if(fk){const el=document.querySelector(`[data-fk="${fk}"]`);if(el){el.focus();if(sel)try{el.setSelectionRange(sel[0],sel[1])}catch(e){}}}
  runFlashes();
  gateTeamInfo();
}
