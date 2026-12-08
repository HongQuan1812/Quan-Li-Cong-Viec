/* Trang chi tiết tổ hợp nguồn */

/* trang chi tiết tổ hợp: các nguồn trong tổ hợp, việc thuộc tổ hợp */
function groupPage(){
  const g=grpOf(ui.grp);if(!g||!inTeam(g)||!canSources())return notFound('tổ hợp này','#tohop');
  const srcs=groupSrcs(g),tasks=groupTasks(g),allTasks=allGroupTasks(g).length;
  // lịch sử: tạo tổ hợp, thêm nguồn, tải tệp riêng, gắn việc; cũ nhất ở trên
  const at=g.createdAt||'';
  const history=[['Tạo tổ hợp',nm(g.by)||'—',at,'var(--accent)']];
  srcs.forEach(x=>{const later=x.createdAt&&x.createdAt>at;history.push([`Thêm nguồn <a href="#nguon/${encodeURIComponent(x.id)}">${esc(x.title)}</a>`,later?(x.ai?'AI':nm(x.by)||'—'):(nm(g.by)||'—'),later?x.createdAt:at,''])});
  if(g.files?.length)history.push([`Tải lên ${g.files.length} tệp riêng`,nm(g.by)||'—',at,'']);
  appendLinkedTaskHistory(history,tasks);
  history.sort((x,y)=>String(x[2]).localeCompare(String(y[2])));
  return `${backBtn('#tohop')}
  ${detailHead({kind:'Grp',icon:icon('folder',14,2.2),label:'Tổ hợp nguồn',title:g.title,
    actions:panelToggle('grp','Thông tin tổ hợp')+(canEditItem(g)?editButton('id="editGroup"')+deleteButton({attr:`data-delgrp="${esc(g.id)}"`,what:'tổ hợp',name:g.title,pending:isPendingDel('Grp',g.id),blocked:allTasks?'Đang có công việc thuộc tổ hợp này':''}):'')})}
  ${detailLayout('grp','Thông tin tổ hợp',`
   ${detailSection({title:'Mô tả',body:`${richPlain(g.desc)?`<div class="rich">${richHtml(g.desc)}</div>`:emptyNote('Chưa có mô tả.')}`})}
   ${detailSection({title:'Nguồn trong tổ hợp',body:`${srcs.length?`<div class="tableWrap"><table class="table"><thead><tr><th>Tên nguồn</th><th>Loại</th><th>Tệp gốc</th><th>Ban hành</th><th>Trích việc</th><th class="goCell"><span class="sr">Mở</span></th></tr></thead><tbody>${srcs.map(x=>sourceRow(x,{inGroup:true})).join('')}</tbody></table></div>`:emptyNote('Chưa có nguồn nào. Bấm Sửa để thêm nguồn.')}`})}
   ${detailSection({title:'Tệp riêng của tổ hợp',actions:srcFileLost(g)&&canEditItem(g)?'<button class="btn" id="replaceGrpFile">Thay tệp</button>':'',body:`${g.files?.length?`<ul class="fileList" aria-label="Tệp riêng của tổ hợp">${g.files.map(file=>fileRow(file,false)).join('')}</ul>`:emptyNote('Chưa có tệp riêng. Bấm Sửa để tải tệp lên.')}`})}
   ${taskListCard({title:'Công việc của tổ hợp',tasks,search:t=>taskSearchText(t,true),placeholder:'Tìm theo tên, nội dung việc, nhóm, người tạo, người theo dõi, người thực hiện',
     actions:`${aiExtractBtn('g:'+g.id)}${canCreate()?'<button class="btn pri" id="addTaskGrp">+ Thêm việc</button>':''}`})}`,`
   ${psec('grpGeneral','Thông tin chung',meta([['Trích việc',groupPill(g)],['Số nguồn',[String(srcs.length),srcs.filter(srcFileLost).length&&`${srcs.filter(srcFileLost).length} mất tệp`,srcs.filter(x=>srcFileEdited(x)).length&&`${srcs.filter(x=>srcFileEdited(x)).length} đã sửa tệp`].filter(Boolean).join(', ')],['Số tệp riêng',[String(g.files?.length||0),lostCount(g)&&`mất ${lostCount(g)}`,editedCount(g)&&`đã sửa ${editedCount(g)}`].filter(Boolean).join(', ')],['Số công việc',String(tasks.length)]]))}
   ${shareSec(g,'tổ hợp')}
   ${psec('grpHistory','Lịch sử',timeline(history),{count:history.length})}`)}`;
}

// bấm các nút của module này
onClick('delgrp',(d,el,e)=>{const id=d.delgrp,g=grpOf(id);if(!g||allGroupTasks(g).length)return;change(()=>{db.groups=db.groups.filter(x=>x.id!==id)},'Đã xóa tổ hợp.','g'+id,{delGrp:id});return false});
onClick(el=>el.id==='addTaskGrp',(d,el,e)=>{if(!(canCreate()))return;openForm(null,'new',[],ui.grp);return;});
onClick(el=>el.id==='editGroup'||el.id==='replaceGrpFile',(d,el,e)=>{openGroupForm(grpOf(ui.grp));return;});
