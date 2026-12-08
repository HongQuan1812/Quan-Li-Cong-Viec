/* Lịch năm: 12 thẻ tháng */

/**
 * Lịch năm: 12 tháng, mỗi tháng đếm số việc theo trạng thái (cùng màu với lịch tháng); bấm vào tháng để xem lịch tháng đó.
 * @returns  HTML lưới năm
 */
function calYear(from,items){
  const y=from.getFullYear(),nowYm=iso(today).slice(0,7);
  const months=[...Array(12).keys()].map(m=>{const ym=`${y}-${String(m+1).padStart(2,'0')}`;

    // các việc diễn ra trong tháng, mỗi việc tính một lần
    const list=items.filter((t,i)=>t.start.slice(0,7)===ym&&items.findIndex(x=>x.id===t.id&&x.start.slice(0,7)===ym)===i);

    // một thẻ số liệu: số việc theo trạng thái
    return statTile({cls:`cyMonth ${ym===nowYm?'isToday':''}`,attrs:`data-calgo="${ym}-01" data-view="month" aria-label="Xem lịch tháng ${m+1}/${y}"`,
      name:`Tháng ${m+1}`,count:`${list.length} việc`,parts:statusParts(list),empty:'Chưa có lịch'})}).join('');
  return `<div class="calYear">${months}</div>`;
}
