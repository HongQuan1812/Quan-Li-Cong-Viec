/* Trang chi tiết công việc */

function taskNotice(t){
  const st=stOf(t);const n=t.doers.length;
  const accN=t.doers.filter(u=>t.acc&&t.acc[u]).length,finN=t.doers.filter(u=>t.fin&&t.fin[u]).length;
  const lines={
    signup:`<b>Đang mở đăng kí:</b> ${(t.regs||[]).length}/${t.need||1} người đã đăng kí, hạn đăng kí ${fmt(t.closeAt)}. Hết hạn đăng kí, người có quyền Duyệt và giao việc bấm Chốt người ở trang Lịch để giao việc.`,
    proposed:`<b>Chờ duyệt.</b> ${t.ai?'AI đề xuất việc này từ nguồn.':nm(t.by)+' thêm việc này.'} Người có quyền duyệt chọn người theo dõi, người thực hiện và hạn chót rồi bấm Duyệt và giao.`,
    assigned:`<b>Đã giao, chờ tiếp nhận.</b> Người theo dõi ${t.folOk?'đã':'chưa'} tiếp nhận; ${accN}/${n} người thực hiện đã tiếp nhận. Việc chuyển sang Đang làm khi tất cả đã tiếp nhận.`,
    doing:`<b>Đang làm.</b> ${finN}/${n} người thực hiện đã báo xong phần việc.`,
    soon:`<b>Sắp tới hạn:</b> còn ${durText(msLeft(t.due))}. ${finN}/${n} người thực hiện đã báo xong phần việc.`,
    late:`<b>Quá hạn ${durText(-msLeft(t.due))}.</b> ${finN}/${n} người thực hiện đã báo xong phần việc.`,
    ontime:`<b>Đã hoàn thành lúc ${fmt(t.doneAt)}</b>, đúng hạn.`,
    overdone:`<b>Đã hoàn thành lúc ${fmt(t.doneAt)}</b>, trễ ${durText(new Date(t.doneAt)-new Date(t.due))} so với hạn chót.`};
  // về Chờ duyệt vì có người rời nhóm: câu đầu ghi ai đã rời, còn lại như Chờ duyệt thường
  const r=pendingRegive(t);if(r)lines.proposed=`<b>Chờ duyệt.</b> ${esc(goneText(r))} đã rời nhóm. Người có quyền duyệt chọn người theo dõi, người thực hiện và hạn chót rồi bấm Duyệt và giao.`;
  let extra='';
  if(['doing','soon','late'].includes(st)&&t.fol===ui.me&&!allFin(t))extra='<p class="demo">Nút Xác nhận hoàn thành mở khi tất cả người thực hiện đã báo xong phần việc.</p>';
  return `<div class="notice n-${st}" role="status"><p>${lines[st]}</p>${extra}</div>`;
}
/* các nút ở đầu trang chi tiết việc (như cổng: chỉ nút mở khung thông tin và Tiếp nhận) */
function taskActions(t){
  const iDoer=isDoer(t),iFol=t.fol===ui.me,b=[panelToggle('task','Thông tin công việc')];
  // nút Sửa: mở hộp thoại như lúc tạo việc, điền sẵn mọi thông tin
  if(canEditCites(t))b.push(editButton('data-act="editAll"'));
  // nút Xóa: như nút thùng rác ở Bảng phân công; đang đếm ngược thì vẫn ở trang này, xóa xong mới về Bảng phân công
  if(isPendingDel('Task',t.id)||canDeleteTask(t))b.push(deleteButton({attr:`data-deltask="${t.id}"`,what:'công việc',name:t.title,pending:isPendingDel('Task',t.id)}));
  b.push(regButtons(t,'btn','pri'));
  if(t.status==='assigned'&&iFol&&!t.folOk)b.push('<button class="btn pri" data-act="acceptFol">Tiếp nhận (theo dõi)</button>');
  if(t.status==='assigned'&&iDoer&&!(t.acc&&t.acc[ui.me]))b.push('<button class="btn pri" data-act="acceptDoer">Tiếp nhận (thực hiện)</button>');
  return b.join('');
}
/* hàng nút dính đáy cột nội dung: báo xong phần việc, xác nhận hoàn thành (như hàng nút quyết định của cổng) */
function taskBottomBar(t){
  const iDoer=isDoer(t),iFol=t.fol===ui.me,b=[];
  if(t.status==='doing'&&iDoer&&!(t.fin&&t.fin[ui.me]))b.push('<button class="btn pri" data-act="finish">Báo xong phần việc của tôi</button>');
  if(t.status==='doing'&&iFol)b.push(`<button class="btn ok" data-act="done" ${allFin(t)?'':'disabled title="Chờ tất cả người thực hiện báo xong"'}>Xác nhận hoàn thành</button>`);
  return b.length?`<div class="actionBar">${b.join('')}</div>`:'';
}
/* trang chi tiết việc: tên ở đầu, thông báo, nội dung bên trái, khung Thông tin công việc bên phải */
function taskPage(){
  const t=db.tasks.find(x=>x.id===ui.sel);if(!t||!canSee(t))return notFound('công việc này','#bang');
  // nguồn của việc, kèm tệp riêng của tổ hợp (nếu việc theo tổ hợp)
  const srcList=[...taskSrcs(t),...grpFileSrcs(grpOf(t.grp))],st=stOf(t);
  const content=taskContent(t);
  // thẻ mỗi người: tên, dưới là các mốc (tiếp nhận, xong phần việc, xác nhận hoàn thành)
  const at=(label,v)=>[label,typeof v==='string'?fmt(v):'Đã có'];
  const personCard=(u,rows)=>`<li class="item"><span class="itemTitle">${esc(nm(u))}</span>${rows.length?`<dl class="itemRows">${rows.map(([k,v])=>`<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`:'<span class="itemMeta itemWarn">Chưa tiếp nhận</span>'}</li>`;
  const received=v=>v?[at('Tiếp nhận',v)]:[];
  const dState=u=>personCard(u,[...received(t.acc&&t.acc[u]),...(t.fin&&t.fin[u]?[at('Xong phần việc',t.fin[u])]:[])]);
  const fState=personCard(t.fol,[...received(t.folOk),...(t.status==='done'?[at('Xác nhận xong',t.doneAt)]:[])]);
  const general=[['Nhóm',esc(teamOf(t.team)?.name||'—')],...(wgOf(t)&&t.team!==personalId()?[['Nhóm công việc',`<span class="wgTag">${esc(wgOf(t).name)}</span>`]]:[]),['Nhóm công việc của tôi',myWgSelect(t)],['Trạng thái',pill(t)],...(isSignup(t)?[['Hạn đăng kí',fmt(t.closeAt)],['Số người cần',String(t.need||1)]]:[]),t.start?['Khung thời gian',`<span class="${st==='late'?'late':''}">${calWhen(t)}</span>`]:['Hạn chót',`<span class="${st==='late'?'late':''}">${fmt(t.due)}</span>`]];
  if(t.due&&!unassigned(t)&&t.status!=='done')general.push(msLeft(t.due)<0?['Quá hạn',`<span class="late">${durText(-msLeft(t.due))}</span>`]:['Còn lại',durText(msLeft(t.due))]);
  // nút Đổi người ở cả mục Người theo dõi và Người thực hiện, mở cùng một hộp thoại
  const changePeople=t.status!=='done'&&!unassigned(t)&&canApprove()?'<button type="button" class="psecAction" data-act="reassign">Đổi người</button>':'';
  // các mốc: tạo, giao, hoàn thành
  // lịch sử: mỗi mốc một dòng, cũ nhất ở trên; mốc chỉ có true (dữ liệu cũ, không có giờ) thì bỏ
  const color=statusColor;
  const history=[t.regs?['Mở đăng kí',creatorOf(t)||'—',t.createdAt,color('signup')]:t.ai?['AI đề xuất','AI',t.createdAt,color('proposed')]:(t.status==='proposed'&&!t.regives?.length)||t.approvedAt?['Thêm việc, chờ duyệt',creatorOf(t)||'—',t.createdAt,color('proposed')]:['Tạo và giao',creatorOf(t)||'—',t.createdAt,color('assigned')]];
  (t.reads||[]).forEach(r=>history.push(['Đã đọc',nm(r.user),r.at,'']));
  (t.regs||[]).forEach(r=>history.push(['Đăng kí',nm(r.user),r.at,'']));
  if(t.approvedAt)history.push([t.regs?'Chốt người và giao':'Duyệt và giao',nm(t.approvedBy),t.approvedAt,color('assigned')]);
  // mỗi lần có người rời nhóm: về Chờ duyệt, rồi giao lại
  (t.regives||[]).forEach(r=>{history.push(['Về Chờ duyệt',goneText(r)+' rời nhóm',r.at,color('proposed')]);if(r.doneAt)history.push(['Duyệt và giao',nm(r.by),r.doneAt,color('assigned')])});
  const regive=pendingRegive(t);
  if(!unassigned(t)||regive){
    if(typeof t.folOk==='string')history.push(['Tiếp nhận (theo dõi)',nm(t.fol),t.folOk,color('doing')]);
    t.doers.forEach(u=>{
      if(typeof t.acc?.[u]==='string')history.push(['Tiếp nhận (thực hiện)',nm(u),t.acc[u],color('doing')]);
      if(typeof t.fin?.[u]==='string')history.push(['Báo xong phần việc',nm(u),t.fin[u],'']);
    });
    if(t.status==='done'&&t.doneAt)history.push(['Xác nhận hoàn thành',nm(t.fol),t.doneAt,color(st)]);
  }
  history.sort((x,y)=>String(x[2]).localeCompare(String(y[2])));
  // báo cáo tiến độ: mỗi báo cáo một mốc, cũ nhất ở trên
  const reports=[...(t.reports||[])].sort((x,y)=>x.at.localeCompare(y.at));
  const canReport=(t.status==='assigned'||t.status==='doing')&&(t.doers.includes(ui.me)||t.fol===ui.me);
  const reportSec=t.status==='proposed'&&!regive?'':detailSection({title:'Báo cáo tiến độ',actions:canReport?'<button type="button" class="psecAction" data-act="report">Thêm báo cáo</button>':'',body:`${reports.length?`<ol class="timeline reports">${reports.map(r=>`<li class="event"><span class="dot" style="background:var(--accent)" aria-hidden="true"></span><div class="evText"><span class="evWhat">${esc(nm(r.by))}</span><span class="evWho"><time datetime="${r.at}">${fmt(r.at)}</time></span>${r.html||r.files.length?`<div class="evBody">${r.html?`<div class="rich">${r.html}</div>`:''}${r.files.length?`<ul class="fileList" aria-label="Tệp đính kèm">${r.files.map(file=>fileRow(file,false)).join('')}</ul>`:''}</div>`:''}</div></li>`).join('')}</ol>`:emptyNote('Chưa có báo cáo.')}`});
  const approve=t.status==='proposed'&&canApprove()?`<section class="dsec"><h2>Duyệt và giao</h2><p class="hint">Chọn người theo dõi, người thực hiện và thời gian.</p>
    <form class="f" id="apf" novalidate>${formField('Theo dõi',`<select name="fol" data-field="fol">${peopleOpts(t.fol)}</select>`,{req:true,name:'fol'})}
    ${doerChecks(t.doers)}
    ${taskTimeField(t)}
    ${formButtons('Duyệt và giao',{cancel:false,cls:'ok'})}</form></section>`:'';
  return `${backBtn('#bang')}
  ${detailHead({kind:'Task',icon:icon('task',14,2.2),label:'Công việc #'+t.id,title:t.title,actions:taskActions(t)})}
  ${taskNotice(t)}
  ${detailLayout('task','Thông tin công việc',`
   ${detailSection({title:'Nội dung',actions:t.status==='proposed'&&canApprove()?'<button type="button" class="psecAction" data-act="edit">Sửa</button>':'',body:richPlain(content)?`<div class="rich">${richHtml(content)}</div>`:emptyNote('Chưa có nội dung.')})}
   ${srcList.length||grpOf(t.grp)?`<section class="dsec"><h2>Nguồn</h2>${(g=>g?`<div class="srcItem"><span class="srcIcon" aria-hidden="true">${icon('folder',18)}</span>${canSources()?`<a href="#tohop/${encodeURIComponent(g.id)}">${esc(g.title)}</a>`:`<b>${esc(g.title)}</b>`}<small>Tổ hợp · ${g.srcs.length} nguồn${g.files?.length?` · ${g.files.length} tệp riêng`:''}</small></div>`:'')(grpOf(t.grp))}<div>${srcList.map(x=>{const quotes=srcQuotes(t,x),editCites=canEditCites(t);
     // tên nguồn: sang trang nguồn (dòng của việc này sổ sẵn đoạn trích); không có quyền xem Kho nguồn thì chỉ là chữ. Mở tệp đúng chỗ: bấm đoạn trích
     return `<div class="srcItem">${srcIcon(x.type)}${x.grpFile?`<button type="button" class="linkBtn" data-preview="${esc(x.files[0].id)}" data-fname="${esc(x.files[0].name)}" data-fsize="${x.files[0].size||0}">${esc(x.title)}</button>`:canSources()?`<a href="#nguon/${encodeURIComponent(x.id)}/viec/${t.id}">${esc(x.title)}</a>`:`<b>${esc(x.title)}</b>`}<small>${esc(x.type)} · ${x.grpFile?'Tệp riêng của tổ hợp':(x.issuer?esc(x.issuer)+' · ':'')+fmt(x.date)}${srcFileNote(x)}</small>${quotes.length?`<div class="srcQuotes">${quotes.map(c=>{const inFile=c.file&&fileById(c.file),inner=`${inFile?`<span class="srcWhere">${esc(citeWhere(c))}</span>`:''}<span class="srcQuote">“${esc(c.text)}”</span>`;
       // cả đoạn trích là nút: bấm vào là mở tệp đúng chỗ đó, xem được đủ câu
       const cite=inFile?`<button type="button" class="srcCite" data-cite="${t.id}" data-citeno="${fileCites(t).indexOf(c)+1}" title="Mở đúng chỗ trong tệp">${inner}</button>`:`<div class="srcCite">${inner}</div>`;
       // người sửa được việc: nút × xóa đoạn trích
       return editCites?`<div class="srcCiteRow">${cite}<button type="button" class="x" data-uncite="${t.id}" data-citeidx="${t.cites.indexOf(c)}" aria-label="Xóa đoạn trích" title="Xóa đoạn trích"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>`:cite}).join('')}</div>`:''}${editCites&&x.files?.length?`<button type="button" class="srcAddCite" data-addcite="${t.id}" data-citesrc="${esc(x.id)}"${srcFileLost(x)?' disabled title="Mất tệp, không chọn được đoạn trích."':''}>+ Thêm đoạn trích</button>`:''}</div>`}).join('')}</div></section>`:''}
   ${regSection(t)}${isSignup(t)?'':reportSec}${approve}${taskBottomBar(t)}`,`
   ${psec('taskGeneral','Thông tin chung',meta(general))}
   ${!unassigned(t)||regive?psec('taskPeople','Người liên quan',`${t.approvedBy?`<p class="pgroup">Người phê duyệt</p><ul class="itemList">${personCard(t.approvedBy,[at('Duyệt lúc',t.approvedAt)])}</ul>`:''}
    <p class="pgroup">Theo dõi</p>${t.fol?`<ul class="itemList">${fState}</ul>`:'<p class="need">Chưa có</p>'}
    <p class="pgroup">Thực hiện (${t.doers.length})</p>${t.doers.length?`<ul class="itemList">${t.doers.map(dState).join('')}</ul>`:'<p class="need">Chưa có</p>'}`,{action:changePeople}):''}
   ${psec('taskHistory','Lịch sử',timeline(history),{count:history.length})}`)}`;
}
function bindApprove(){
  const f=$('apf');if(!f)return;const t=db.tasks.find(x=>x.id===ui.sel);
  bindTaskTime(f);
  f.onsubmit=e=>{e.preventDefault();const d=new FormData(f);const doers=d.getAll('doers');
    // ô Thời gian: hạn chót hoặc khung thời gian
    const when=readTaskTime(f,d),errors=peopleErrors(d,'',true,false);if(when.err)errors.when=when.err;
    if(!showFormErrors(f,errors))return;
    const time=()=>({due:when.due,start:when.start,end:when.end,allDay:when.allDay,repeat:when.repeat});
    // giao lại: người còn lại giữ mốc tiếp nhận, xong phần việc; người mới phải tiếp nhận; đủ người tiếp nhận thì Đang làm
    if(pendingRegive(t)){change(()=>{const r=pendingRegive(t);if(!r)return;const fol=d.get('fol'),acc={},fin={};doers.forEach(u=>{if(t.acc?.[u])acc[u]=t.acc[u];if(t.fin?.[u])fin[u]=t.fin[u]});
      Object.assign(t,{fol,doers,acc,fin,folOk:fol===t.fol?t.folOk:false,...time()});t.status=allAcc(t)?'doing':'assigned';Object.assign(r,{by:ui.me,doneAt:now()})},'Đã duyệt và giao, người theo dõi: '+nm(d.get('fol')),'t'+t.id);return}
    change(()=>{const at=now();Object.assign(t,{fol:d.get('fol'),doers,acc:{},fin:{},folOk:false,...time(),approvedBy:ui.me,approvedAt:at,assignedAt:at,status:'assigned'})},'Đã duyệt và giao, người theo dõi: '+nm(d.get('fol')),'t'+t.id)};
}

/* ô chọn Nhóm công việc của tôi (mục Thông tin chung): nhóm riêng của mình, chỉ mình thấy; gắn cho việc nào mình xem được cũng được, có dòng tạo nhóm mới */
const myWgSelect=t=>{const cur=myWgOf(t)?.id||'';
  return `<select class="myWgSel" data-mywg="${t.id}" aria-label="Nhóm công việc của tôi (chỉ mình bạn thấy)" title="Chỉ mình bạn thấy"><option value="">Chưa có</option>${myWorkGroups().map(w=>`<option value="${esc(w.id)}" ${w.id===cur?'selected':''}>${esc(w.name)}</option>`).join('')}<option value="_new">+ Tạo nhóm công việc mới…</option></select>`};
document.addEventListener('change',e=>{const sel=e.target.closest?.('[data-mywg]');if(!sel)return;
  const t=db.tasks.find(x=>x.id===+sel.dataset.mywg);if(!t)return;
  if(sel.value==='_new'){sel.value=myWgOf(t)?.id||'';openWgForm(personalId(),null,w=>setMyWg(t,w.id));return}
  const w=myWorkGroups().find(x=>x.id===sel.value);
  change(()=>setMyWg(t,sel.value),w?`Đã xếp vào nhóm công việc “${w.name}” của bạn`:'Đã bỏ khỏi nhóm công việc của bạn','t'+t.id)});

// bấm các nút của module này
onClick('uncite',(d,el,e)=>{const t=db.tasks.find(x=>x.id===+d.uncite);change(()=>t.cites.splice(+d.citeidx,1),'Đã xóa đoạn trích.','t'+t.id);return false});
onClick('act',(d,el,e)=>{const t=db.tasks.find(x=>x.id===ui.sel);const a=d.act;
    if(a==='edit'){openForm(t,'edit');return;}
    if(a==='editAll'){openForm(t,'full');return;}
    if(a==='reassign'){if(canApprove()&&!unassigned(t))openForm(t,'reassign');return;}
    if(a==='editDue'){openDueForm(t);return;}
    if(a==='report'){openReportForm(t);return;}
    if(a==='acceptDoer'||a==='acceptFol')change(()=>{if(a==='acceptDoer'){t.acc=t.acc||{};t.acc[ui.me]=now()}else t.folOk=now();if(allAcc(t))t.status='doing'},'Đã tiếp nhận công việc','t'+t.id);
    if(a==='finish')change(()=>{t.fin=t.fin||{};t.fin[ui.me]=now()},'Đã báo xong phần việc của bạn','t'+t.id);
    if(a==='done'){if(!allFin(t))return;change(()=>{t.status='done';t.doneAt=now()},'Đã xác nhận hoàn thành công việc','t'+t.id)}
    return false});
