/* Trang chi tiết nguồn */

function sourcePage(){
  const s=srcOf(ui.src);if(!s||!inTeam(s)||!canSources())return notFound('nguồn này','#nguon');
  const tasks=linkedSrcTasks(s),allTasks=srcTasks(s).length;
  const text=s.html?richHtml(s.html):esc(s.text);
  // lịch sử: tạo nguồn, đưa vào tổ hợp, gắn vào việc; cũ nhất ở trên
  const history=[[s.ai?'AI tạo nguồn':'Tạo nguồn',s.ai?('AI'+(s.by?' · theo yêu cầu của '+nm(s.by):'')):(nm(s.by)||'—'),s.createdAt,'var(--accent)']];
  srcGroups(s).forEach(g=>{if(g.createdAt)history.push([`Đưa vào tổ hợp <a href="#tohop/${encodeURIComponent(g.id)}">${esc(g.title)}</a>`,nm(g.by)||'—',g.createdAt>s.createdAt?g.createdAt:s.createdAt,''])});
  appendLinkedTaskHistory(history,tasks);
  history.sort((x,y)=>String(x[2]).localeCompare(String(y[2])));
  return `${backBtn('#nguon')}
  ${detailHead({kind:'Src',icon:svgIcon(SRC_TYPE_ICON[s.type]||SRC_TYPE_ICON['Văn bản'],14,2.2),label:'Nguồn · '+esc(s.type),title:s.title,
    actions:panelToggle('src','Thông tin nguồn')+(canEditItem(s)?editButton('id="editSrc"')+deleteButton({attr:`data-delsrc="${esc(s.id)}"`,what:'nguồn',name:s.title,pending:isPendingDel('Src',s.id),blocked:allTasks?'Đang có công việc gắn nguồn này':''}):'')})}
  ${detailLayout('src','Thông tin nguồn',`
   ${detailSection({title:'Nội dung tóm tắt',actions:canEditItem(s)?`${aiSummaryBtn(s)}`:'',body:`${richPlain(s.html||s.text)?`<div class="${s.html?'rich':'readValue'}">${text}</div>`:emptyNote('Chưa có tóm tắt.')}`})}
   ${detailSection({title:'Tệp gốc',actions:srcFileLost(s)&&canEditItem(s)?'<button class="btn" id="replaceSrcFile">Thay tệp</button>':'',body:`${s.files?.length?`<ul class="fileList" aria-label="Tệp gốc">${s.files.map(file=>fileRow(file,false)).join('')}</ul>`:emptyNote('Chưa có tệp gốc.')}`})}
   ${taskListCard({title:'Công việc gắn nguồn này',tasks,search:t=>taskSearchText(t,true),extra:t=>taskQuotes(t,s),placeholder:'Tìm theo tên, nội dung việc, nhóm, người tạo, người theo dõi, người thực hiện',
     actions:`${aiExtractBtn('s:'+s.id)}${canCreate()?'<button class="btn pri" id="addTaskSrc">+ Thêm việc</button>':''}`})}`,`
   ${psec('srcGeneral','Thông tin chung',meta([['Trạng thái',srcPill(s)],['Loại nguồn',esc(s.type)],['Chủ thể ban hành',s.issuer?esc(s.issuer):'—'],['Ngày ban hành',fmt(s.date)],['Số công việc gắn nguồn',String(tasks.length)]]))}
   ${(gs=>psec('srcGroups','Tổ hợp',gs.length?`<ul class="itemList">${gs.map(g=>`<li class="item"><a class="itemTitle" href="#tohop/${encodeURIComponent(g.id)}">${esc(g.title)}</a><dl class="itemRows"><dt>Số nguồn</dt><dd>${g.srcs.length}</dd></dl></li>`).join('')}</ul>`:emptyNote('Chưa thuộc tổ hợp nào.'),{count:gs.length}))(srcGroups(s))}
   ${shareSec(s,'nguồn')}
   ${psec('srcHistory','Lịch sử',timeline(history),{count:history.length})}`)}`;
}

// bấm các nút của module này
onClick('delsrc',(d,el,e)=>{const id=d.delsrc;if(srcTasks(srcOf(id)||{id}).length)return;change(()=>{db.sources=db.sources.filter(x=>x.id!==id);db.groups.forEach(g=>{g.srcs=g.srcs.filter(s=>s!==id)})},'Đã xóa nguồn.','s'+id,{delSrc:id});return false});
onClick(el=>el.id==='addTaskSrc',(d,el,e)=>{if(!(canCreate()))return;openForm(null,'new',[ui.src]);return;});
// Thay tệp: tệp trên Drive không đọc được thì mở form sửa nguồn để chọn tệp khác (từ máy hoặc Drive)
onClick(el=>el.id==='editSrc'||el.id==='replaceSrcFile',(d,el,e)=>{const s=srcOf(ui.src);if(s)openSrcForm(()=>{},s);return;});
