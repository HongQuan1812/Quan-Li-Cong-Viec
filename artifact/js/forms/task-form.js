/* Form Thêm / sửa / giao công việc, việc cá nhân, đổi hạn */

/**
 * Lỗi của các ô người theo dõi, người thực hiện, hạn chót.
 * @param d        FormData của form · @param due  hạn chót đã đọc (parseDisplayDate)
 * @param people   form có ô chọn người không · @param dueRequired  hạn chót bắt buộc không
 * @returns        {tên ô: câu lỗi}
 */
function peopleErrors(d,due,people,dueRequired=true){
  const errors={};
  if(people&&!d.get('fol'))errors.fol='Chọn người theo dõi.';
  if(people&&!d.getAll('doers').length)errors.doers='Chọn ít nhất một người thực hiện.';
  if(due===null)errors.due='Ngày không hợp lệ.';
  else if(!due&&dueRequired)errors.due='Nhập hạn chót.';
  return errors;
}
/**
 * Ô Người làm của form Thêm việc: giao thẳng cho người, hoặc cho thành viên tự đăng kí (ca trực, coi thi…).
 * Tự đăng kí: mỗi lần diễn ra của Khung thời gian là một ca Đang mở đăng kí; hết hạn đăng kí thì bấm Chốt người ở trang Lịch.
 * @param t  việc mới (doers chọn sẵn)
 * @returns  HTML ô Người làm
 */
const assignModeField=t=>formField('Người làm',`${modeSwitch({name:'assignmode',label:'Cách chọn người làm',options:[['assign','Giao cho người'],['signup','Cho thành viên tự đăng kí']],value:'assign'})}
  <div data-assignmodebox="assign">${doerChecks(t.doers)}</div>
  <div data-assignmodebox="signup" hidden>
   <small>Việc hiện trên Lịch của nhóm, thành viên bấm Đăng kí. Hết hạn đăng kí, bấm Chốt người ở trang Lịch: ai ít buổi trong tháng được chọn trước, bằng nhau thì ai đăng kí trước. Lặp lại thì xem lựa chọn Tạo thành ở ô Thời gian.</small>
   ${formField('Số người cần',`<input type="number" name="need" data-field="need" min="1" max="30" value="2" inputmode="numeric">`,{req:true,name:'need'})}
   ${formField('Hạn đăng kí',dateTimeInput('closeAt',''),{req:true,name:'closeAt'})}</div>`,{tag:'div'});
/* gắn nút chọn Giao cho người / Cho thành viên tự đăng kí: tự đăng kí thì chuyển ô Thời gian sang Khung thời gian, điền sẵn hạn đăng kí (17:00 ngày trước ca đầu) */
function bindAssignMode(form){
  const submit=form.querySelector('button[type=submit]'),submitText=submit.textContent;
  bindModeSwitch(form,'assignmode',mode=>{
    const signup=mode==='signup';
    submit.textContent=signup?'Mở đăng kí':submitText;
    if(!signup){showFormErrors(form,{});return}
    form.querySelector('[data-timemode="span"]')?.click();// bấm như người dùng: chạy cả phần gắn của ô Thời gian
    const close=form.querySelector('[name=closeAt]'),startDay=parseDisplayDate(form.querySelector('[name=start]')?.value||'');
    const dayBefore=startDay?iso(addDays(new Date(startDay+'T00:00'),-1)):'';
    if(close&&!close.value&&dayBefore&&msLeft(dayBefore+'T17:00')>0){close.value=fmtDate(dayBefore);form.querySelector('[name=closeAtTime]').value='17:00'}
    showFormErrors(form,{})});
}
/* ô chọn Nhóm công việc: dòng đầu là không thuộc nhóm nào, dòng cuối là Tạo nhóm công việc mới */
const wgSelect=(opts,value)=>groupSelect({name:'wg',value,placeholder:'Không thuộc nhóm công việc nào',label:'Nhóm công việc',
  groups:[{label:'',options:[{value:'',text:'Không thuộc nhóm công việc nào'},...opts]},{label:'',options:[{value:'_new',text:'+ Tạo nhóm công việc mới',add:true}]}]});
/**
 * Ô Nhóm công việc của form việc: chọn trong danh sách của nhóm, hoặc tạo mới ngay tại đây (gõ tên).
 * @param team  nhóm của việc · @param value  nhóm công việc đang chọn ('' là không thuộc nhóm nào)
 */
const wgField=(team,value)=>formField('Nhóm công việc',`<div data-wgbox>${wgSelect(teamWorkGroups(team).map(w=>({value:w.id,text:w.name})),value)}</div>
  <div class="wgNew" data-wgnew hidden><input data-wgname autocomplete="off" maxlength="60" placeholder="Tên nhóm công việc, VD: Khảo thí" aria-label="Tên nhóm công việc mới"><button type="button" class="btn pri" data-wgok>Tạo</button><button type="button" class="btn" data-wgcancel>Hủy</button></div>`,
  {hint:'Gom các việc cùng một mảng (VD: Khảo thí, Tuyển sinh) để lọc cho dễ. Bỏ trống được.',name:'wg',tag:'div'});
/**
 * Gắn ô Nhóm công việc: bấm Tạo nhóm công việc mới thì hiện ô gõ tên; Tạo xong thì thêm vào danh sách và chọn sẵn.
 * Nhóm mới chỉ lưu khi bấm Lưu / Thêm của form (đóng form thì bỏ). Gõ trùng tên nhóm đã có thì chọn nhóm đó.
 * @param added  danh sách nhóm công việc mới tạo trong form này
 */
function bindWgField(form,team,added){
  const box=form.querySelector('[data-wgbox]');if(!box)return;
  const row=form.querySelector('[data-wgnew]'),input=row.querySelector('[data-wgname]');
  const all=()=>[...teamWorkGroups(team),...added];
  const hide=()=>{row.hidden=true;input.value=''};
  form.addEventListener('gsaction',e=>{if(e.detail!=='_new'||!box.contains(e.target))return;row.hidden=false;input.focus()});
  const create=()=>{const name=input.value.trim().replace(/\s+/g,' ');if(!name){input.focus();return}
    const w=all().find(x=>sameText(x.name,name))||{id:newWgId(),name};if(!all().includes(w))added.push(w);
    box.innerHTML=wgSelect(all().map(x=>({value:x.id,text:x.name})),w.id);hide();box.querySelector('.gsBtn').focus()};
  row.querySelector('[data-wgok]').onclick=create;
  row.querySelector('[data-wgcancel]').onclick=()=>{hide();box.querySelector('.gsBtn').focus()};
  input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();create()}else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();hide();box.querySelector('.gsBtn').focus()}};
}
/**
 * Form việc (thêm, sửa nội dung, chuyển người khác), mở dạng hộp thoại lớn.
 * @param t     việc cần sửa; null là thêm việc mới · @param mode  'new' | 'edit' | 'reassign'
 * @param srcs  việc mới: các nguồn gắn sẵn (thêm từ trang nguồn)
 */
function openForm(t,mode,srcs=[],grp='',opt={}){
  // grp: thêm việc từ trang tổ hợp thì chọn sẵn tổ hợp đó
  if(grp&&grpOf(grp))srcs=[...grpOf(grp).srcs];
  const n=!t;t=t||{title:'',desc:'',doers:[],fol:ui.me,due:'',srcs,grp,files:[],start:opt.start||'',end:opt.end||''};
  // thêm việc mà không có quyền Duyệt và giao việc: việc vào Chờ duyệt, người duyệt chọn người và hạn chót
  const propose=n&&!canApprove(),personal=isPersonal(ui.team);
  const people=!personal&&((n&&!propose)||mode==='reassign'||(mode==='full'&&t.status!=='proposed'&&t.status!=='signup'&&canApprove()));
  // nhóm công việc: theo nhóm của việc (việc mới: nhóm đang chọn); newWgs: nhóm công việc tạo trong form, lưu khi bấm Lưu
  const wgTeam=n?ui.team:t.team,newWgs=[];
  openModal(n?'Thêm việc mới':mode==='reassign'?'Đổi người':mode==='full'?'Sửa công việc':'Sửa nội dung',`
  <form class="f" id="tf" novalidate>${personal&&n?'<p class="demo">Việc cá nhân: chỉ mình bạn thấy, bạn tự làm và tự theo dõi.</p>':''}${propose?'<p class="demo">Việc bạn thêm nằm ở Chờ duyệt. Người có quyền Duyệt và giao việc sẽ chọn người theo dõi, người thực hiện rồi giao.</p>':''}${mode!=='reassign'?fieldGroup('Công việc',`${formField('Tên công việc',`<input name="title" data-field="title" autocomplete="off" placeholder="VD: Rà soát danh sách sinh viên dự thi" value="${esc(t.title)}">`,{req:true,name:'title'})}${formField('Nội dung',richEditor('desc',taskContent(t),'Nội dung','Mô tả cần làm gì, kết quả cần có. Gõ - để gạch đầu dòng, Ctrl+B để in đậm…').replace('class="rtBox"','class="rtBox" data-field="desc"'),{req:true,name:'desc',tag:'div'})}${wgField(wgTeam,wgOf({wg:t.wg,team:wgTeam})?t.wg:'')}`):`<b>${esc(t.title)}</b><p class="demo">Người mới được thêm vào phải tiếp nhận công việc.</p>`}
  ${people?(html=>mode==='reassign'?html:fieldGroup('Phân công',html))(`${formField('Theo dõi',`<select name="fol" data-field="fol">${peopleOpts(t.fol)}</select>`,{req:true,name:'fol'})}${n?assignModeField(t):doerChecks(t.doers)}`):''}
  ${mode!=='reassign'?fieldGroup('Thời gian',taskTimeField(t,n),{solo:true,req:true}):''}
  ${mode!=='reassign'&&canSources()?fieldGroup('Nguồn',taskSrcField(t),{solo:true}):''}
  ${formButtons(propose?'Thêm, chờ duyệt':n?'Thêm và giao':'Lưu')}</form>`);
  // đoạn trích nháp của form: lưu vào việc khi bấm Thêm / Lưu
  const draft={title:'',cites:clone(t.cites||[]),srcs:[],of:n?null:t.id,team:t.team||ui.team};
  // nút Thêm đoạn trích, số đoạn trích hiện ngay bên dưới nút
  const citeBtn=(x,extra='',num='')=>x?.files?.length?`<span class="citeCol${extra}"><button type="button" class="srcAddCite" data-draftcite="${esc(x.id)}" aria-label="Thêm đoạn trích từ ${esc(x.title)}"${srcFileLost(x)?' disabled title="Mất tệp, không chọn được đoạn trích."':''}>+ Thêm đoạn trích</button><span class="citeNum">${esc(num)}</span></span>`:'';
  const citeNum=x=>{const count=srcQuotes(draft,x).length;return count?`${count} đoạn trích`:''};
  /* gắn nút trích vào các dòng nguồn riêng lẻ chưa có (nút chỉ hiện khi dòng được tích), vẽ danh sách nguồn của tổ hợp, cập nhật số đoạn trích */
  const refreshCites=()=>{const form=$('tf');if(!form)return;
    form.querySelectorAll('.srcPick .choice').forEach(row=>{const x=srcOf(row.querySelector('input').value);if(!x)return;
      if(!row.querySelector('[data-draftcite]'))row.insertAdjacentHTML('beforeend',citeBtn(x,' choiceCite'));
      const num=row.querySelector('.citeNum');if(num)num.textContent=citeNum(x)});
    const list=form.querySelector('.grpSrcList');if(!list)return;
    const group=grpOf(form.querySelector('[name=grp]:checked')?.value),members=group?[...group.srcs.map(srcOf).filter(Boolean),...grpFileSrcs(group)]:[];list.hidden=!members.length;
    list.innerHTML=members.map(x=>`<div class="grpSrcRow"><span class="choiceText">${esc(x.title)}<small>${esc(x.type)} · ${x.grpFile?'Tệp riêng của tổ hợp':(x.issuer?esc(x.issuer)+' · ':'')+fmt(x.date)}${srcFileNote(x)}</small></span>${citeBtn(x,'',citeNum(x))}</div>`).join('')};
  // tên mặc định cho nguồn / tổ hợp tạo ngay trong form việc: theo mã và tên công việc
  const defName=kind=>{const title=$('tf').querySelector('[name=title]')?.value.trim()||t.title||'';return `${kind} cho ${n?'việc mới':'việc #'+t.id}${title?' – '+title:''}`};
  bindSrcPicker($('tf'),refreshCites,()=>defName('Nguồn'));refreshCites();
  // tổ hợp: chọn là hiện nguồn của tổ hợp; ô tìm lọc danh sách như bên nguồn
  const grpBox=$('tf').querySelector('.grpPick');
  if(grpBox){grpBox.addEventListener('change',e=>{if(e.target.name==='grp')refreshCites()});
    const gs=grpBox.querySelector('.grpSearch');gs.onkeydown=e=>{if(e.key==='Enter')e.preventDefault()};
    gs.oninput=()=>{const q=gs.value.trim().toLowerCase();let shown=0;grpBox.querySelectorAll('.choice').forEach(c=>{c.hidden=!!q&&!c.dataset.search.includes(q);if(!c.hidden)shown++});grpBox.querySelector('.grpEmptyPick').hidden=shown>0}}
  // bấm Thêm đoạn trích: mở tệp gốc để chọn đoạn, thêm vào nháp
  $('tf').addEventListener('click',e=>{const b=e.target.closest('[data-draftcite]');if(!b)return;e.preventDefault();
    draft.title=$('tf').querySelector('[name=title]')?.value.trim()||t.title||'việc mới';openCitePicker(draft,srcOf(b.dataset.draftcite),refreshCites)});

  // đổi cách chọn nguồn: riêng lẻ / tổ hợp
  bindModeSwitch($('tf'),'srcmode',()=>showFormErrors($('tf'),{}));

  // Tạo tổ hợp: mở form Thêm tổ hợp; lưu xong thì thêm vào danh sách, chọn sẵn
  const addGroupBtn=$('tf').querySelector('[data-addgrp]');
  if(addGroupBtn)addGroupBtn.onclick=()=>openGroupForm(null,group=>{
    grpBox.querySelector('.choiceList').insertAdjacentHTML('afterbegin',grpChoice(group,true,true));const gs=grpBox.querySelector('.grpSearch');gs.value='';gs.oninput();showFormErrors($('tf'),{});refreshCites()});
  if(addGroupBtn)addGroupBtn.addEventListener('click',()=>{const input=$('gf')?.querySelector('[name=title]');if(input&&!input.value)input.value=grpBox.querySelector('.grpSearch').value.trim()||defName('Tổ hợp')});
  bindTaskTime($('tf'));bindAssignMode($('tf'));bindWgField($('tf'),wgTeam,newWgs);
  $('tf').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);const v={};
    // việc mới chọn Cho thành viên tự đăng kí: không chọn người thực hiện
    const signup=n&&modeOf(e.target,'assignmode')==='signup';
    // ô Thời gian (bắt buộc): hạn chót, hoặc khung thời gian (hạn chót là giờ kết thúc); đổi người thì không sửa
    const errors=peopleErrors(f,t.due,people&&!signup,false);
    if(mode!=='reassign'){const time=readTaskTime(e.target,f);if(time.err)errors.when=time.err;else Object.assign(v,{due:time.due,start:time.start,end:time.end,allDay:time.allDay,repeat:time.repeat})}
    if(mode!=='reassign'&&!f.get('title').trim())errors.title='Nhập tên công việc.';
    if(mode!=='reassign'&&!richPlain(f.get('desc')))errors.desc='Nhập nội dung công việc.';
    const byGroup=modeOf(e.target,'srcmode')==='grp';
    if(byGroup&&!f.get('grp'))errors.srcs='Chọn tổ hợp nguồn.';

    // tự đăng kí: cần Khung thời gian (ca hiện trên Lịch), số người, hạn đăng kí trước ca đầu
    const need=+f.get('need'),closeAt=signup?readDateTime(f,'closeAt'):'';
    if(signup){if(modeOf(e.target,'timemode')!=='span')errors.when='Cho tự đăng kí thì chọn Khung thời gian, để việc hiện trên Lịch.';
      if(!(need>=1&&need<=30))errors.need='Từ 1 đến 30 người.';
      if(closeAt===null)errors.closeAt='Ngày không hợp lệ.';else if(!closeAt)errors.closeAt='Nhập hạn đăng kí.';else if(msLeft(closeAt)<=0)errors.closeAt='Hạn đăng kí đã qua, chọn thời điểm sau bây giờ.';else if(v.start&&closeAt>v.start)errors.closeAt='Hạn đăng kí phải trước lúc việc bắt đầu.'}
    if(!showFormErrors(e.target,errors))return;
    if(mode!=='reassign'){v.title=f.get('title').trim();v.desc=richPlain(f.get('desc'))?richHtml(f.get('desc')):''}
    // nhóm công việc: nhóm mới tạo trong form chỉ lưu vào nhóm khi việc được xếp vào đó
    if(e.target.querySelector('[data-wgbox]')){v.wg=f.get('wg')||'';const added=newWgs.filter(w=>w.id===v.wg);
      if(added.length){const T=teamOf(wgTeam);T.workGroups=[...(T.workGroups||[]),...added]}}
    if(people){v.fol=f.get('fol');v.doers=f.getAll('doers')}
    if(personal&&n){v.fol=ui.me;v.doers=[ui.me]}
    // chọn tổ hợp: nguồn của việc là các nguồn của tổ hợp (giữ nguyên nếu không đổi tổ hợp)
    if(e.target.querySelector('.srcPick')){if(byGroup){v.grp=f.get('grp');v.srcs=v.grp===t.grp?t.srcs:[...grpOf(v.grp).srcs]}else{v.grp='';v.srcs=f.getAll('srcs')}
      // đoạn trích: chỉ giữ đoạn thuộc tệp của các nguồn đã chọn
      v.cites=draft.cites.filter(c=>!c.file||v.srcs.some(id=>srcOf(id)?.files?.some(file=>file.id===c.file))||(v.grp&&grpOf(v.grp)?.files?.some(file=>file.id===c.file)))}
    // việc mới lặp lại, chọn Mỗi buổi một việc riêng: tách thành từng buổi (cùng đầu việc = tên công việc); còn lại là 1 việc
    const each=n&&v.repeat&&splitEach(e.target);
    const parts=each?occurrences({start:v.start,end:v.end,repeat:v.repeat,allDay:v.allDay}).map(s=>({series:v.title,start:s.start,end:s.end,due:s.end,repeat:null})):[{}];
    const many=parts.length>1?` (${parts.length} việc, mỗi buổi một việc)`:'';
    // tự đăng kí: Đang mở đăng kí, chờ thành viên đăng kí rồi Chốt người
    if(signup){const time=now(),tasks=parts.map(part=>({srcs:[],cites:[],...v,series:v.title,...part,need,regs:[],closeAt,doers:[],team:ui.team,id:db.next++,createdAt:time,status:'signup',ai:false,by:ui.me}));
      change(()=>db.tasks.push(...tasks),'Đã mở đăng kí'+many,'',{flashTasks:tasks.map(x=>x.id)});closeModal();return}
    // không có quyền giao: Chờ duyệt
    if(propose){const time=now(),tasks=parts.map(part=>({srcs:[],cites:[],...v,...part,team:ui.team,id:db.next++,createdAt:time,doers:[],fol:'',status:'proposed',ai:false,by:ui.me}));
      change(()=>db.tasks.push(...tasks),'Đã thêm việc, chờ duyệt'+many,'',{flashTasks:tasks.map(x=>x.id)});closeModal();return}
    // việc mới: người tạo tự nhận phần của mình (đã tiếp nhận nếu là người thực hiện, đã nhận theo dõi nếu là người theo dõi)
    if(n){const time=now(),tasks=parts.map(part=>{const task={srcs:[],...v,...part,team:ui.team,id:db.next++,createdAt:time,assignedAt:time,acc:v.doers.includes(ui.me)?{[ui.me]:time}:{},fin:{},folOk:v.fol===ui.me?time:false,ai:false,by:ui.me};
        task.status=allAcc(task)?'doing':'assigned';return task});
      change(()=>db.tasks.push(...tasks),(tasks[0].status==='doing'?'Đã thêm việc':'Đã thêm và giao việc')+many,'',{flashTasks:tasks.map(x=>x.id)});closeModal();return}
    change(()=>{if(mode==='reassign'||(mode==='full'&&people)){const acc={},fin={};v.doers.forEach(u=>{if(t.acc&&t.acc[u])acc[u]=t.acc[u];if(t.fin&&t.fin[u])fin[u]=t.fin[u]});v.acc=acc;v.fin=fin;v.folOk=v.fol===t.fol?t.folOk:false;
      const tmp={...t,...v};if(!allAcc(tmp))v.status='assigned';else if(t.status==='assigned')v.status='doing'}Object.assign(t,v)},mode==='reassign'?'Đã đổi người':'Đã lưu thay đổi','t'+t.id);closeModal()};
}
/**
 * Thêm việc ở Việc của tôi, Lịch của tôi: việc vào nhóm cá nhân (chỉ mình mình), nguồn chọn được là nguồn cá nhân.
 * Đổi tạm nhóm đang chọn sang nhóm cá nhân, đóng form thì trả lại.
 * @param time  khung giờ điền sẵn {start, end} (bấm một ngày ở Lịch của tôi), bỏ trống được
 */
function openMyTaskForm(time){
  const prev=ui.team;ui.team=personalId();
  openForm(null,'new',[],'',time);
  modalStack[modalStack.length-1].onClose=()=>{ui.team=prev};
}
/**
 * Form sửa hạn chót của việc đã giao (nút Sửa ở mục Thông tin chung).
 * @param t  việc cần sửa hạn chót
 */
function openDueForm(t){
  openModal('Sửa hạn chót',`
  <form class="f" id="df" novalidate><b>${esc(t.title)}</b>
  ${formField('Hạn chót',dateTimeInput('due',t.due),{req:true,name:'due'})}
  ${formButtons('Lưu')}</form>`);
  $('df').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);const due=readDateTime(f,'due');
    if(!showFormErrors(e.target,peopleErrors(f,due,false,true)))return;
    change(()=>{t.due=due},'Đã sửa hạn chót','t'+t.id);closeModal()};
}
