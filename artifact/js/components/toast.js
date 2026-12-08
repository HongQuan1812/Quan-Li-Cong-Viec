/* Thông báo ngắn phía trên trang */

let toastT;
/**
 * Thông báo nổi ở trên cùng, tự tắt.
 * @param msg      câu báo · @param err  lỗi thì tô đỏ
 * @param actions  nút kèm theo [{label, run}] (vd Mở tệp); có nút thì để lâu hơn cho kịp bấm
 */
const toast=(msg,err=false,actions=[])=>{const box=$('toast');$('toastMsg').textContent=msg;box.classList.toggle('isErr',!!err);
  box.querySelectorAll('.toastAct').forEach(b=>b.remove());
  actions.slice(0,3).forEach(a=>{const b=document.createElement('button');b.type='button';b.className='toastAct';b.textContent=a.label;b.onclick=()=>{box.classList.remove('show');a.run()};box.appendChild(b)});
  box.classList.add('show');clearTimeout(toastT);toastT=setTimeout(()=>box.classList.remove('show'),actions.length?9000:5000)};
