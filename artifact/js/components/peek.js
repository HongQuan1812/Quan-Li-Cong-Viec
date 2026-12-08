/* Nhấn giữ trên màn hình cảm ứng: mở rộng khối để xem đủ (như di chuột trên máy tính) */

/* nhấn giữ trên màn hình cảm ứng (khối việc của lịch tuần, thẻ Theo nhóm): mở rộng xem đủ nội dung, như di chuột trên máy tính.
   Chạm thường vẫn mở việc / lọc như cũ.
   Đang mở rộng một khối:
   - chạm ra ngoài: chỉ thu lại, cú chạm đó không tác động gì lên trang (không bấm, không chọn, không di chuột giả)
   - nhấn giữ lên khối khác: thu khối cũ, mở rộng khối mới
   Khối cùng nhóm (data-peek-group, vd một việc nhiều ngày bị cắt thành nhiều thanh qua các tuần): một khối mở rộng (di chuột, chọn, nhấn giữ) thì các khối kia mở rộng theo (lớp isPeekLinked) */
const PEEK_SELECTOR='[data-peek]',PEEK_HOLD_MS=450;
let peekTimer=null,consumeTouch=false,swallowClick=false,swallowTimer=null;
const openPeek=()=>document.querySelector('.isPeek');
// thu lại: bỏ lớp isPeek, bỏ luôn ô đang được chọn (focus) bên trong khối, kẻo khối vẫn mở theo :focus-within / :focus-visible
const closePeeks=()=>{document.querySelectorAll('.isPeek').forEach(el=>{el.classList.remove('isPeek');if(el.contains(document.activeElement))document.activeElement.blur()});setLinked('peek','')};

/* nhóm của khối đang di chuột / đang chọn / đang nhấn giữ; các khối thuộc những nhóm này mở rộng theo */
const linkedGroups={hover:'',focus:'',peek:''};
const peekGroupOf=el=>el?.closest?.('[data-peek-group]')?.dataset.peekGroup||'';
function setLinked(source,group){
  if(linkedGroups[source]===group)return;
  linkedGroups[source]=group;
  const open=new Set(Object.values(linkedGroups).filter(Boolean));
  document.querySelectorAll('[data-peek-group]').forEach(el=>el.classList.toggle('isPeekLinked',open.has(el.dataset.peekGroup)));
}
document.addEventListener('mouseover',e=>{if(!document.documentElement.classList.contains('touchInput'))setLinked('hover',peekGroupOf(e.target))},{passive:true});
document.addEventListener('mouseout',e=>{if(!e.relatedTarget)setLinked('hover','')},{passive:true});
document.addEventListener('focusin',e=>setLinked('focus',peekGroupOf(e.target)));
document.addEventListener('focusout',e=>{if(!peekGroupOf(e.relatedTarget))setLinked('focus','')});

// đang dùng cảm ứng: lớp touchInput ở <html> tắt hiệu ứng mở rộng khi di chuột (máy vừa có chuột vừa có màn cảm ứng giữ :hover dính lại sau khi chạm); dùng chuột thật thì bật lại
document.addEventListener('pointerdown',e=>document.documentElement.classList.toggle('touchInput',e.pointerType==='touch'),{passive:true});
document.addEventListener('pointermove',e=>{if(e.pointerType==='mouse')document.documentElement.classList.remove('touchInput')},{passive:true});
// lưới an toàn: bỏ qua cú bấm của chính lần chạm này nếu trình duyệt vẫn phát ra; lần chạm mới thì xóa
const swallowNextClick=()=>{swallowClick=true;clearTimeout(swallowTimer);swallowTimer=setTimeout(()=>{swallowClick=false},1500)};

document.addEventListener('touchstart',e=>{
  const target=e.target.closest(PEEK_SELECTOR),opened=openPeek();
  clearTimeout(peekTimer);consumeTouch=false;swallowClick=false;

  // đang mở rộng mà chạm ra ngoài khối đó: thu lại, cú chạm này chỉ để thoát
  if(opened&&!opened.contains(e.target)){closePeeks();consumeTouch=true;swallowNextClick()}

  // giữ đủ lâu trên một khối chưa mở: mở rộng khối đó
  if(target&&!target.classList.contains('isPeek'))peekTimer=setTimeout(()=>{closePeeks();target.classList.add('isPeek');setLinked('peek',peekGroupOf(target));consumeTouch=true;swallowNextClick()},PEEK_HOLD_MS);
},{passive:true});

// kéo (cuộn trang): không phải nhấn giữ
document.addEventListener('touchmove',()=>clearTimeout(peekTimer),{passive:true});

// nhả tay sau cú chạm để thoát / nhấn giữ: chặn luôn chuột giả, chọn (focus) và bấm mà trình duyệt phát ra sau đó
document.addEventListener('touchend',e=>{
  clearTimeout(peekTimer);
  if(consumeTouch&&e.cancelable)e.preventDefault();
  consumeTouch=false;
},{passive:false});
document.addEventListener('touchcancel',()=>{clearTimeout(peekTimer);consumeTouch=false},{passive:true});

window.addEventListener('click',e=>{if(swallowClick){swallowClick=false;e.preventDefault();e.stopPropagation()}},true);
document.addEventListener('contextmenu',e=>{if(e.target.closest(PEEK_SELECTOR))e.preventDefault()});
