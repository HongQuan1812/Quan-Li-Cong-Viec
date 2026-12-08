/* Bàn phím: Esc đóng hộp thoại, khung trượt */

document.addEventListener('keydown',e=>{
  if(e.key==='Escape'){
    if(ui.pop){const p=ui.pop;ui.pop=null;render();document.querySelector(`[data-pop="${p}"]`)?.focus();return}
    if(ui.acct){ui.acct=false;render();return}
    if(fvOpen?.box.querySelector('.fvDlMenu')){const b=fvOpen.box.querySelector('[data-fvdownload]');fvDownload(b);b.focus();return}
    if(fvOpen){closeFilePreview();return}
    if(ui.modal){closeModal();return}
    if(ui.drawer){closeDrawer();return}
    if(ui.menuOpen){setMenu(false);return}
  }
  if(fvOpen?.audioSkip&&(e.key==='ArrowLeft'||e.key==='ArrowRight')&&!e.target.matches('input,textarea,select,[contenteditable]')){e.preventDefault();fvOpen.audioSkip(e.key==='ArrowLeft'?-5:5);return}
  if((e.key==='Enter'||e.key===' ')&&e.target.matches('tr[data-id]')){e.preventDefault();location.hash='#viec/'+e.target.dataset.id}
  if((e.key==='Enter'||e.key===' ')&&e.target.matches('tr[data-sid]')){e.preventDefault();location.hash='#nguon/'+encodeURIComponent(e.target.dataset.sid)}
  if((e.key==='Enter'||e.key===' ')&&e.target.matches('tr[data-gid]')){e.preventDefault();location.hash='#tohop/'+encodeURIComponent(e.target.dataset.gid)}});
