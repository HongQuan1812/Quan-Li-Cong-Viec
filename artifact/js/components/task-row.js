/* Đoạn trích của việc trong một nguồn: nút mở / đóng dưới dòng việc ở trang chi tiết nguồn */

/**
 * Nút "N đoạn trích" và khung đoạn trích (khi đang mở), gom theo tệp; bấm một đoạn để mở tệp đúng chỗ.
 * @param t  công việc · @param s  nguồn đang xem
 * @returns  HTML (rỗng khi việc không có đoạn trích trong nguồn này)
 */
function taskQuotes(t,s){
  const quotes=srcQuotes(t,s);if(!quotes.length)return '';
  const isOpen=ui.openQuotes.has(t.id);

  // gom đoạn trích theo tệp, mỗi tệp một thẻ
  const quoteGroups=[];
  quotes.forEach(c=>{const file=c.file&&fileById(c.file)||null,group=quoteGroups.find(g=>g.file===file);group?group.cites.push(c):quoteGroups.push({file,cites:[c]})});
  const quoteLine=c=>{const text=`<span class="citeText">“${esc(c.text)}”</span>`;
    return c.file&&fileById(c.file)?`<button type="button" class="citeLine" data-cite="${t.id}" data-citeno="${fileCites(t).indexOf(c)+1}" title="Mở đúng chỗ trong tệp"><span class="citeAt">${esc(citeWhere(c))}</span>${text}<span class="citeGo" aria-hidden="true">›</span></button>`:`<div class="citeLine"><span></span>${text}<span></span></div>`};

  // nút, rồi khung khi đang mở
  return `<button type="button" class="quoteToggle${isOpen?' open':''}" data-quote="${t.id}" aria-expanded="${isOpen}"><span class="quoteChev" aria-hidden="true">›</span>${quotes.length} đoạn trích</button>
   ${isOpen?`<div class="quoteView">${quoteGroups.map(g=>`<div class="citeCard">${g.file?`<div class="citeHead"><span class="fileType">${esc(fileExtLabel(g.file.name))}</span><span class="citeName">${esc(g.file.name)}</span><span class="citeCount">${g.cites.length} đoạn trích</span></div>`:''}${g.cites.map(quoteLine).join('')}</div>`).join('')}</div>`:''}`;
}

// bấm các nút của module này
onClick('quote',(d,el,e)=>{const id=+d.quote;ui.openQuotes.has(id)?ui.openQuotes.delete(id):ui.openQuotes.add(id);return true});
onClick('deltask',(d,el,e)=>{const id=+d.deltask;change(()=>{db.tasks=db.tasks.filter(x=>x.id!==id);ui.openQuotes.delete(id)},'Đã xóa công việc.','t'+id,{delTask:id});return false});
