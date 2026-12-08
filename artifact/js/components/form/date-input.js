/* Ô ngày dd/mm/yyyy và ô ngày giờ */

/**
 * Ô ngày dạng dd/mm/yyyy, như DateInput của cổng: gõ tay được (tự chèn "/"), hoặc bấm nút lịch.
 * @param name   tên ô · @param value  ngày 'YYYY-MM-DD' hoặc rỗng
 * @returns      HTML ô gõ ngày, nút lịch, ô ngày gốc ẩn (chỉ để mở lịch)
 */
const dateInput=(name,value)=>`<span class="dateWrap"><input name="${name}" data-field="${name}" data-date inputmode="numeric" placeholder="dd/mm/yyyy" autocomplete="off" value="${fmtDate(value)}"><button type="button" class="calBtn" data-cal tabindex="-1" aria-hidden="true"><svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></svg></button><input type="date" class="datePicker" aria-label="Chọn ngày trên lịch" title="Chọn ngày trên lịch" value="${esc((value||'').slice(0,10))}"></span>`;
/* ô ngày và ô giờ cạnh nhau; giờ mặc định 17:00 (hoặc defTime) */
const dateTimeInput=(name,value,defTime='17:00')=>`<span class="dateTime">${dateInput(name,value)}<input type="time" name="${name}Time" class="timeInput" aria-label="Giờ" value="${esc((value||'').slice(11,16)||defTime)}"></span>`;
/**
 * Đọc thời điểm từ ô ngày, ô giờ.
 * @param form  FormData · @param name  tên ô ngày (ô giờ là name + 'Time')
 * @returns     'YYYY-MM-DDTHH:mm'; '' nếu ô ngày trống; null nếu ngày sai
 */
const readDateTime=(form,name)=>{const day=parseDisplayDate(form.get(name));return day?day+'T'+(form.get(name+'Time')||'17:00'):day};
/**
 * Đọc ngày gõ dạng dd/mm/yyyy.
 * @param text  chữ trong ô
 * @returns     'YYYY-MM-DD' nếu là ngày có thật, '' nếu ô trống, null nếu sai
 */
function parseDisplayDate(text){
  const m=String(text||'').trim().match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  if(!text||!String(text).trim())return '';
  if(!m)return null;
  const d=new Date(+m[3],+m[2]-1,+m[1]);
  return d.getDate()===+m[1]&&d.getMonth()===+m[2]-1?`${m[3]}-${m[2]}-${m[1]}`:null;
}
/* ô ngày dd/mm/yyyy: gõ tay tự chèn "/"; chọn trên lịch thì điền vào ô gõ */
document.addEventListener('input',e=>{
  const el=e.target;
  if('date' in el.dataset){const digits=el.value.replace(/\D/g,'').slice(0,8);el.value=[digits.slice(0,2),digits.slice(2,4),digits.slice(4)].filter(Boolean).join('/')}
  if(el.classList.contains('datePicker')&&el.value){const text=el.parentNode.querySelector('[data-date]');text.value=fmtDate(el.value);text.dispatchEvent(new Event('input',{bubbles:true}))}
});
/* sắp mở lịch: đưa ngày đang gõ vào ô ngày gốc để lịch mở đúng tháng */
document.addEventListener('pointerdown',e=>{
  const picker=e.target.closest('.datePicker');if(!picker)return;
  picker.value=parseDisplayDate(picker.parentNode.querySelector('[data-date]').value)||'';
});
