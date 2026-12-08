/* Chọn kì đang xem (Năm / Tháng / Tuần) và lùi / tiến / về hôm nay: dùng chung cho Lịch và khung Công việc theo thành viên, mỗi nơi nhớ kì riêng */

const PERIOD_UNIT={year:'Năm',month:'Tháng',week:'Tuần'};
/**
 * Kì đang xem của một trang.
 * @param o  {viewKey, dateKey: tên trường trong ui nhớ kiểu xem / ngày mốc · views: [[kiểu, chữ]] · fallback: kiểu xem mặc định}
 * @returns  {viewKey, views, view(), day(), range(), step(n), label(), hasToday()}
 */
function makePeriod({viewKey,dateKey,views,fallback}){
  const view=()=>views.some(([v])=>v===ui[viewKey])?ui[viewKey]:fallback;
  const day=()=>new Date((ui[dateKey]||iso(today))+'T00:00');

  // khoảng ngày [from, to) của kiểu xem
  const range=(v=view(),d=day())=>{
    if(v==='week'){const from=addDays(d,-((d.getDay()+6)%7));return{from,to:addDays(from,7)}}
    if(v==='month')return{from:new Date(d.getFullYear(),d.getMonth(),1),to:new Date(d.getFullYear(),d.getMonth()+1,1)};
    return{from:new Date(d.getFullYear(),0,1),to:new Date(d.getFullYear()+1,0,1)};
  };

  // lùi / tiến một kì; step 0 về hôm nay
  const step=n=>{
    if(!n){ui[dateKey]=iso(today);return}
    const d=day(),v=view();
    ui[dateKey]=iso(v==='week'?addDays(d,7*n):v==='month'?new Date(d.getFullYear(),d.getMonth()+n,1):new Date(d.getFullYear()+n,0,1));
  };

  // chữ của kì đang xem, kì có chứa hôm nay không
  const label=()=>{const v=view(),{from,to}=range(),last=addDays(to,-1);return v==='week'?`${dm(from)} – ${dm(last)}/${last.getFullYear()}`:v==='month'?`Tháng ${from.getMonth()+1}/${from.getFullYear()}`:`Năm ${from.getFullYear()}`};
  const hasToday=()=>{const {from,to}=range();return today>=from&&today<to};
  return {viewKey,views,view,day,range,step,label,hasToday};
}
/**
 * Thanh chọn kì: nút kiểu xem, ‹ Hôm nay ›, chữ kì đang xem.
 * @param period  kết quả makePeriod · @param name  tên dùng trong data-* (vd 'cal' → data-calview, data-calnav)
 * @returns  HTML
 */
function periodNav(period,name){
  const unit=PERIOD_UNIT[period.view()];
  return `<div class="calNav">${segmented({label:'Kiểu xem',attr:`data-${name}view`,options:period.views,value:period.view(),cls:'calViews'})}<button type="button" class="btn" data-${name}nav="-1" aria-label="${unit} trước">‹</button><button type="button" class="btn" data-${name}nav="0" ${period.hasToday()?'disabled':''}>Hôm nay</button><button type="button" class="btn" data-${name}nav="1" aria-label="${unit} sau">›</button><strong class="calRange">${period.label()}</strong></div>`;
}
/* bấm nút của thanh chọn kì: đổi kiểu xem, lùi / tiến; về Hôm nay thì ô / cột hôm nay chớp lên (trang có ô ngày) */
function onPeriodClick(period,name){
  onClick(name+'nav',d=>{const n=+d[name+'nav'];period.step(n);if(!n)flashDay(iso(today));return true});
  onClick(name+'view',d=>{ui[period.viewKey]=d[name+'view'];return true});
}
