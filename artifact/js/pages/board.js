/* Trang Phân công của nhóm: thống kê theo trạng thái, danh sách công việc của nhóm */

function board(){
  if(!teamOf(ui.team))return noTeam();
  const tasks=teamTasks().filter(canSee);
  const scope=seeAll()?'Tất cả công việc của nhóm':canApprove()?'Việc bạn liên quan và việc cần duyệt':'Việc bạn thực hiện hoặc theo dõi';
  return `${teamHeader('bang','Đang xem: '+scope+'.')}
  ${statsRow(statusCard(tasks)+wgCard(tasks))}${statsSolo(wgCard(tasks))}
  ${taskListCard({tasks,search:t=>taskSearchText(t),placeholder:'Tìm theo tên, nội dung việc, nguồn, người tạo, người theo dõi, người thực hiện',
    actions:statsButton()+(canCreate()?'<button class="btn pri" id="add">+ Thêm việc</button>':'')})}
  <div class="foot2">Dữ liệu mẫu, lưu tạm trong trình duyệt này. "Sắp tới hạn" đang tính là còn ${SOON_DAYS} ngày trở xuống. <button class="linkbtn" id="reset">Khôi phục dữ liệu mẫu</button></div>`;
}

/* màu chấm của từng nhóm công việc (theo thứ tự trong danh sách của nhóm) */
const WG_COLORS=['#3b6fd8','#e08a2c','#1f9d74','#8b5cf6','#d64f7a','#1e9bb8','#b08a1e','#64748b'];
/* nhóm công việc đang xem: trang Phân công là của nhóm đang chọn; các trang "của tôi" là nhóm công việc riêng của mình (nằm ở nhóm cá nhân) */
const wgTeamNow=()=>mineWgView()?personalId():ui.team;
/* ai sửa được danh sách nhóm công việc đang xem: của riêng mình thì luôn được; của nhóm thì người thêm được việc */
const canEditWgs=()=>mineWgView()||canCreate();
/**
 * Khung Theo nhóm công việc (Phân công, Việc của tôi): các nhóm công việc, số việc mỗi nhóm; bấm một dòng để lọc danh sách việc bên dưới, bấm lại thì bỏ.
 * Việc của tôi: nhóm công việc riêng của mình, gắn cho việc ở trang việc (mục Thông tin chung). Có nút sửa, xóa từng nhóm và nút tạo nhóm.
 * @param tasks  các việc đang thống kê
 */
function wgCard(tasks){
  const mine=mineWgView(),list=teamWorkGroups(wgTeamNow()),total=tasks.length,selected=soleFilter('wg'),edit=canEditWgs();
  const count=id=>tasks.filter(t=>(wgShown(t)?.id||'_none')===id).length;
  const rows=[...list.map((w,i)=>[w.id,w.name,WG_COLORS[i%WG_COLORS.length]]),['_none','Chưa có nhóm công việc','var(--gray-dot)']];
  const add=edit?'<button type="button" class="btn wgAdd" data-wgadd>+ Tạo nhóm công việc</button>':'';
  const empty=mine?'Chưa có nhóm nào. Nhóm riêng chỉ mình bạn thấy.':'Chưa có nhóm công việc nào.';
  return chartCard({title:'Theo nhóm công việc',refresh:'thống kê theo nhóm công việc',cls:add?'wgCard':'',aside:chartTotal(list.length,'nhóm'),
    body:`   <div class="lg wgLg">${rows.map(([id,label,color])=>{const row=legendButton({attribute:'data-wgf',value:id,selected,color,label,amount:count(id),percentage:pct(count(id),total)})
       .replace(`<i style="background:${color}"></i>`,`<i class="wgIco" style="color:${color}">${icon('workGroup',16,1.8)}</i>`);
     return id==='_none'||!edit?row:`<div class="wgRow">${row}<div class="wgActs"><span class="wgGhost" aria-hidden="true">${esc(label)}</span><span class="wgBtns"><button type="button" class="wgEdit" data-wgedit="${esc(id)}" aria-label="Sửa tên nhóm công việc ${esc(label)}" title="Sửa tên nhóm công việc">${icon('edit',15,1.8)}</button><button type="button" class="wgEdit wgTrash" data-wgdel="${esc(id)}" aria-label="Xóa nhóm công việc ${esc(label)}" title="Xóa nhóm công việc (các việc của nhóm về “Chưa có nhóm công việc”)">${icon('trash',15,1.8)}</button></span></div></div>`}).join('')}</div><div class="wgFoot">${list.length?'':`<p class="wgEmpty">${empty}</p>`}${add}</div>`});
}
/**
 * Form Tạo / Sửa nhóm công việc: trùng tên nhóm khác thì báo lỗi.
 * @param team  nhóm giữ danh sách (nhóm cá nhân: nhóm công việc riêng) · @param w  nhóm công việc đang sửa; bỏ trống là tạo mới
 * @param onCreated  gọi với nhóm vừa tạo (trang việc: gắn luôn vào việc)
 */
function openWgForm(team,w,onCreated){
  const own=team===personalId();
  openModal(w?'Sửa nhóm công việc':own?'Tạo nhóm công việc của tôi':'Tạo nhóm công việc',`<form class="f" id="wgform" novalidate>${formField('Tên nhóm công việc',`<input name="wgname" data-field="wgname" autocomplete="off" maxlength="60" placeholder="${own?'VD: Việc gấp tuần này':'VD: Khảo thí'}" value="${esc(w?.name||'')}">`,{req:true,name:'wgname',hint:w?'Đổi tên thì mọi việc của nhóm này hiện tên mới.':own?'Nhóm riêng của bạn, chỉ mình bạn thấy. Gắn cho việc ở trang việc, mục Thông tin chung.':'Khi thêm hoặc sửa việc, chọn nhóm này ở ô Nhóm công việc.'})}${formButtons(w?'Lưu':'Tạo')}</form>`);
  const f=$('wgform'),input=f.querySelector('[name=wgname]');input.focus();input.select();
  f.onsubmit=e=>{e.preventDefault();const name=input.value.trim().replace(/\s+/g,' ');
    const err=!name?'Nhập tên nhóm công việc.':teamWorkGroups(team).some(x=>x.id!==w?.id&&sameText(x.name,name))?'Đã có nhóm công việc tên này.':'';
    if(!showFormErrors(f,err?{wgname:err}:{}))return;
    if(w){if(name!==w.name)change(()=>{const x=teamWorkGroups(team).find(x=>x.id===w.id);if(x)x.name=name},`Đã đổi tên nhóm công việc thành “${name}”`,'');closeModal();return}
    const created={id:newWgId(),name};closeModal();
    change(()=>{const T=teamOf(team);T.workGroups=[...(T.workGroups||[]),created];onCreated?.(created)},`Đã tạo nhóm công việc “${name}”`,'')};
}
/* xóa nhóm công việc (nút thùng rác trên dòng): các việc của nhóm về "Chưa có nhóm công việc", việc không bị xóa; hoàn tác được.
   Nhóm công việc riêng của tôi: bỏ luôn ở các việc của nhóm khác mà mình đã gắn */
function deleteWg(team,w){
  // đang lọc theo nhóm này thì bỏ lọc
  if(soleFilter('wg')===w.id)toggleQuickFilter('wg',w.id);
  const own=team===personalId(),has=t=>(t.team===team&&t.wg===w.id)||(own&&t.myWg?.[ui.me]===w.id);
  const used=db.tasks.filter(has).length;
  change(()=>{const T=teamOf(team);T.workGroups=(T.workGroups||[]).filter(x=>x.id!==w.id);
    db.tasks.forEach(t=>{if(t.team===team&&t.wg===w.id)t.wg='';if(own&&t.myWg?.[ui.me]===w.id)setMyWg(t,'')})},`Đã xóa nhóm công việc “${w.name}”${used?`, ${used} việc về “Chưa có nhóm công việc”`:''}`,'');
}

// bấm các nút của module này
onClick('wgf',(d,el,e)=>{toggleQuickFilter('wg',d.wgf);return true});
onClick('wgadd',(d,el,e)=>{if(canEditWgs())openWgForm(wgTeamNow());return false});
onClick('wgdel',(d,el,e)=>{const w=teamWorkGroups(wgTeamNow()).find(x=>x.id===d.wgdel);if(w&&canEditWgs())deleteWg(wgTeamNow(),w);return false});
onClick('wgedit',(d,el,e)=>{const w=teamWorkGroups(wgTeamNow()).find(x=>x.id===d.wgedit);if(w&&canEditWgs())openWgForm(wgTeamNow(),w);return false});
onClick(el=>el.id==='add',(d,el,e)=>{if(!(canCreate()))return;openForm(null,'new');return;});
onClick(el=>el.id==='reset'||el.dataset?.resetdemo!==undefined,(d,el,e)=>{ui.acct=false;change(()=>{db=seedDb();fixTeam()},'Đã khôi phục dữ liệu mẫu','reset');return false});
