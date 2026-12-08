/* Khung thời gian của việc: việc nhiều ngày, cả ngày, việc lặp (tách từng buổi), ghi khung thời gian bằng chữ */

/* lúc kết thúc của việc (dữ liệu cũ không có thì lấy lúc bắt đầu); việc qua nhiều ngày */
const endOf=t=>t.end||t.start;
const multiDay=t=>endOf(t).slice(0,10)>t.start.slice(0,10);
/* việc nằm ở dải Cả ngày của lịch tuần: cả ngày, hoặc kéo qua nhiều ngày */
const inStrip=t=>t.allDay||multiDay(t);
/**
 * Kiểu lặp của việc (repeat), mốc là ngày bắt đầu:
 *   {days: [0..6]}      hằng ngày / các thứ trong tuần (0 = Thứ Hai)
 *   {month: 'date'}     hằng tháng, cùng ngày trong tháng (tháng không có ngày đó thì bỏ qua)
 *   {month: 'nth'}      hằng tháng, cùng thứ, cùng tuần thứ mấy của tháng (vd Thứ Bảy đầu tiên)
 *   {month: 'last'}     hằng tháng, cùng thứ, tuần cuối của tháng
 *   {year: true}        hằng năm, cùng ngày, cùng tháng (29/02 chỉ năm nhuận)
 */
/* tuần thứ mấy của tháng (1–5) của một ngày; ngày có nằm trong 7 ngày cuối tháng không */
const nthOfMonth=d=>Math.ceil(d.getDate()/7);
const lastWeekOfMonth=d=>addDays(d,7).getMonth()!==d.getMonth();
/* ngày d có phải một lần lặp của kiểu lặp r, mốc a (ngày bắt đầu) không */
function repeatHits(r,d,a){
  if(r.days)return r.days.includes((d.getDay()+6)%7);
  if(r.year)return d.getDate()===a.getDate()&&d.getMonth()===a.getMonth();
  if(r.month==='date')return d.getDate()===a.getDate();
  if(d.getDay()!==a.getDay())return false;
  return r.month==='last'?lastWeekOfMonth(d):nthOfMonth(d)===nthOfMonth(a);
}
/**
 * Các lần diễn ra của việc: việc không lặp là chính nó; việc lặp là mỗi ngày lặp một bản sao (start, end trong ngày đó).
 * @param t  việc có start, end, repeat (kiểu lặp ở trên)
 * @returns  [việc]
 */
function occurrences(t){
  if(!t.repeat)return[t];
  const out=[],last=endOf(t).slice(0,10),anchor=new Date(t.start.slice(0,10)+'T00:00');
  for(let d=anchor;iso(d)<=last;d=addDays(d,1))
    if(repeatHits(t.repeat,d,anchor))out.push({...t,start:iso(d)+t.start.slice(10),end:iso(d)+endOf(t).slice(10),repeat:null});
  return out;
}
/* tuần thứ mấy bằng chữ: 'đầu tiên', 'thứ 2'…, 'cuối cùng' */
const nthText=n=>n===1?'đầu tiên':'thứ '+n;
/**
 * Kiểu lặp bằng chữ: 'Hằng ngày' · 'Thứ Hai, Thứ Tư hằng tuần' · 'Ngày 5 hằng tháng' · 'Thứ Bảy đầu tiên hằng tháng' · 'Ngày 05/12 hằng năm'
 * @param r      kiểu lặp · @param start  ngày bắt đầu 'YYYY-MM-DD…' (mốc của lặp tháng, năm)
 */
function repeatText(r,start){
  if(r.days)return r.days.length===7?'Hằng ngày':r.days.map(i=>DOW[i]).join(', ')+' hằng tuần';
  const a=new Date(start.slice(0,10)+'T00:00');
  if(r.year)return `Ngày ${start.slice(8,10)}/${start.slice(5,7)} hằng năm`;
  if(r.month==='date')return `Ngày ${a.getDate()} hằng tháng`;
  return `${DOW[(a.getDay()+6)%7]} ${r.month==='last'?'cuối cùng':nthText(nthOfMonth(a))} hằng tháng`;
}
/* khung giờ của việc: 'HH:mm–HH:mm'; qua nhiều ngày: 'DD/MM HH:mm – DD/MM HH:mm' */
const timeRange=t=>!t.start?'':t.allDay?(multiDay(t)?dmTime(t.start).slice(0,5)+' – '+dmTime(endOf(t)).slice(0,5):'Cả ngày'):multiDay(t)&&!t.repeat?dmTime(t.start)+' – '+dmTime(endOf(t)):t.start.slice(11,16)+'–'+endOf(t).slice(11,16);
const calWhen=t=>{if(!t.start)return '';
  // lặp lại: 'Hằng ngày 08:00–11:30, từ 10/12/2026 đến 12/12/2026'
  if(t.repeat)return `${repeatText(t.repeat,t.start)}${t.allDay?'':' '+timeRange(t)}, từ ${fmtDate(t.start)} đến ${fmtDate(endOf(t))}`;
  if(t.allDay)return multiDay(t)?`${dayOnly(t.start)} → ${dayOnly(endOf(t))}`:`${dayOnly(t.start)} · Cả ngày`;
  return multiDay(t)?`${dayTime(t.start)} → ${dayTime(endOf(t))}`:`${dayOnly(t.start)} · ${timeRange(t)}`};
/* tháng của một tuần: tháng chứa ngày thứ Năm của tuần (tuần vắt qua hai tháng thì tính cho tháng có nhiều ngày hơn) */
const weekMonth=monday=>iso(addDays(monday,3)).slice(0,7);
/* các ngày thứ Hai của những tuần thuộc tháng 'YYYY-MM' */
function weeksOfMonth(ym){
  const first=new Date(ym+'-01T00:00');let monday=addDays(first,-((first.getDay()+6)%7));
  if(weekMonth(monday)!==ym)monday=addDays(monday,7);
  const out=[];while(weekMonth(monday)===ym){out.push(monday);monday=addDays(monday,7)}
  return out;
}
