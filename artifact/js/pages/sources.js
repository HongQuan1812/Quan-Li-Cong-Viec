/* Trang Kho nguồn: thẻ Nguồn, bảng nguồn, thẻ dung lượng */

/* hàng thẻ của Kho nguồn: Nguồn · Tổ hợp nguồn (kèm số lượng) */
const srcTabs=current=>tabBar({label:'Kho nguồn',current,items:[{key:'nguon',label:'Nguồn',href:khoHref('nguon'),count:scopeSources().length},{key:'tohop',label:'Tổ hợp nguồn',href:khoHref('tohop'),count:scopeGroups().length}]});
function storageCard(){
  // tệp trên Google Drive tách thành phần riêng (để thấy người dùng tải lên hay dùng Drive); các loại chỉ tính tệp tải lên
  // tệp đã mất không tính (không còn chiếm chỗ, không còn đọc được), chỉ đếm số tệp mất
  const sizeOf=x=>(x.files||[]).reduce((a,f)=>a+(f.drive||fileLost(f)?0:f.size||0),0);
  const COL={'Văn bản':'var(--s-xet-fg)','Ghi âm':'var(--s-bsg-fg)','Hình ảnh':'var(--s-nop-fg)','Tổ hợp':'var(--s-bs-fg)','Google Drive':'var(--s-duyet-fg)'};
  // tổ hợp cũng là một loại nguồn: phần Tổ hợp tính tệp riêng của tổ hợp (tệp của nguồn trong tổ hợp đã tính ở loại của nguồn đó)
  const grpFiles=scopeGroups().flatMap(g=>g.files||[]);
  const rows=[...SRC_TYPES.map(([type])=>{const list=scopeSources().filter(x=>x.type===type);return{type,label:`${type} · ${list.length} nguồn`,size:list.reduce((a,x)=>a+sizeOf(x),0),c:COL[type]||'var(--gray-dot)'}}),
    {type:'Tổ hợp',label:`Tổ hợp · ${grpFiles.length} tệp riêng`,size:sizeOf({files:grpFiles}),c:COL['Tổ hợp']}];
  const driveFiles=[...scopeSources().flatMap(x=>x.files||[]),...grpFiles].filter(f=>f.drive&&!fileLost(f));
  rows.push({type:'Google Drive',label:`Google Drive · ${driveFiles.length} tệp`,size:driveFiles.reduce((a,f)=>a+(f.size||0),0),c:COL['Google Drive']});
  const total=rows.reduce((a,r)=>a+r.size,0),allFiles=[...scopeSources().flatMap(x=>x.files||[]),...grpFiles],files=allFiles.length,lostN=allFiles.filter(fileLost).length;
  const [num,unit]=storageSize(total).split(' '),sel=ui.view==='nguon'?(soleFilter('store')==='drive'?'Google Drive':soleFilter('type')):ui.view==='tohop'&&soleFilter('files')==='has'?'Tổ hợp':'';
  // giống thẻ Theo trạng thái ở Bảng phân công: bấm một loại là lọc danh sách nguồn bên dưới
  return `<div class="dash">${chartCard({title:'Dung lượng nguồn',cls:'storageCard',aside:chartTotal(`<span title="Tải lên (chiếm máy chủ) / tổng gồm cả Google Drive">${storageSize(total-rows.at(-1).size)}</span>`,`/ ${storageSize(total)} · ${scopeSources().length} nguồn, ${scopeGroups().length} tổ hợp, ${files} tệp${lostN?`, ${lostN} mất tệp`:''}`),
    body:`<div class="dwrap">${storageBar(rows,total)}
   <div class="lg">${rows.map(r=>legendButton({attribute:'data-srctype',value:r.type,selected:sel,color:r.c,label:r.label,amount:storageSize(r.size),percentage:pct(r.size,total)})).join('')}</div></div>`})}</div>`;
}
/* ô Tệp gốc: nơi lưu luôn hiện (nhãn Drive · "Tải lên"; bản chép từ Drive là Tải lên, di chuột thấy nguồn gốc), nhãn Mất tệp / Tệp đã sửa đứng sau */
const srcStoreCell=x=>{const fs=x.files||[];if(!fs.length)return '—';
  const d=fs.find(f=>f.drive),copy=fs.find(f=>f.fromDrive);
  const where=d?driveTag(d):`<span class="you"${copy?` title="${esc(fromDriveWhy(copy))}"`:''}>Tải lên</span>`;
  const lost=fs.find(fileLost),edited=!lost&&fs.find(fileEdited);
  return `<span class="storeCell">${where}${lost?lostBadge(lost):edited?editedBadge(edited):''}</span>`};
/* Hàng nguồn dùng chung cho danh sách nguồn và chi tiết tổ hợp. */
function sourceRow(x,{mark=esc,inGroup=false}={}){
  const pending=!inGroup&&isPendingDel('Src',x.id);
  const file=inGroup&&x.files?.[0]?`<div class="subLine">${esc(x.files[0].name)}</div>`:'';
  const creator=inGroup?'':`<td class="nameCell">${x.ai?`<span class="ai">AI</span> <span class="byReq">theo yêu cầu của ${mark(nm(x.by))}</span>`:mark(nm(x.by))}<div class="subLine dt">${fmt(x.createdAt)}</div></td>`;
  const actions=inGroup?'<span class="goLabel">Chi tiết ›</span>':pending?'<span class="pendingLabel">Đang chờ xóa</span>':`<span class="goWrap">${canEditItem(x)?delBtn('data-delsrc',x.id,'nguồn',x.title,srcTasks(x).length):''}<span class="goLabel">Chi tiết ›</span></span>`;
  return `<tr class="rowLink${pending?' isPendingDel':''}" data-sid="${x.id}" tabindex="0"><td><span class="wrapText"><span class="nameCell">${mark(x.title)}</span></span>${file}${sharedFrom(x)}</td>
   <td>${srcTypeChip(x.type,mark(x.type))}${x.files?.[0]?`<div class="subLine">${mark(fileExtLabel(x.files[0].name))}</div>`:''}</td><td>${srcStoreCell(x)}</td><td class="nameCell">${x.issuer?mark(x.issuer):'—'}<div class="subLine dt">${fmt(x.date)}</div></td>
   <td>${srcPill(x)}</td>${creator}<td class="goCell">${actions}</td></tr>`;
}
function sources(){
  const rows=listRows(scopeSources(),x=>[x.title,x.text,x.type,x.files?.[0]?fileExtLabel(x.files[0].name):'',x.issuer||'',x.ai?'AI':'',nm(x.by),...srcGroups(x).map(g=>g.title)]);
  const waiting=scopeSources().filter(x=>srcStatus(x)==='new').length;
  const intro=`Bấm vào một nguồn để xem nội dung và công việc gắn nguồn.${waiting?` Còn <b>${waiting}</b> nguồn chưa trích việc.`:''}`;
  return `${ui.scope==='all'?pageHead('Nguồn của tôi','Nguồn ở các nhóm bạn được xem Kho nguồn. '+intro):teamHeader('nguon','Nguồn của nhóm, kèm nguồn nhóm khác chia sẻ. '+intro)}
  ${storageCard()}
  ${listCard({tabs:srcTabs('nguon'),title:'Danh sách nguồn',refresh:'danh sách nguồn',actions:canAddSources()?'<button class="btn pri" id="addSrc">+ Thêm nguồn</button>':'',
    tools:tableTools('Tìm theo tên nguồn, nội dung, chủ thể ban hành, tổ hợp, người tạo','Tìm nguồn'),
    body:dataTable({columns:[['Tên nguồn',['title']],['Loại',['type']],['Tệp gốc',['store']],['Ban hành',['date']],['Trích việc',['status']],['Tạo',['by','createdAt']]],actions:'Mở',rows,render:x=>sourceRow(x,{mark:hl}),
      empty:scopeSources().length?'Không có nguồn nào khớp tìm kiếm hoặc bộ lọc.':'Chưa có nguồn nào.'})})}`;
}

// bấm các nút của module này
onClick(el=>el.matches('tr[data-sid]'),(d,el,e)=>{location.hash='#nguon/'+encodeURIComponent(d.sid);return;});
onClick(el=>el.id==='addSrc',(d,el,e)=>{openSrcForm();return;});
