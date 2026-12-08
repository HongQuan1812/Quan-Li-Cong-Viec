/* Ô Thời gian của việc: Hạn chót hoặc Khung thời gian (cả ngày, lặp lại) */

/**
 * Ô Thời gian của form việc (bắt buộc): chọn một trong hai, như Nguồn riêng lẻ / Tổ hợp nguồn.
 * Hạn chót: làm xong trước một thời điểm · Khung thời gian (hiện ở trang Lịch), như sự kiện của lịch:
 *   không lặp lại: liên tục từ lúc bắt đầu đến lúc kết thúc; lặp lại (hằng ngày / các thứ trong tuần): mỗi ngày lặp, từ giờ bắt đầu đến giờ kết thúc, trong khoảng ngày đã chọn;
 *   Cả ngày: bỏ giờ, chỉ tính ngày.
 * @param t  việc đang sửa (due, start, end)
 * @returns  HTML ô Thời gian
 */
const taskTimeField=(t,split=false)=>{const bySpan=!!t.start;
  return formField('Thời gian',`${modeSwitch({name:'timemode',label:'Loại thời gian',options:[['due','Hạn chót'],['span','Khung thời gian']],value:bySpan?'span':'due',field:'when'})}
  <div data-timemodebox="due" ${bySpan?'hidden':''}>${dateTimeInput('due',bySpan?'':t.due)}<small>Làm xong trước thời điểm này.</small></div>
  ${spanBox(t,split)}`,{req:true,name:'when',tag:'div'})};
/**
 * Phần Khung thời gian của ô Thời gian: Từ, Đến (ngày + giờ), Cả ngày, Lặp lại, chọn thứ.
 * @param t      việc đang sửa (start, end, allDay, repeat)
 * @param split  true: thêm việc mới, khi lặp lại thì hỏi Tạo thành một việc cho cả đợt hay mỗi buổi một việc riêng
 * @returns      HTML phần Khung thời gian
 */
function spanBox(t,split=false){
  // Cả ngày: ô giờ để giờ mặc định (ẩn đi); lặp lại hằng ngày khi chọn đủ 7 thứ
  const value=s=>t.allDay?(s||'').slice(0,10):s||'';
  const r=t.repeat,days=r?.days||[],kind=!r?'':r.year?'yearly':r.month?'monthly':days.length===7?'daily':'weekly';
  const option=(v,label)=>`<option value="${v}" ${kind===v?'selected':''}>${label}</option>`;
  return `<div class="spanBox ${t.allDay?'isAllDay':''}" data-timemodebox="span" data-repeat="${kind?'on':''}" ${t.start?'':'hidden'}>
   <span class="spanLine"><span>Từ</span>${dateTimeInput('start',value(t.start),'08:00')}</span>
   <span class="spanLine"><span>Đến</span>${dateTimeInput('end',value(t.end),'17:00')}</span>
   <div class="spanOpts"><label class="spanCheck"><input type="checkbox" name="allDay" ${t.allDay?'checked':''}> Cả ngày</label>
    <label class="spanRepeat"><span>Lặp lại</span><select name="repeat">${option('','Không lặp lại')}${option('daily','Hằng ngày')}${option('weekly','Các thứ trong tuần')}${option('monthly','Hằng tháng')}${option('yearly',repeatYearLabel(t.start))}</select></label>
    <label class="spanRepeat" data-monthby ${kind==='monthly'?'':'hidden'}><span>Vào</span><select name="monthBy">${monthByOptions(t.start,r?.month)}</select></label>${split?repeatSplitField():''}</div>
   <div class="dowPick" data-repeatdays role="group" aria-label="Lặp vào thứ" ${kind==='weekly'?'':'hidden'}>${DOW.map((n,i)=>`<label class="dowOpt"><input type="checkbox" name="dow" value="${i}" ${kind==='weekly'&&days.includes(i)?'checked':''}><span>${i<6?'T'+(i+2):'CN'}</span></label>`).join('')}</div>
   <small class="hintOnce">Diễn ra liên tục từ lúc bắt đầu đến lúc kết thúc (họp, đi công tác…).</small>
   <small class="hintRepeat">Mỗi ngày lặp, việc diễn ra từ giờ bắt đầu đến giờ kết thúc, trong khoảng ngày trên (tập huấn, trực…).${split?repeatSplitHints:''}</small></div>`;
}
/**
 * Các lựa chọn Vào của lặp hằng tháng, theo ngày bắt đầu: cùng ngày · cùng thứ, cùng tuần thứ mấy · cùng thứ, tuần cuối (khi ngày bắt đầu ở 7 ngày cuối tháng).
 * @param start   ngày bắt đầu 'YYYY-MM-DD' ('' khi chưa nhập) · @param picked  lựa chọn đang chọn ('date' | 'nth' | 'last')
 * @returns       HTML các option
 */
function monthByOptions(start,picked='date'){
  const opt=(v,label)=>`<option value="${v}" ${picked===v?'selected':''}>${label}</option>`;
  if(!start)return opt('date','Cùng ngày trong tháng')+opt('nth','Cùng thứ trong tháng');
  const a=new Date(start.slice(0,10)+'T00:00'),dow=DOW[(a.getDay()+6)%7];
  return opt('date',`Ngày ${a.getDate()}`)+opt('nth',`${dow} ${nthText(nthOfMonth(a))}`)+(lastWeekOfMonth(a)?opt('last',`${dow} cuối cùng`):'');
}
/* chữ của lựa chọn Hằng năm: 'Hằng năm, ngày 05/12' (chưa có ngày bắt đầu: 'Hằng năm') */
const repeatYearLabel=start=>start?`Hằng năm, ngày ${start.slice(8,10)}/${start.slice(5,7)}`:'Hằng năm';
/**
 * Lựa chọn Tạo thành của việc lặp lại: một việc cho cả đợt, hoặc mỗi buổi một việc riêng.
 * Dùng chung cho Giao cho người, Cho thành viên tự đăng kí, Chờ duyệt.
 * @returns  HTML lựa chọn (chỉ hiện khi đang chọn Lặp lại)
 */
const repeatSplitField=()=>`<label class="spanRepeat"><span>Tạo thành</span><select name="split"><option value="one">Một việc cho cả đợt</option><option value="each">Mỗi buổi một việc riêng</option></select></label>`;
/* câu giải thích của lựa chọn Tạo thành, đổi theo lựa chọn */
const repeatSplitHints=` <span data-splithint="one">Cả đợt là 1 việc: cùng người làm mọi buổi, báo xong 1 lần; tự đăng kí thì đăng kí 1 lần cho cả đợt.</span><span data-splithint="each" hidden>Mỗi buổi là 1 việc riêng: người làm, báo xong, đăng kí tính riêng từng buổi.</span>`;
/**
 * Đọc ô Thời gian của form việc.
 * @param form  thẻ form · @param f  FormData của form
 * @returns     {due,start,end} và err (câu lỗi, '' nếu đúng)
 */
function readTaskTime(form,f){
  // Hạn chót
  if(modeOf(form,'timemode')!=='span'){const due=readDateTime(f,'due');
    return {due,start:'',end:'',allDay:false,repeat:null,err:due===null?'Ngày không hợp lệ.':!due?'Nhập hạn chót.':''}}

  // Khung thời gian: ngày bắt đầu, ngày kết thúc; Cả ngày thì giờ là 00:00 – 23:59
  const startDay=parseDisplayDate(f.get('start')),endDay=parseDisplayDate(f.get('end')),allDay=!!f.get('allDay'),repeat=f.get('repeat')||'';
  const fromTime=allDay?'00:00':f.get('startTime')||'',toTime=allDay?'23:59':f.get('endTime')||'';
  const fail=err=>({err});
  if(startDay===null||endDay===null)return fail('Ngày không hợp lệ.');
  if(!startDay)return fail('Nhập ngày bắt đầu.');if(!endDay)return fail('Nhập ngày kết thúc.');
  if(!fromTime||!toTime)return fail('Nhập giờ bắt đầu và giờ kết thúc, hoặc chọn Cả ngày.');
  const start=startDay+'T'+fromTime,end=endDay+'T'+toTime;

  // không lặp lại: liên tục từ lúc bắt đầu đến lúc kết thúc
  if(!repeat)return end<=start?fail('Lúc kết thúc phải sau lúc bắt đầu.'):{due:end,start,end,allDay,repeat:null,err:''};

  // lặp lại: mỗi ngày lặp từ giờ bắt đầu đến giờ kết thúc, phải có ít nhất một ngày lặp trong khoảng
  if(endDay<=startDay)return fail('Lặp lại thì ngày kết thúc phải sau ngày bắt đầu.');
  if(toTime<=fromTime)return fail('Giờ kết thúc phải sau giờ bắt đầu.');
  // hằng tháng, hằng năm: mốc là ngày bắt đầu · hằng ngày, các thứ trong tuần: theo thứ
  let rule;
  if(repeat==='monthly')rule={month:f.get('monthBy')||'date'};
  else if(repeat==='yearly')rule={year:true};
  else{const days=repeat==='daily'?[0,1,2,3,4,5,6]:f.getAll('dow').map(Number);
    if(!days.length)return fail('Chọn ít nhất một thứ trong tuần.');rule={days}}
  const times=occurrences({start,end,repeat:rule});
  if(!times.length)return fail('Khoảng ngày này không có thứ nào đã chọn.');
  // hạn chót: lúc kết thúc của lần lặp cuối
  return {due:times[times.length-1].end,start,end,allDay,repeat:rule,err:''};
}
/* gắn nút chọn Hạn chót / Khung thời gian của ô Thời gian; điền ngày bắt đầu mà ngày kết thúc còn trống thì điền luôn ngày đó */
const bindTaskTime=form=>{
  // Cả ngày: ẩn ô giờ · Lặp lại: hiện chọn thứ (các thứ trong tuần) / chọn Vào (hằng tháng), đổi câu giải thích
  const box=form.querySelector('.spanBox');
  if(box){const allDay=box.querySelector('[name=allDay]'),repeat=box.querySelector('[name=repeat]'),days=box.querySelector('[data-repeatdays]'),monthBy=box.querySelector('[data-monthby]');
    allDay.onchange=()=>box.classList.toggle('isAllDay',allDay.checked);
    // đổi ngày bắt đầu: đổi chữ của Hằng năm và các lựa chọn Vào theo ngày mới
    const startInput=box.querySelector('[name=start]');
    const relabel=()=>{const day=parseDisplayDate(startInput.value)||'',sel=monthBy.querySelector('select');
      repeat.querySelector('[value=yearly]').textContent=repeatYearLabel(day);sel.innerHTML=monthByOptions(day,sel.value)};
    ['input','change'].forEach(ev=>startInput.addEventListener(ev,relabel));
    repeat.onchange=()=>{box.dataset.repeat=repeat.value?'on':'';days.hidden=repeat.value!=='weekly';monthBy.hidden=repeat.value!=='monthly';
      const startDay=parseDisplayDate(form.querySelector('[name=start]').value);
      if(repeat.value==='weekly'&&startDay&&!days.querySelector(':checked'))days.querySelector(`[value="${dowOf(startDay)}"]`).checked=true}
    // Tạo thành: một việc cho cả đợt / mỗi buổi một việc riêng, đổi câu giải thích theo lựa chọn
    const split=box.querySelector('[name=split]');
    if(split)split.onchange=()=>box.querySelectorAll('[data-splithint]').forEach(h=>h.hidden=h.dataset.splithint!==split.value)}
  bindModeSwitch(form,'timemode',()=>showFormErrors(form,{}));
  const start=form.querySelector('[name=start]'),end=form.querySelector('[name=end]');
  if(start&&end)['input','change'].forEach(ev=>start.addEventListener(ev,()=>{if(!end.value.trim()&&parseDisplayDate(start.value))end.value=start.value}))};
/* lựa chọn Tạo thành đang chọn Mỗi buổi một việc riêng (và đang Lặp lại) */
const splitEach=form=>form.querySelector('.spanBox')?.dataset.repeat==='on'&&form.querySelector('[name=split]')?.value==='each';
