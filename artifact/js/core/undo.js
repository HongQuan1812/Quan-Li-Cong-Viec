/* Hoàn tác: thao tác chờ 10 giây rồi mới có hiệu lực, hộp đếm ngược ở góc trái */

/* Hoàn tác (theo cổng xử lí đơn): thao tác chờ 10 giây rồi mới có hiệu lực
   Trong lúc chờ hiện hộp đếm ngược ở góc trái dưới: Ngay và luôn · Hoàn tác. Đóng trang khi còn việc chờ thì trình duyệt hỏi lại. */
const UNDO_WINDOW_MS=10000;
let pendingOps=[],pendingSeq=0;
/** Khóa (vd 't4' = việc 4) đang có thao tác chờ không. */
const isPendingKey=key=>pendingOps.some(op=>op.key===key);
/** Việc đang chờ xóa không (dòng việc mờ đi). */
/* đang chờ xóa (hoàn tác được) · @param kind  'Task' | 'Src' | 'Grp' | 'Team' (thao tác xóa ghi {delTask: id}…) · @param id  mã */
const isPendingDel=(kind,id)=>pendingOps.some(op=>op['del'+kind]===id);
/* các việc của một thao tác (để chớp lên khi xong / khi hoàn tác): việc mới ghi ở flashTasks, việc bị sửa ở khóa 't<mã>' */
const opTasks=op=>[...(op.flashTasks||[]),...(/^t\d+$/.test(op.key||'')?[+op.key.slice(1)]:[])];
/** Tiêu đề hộp chờ lấy từ câu báo: "Đã xóa công việc." → "Xóa công việc". */
const pendingTitle=msg=>{const title=msg.replace(/^Đã /,'').replace(/\.$/,'');return title[0].toUpperCase()+title.slice(1)};
/**
 * Hẹn một thao tác: chờ 10 giây rồi mới làm; khóa đang có thao tác chờ thì báo và không nhận.
 * @param fn     thao tác sửa db
 * @param msg    câu báo khi xong (vd "Đã xóa công việc.")
 * @param key    khóa của việc / tổ hợp bị sửa (không bắt buộc)
 * @param extra  thêm thông tin cho giao diện lúc chờ, vd {delTask: id}
 */
const change=(fn,msg,key,extra={})=>{
  if(key&&isPendingKey(key)){toast('Việc này đang chờ một thao tác khác. Hoàn tác hoặc đợi thao tác đó xong rồi làm tiếp.');return}
  const op={id:++pendingSeq,fn,msg,key,...extra,endsAt:Date.now()+UNDO_WINDOW_MS};
  op.timer=setTimeout(()=>performOp(op.id),UNDO_WINDOW_MS);
  pendingOps.push(op);renderPending();
  if(extra.delTask||extra.delSrc||extra.delGrp||extra.delTeam)render();
};
/**
 * Làm thao tác đang chờ (hết giờ hoặc bấm Ngay và luôn).
 * @param id  mã thao tác chờ
 */
function performOp(id){
  const op=pendingOps.find(x=>x.id===id);if(!op)return;

  // dòng cần thu lại trước khi đổi (vd việc vừa tích hoàn thành): chạy hiệu ứng rồi mới làm
  const leaving=!op.leaving&&op.leaveEl?.();
  if(leaving){op.leaving=true;clearTimeout(op.timer);leaving.style.maxHeight=leaving.offsetHeight+'px';leaving.offsetHeight;leaving.classList.add('isLeaving');op.timer=setTimeout(()=>performOp(id),380);return}

  clearTimeout(op.timer);pendingOps=pendingOps.filter(x=>x!==op);
  op.fn();save();
  // đang mở trang chi tiết của việc vừa xóa thật (hết giờ hoặc bấm Ngay và luôn) thì mới về Bảng phân công
  if(op.delTask&&location.hash==='#viec/'+op.delTask)location.hash='#bang';
  if(op.delGrp&&/^#tohop\/([^/]+)/.exec(decodeURIComponent(location.hash))?.[1]===op.delGrp)location.hash='#tohop';
  if(op.delTeam&&location.hash.startsWith('#nhom/'+op.delTeam))location.hash='#nhom';
  if(op.delSrc&&/^#nguon\/([^/]+)/.exec(decodeURIComponent(location.hash))?.[1]===op.delSrc)location.hash='#nguon';
  flashTasks(opTasks(op));render();renderPending();toast(op.msg);
}
/**
 * Hủy thao tác đang chờ (bấm Hoàn tác): chưa có gì thay đổi.
 * @param id  mã thao tác chờ
 */
function undoOp(id){
  const op=pendingOps.find(x=>x.id===id);if(!op)return;
  clearTimeout(op.timer);pendingOps=pendingOps.filter(x=>x!==op);
  if(op.leaving)render();else op.onUndo?.();
  renderPending();if(op.delTask||op.delSrc||op.delGrp)render();toast('Đã hoàn tác, chưa có gì thay đổi.');
  // việc vừa được giữ lại chớp lên (trang không vẽ lại thì chạy thẳng)
  flashTasks(opTasks(op));runFlashes();
}
/** Vẽ các hộp đếm ngược; mỗi 250 ms cập nhật số giây còn lại. */
let pendingTicker=null;
function renderPending(){
  const stack=$('undoStack');
  // thêm hộp cho thao tác mới, bỏ hộp của thao tác đã xong / đã hoàn tác
  [...stack.children].forEach(row=>{if(row.dataset.op&&!pendingOps.some(op=>op.id===+row.dataset.op))row.remove()});
  pendingOps.forEach(op=>{if(stack.querySelector(`[data-op="${op.id}"]`))return;
    const row=document.createElement('div');row.className='undoRow';row.dataset.op=op.id;row.setAttribute('role','status');
    row.style.setProperty('--undo-window',UNDO_WINDOW_MS+'ms');row.style.setProperty('--undo-elapsed',-(Date.now()-(op.endsAt-UNDO_WINDOW_MS))+'ms');
    row.innerHTML=`<p class="undoTitle">${esc(pendingTitle(op.msg))}</p><p class="undoText">Sẽ có hiệu lực sau <b data-secs></b> giây. Bấm Hoàn tác nếu bấm nhầm.</p>
     <div class="undoActions"><button type="button" class="undoNow" data-opnow="${op.id}" title="Làm ngay, không chờ hết giờ">Ngay và luôn<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 14 0M13 6l6 6-6 6"/></svg></button><button type="button" class="undoBtn" data-opundo="${op.id}">Hoàn tác</button></div>`;
    stack.appendChild(row)});

  // đếm ngược số giây
  const tick=()=>stack.querySelectorAll('.undoRow[data-op]').forEach(row=>{const op=pendingOps.find(x=>x.id===+row.dataset.op);if(op)row.querySelector('[data-secs]').textContent=Math.max(0,Math.ceil((op.endsAt-Date.now())/1000))});
  tick();clearInterval(pendingTicker);pendingTicker=pendingOps.length?setInterval(tick,250):null;
}
$('undoStack').onclick=e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.opnow)performOp(+b.dataset.opnow);if(b.dataset.opundo)undoOp(+b.dataset.opundo);
  if(b.dataset.aiclose)closeAiNotice(+b.dataset.aiclose);if(b.dataset.aiundo)undoAiNotice(+b.dataset.aiundo);
  if(b.dataset.aiact){const n=aiNotices.find(x=>x.id===+b.dataset.aiact.split(':')[0]);n?.actions[+b.dataset.aiact.split(':')[1]].run();if(n)closeAiNotice(n.id)}};
// còn thao tác chờ mà đóng trang thì hỏi lại
addEventListener('beforeunload',e=>{if(pendingOps.length)e.preventDefault()});
