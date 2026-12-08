/* Hộp kết quả AI (cùng kiểu hộp Hoàn tác, không đếm ngược) */

/* Hộp kết quả AI: cùng kiểu hộp Hoàn tác nhưng không đếm ngược
   Kết quả AI có hiệu lực ngay; hộp ở lại đến khi bấm Đóng hoặc Hoàn tác (bỏ kết quả, trả lại như trước). Lỗi AI cũng báo bằng hộp này. */
let aiNotices=[],aiSeq=0,aiAliveTicker=null;
/**
 * Hiện hộp kết quả AI.
 * @param o.title    tiêu đề (vd "AI trích việc")
 * @param o.text     câu báo (HTML đã escape)
 * @param o.undo     hàm trả lại như trước; không có thì hộp chỉ có Đóng
 * @param o.actions  thêm nút [{label, run}] (vd mở tệp cần tạo transcript)
 * @param o.alive    hàm cho biết kết quả còn ý nghĩa không (vd form còn mở); hết thì hộp tự đóng
 * @param o.err      hộp báo lỗi
 */
function aiNotice(o){
  // lỗi, hoặc không có gì để hoàn tác (AI không tìm thấy việc mới): chỉ báo bằng toast
  if(o.err||!o.undo){const d=document.createElement('div');d.innerHTML=o.text;toast((o.err?o.title+'. ':'')+d.textContent,o.err,o.actions||[]);return 0}
  const n={id:++aiSeq,actions:[],...o};aiNotices.push(n);
  const row=document.createElement('div');row.className='undoRow isAi'+(n.err?' isErr':'');row.dataset.ai=n.id;row.setAttribute('role',n.err?'alert':'status');
  row.innerHTML=`<p class="undoTitle">${AI_SPARK}${esc(n.title)}</p><p class="undoText">${n.text}</p>
   <div class="undoActions">${n.actions.map((a,i)=>`<button type="button" class="undoBtn" data-aiact="${n.id}:${i}">${esc(a.label)}</button>`).join('')}${n.undo?`<button type="button" class="undoBtn" data-aiundo="${n.id}">Hoàn tác</button>`:''}<button type="button" class="undoNow" data-aiclose="${n.id}">Đóng</button></div>`;
  $('undoStack').appendChild(row);
  clearInterval(aiAliveTicker);aiAliveTicker=setInterval(()=>{aiNotices.filter(x=>x.alive&&!x.alive()).forEach(x=>closeAiNotice(x.id));if(!aiNotices.length)clearInterval(aiAliveTicker)},500);
  return n.id;
}
function closeAiNotice(id){aiNotices=aiNotices.filter(x=>x.id!==id);$('undoStack').querySelector(`[data-ai="${id}"]`)?.remove()}
function undoAiNotice(id){const n=aiNotices.find(x=>x.id===id);closeAiNotice(id);if(n?.undo){n.undo();toast('Đã hoàn tác, bỏ kết quả của AI.')}}
