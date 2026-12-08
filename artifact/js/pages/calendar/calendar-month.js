/* Lịch tháng: lưới ngày, việc nhiều ngày là thanh liền */

/**
 * Lịch tháng (đơn vị ngày): lưới 7 cột, chỉ ghi tên việc (di chuột / nhấn giữ thì mở ra đủ như lịch tuần); việc nhiều ngày là một thanh liền qua các ngày trong tuần.
 * Mỗi tuần tối đa 3 làn, ngày còn việc bị ẩn thì có "+N việc"; bấm số ngày để xem tuần đó.
 * @returns  HTML lưới tháng
 */
function calMonth(from,to,items){
  const canAdd=calCanAdd(),todayKey=iso(today),MAX=3;

  // từ thứ Hai của tuần có ngày 1 tới hết tuần có ngày cuối tháng
  const firstMonday=addDays(from,-((from.getDay()+6)%7)),weeks=[];
  for(let d=firstMonday;d<to;d=addDays(d,7))weeks.push(d);

  const rows=weeks.map((monday,weekIdx)=>{const keys=[...Array(7).keys()].map(i=>iso(addDays(monday,i)));
    // mỗi việc một đoạn [cột đầu, cột cuối] trong tuần; việc nhiều ngày là một thanh liền
    const segs=items.filter(t=>t.start.slice(0,10)<=keys[6]&&endOf(t).slice(0,10)>=keys[0]).map(t=>{
      const s=t.start.slice(0,10),e=endOf(t).slice(0,10);
      return{t,a:Math.max(0,keys.indexOf(s)<0?0:keys.indexOf(s)),b:e>keys[6]?6:keys.indexOf(e),cutL:s<keys[0],cutR:e>keys[6]}})
      .sort((x,y)=>x.a-y.a||(y.b-y.a)-(x.b-x.a)||x.t.start.localeCompare(y.t.start));

    // xếp làn: mỗi đoạn vào làn thấp nhất còn trống suốt các ngày của nó
    const used=[];segs.forEach(g=>{let lane=0;while((used[lane]||[]).slice(g.a,g.b+1).some(Boolean))lane++;
      used[lane]=used[lane]||[];for(let c=g.a;c<=g.b;c++)used[lane][c]=true;g.lane=lane});

    // ô ngày (nền, số ngày, nút +), thanh việc, "+N việc" cho ngày có việc bị ẩn
    const cells=keys.map((key,i)=>{const d=addDays(monday,i),out=d<from||d>=to;
      return `<div class="cmDay ${out?'isOut':''} ${key===todayKey?'isToday':''}" data-flash-day="${key}" style="grid-column:${i+1}"><div class="cmTop"><button type="button" class="cmNum" data-calgo="${key}" data-view="week" aria-label="Xem tuần có ngày ${fmtDate(key)}">${d.getDate()}</button>${canAdd&&!out?`<button type="button" class="cmAdd" data-calday="${key}" aria-label="Thêm vào ${fmtDate(key)}">+</button>`:''}</div></div>`}).join('');
    // thanh việc (calBar): T7, CN mở rộng sang trái; tuần cuối mở rộng lên trên (khung lịch không cắt mất)
    const bars=segs.filter(g=>g.lane<MAX).map(({t,a,b,lane,cutL,cutR})=>{const regs=regsOf(t);
      const count=isSignup(t)?` <em class="calInline calCount ${regs.length<(t.need||1)?'need':''}">${regs.length}/${t.need||1}</em>`:'';
      return calBar(t,{col:`${a+1}/${b+2}`,row:lane+2,long:a<b||cutL||cutR,cutL,cutR,toLeft:a>=5,toTop:weekIdx===weeks.length-1,inline:count})}).join('');
    const more=keys.map((key,i)=>{const hidden=segs.filter(g=>g.lane>=MAX&&g.a<=i&&g.b>=i).length;
      return hidden?`<button type="button" class="cmMore" style="grid-column:${i+1};grid-row:${MAX+2}" data-calgo="${key}" data-view="week">+${hidden} việc</button>`:''}).join('');
    return `<div class="cmWeek" style="--lanes:${MAX}">${cells}${bars}${more}</div>`}).join('');

  return `<div class="calScroll"><div class="calMonth"><div class="cmHead">${DOW.map((n,i)=>`<span>${i<6?'T'+(i+2):'CN'}</span>`).join('')}</div><div class="cmGrid">${rows}</div></div></div>`;
}
