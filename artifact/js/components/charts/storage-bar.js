/* Thanh chia đoạn: dung lượng Kho nguồn */

/* Đầu vào: rows [{type,label,size,c}], total; caption: chữ đầu nhãn đọc màn hình; amountText: ghi lượng (mặc định dung lượng). Đầu ra: HTML thanh. */
function storageBar(rows,total,{caption='Dung lượng nguồn theo loại',amountText=storageSize}={}){
  const label=rows.map(r=>`${r.label}: ${amountText(r.size)} (${pct(r.size,total)}%)`).join('; ');
  return `<div class="storageBar" role="img" aria-label="${esc(caption)}: ${esc(label)}">${rows.filter(r=>r.size>0).map(r=>`<span data-hk="${esc(r.type)}" style="flex:${r.size/total};background:${r.c}" title="${esc(r.label)}: ${amountText(r.size)} (${pct(r.size,total)}%)"></span>`).join('')}</div>`;
}

// bấm các nút của module này
onClick('srctype',(d,el,e)=>{
    // ở thẻ Tổ hợp nguồn: chuyển sang thẻ Nguồn, lọc sẵn theo loại vừa bấm
    // phần Tổ hợp (tệp riêng của tổ hợp): sang tab Tổ hợp nguồn
    if(d.srctype==='Tổ hợp'){const t=ui.ts.groups;
      if(ui.view==='tohop'){toggleQuickFilter('files','has');return true}
      setQuickFilter(t,'files','has');location.hash=khoHref('tohop');return false}
    // phần Google Drive: lọc theo cột Tệp gốc
    if(d.srctype==='Google Drive'){if(ui.view==='tohop'){setQuickFilter(ui.ts.sources,'store','drive');location.hash=khoHref('nguon');return false}
      toggleQuickFilter('store','drive');return true}
    if(ui.view==='tohop'){setQuickFilter(ui.ts.sources,'type',d.srctype);location.hash=khoHref('nguon');return false}
    toggleQuickFilter('type',d.srctype);return true});

