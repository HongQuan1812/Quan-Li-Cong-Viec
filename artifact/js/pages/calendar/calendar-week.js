/* Lịch tuần: trục giờ, dải Cả ngày, khối việc */

const HOUR_PX=46;
/**
 * Xếp các việc trùng giờ trong một ngày thành làn đứng cạnh nhau.
 * @param list  việc của ngày, sắp theo giờ bắt đầu
 * @returns     [{t, lane, lanes}]
 */
function dayLanes(list){
  const out=[];let group=[],groupEnd='',laneEnd=[];
  const flush=()=>{group.forEach(x=>x.lanes=laneEnd.length);group=[];groupEnd='';laneEnd=[]};
  list.forEach(t=>{const end=t.end||t.start;
    // không chạm nhóm đang xét thì khép nhóm đó lại
    if(group.length&&t.start>=groupEnd)flush();

    // vào làn trống sớm nhất
    let lane=laneEnd.findIndex(e=>e<=t.start);if(lane<0)lane=laneEnd.length;laneEnd[lane]=end;
    const x={t,lane};group.push(x);out.push(x);if(end>groupEnd)groupEnd=end});
  flush();return out;
}
/**
 * Lịch tuần: trục giờ bên trái, mỗi việc là một khối đặt đúng giờ, cao theo thời lượng; bấm ô trống để thêm việc vào giờ đó.
 * Việc qua nhiều ngày nằm ở dải trên cùng, kéo dài qua các ngày nó diễn ra.
 * @param monday  ngày thứ Hai
 * @param items   việc có giờ trong tuần
 * @returns       HTML lưới tuần
 */
function calWeek(monday,allItems){
  const canAdd=calCanAdd(),todayKey=iso(today);
  const items=allItems.filter(t=>!inStrip(t)),longs=allItems.filter(inStrip);

  // dải việc qua nhiều ngày: mỗi việc một thanh từ ngày bắt đầu tới ngày kết thúc (cắt theo tuần)
  const dayIdx=s=>Math.round((new Date(s.slice(0,10)+'T00:00')-monday)/864e5);
  const bars=longs.map(t=>{const a=Math.max(0,dayIdx(t.start)),b=Math.min(6,dayIdx(endOf(t)));
    return calBar(t,{col:`${a+2}/${b+3}`,long:true,cutL:dayIdx(t.start)<0,cutR:dayIdx(endOf(t))>6,toLeft:a>=5,inline:` <span class="calInline calInlineTime">${timeRange(t)}</span>`})}).join('');
  const spanRow=longs.length?`<div class="cwSpan"><span class="cwSpanLabel">Cả ngày</span>${bars}</div>`:'';

  // khung giờ: 07:00–18:00, có việc sớm / muộn hơn thì kéo dài
  const h0=Math.min(7,...items.map(t=>Math.floor(minsOf(t.start)/60)));
  const h1=Math.max(18,...items.map(t=>Math.ceil(minsOf(t.end||t.start)/60)));
  const hours=[...Array(h1-h0).keys()].map(i=>h0+i),top=m=>(m-h0*60)/60*HOUR_PX;

  // một khối việc
  const block=({t,lane,lanes})=>{const s=minsOf(t.start),e=t.end?minsOf(t.end):s+60;
    const h=Math.max(22,top(e)-top(s))-2,size=h<56?'isShort':h<120?'isMid':'';
    return `<div class="cwItem calBlock ${size}" data-task="${t.id}" data-peek tabindex="-1" title="${esc(t.title)} · ${timeRange(t)}" style="--c:${statusColor(stOf(t))};top:${top(s)}px;height:${h}px;--h:${h}px;left:calc(${lane} * 100% / ${lanes});width:calc(100% / ${lanes} - 3px)">
${calBlockBody(t)}</div>`};

  // mỗi ngày một cột: các ô giờ trống (bấm để thêm), các khối việc, vạch giờ hiện tại
  const nowDate=new Date(),nowMin=nowDate.getHours()*60+nowDate.getMinutes();
  const dayItems=DOW.map((_,i)=>{const key=iso(addDays(monday,i));return dayLanes(items.filter(t=>t.start.slice(0,10)===key))});

  // ngày có việc trùng giờ (nhiều làn) thì cột rộng ra, mỗi làn ít nhất 120px
  const laneCount=dayItems.map(list=>Math.max(1,...list.map(x=>x.lanes)));
  const colTemplate='56px '+laneCount.map(n=>`minmax(${n*120}px,${n}fr)`).join(' ');
  const minWidth=56+laneCount.reduce((sum,n)=>sum+n*120,0);

  const cols=DOW.map((name,i)=>{const day=addDays(monday,i),key=iso(day);
    const slots=canAdd?hours.map(h=>`<button type="button" class="cwSlot" style="top:${(h-h0)*HOUR_PX}px" data-calday="${key}" data-hour="${String(h).padStart(2,'0')}:00" aria-label="Thêm vào ${name} ${dm(day)} lúc ${h}:00"><span>+ ${h}:00</span></button>`).join(''):'';
    const nowLine=key===todayKey&&nowMin>=h0*60&&nowMin<=h1*60?`<i class="cwNow" style="top:${top(nowMin)}px" aria-hidden="true"></i>`:'';
    return `<div class="cwCol ${key===todayKey?'isToday':''}" data-flash-day="${key}" role="group" aria-label="${name} ${dm(day)}">${slots}${dayItems[i].map(block).join('')}${nowLine}</div>`}).join('');

  const head=DOW.map((name,i)=>{const day=addDays(monday,i);return `<div class="cwDay ${iso(day)===todayKey?'isToday':''}" data-flash-day="${iso(day)}"><span>${name}</span><b>${dm(day)}</b></div>`}).join('');
  return `<div class="calScroll"><div class="calWeek" style="--hour:${HOUR_PX}px;--cols:${colTemplate};min-width:${minWidth}px">
    <div class="cwHead"><span></span>${head}</div>${spanRow}
    <div class="cwBody" style="height:${hours.length*HOUR_PX}px"><div class="cwHours">${hours.map(h=>`<span style="top:${(h-h0)*HOUR_PX}px">${String(h).padStart(2,'0')}:00</span>`).join('')}</div>${cols}</div>
   </div></div>`;
}
