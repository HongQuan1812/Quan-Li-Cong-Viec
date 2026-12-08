/* Khung Công việc theo thành viên (thẻ Thành viên): số việc mỗi người theo thời gian, chọn vai trò, trạng thái, tên việc.
   Đếm mọi việc của nhóm (chỉ số liệu, theo quyền Xem thành viên); mở từng việc vẫn theo quyền xem việc. */

/* kì đang xem: 'year' (cột là tháng) · 'month' (cột là tuần) */
const workPeriod=makePeriod({viewKey:'workView',dateKey:'workDate',views:[['year','Năm'],['month','Tháng'],['week','Tuần']],fallback:'month'});
/* vai trò được đếm [mã, nút, chữ trong câu "Đang đếm", người đó có vai trò này ở việc không] */
const WORK_ROLES=[['doer','Thực hiện','thực hiện',(t,u)=>(t.doers||[]).includes(u)],['fol','Theo dõi','theo dõi',(t,u)=>t.fol===u],
  ['both','Cả hai','thực hiện hoặc theo dõi (vừa thực hiện vừa theo dõi một việc thì tính 1)',(t,u)=>(t.doers||[]).includes(u)||t.fol===u]];
/* trạng thái được đếm [mã, nút, chữ trong câu "Đang đếm", việc có thuộc không] */
const WORK_STATUSES=[['all','Tất cả','',()=>true],['open','Chưa xong','chưa xong',t=>t.status!=='done'],['done','Đã xong','đã xong',t=>t.status==='done']];
/**
 * Các ngày tính việc: mọi việc tính theo ngày kết thúc (hạn chót, hoặc ngày kết thúc của khung thời gian), việc lặp mỗi lần lặp tính một
 * (một việc cho cả đợt hay mỗi buổi một việc riêng đều ra cùng số); việc có hạn chót tính theo hạn chót.
 * @param t  việc
 * @returns  ['YYYY-MM-DD…'] ngày của từng lần
 */
const workDays=t=>t.start?occurrences(t).map(o=>endOf(o)):t.due?[t.due]:[];
/**
 * Số liệu của khung Công việc theo thành viên theo các lựa chọn đang chọn. Khung trên trang và file Excel cùng dùng, nên luôn ra cùng số.
 * @param taskName  một tên việc thay cho ô Việc đang chọn; bỏ trống thì theo ô Việc (xuất mỗi việc một sheet dùng)
 * @returns  {role, status, picks: tên các việc đang xem, allPicked: đang xem mọi việc, showRegs, names: tên việc để chọn, view: 'year'|'month'|'week', byDay: tab Tháng đang chia cột theo ngày, y, m, cols: [{from,to,head,text}],
 *            rows: [{u, cells: [số], total, regs}], period: 'tháng 12/2026', unit: 'tháng'|'tuần'|'ngày'}
 */
function memberWorkData(taskName){
  const all=teamTasks().filter(t=>!unassigned(t)||isSignup(t));
  const names=[...new Set(all.map(t=>t.title))].sort((a,b)=>a.localeCompare(b,'vi'));
  const role=WORK_ROLES.find(r=>r[0]===ui.workRole)||WORK_ROLES[0],status=WORK_STATUSES.find(s=>s[0]===ui.workStatus)||WORK_STATUSES[0];
  const picks=taskName!==undefined?[taskName]:ui.workTasks?names.filter(n=>ui.workTasks.includes(n)):names,allPicked=picks.length===names.length,showRegs=role[0]!=='fol'; // lượt đăng kí: khi đếm Thực hiện hoặc Cả hai (Cả hai gồm cả thực hiện)

  // các cột: tháng của năm; tuần của tháng, hoặc ngày của tháng (ô Theo ngày); ngày của tuần (head: HTML trên trang, text: chữ trong file Excel)
  const view=workPeriod.view(),d=workPeriod.day(),y=d.getFullYear(),m=d.getMonth()+1,ym=`${y}-${String(m).padStart(2,'0')}`;
  const week=workPeriod.range('week',d),byDay=view==='month'&&!!ui.workByDay,DOW_SHORT=['T2','T3','T4','T5','T6','T7','CN'];
  const dayCol=from=>{const dow=DOW_SHORT[(from.getDay()+6)%7];return{from,to:addDays(from,1),head:`<small>${dow}</small>${byDay?String(from.getDate()).padStart(2,'0'):dm(from)}`,text:`${dow} ${dm(from)}`}};
  const cols=view==='week'?[...Array(7).keys()].map(i=>dayCol(addDays(week.from,i)))
    :byDay?[...Array(new Date(y,m,0).getDate()).keys()].map(i=>dayCol(new Date(y,m-1,i+1)))
    :view==='year'?[...Array(12).keys()].map(i=>({from:new Date(y,i,1),to:new Date(y,i+1,1),head:`<small>Tháng</small>${i+1}`,text:`Tháng ${i+1}`}))
    :weeksOfMonth(ym).map(w=>({from:w,to:addDays(w,7),head:`${dm(w)}<small>– ${dm(addDays(w,6))}</small>`,text:`${dm(w)} – ${dm(addDays(w,6))}`}));
  const inCol=(day,c)=>day>=iso(c.from)&&day<iso(c.to),inAny=day=>cols.some(c=>inCol(day,c));

  // việc đang xem (tên việc, trạng thái), các lần làm của việc đã giao người
  const shown=all.filter(t=>picks.includes(t.title)&&status[3](t));
  const works=shown.filter(t=>!unassigned(t)).flatMap(t=>workDays(t).map(day=>({t,day})));

  // số lần mỗi người mỗi cột; lượt đăng kí: việc tự đăng kí trong kì mà người đó đã đăng kí
  const rows=teamUsers().map(u=>{const cells=cols.map(c=>works.filter(w=>role[3](w.t,u.id)&&inCol(w.day,c)).length);
    const regs=showRegs?shown.filter(t=>isRegistered(t,u.id)&&workDays(t).some(inAny)).length:0;
    return{u,cells,total:cells.reduce((a,b)=>a+b,0),regs}}).sort((a,b)=>b.total-a.total||b.regs-a.regs||a.u.name.localeCompare(b.u.name,'vi'));

  return{role,status,picks,allPicked,showRegs,names,view,y,m,cols,rows,period:view==='year'?`năm ${y}`:view==='week'?`tuần ${dm(week.from)} – ${dm(addDays(week.to,-1))}/${addDays(week.to,-1).getFullYear()}`:`tháng ${m}/${y}`,unit:byDay?'ngày':{year:'tháng',month:'tuần',week:'ngày'}[view],weekFrom:week.from,byDay};
}
/**
 * Câu "Đang đếm" ghép từ các lựa chọn, hiện trên khung.
 * @param data  kết quả memberWorkData()
 * @returns     HTML câu "Đang đếm: …"
 */
function memberWorkCounting(data){
  const b=x=>`<b>${esc(x)}</b>`;
  const roleText={doer:'mỗi người thực hiện',fol:'mỗi người theo dõi',both:'mỗi người thực hiện hoặc theo dõi (vừa thực hiện vừa theo dõi một việc thì vẫn tính 1)'}[data.role[0]];
  const statusText={all:'tất cả trạng thái (chưa xong và đã xong)',open:'chỉ việc chưa xong',done:'chỉ việc đã xong'}[data.status[0]];
  return `<b>Đang đếm:</b> việc ${roleText}; ${statusText}; ${data.allPicked?'tất cả việc':data.picks.length?`chỉ ${data.picks.length>1?'các việc':'việc'} tên ${data.picks.map(b).join(', ')}`:b('chưa chọn việc nào')}; trong ${b(data.period)}; việc xếp theo ngày kết thúc.`;
}
/**
 * Khung Công việc theo thành viên: lưới nhiệt người × đơn vị thời gian, cột tổng, lượt đăng kí (khi đếm Thực hiện hoặc Cả hai).
 * @returns  HTML khung
 */
function memberWork(){
  const data=memberWorkData(),{role,status,picks,showRegs,names,cols,rows,unit,byDay}=data;

  // các lựa chọn; câu "Đang đếm" ghép từ chính các lựa chọn đó
  const opt=(label,html)=>`<div class="workOpt"><span class="workOptLabel">${label}</span>${html}</div>`;
  const hint=`<div class="workHint">${icon('info',15,2)}<div><p>${memberWorkCounting(data)}</p>
    <ul><li><b>Mỗi ô:</b> số việc của một người trong một ${unit}. Ô càng đậm là càng nhiều việc.</li>
    <li><b>Tổng việc:</b> cộng các ô của cả hàng.</li>
    <li><b>Việc được xếp vào ${unit} nào:</b> theo ngày kết thúc.
      <ul><li>Việc có khung thời gian (giờ bắt đầu – kết thúc): theo ngày kết thúc. Việc kéo dài nhiều ngày vẫn tính 1, ${unit==='ngày'?'ở ngày kết thúc':`ở ${unit} của ngày kết thúc`}.</li>
      <li>Việc lặp lại: mỗi lần lặp tính 1, ${unit==='ngày'?'ở ngày của lần đó':`ở ${unit} của lần đó`}. Tạo kiểu "một việc cho cả đợt" hay "mỗi buổi một việc riêng" đều ra cùng số.</li>
      <li>Việc có hạn chót: theo ngày hạn chót.</li></ul></li>
    ${showRegs?'<li><b>Lượt đăng kí:</b> số việc tự đăng kí trong kì mà người đó đã bấm Đăng kí.</li>':''}</ul></div></div>`;
  const options=`<div class="workOpts">${opt('Vai trò',segmented({label:'Vai trò',attr:'data-workrole',options:WORK_ROLES.map(r=>[r[0],r[1]]),value:role[0]}))}
    ${opt('Trạng thái',segmented({label:'Trạng thái',attr:'data-workstatus',options:WORK_STATUSES.map(s=>[s[0],s[1]]),value:status[0]}))}
    ${pickMenu({pop:'workTask',label:'Việc',attr:'data-worktask',options:names.map(s=>[s,s]),values:picks,all:'Tất cả việc',none:'Chưa chọn việc nào',unit:'việc',bulk:'data-worktaskall'})}</div>`;

  // lưới nhiệt: bấm tên một người thì sang Phân công lọc việc của người đó
  const name=u=>`<button type="button" class="heatPerson" data-person="${u.id}" title="Xem việc ${esc(u.name)} theo dõi hoặc thực hiện ở Phân công">${esc(u.name)}${u.id===ui.me?'<small class="youTag">Bạn</small>':''}</button>`;
  const grid=heatmap({dense:byDay,cols,totalHeads:['Tổng việc',...(showRegs?['Lượt đăng kí']:[])],unit:'việc',
    rows:rows.map(r=>({name:name(r.u),cells:r.cells,totals:[`<b>${r.total}</b>`,...(showRegs?[r.regs]:[])]}))});
  // nút Xuất Excel: sheet đầu là tổng, sau đó mỗi việc đang tích 1 sheet
  const exportBtn=`<button type="button" class="btn" data-workexport title="Sheet đầu: tổng các việc đang tích. Sau đó mỗi việc 1 sheet.">${icon('sheet')}Xuất Excel</button>`;
  return listCard({title:'Công việc theo thành viên',refresh:'công việc theo thành viên',actions:exportBtn,
    body:`${periodNav(workPeriod,'work').replace(/<\/div>$/,workPeriod.view()==='month'?`<label class="spanCheck workByDay"><input type="checkbox" data-workbyday ${byDay?'checked':''}> Xem theo ngày</label></div>`:'</div>')}<div class="sumBody">${options}${hint}${grid}${chartKey({count:[rows.length,'thành viên'],before:'Ít',scale:heatScale(),after:'Nhiều việc'})}</div>`});
}
/* bỏ dấu tiếng Việt, đổi khoảng trắng thành gạch ngang: dùng trong tên file */
const fileSlug=s=>s.normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
let lastWorkExportId=null;
/**
 * Một sheet của file Excel từ số liệu của khung: tên khung, mỗi lựa chọn một dòng, rồi bảng người × thời gian.
 * Ô số tô nền theo mức như lưới nhiệt trên trang; ô 0 để trống như trên trang.
 * @param data       kết quả memberWorkData()
 * @param sheetName  tên sheet
 * @param exportedBy chữ dòng "Xuất bởi"
 * @returns          {sheet: cho xlsxBlob, preview: chữ từng ô cho trình xem, spanRows: dòng gộp ô cho trình xem}
 */
function memberWorkSheet(data,sheetName,exportedBy){
  const {showRegs,cols,rows}=data,team=teamOf(ui.team);
  const totalHeads=['Tổng việc',...(showRegs?['Lượt đăng kí']:[])],width=1+cols.length+totalHeads.length;

  // đầu sheet: mỗi lựa chọn một dòng ghi đúng chữ trên trang (nhãn ở cột A, giá trị từ cột B)
  const filterRows=[['Nhóm',team.name],['Kì',data.period[0].toUpperCase()+data.period.slice(1)],['Vai trò',data.role[1]],['Trạng thái',data.status[1]],
    ['Việc',data.allPicked?'Tất cả việc':data.picks.join(', ')||'Chưa chọn việc nào'],['Xếp việc theo','Ngày kết thúc'],['Xuất bởi',exportedBy]];
  const headRow=1+filterRows.length+2; // hàng tiêu đề cột: sau dòng tên khung, các dòng lựa chọn và một dòng trống

  // bảng: tiêu đề cột, rồi từng người
  const max=Math.max(1,...rows.flatMap(r=>r.cells)),level=n=>n?Math.ceil(n/max*4):0;
  const sheetRows=[
    [{v:'CÔNG VIỆC THEO THÀNH VIÊN',s:'title'}],
    ...filterRows.map(([label,value])=>[{v:label,s:'bold'},value]),
    [],
    [{v:'Thành viên',s:'head'},...cols.map(c=>({v:c.text,s:'head'})),...totalHeads.map(h=>({v:h,s:'head'}))],
    ...rows.map(r=>[{v:r.u.name,s:'plain'},...r.cells.map(n=>({v:n||'',s:'heat'+level(n)})),{v:r.total,s:'total'},...(showRegs?[{v:r.regs,s:'heat0'}]:[])])];
  const lastCol=colName(width-1),merges=[`A1:${lastCol}1`,...filterRows.map((_,i)=>`B${i+2}:${lastCol}${i+2}`)];

  return{sheet:{name:sheetName,rows:sheetRows,widths:[26,...cols.map(()=>data.view==='month'&&!data.byDay?15:data.byDay?9:10),...totalHeads.map(()=>13)],merges,freezeRow:headRow},
    preview:sheetRows.map(row=>row.map(c=>String(c!==null&&typeof c==='object'?c.v:c))),spanRows:[0,...filterRows.map((_,i)=>[i+1,1])]};
}
/**
 * Tên sheet hợp lệ, không trùng: Excel cấm / \ ? * [ ] : và dài tối đa 31 kí tự; trùng tên thì thêm " (2)", " (3)"…
 * @param name  tên muốn đặt
 * @param used  Set các tên đã dùng (hàm thêm tên mới vào)
 * @returns     tên sheet
 */
function uniqueSheetName(name,used){
  const base=name.replace(/[\\/?*[\]:]/g,' ').replace(/^'+|'+$/g,'').trim()||'Việc';
  let sheetName=base.slice(0,31).trimEnd();
  for(let i=2;used.has(sheetName.toLowerCase());i++){const tail=` (${i})`;sheetName=base.slice(0,31-tail.length).trimEnd()+tail}
  used.add(sheetName.toLowerCase());
  return sheetName;
}
/**
 * Xuất khung Công việc theo thành viên ra file Excel (kì, vai trò, trạng thái như đang xem), rồi mở trình xem có nút Tải về.
 * Sheet đầu "Tổng": đúng bảng trên màn hình (cộng chung các việc đang tích); sau đó mỗi việc đang tích 1 sheet, kể cả việc không có số trong kì.
 */
function exportMemberWork(){
  const data=memberWorkData(),team=teamOf(ui.team),exportedAt=now();
  const exportedBy=`${ME().name} lúc ${exportedAt.slice(11,16)} ${fmtDate(exportedAt)}`;

  // các sheet: tổng, rồi từng việc đang tích theo thứ tự trong ô Việc
  if(!data.picks.length){toast('Chưa chọn việc nào ở ô Việc');return}
  const used=new Set();
  const parts=[memberWorkSheet(data,uniqueSheetName('Tổng',used),exportedBy),
    ...data.picks.map(name=>memberWorkSheet(memberWorkData(name),uniqueSheetName(name,used),exportedBy))];
  const blob=xlsxBlob(parts.map(p=>p.sheet));

  // trình xem: chữ trong từng ô (bản xem gần đúng), nút Tải về lấy đúng file vừa tạo
  if(lastWorkExportId){fileBlobs.delete(lastWorkExportId);delete FILE_MOCK[lastWorkExportId]}
  const id=lastWorkExportId='export-work-'+Date.now();
  fileBlobs.set(id,blob);
  FILE_MOCK[id]={kind:'excel',spanRows:parts[0].spanRows,sheets:Object.fromEntries(parts.map(p=>[p.sheet.name,p.preview]))};
  const fileName=`cong-viec-theo-thanh-vien-${fileSlug(team.name)}-${data.view==='year'?data.y:data.view==='week'?`tuan-${iso(data.weekFrom).split('-').reverse().join('-')}`:`thang-${data.m}-${data.y}${data.byDay?'-theo-ngay':''}`}.xlsx`;
  openFilePreview({id,name:fileName,size:blob.size});
  fvOpen?.box.querySelector('.fvMeta')?.append(' · Xem trước gần đúng, chỉ hiện chữ trong ô');
}

// bấm các nút của module này
onPeriodClick(workPeriod,'work');
onClick('workrole',d=>{ui.workRole=d.workrole;return true});
// ô Xem theo ngày (tab Tháng): cột theo ngày thay cho theo tuần
document.addEventListener('change',e=>{if(e.target.matches?.('[data-workbyday]')){ui.workByDay=e.target.checked;render()}});
onClick('workstatus',d=>{ui.workStatus=d.workstatus;return true});
/**
 * Đổi các việc đang chọn ở ô Việc, rồi vẽ lại khung ngay (ô chọn vẫn mở, giữ chỗ đang cuộn của danh sách).
 * @param names  tên các việc cần tích / bỏ tích
 * @param on     true: tích · false: bỏ tích
 * @param from   phần tử trong danh sách (để lấy chỗ đang cuộn)
 */
function setWorkTasks(names,on,from){
  const {picks,names:allNames}=memberWorkData();
  const next=on?[...new Set([...picks,...names])]:picks.filter(n=>!names.includes(n));
  ui.workTasks=next.length===allNames.length?null:next; // tích đủ mọi việc: về "Tất cả việc", việc mới thêm sau cũng được tính


  // vẽ lại, giữ chỗ đang cuộn của danh sách
  const scrolled=from.closest('.pickList')?.querySelector('.pickItems')?.scrollTop||0;
  render();
  const list=document.querySelector('.pickMenu .pickItems');if(list)list.scrollTop=scrolled;
}
// tích / bỏ tích một việc
document.addEventListener('change',e=>{
  const box=e.target.closest?.('input[data-worktask]');if(box)setWorkTasks([box.dataset.worktask],box.checked,box);
});
// Chọn tất cả / Bỏ chọn hết: chỉ các việc đang hiện (theo chữ đang tìm)
onClick('worktaskall',(d,el)=>{
  const shown=[...el.closest('.pickList').querySelectorAll('.pickRow:not([hidden]) input[data-worktask]')].map(box=>box.dataset.worktask);
  setWorkTasks(shown,d.worktaskall==='1',el);return false;
});
// bấm tên một người: sang Phân công, lọc việc người đó theo dõi hoặc thực hiện
onClick('workexport',()=>{exportMemberWork();return false});
onClick('person',d=>{setQuickFilter(ui.ts.tasks,'person',d.person);location.hash='#nhom/'+ui.team;return false});
