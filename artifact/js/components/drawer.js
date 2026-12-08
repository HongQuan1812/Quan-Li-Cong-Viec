/* Khung trượt từ phải: mở, đóng, kéo đổi độ rộng */

function openDrawer(title,html){$('drawer').innerHTML=`<div class="sheetGrip" role="separator" aria-orientation="vertical" aria-label="Kéo để đổi độ rộng khung" title="Kéo để đổi độ rộng · bấm đúp để về mặc định" tabindex="0"></div><div class="sheetHead"><h2>${title}</h2><button class="x" data-close aria-label="Đóng"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div><div class="sheetBody">${html}</div>`;$('drawer').classList.remove('panelMode');$('drawer').classList.add('open');$('drawer').setAttribute('aria-hidden','false');$('scrim').classList.add('open');setTimeout(()=>$('drawer').querySelector('.sheetBody button,.sheetBody input,.sheetBody select,[data-close]')?.focus(),50)}
function closeDrawer(){ui.drawer=null;$('drawer').classList.remove('open');$('drawer').setAttribute('aria-hidden','true');$('scrim').classList.remove('open')}
const SHEET_DEFAULT_W=680,SHEET_MIN_W=420;
/**
 * Đặt độ rộng khung chi tiết (giới hạn trong khoảng cho phép), lưu lại nếu cần.
 * @param width  độ rộng mong muốn (px) · @param persist  true thì lưu vào trình duyệt
 */
function setSheetWidth(width,persist){
  const max=Math.max(SHEET_MIN_W,innerWidth-48);
  const w=Math.round(Math.min(max,Math.max(SHEET_MIN_W,width)));
  document.documentElement.style.setProperty('--sheet-w',w+'px');
  if(persist)try{localStorage.setItem(KEY+'-sheetw',w)}catch(e){}
}
let savedSheetW=SHEET_DEFAULT_W;
try{savedSheetW=+localStorage.getItem(KEY+'-sheetw')||SHEET_DEFAULT_W}catch(e){}
document.documentElement.style.setProperty('--sheet-w',savedSheetW+'px');
const sheetW=()=>$('drawer').getBoundingClientRect().width;
$('drawer').addEventListener('pointerdown',e=>{
  if(!e.target.closest('.sheetGrip'))return;
  e.preventDefault();const grip=e.target.closest('.sheetGrip');grip.setPointerCapture(e.pointerId);
  $('drawer').classList.add('resizing');
  const move=ev=>setSheetWidth(innerWidth-ev.clientX,false);
  const up=()=>{grip.removeEventListener('pointermove',move);grip.removeEventListener('pointerup',up);grip.removeEventListener('pointercancel',up);
    $('drawer').classList.remove('resizing');setSheetWidth(sheetW(),true)};
  grip.addEventListener('pointermove',move);grip.addEventListener('pointerup',up);grip.addEventListener('pointercancel',up);
});
$('drawer').addEventListener('dblclick',e=>{if(e.target.closest('.sheetGrip'))setSheetWidth(SHEET_DEFAULT_W,true)});
$('drawer').addEventListener('keydown',e=>{
  if(!e.target.closest('.sheetGrip')||!['ArrowLeft','ArrowRight'].includes(e.key))return;
  e.preventDefault();setSheetWidth(sheetW()+(e.key==='ArrowLeft'?40:-40),true);
});

// bấm các nút của module này
onClick('close',(d,el,e)=>{closeDrawer();return;});
