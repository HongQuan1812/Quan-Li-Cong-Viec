/* Trang Tổ hợp nguồn: các thẻ tổ hợp */

const GROUP_CARD_SRCS=3;
/**
 * Một thẻ tổ hợp trong lưới: biểu tượng, tên, trạng thái trích việc, mô tả, các nguồn trong tổ hợp, nhóm (dưới khung nguồn), người tạo và ngày tạo.
 * @param g  tổ hợp · @returns  HTML thẻ (liên kết sang trang tổ hợp)
 */
function groupCard(g){
  const srcs=groupSrcs(g),shown=srcs.slice(0,GROUP_CARD_SRCS);
  const folder=icon('folder',20);
  const srcRows=srcs.length?shown.map(x=>`<li><span class="grpSrcIcon">${srcIcon(x.type).replace('class="srcIcon"','class="grpIconSvg"')}</span><span>${hl(x.title)}</span></li>`).join('')+(srcs.length>shown.length?`<li class="more">và ${srcs.length-shown.length} nguồn khác</li>`:''):'<li class="more">Chưa có nguồn nào</li>';
  const pend=isPendingDel('Grp',g.id),n=allGroupTasks(g).length;
  return `<div class="grpCardWrap${pend?' isPendingDel':''}"><a class="grpCard" href="#tohop/${encodeURIComponent(g.id)}">
   <div class="grpHead"><span class="setIcon">${folder}</span><strong class="grpTitle">${hl(g.title)}</strong>${groupPill(g)}</div>
   <span class="grpDesc">${g.desc?hl(richPlain(g.desc)):''}</span>
   <ul class="grpSrcs" aria-label="${srcs.length} nguồn">${srcRows}</ul>
   <div class="grpBottom">${sharedFrom(g)}<div class="grpFoot"><span>${srcs.length} nguồn${g.files?.length?` · ${g.files.length} tệp riêng`:''} · ${hl(nm(g.by))}</span><span>${fmt(g.createdAt)}</span></div><div class="grpLost">${grpFileNote(g).trim()}</div></div></a>
   <span class="grpDel">${pend?'<span class="pendingLabel">Đang chờ xóa</span>':canEditItem(g)?delBtn('data-delgrp',g.id,'tổ hợp',g.title,n):''}</span></div>`;
}
function groups(){
  const rows=listRows(scopeGroups(),g=>[g.title,richPlain(g.desc),nm(g.by),...groupSrcs(g).map(x=>x.title)]);
  const pageRows=pageSlice(rows);
  const intro='Tổ hợp gom các nguồn cùng một việc, vd các tệp của một buổi họp. Một nguồn có thể nằm trong nhiều tổ hợp.';
  return `${ui.scope==='all'?pageHead('Nguồn của tôi',intro):teamHeader('nguon',intro)}
  ${storageCard()}
  ${listCard({tabs:srcTabs('tohop'),title:'Danh sách tổ hợp',refresh:'danh sách tổ hợp',actions:canAddSources()?'<button class="btn pri" id="addGroup">+ Thêm tổ hợp</button>':'',
    tools:tableTools('Tìm theo tên tổ hợp, mô tả, tên nguồn, người tạo','Tìm tổ hợp'),
    body:`${pageRows.length?`<div class="grpGrid">${pageRows.map(groupCard).join('')}</div>`:`<p class="grpEmpty">${scopeGroups().length?'Không có tổ hợp nào khớp tìm kiếm hoặc bộ lọc.':'Chưa có tổ hợp nào.'}</p>`}
   ${pager(rows.length)}`})}`;
}

// bấm các nút của module này
onClick(el=>el.matches('tr[data-gid]'),(d,el,e)=>{location.hash='#tohop/'+encodeURIComponent(d.gid);return;});
onClick(el=>el.id==='addGroup',(d,el,e)=>{openGroupForm(null);return;});
