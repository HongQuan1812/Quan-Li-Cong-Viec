/* Khung Theo trạng thái: biểu đồ tròn + chú thích bấm để lọc danh sách việc bên dưới (Phân công, Việc của tôi) */

/**
 * @param tasks  các việc đang thống kê
 * @returns  HTML khung
 */
function statusCard(tasks){
  const total=tasks.length,shown=visibleStatuses(),selected=soleFilter('status');
  const count=key=>tasks.filter(t=>stOf(t)===key).length;
  return chartCard({title:'Theo trạng thái',refresh:'thống kê theo trạng thái',aside:chartTotal(total,'việc'),
    body:`<div class="dwrap">${donut(shown.map(([key,,color])=>({k:key,n:count(key),c:color})),total)}
   <div class="lg">${shown.map(([key,label,color])=>legendButton({attribute:'data-st',value:key,selected,color,label,amount:count(key),percentage:pct(count(key),total)})).join('')}</div></div>`});
}

// bấm một trạng thái ở chú thích: lọc danh sách việc
onClick('st',(d,el,e)=>{toggleQuickFilter('status',d.st);return true});
