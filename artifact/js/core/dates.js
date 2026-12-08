/* Ngày giờ: hôm nay, đổi định dạng, cộng ngày, khoảng thời gian bằng chữ */

const today=new Date();
today.setHours(0,0,0,0);
const iso=d=>{const x=new Date(d);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0')};
/* thời điểm cách hôm nay n ngày, lúc hm (mặc định 17:00, giờ hết hạn chót) */
const D=(n,hm='17:00')=>iso(today.getTime()+n*864e5)+'T'+hm;
/* thời điểm hiện tại, 'YYYY-MM-DDTHH:mm' */
const now=()=>{const x=new Date();return iso(x)+'T'+String(x.getHours()).padStart(2,'0')+':'+String(x.getMinutes()).padStart(2,'0')};
/* số mili giây từ bây giờ tới thời điểm d (âm là đã qua) */
const msLeft=d=>new Date(d)-Date.now();
/* độ dài thời gian dạng chữ: N ngày, N giờ hoặc N phút */
const durText=ms=>ms>=864e5?Math.floor(ms/864e5)+' ngày':ms>=36e5?Math.floor(ms/36e5)+' giờ':Math.max(1,Math.floor(ms/6e4))+' phút';
/* ngày 'DD/MM/YYYY' (ô nhập ngày) */
const fmtDate=d=>d?d.slice(8,10)+'/'+d.slice(5,7)+'/'+d.slice(0,4):'';
/* thời điểm 'HH:mm · DD/MM/YYYY' như cổng */
const fmt=d=>d?(d.length>10?d.slice(11,16)+' · ':'')+fmtDate(d):'<span class="need">Chưa có</span>';
const hms=x=>x.split(':').reduce((a,b)=>a*60+ +b,0);
const hmsText=n=>[n/3600,n%3600/60,n%60].map(x=>String(Math.floor(x)).padStart(2,'0')).join(':');

const DOW=['Thứ Hai','Thứ Ba','Thứ Tư','Thứ Năm','Thứ Sáu','Thứ Bảy','Chủ nhật'];
const addDays=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x};
/* 'DD/MM' */
const dm=d=>iso(d).slice(8,10)+'/'+iso(d).slice(5,7);
/* thứ trong tuần của ngày 'YYYY-MM-DD…' (0 = Thứ Hai) */
const dowOf=s=>(new Date(s.slice(0,10)+'T00:00').getDay()+6)%7;
/* 'DD/MM HH:mm' của 'YYYY-MM-DDTHH:mm' */
const dmTime=s=>s.slice(8,10)+'/'+s.slice(5,7)+' '+s.slice(11,16);
/* khung thời gian đầy đủ: 'Thứ Ba 08/12/2026 · 07:30–11:30'; qua nhiều ngày: 'Thứ Ba 08/12/2026 07:30 → Thứ Năm 10/12/2026 17:00' */
const dayTime=s=>`${DOW[dowOf(s)]} ${fmtDate(s)} ${s.slice(11,16)}`;
const dayOnly=s=>`${DOW[dowOf(s)]} ${fmtDate(s)}`;
/* phút trong ngày của 'YYYY-MM-DDTHH:mm' */
const minsOf=s=>+s.slice(11,13)*60+ +s.slice(14,16);
