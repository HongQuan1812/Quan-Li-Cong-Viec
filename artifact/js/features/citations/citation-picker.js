/* Trình Preview: một giao diện duy nhất để xem tệp, xem mọi đoạn trích của các công việc trong nhóm, và thêm / sửa / xóa đoạn trích.
   Bên trái là tệp (các đoạn trích tô màu theo công việc), bên phải là bảng Đoạn trích gom theo công việc. */

/* màu bút dạ cho từng công việc: [nền, viền]; công việc thứ i dùng màu i (vòng lại khi nhiều hơn 6) */
const PV_HUES=[['rgba(246,206,70,.36)','#B98900'],['rgba(83,177,253,.28)','#1F78D1'],['rgba(50,213,131,.26)','#0E8A4F'],['rgba(246,112,199,.26)','#C11574'],['rgba(155,138,251,.30)','#6941C6'],['rgba(253,133,58,.28)','#C4520B']];
const pickHintOf=mock=>mock.pages?'Bôi đen câu cần trích trên trang tài liệu.':mock.sheets?'Nhấn giữ một ô rồi kéo để chọn vùng ô.':mock.lines?'Bôi đen lời thoại cần trích.':'Kéo khung quanh chỗ cần trích trên ảnh.';
const PV_PANEL_KEY=KEY+'-pvPanel';
let pvPanelPref=true;
try{pvPanelPref=localStorage.getItem(PV_PANEL_KEY)!=='0'}catch(e){}

/* nhóm dùng để giới hạn danh sách: nhóm của việc đang mở; không mở từ việc thì nhóm đang xem (trừ khi đang xem Nguồn của tôi ở mọi nhóm) */
const pvTeamOf=pv=>pv.task?pv.task.team:ui.scope!=='all'&&teamOf(ui.team)?ui.team:null;
/* các việc có đoạn trích trong tệp của nguồn (mình xem được, cùng nhóm); việc đang mở / việc nháp lên đầu */
function pvTasks(pv){
  const team=pvTeamOf(pv),has=t=>quotesOf(t).some(c=>pv.fileIds.has(c.file));
  let list=db.tasks.filter(t=>canSee(t)&&(!team||t.team===team)&&has(t));
  if(pv.draft)list=[pv.draft,...list.filter(t=>t.id!==pv.draft.of)];
  else if(pv.task&&has(pv.task))list=[pv.task,...list.filter(t=>t!==pv.task)];
  return list;
}
/* mọi đoạn trích trong nguồn, gom theo việc, đánh số n liền từ 1 (trình xem dùng n để tô và bấm) */
function pvEntries(pv){
  let n=0;const groups=pvTasks(pv).map((t,i)=>({t,hue:PV_HUES[i%PV_HUES.length],items:[]}));
  groups.forEach(g=>pv.files.forEach(f=>quotesOf(g.t).filter(c=>c.file===f.id).forEach(c=>g.items.push({t:g.t,c,hue:g.hue,n:++n,file:f}))));
  return groups.filter(g=>g.items.length);
}
/* đoạn trích đang hiện theo bộ lọc việc và ô tìm */
function pvShown(pv){
  const q=pv.q.trim().toLowerCase();
  return pv.groups.filter(g=>!pv.filter.size||pv.filter.has(pvKey(g.t))).map(g=>({...g,items:g.items.filter(e=>!q||(e.c.text+' '+g.t.title+' '+citeWhere(e.c)).toLowerCase().includes(q))})).filter(g=>g.items.length);
}
/* khóa lọc của một việc (việc nháp mới chưa có mã) */
const pvKey=t=>String(t.id??'draft');
/* việc nhận được đoạn trích mới: việc nháp; còn lại là việc mình sửa được đoạn trích, cùng nhóm */
function pvTargets(pv){
  if(pv.draft)return {linked:[pv.draft],other:[]};
  const team=pvTeamOf(pv),o=pv.owner,isGrp=!!db.groups.find(g=>g===o);
  const linkedTo=t=>isGrp?t.grp===o.id:(t.srcs||[]).includes(o.id)||!!(t.grp&&grpOf(t.grp)?.srcs.includes(o.id));
  const ok=db.tasks.filter(t=>canSee(t)&&canEditCites(t)&&(!team||t.team===team));
  return {linked:ok.filter(linkedTo),other:isGrp?[]:ok.filter(t=>!linkedTo(t)&&!t.grp)};
}
const pvCanAdd=pv=>{const x=pvTargets(pv);return !!(x.linked.length||x.other.length)};
const pvEditable=(pv,t)=>pv.draft===t||canEditCites(t);

/**
 * Mở Trình Preview.
 * @param o.file   tệp cần mở · o.task  việc đang xem (giới hạn nhóm, đưa lên đầu) · o.cite  đoạn trích chọn sẵn
 * @param o.mode   'view' (mặc định) hoặc 'add' · o.draft  việc nháp của form việc · o.onDraft  gọi sau mỗi lần đổi đoạn trích của việc nháp
 */
function openPreview(o){
  const file=fileById(o.file?.id||o.file)||o.file;if(!file)return;
  const owner=itemOfFile(file.id);
  openFilePreview(file,null,null,true);
  const state=fvOpen,box=state.box,body=box.querySelector('.fvBody');
  if(!owner)return showFile(state,file,null);

  const pv=state.pv={owner,files:(owner.files||[]).filter(f=>!f.gone),file,task:o.draft||o.task||null,draft:o.draft||null,onDraft:o.onDraft||null,
    mode:'view',filter:new Set(),popOpen:false,q:'',cur:o.cite||null,picked:null,target:null,msg:'',editing:false,groups:[]};
  pv.fileIds=new Set(pv.files.map(f=>f.id));
  pv.panel=pvPanelPref||!!o.cite||o.mode==='add';
  state.rerender=()=>pvRender(state);

  // nút mở / đóng bảng đoạn trích ở thanh trên
  box.querySelector('[data-fvdownload]').insertAdjacentHTML('afterend',`<button type="button" class="pvToggle" data-pvtoggle aria-controls="pvPanel" title="Bảng đoạn trích">${PV_SVG.list}<span>Đoạn trích</span><b class="pvToggleNum"></b></button>`);
  box.querySelector('[data-pvtoggle]').onclick=()=>{pv.panel=!pv.panel;try{localStorage.setItem(PV_PANEL_KEY,pv.panel?'1':'0')}catch(e){};pvPanelPref=pv.panel;pvLayout(state)};

  // bấm khung tô trên tệp: chọn đoạn trích đó; di chuột: hiện việc nào
  body.addEventListener('click',e=>{if(pv.mode!=='view')return;const hit=e.target.closest('[data-hitn]');if(!hit)return;
    const it=pvItem(pv,+hit.dataset.hitn);if(it)pvSelect(state,it,{scrollList:true})});
  const tip=box.querySelector('.pvTip');
  body.addEventListener('pointermove',e=>{const hit=pv.mode==='view'&&e.target.closest('[data-hitn]'),it=hit&&pvItem(pv,+hit.dataset.hitn);
    if(!it){tip.hidden=true;return}
    tip.innerHTML=`<span class="pvTipDot" style="background:${it.hue[1]}"></span><b>${esc(it.t.title)}</b><small>${esc(citeWhere(it.c))}</small>`;tip.hidden=false;
    const r=box.getBoundingClientRect(),w=tip.offsetWidth;tip.style.left=Math.min(e.clientX-r.left+14,r.width-w-12)+'px';tip.style.top=(e.clientY-r.top+18)+'px'});
  body.addEventListener('pointerleave',()=>{tip.hidden=true});
  // khung tô vẽ lại (đổi cỡ khung, đổi trang) thì tô lại màu theo việc
  body.addEventListener('fvhits',()=>pvPaint(state));

  state.box.addEventListener('click',e=>{if(pv.popOpen&&!e.target.closest('.pvFilter')&&e.target.isConnected){pv.popOpen=false;pvPanel(state)}});
  bindPickSelection(state);
  if(o.mode==='add')pvSetMode(state,'add');else pvRender(state,{scroll:!!pv.cur});
}
const pvItem=(pv,n)=>pv.groups.flatMap(g=>g.items).find(e=>e.n===n);

/* vẽ lại cả Trình Preview: tệp (tô các đoạn trích đang hiện) và bảng bên phải */
function pvRender(state,opt={}){
  const pv=state.pv;if(!pv)return;
  pv.groups=pvEntries(pv);
  pv.filter.forEach(k=>{if(!pv.groups.some(g=>pvKey(g.t)===k))pv.filter.delete(k)});
  if(pv.cur&&!pv.groups.some(g=>g.items.some(e=>e.c===pv.cur)))pv.cur=null;
  if(opt.file!==false)pvDrawFile(state);
  pvPanel(state,opt);pvLayout(state);
}
/* dựng tệp đang xem, tô đoạn trích đang hiện của tệp này */
function pvDrawFile(state){
  const pv=state.pv,body=state.box.querySelector('.fvBody');
  const shown=pv.mode==='add'?pv.groups:pvShown(pv);
  const hits=shown.flatMap(g=>g.items).filter(e=>e.c.file===pv.file.id).map(e=>({...e.c,n:e.n,orig:e.c}));
  showFile(state,pv.file,{hits,cur:hits.find(h=>h.orig===pv.cur)||null,total:hits.length,tr:pv.mode==='view'});
  body.classList.toggle('fvPicking',pv.mode==='add'&&!!mockOf(pv.file)&&!fileLost(pv.file));
  body.classList.toggle('fvViewing',pv.mode==='view');body.classList.toggle('pvHasCur',!!pv.cur);
  state.box.querySelector('.pvTip').hidden=true;
  pvFileTabs(state);pvPaint(state);
}
/* tô màu từng khung theo việc của nó */
function pvPaint(state){
  const pv=state.pv;if(!pv)return;
  state.box.querySelectorAll('.fvBody [data-hitn]').forEach(el=>{const it=pvItem(pv,+el.dataset.hitn);if(!it)return;
    el.style.setProperty('--hitFill',it.hue[0]);el.style.setProperty('--hitLine',it.hue[1]);el.style.setProperty('--hitCurLine',it.hue[1])});
}
/* dải chọn tệp khi nguồn có nhiều tệp */
function pvFileTabs(state){
  const pv=state.pv,stage=state.box.querySelector('.fvStage');stage.querySelector('.pvFiles')?.remove();
  if(pv.files.length<2)return;
  const count=f=>pv.groups.reduce((s,g)=>s+g.items.filter(e=>e.c.file===f.id).length,0);
  stage.insertAdjacentHTML('afterbegin',`<div class="pvFiles" role="tablist" aria-label="Tệp của nguồn">${pv.files.map(f=>`<button type="button" role="tab" class="pvFile" data-pvfile="${esc(f.id)}" aria-selected="${f.id===pv.file.id}"><span class="pvFileExt">${esc(fileExtLabel(f.name))}</span><span class="pvFileName">${esc(f.name)}</span>${count(f)?`<b>${count(f)}</b>`:''}</button>`).join('')}</div>`);
  stage.querySelectorAll('[data-pvfile]').forEach(b=>b.onclick=()=>{pv.file=fileById(b.dataset.pvfile);pv.cur=null;pv.picked=null;pvRender(state)});
}
/* mở / đóng bảng, số trên nút */
function pvLayout(state){
  const pv=state.pv,box=state.box,total=pv.groups.reduce((s,g)=>s+g.items.length,0);
  box.classList.toggle('pvOpen',pv.panel);
  const t=box.querySelector('[data-pvtoggle]');t.setAttribute('aria-pressed',pv.panel);t.querySelector('.pvToggleNum').textContent=total||'';
}

/* chọn một đoạn trích: đổi tệp nếu cần, vẽ lại, cuộn tới */
function pvSelect(state,it,opt={}){
  const pv=state.pv;pv.cur=it.c;pv.editing=false;pv.msg='';
  if(it.c.file!==pv.file.id)pv.file=fileById(it.c.file);
  pvRender(state,{scroll:true,scrollList:opt.scrollList});
}
/* đoạn trích trước / sau trong danh sách đang hiện */
function pvStep(state,dir){
  const pv=state.pv,list=pvShown(pv).flatMap(g=>g.items);if(!list.length)return;
  const i=list.findIndex(e=>e.c===pv.cur),next=list[i<0?(dir>0?0:list.length-1):Math.max(0,Math.min(list.length-1,i+dir))];
  pvSelect(state,next,{scrollList:true});
}
/* lưu thay đổi đoạn trích: việc nháp thì báo form, việc thật thì lưu và vẽ lại trang */
function pvPersist(pv,t){if(pv.draft===t)pv.onDraft?.();else{save();render()}}

/* bảng bên phải: danh sách (chế độ Xem) hoặc khung thêm (chế độ Thêm) */
function pvPanel(state,opt={}){
  const pv=state.pv,panel=state.box.querySelector('.fvPanel');
  if(pv.mode==='add')return pvCompose(state);
  const shown=pvShown(pv),all=pv.groups.flatMap(g=>g.items),list=shown.flatMap(g=>g.items),pos=list.findIndex(e=>e.c===pv.cur);
  const team=pvTeamOf(pv),canAdd=pvCanAdd(pv),lost=fileLost(pv.file);
  const sub=all.length?`${all.length} đoạn trích · ${pv.groups.length} công việc${team?' · '+esc(isPersonal(team)?'Cá nhân':'Nhóm '+teamLabel(team)):''}`:'Chưa có đoạn trích nào';
  // nút Lọc theo công việc: bấm mở danh sách việc để tích chọn (chọn nhiều); không tích việc nào là xem tất cả
  const nSel=pv.filter.size;
  const filterBtn=pv.groups.length>1?`<div class="pvFilter"><button type="button" class="pvFilterBtn${nSel?' isOn':''}" data-pvpop aria-expanded="${pv.popOpen}" aria-haspopup="true">${PV_SVG.filter}<span>${nSel?`${nSel} việc`:'Lọc theo việc'}</span>${PV_SVG.down}</button>
    ${pv.popOpen?`<div class="pvPop" role="group" aria-label="Chọn công việc"><div class="pvPopHead"><b>Công việc</b><button type="button" class="pvLink" data-pvall${nSel?'':' disabled'}>Bỏ chọn</button></div>
     <ul class="pvPopList">${pv.groups.map(g=>`<li><label class="pvCheck"><input type="checkbox" value="${esc(pvKey(g.t))}"${pv.filter.has(pvKey(g.t))?' checked':''}><span class="pvCheckText">${esc(g.t.title)}</span><span class="pvCheckNum">${g.items.length}</span></label></li>`).join('')}</ul>
     <p class="pvPopNote">${nSel?`Đang xem ${nSel}/${pv.groups.length} việc`:'Không tích việc nào: xem tất cả'}</p></div>`:''}</div>`:'';
  const item=e=>{const isCur=e.c===pv.cur,editable=pvEditable(pv,e.t);
    const where=esc(citeWhere(e.c))+(pv.files.length>1?` · <span class="pvItemFile">${esc(e.file.name)}</span>`:'');
    return `<li class="pvItem${isCur?' isCur':''}" style="--hue:${e.hue[1]};--hueFill:${e.hue[0]}">
     <button type="button" class="pvItemBtn" data-pvn="${e.n}" aria-current="${isCur}"><span class="pvWhere">${where}</span><span class="pvText">${esc(e.c.text)}</span></button>
     ${isCur?(pv.editing?`<div class="pvEditBox"><textarea class="pvArea" rows="4" aria-label="Sửa nội dung đoạn trích">${esc(e.c.text)}</textarea><div class="pvRow"><button type="button" class="pvBtn" data-pvcancel>Hủy</button><button type="button" class="pvBtn pri" data-pvsave>Lưu</button></div></div>`
       :`<div class="pvItemBar">${e.c.by?`<span class="pvBy">Trích bởi ${esc(nm(e.c.by))}</span>`:e.t.ai?'<span class="pvBy">AI trích</span>':'<span></span>'}${editable?`<button type="button" class="pvLink" data-pvedit>${PV_SVG.edit}Sửa</button><button type="button" class="pvLink danger" data-pvdel>${PV_SVG.trash}Xóa</button>`:''}</div>`):''}</li>`};
  const group=g=>`<section class="pvGroup" style="--hue:${g.hue[1]}"><header class="pvGHead"><span class="pvDot" style="background:${g.hue[1]}"></span>
     <div class="pvGMain">${pv.draft===g.t?`<span class="pvGTitle">${esc(g.t.title)}</span>`:`<a class="pvGTitle" href="#viec/${g.t.id}" data-pvgo>${esc(g.t.title)}</a>`}
     <span class="pvGMeta">${pv.draft===g.t?'<span class="pill s-soon">Đang soạn</span>':pill(g.t)}${g.t===pv.task&&pv.draft!==g.t?'<span class="pvHere">Việc đang mở</span>':''}</span></div>
     <span class="pvGCount">${g.items.length}</span></header><ol class="pvItems">${g.items.map(item).join('')}</ol></section>`;
  const empty=!all.length?`<div class="pvEmpty">${PV_SVG.quote}<p><b>Chưa có đoạn trích</b>${canAdd&&!lost?'Bấm <b>Thêm đoạn trích</b>, rồi bôi đen hoặc khoanh vùng ngay trên tệp.':'Các đoạn trích của công việc trong nhóm sẽ hiện ở đây.'}</p></div>`
    :!list.length?`<div class="pvEmpty"><p><b>Không có đoạn trích khớp</b>Thử từ khóa khác hoặc chọn Tất cả.</p></div>`:'';

  panel.innerHTML=`<div class="pvHead"><div class="pvTitleRow"><h2 id="pvTitle">Đoạn trích</h2><button type="button" class="pvIcon" data-pvclose aria-label="Ẩn bảng đoạn trích" title="Ẩn bảng">${PV_SVG.close}</button></div>
    <p class="pvSub">${sub}</p>
    ${all.length>2||filterBtn?`<div class="pvTools">${all.length>2?`<label class="pvSearch">${PV_SVG.search}<input type="search" placeholder="Tìm đoạn trích" value="${esc(pv.q)}" aria-label="Tìm đoạn trích"></label>`:''}${filterBtn}</div>`:''}</div>
   <div class="pvList">${empty}${shown.map(group).join('')}</div>
   <div class="pvFoot">${list.length?`<div class="pvNav"><button type="button" class="pvIcon" data-pvstep="-1" aria-label="Đoạn trích trước" title="Đoạn trích trước"${pos<=0&&pos!==-1?' disabled':''}>${PV_SVG.up}</button><span>${pos<0?`${list.length} đoạn`:`${pos+1} / ${list.length}`}</span><button type="button" class="pvIcon" data-pvstep="1" aria-label="Đoạn trích sau" title="Đoạn trích sau"${pos===list.length-1?' disabled':''}>${PV_SVG.down}</button></div>`:'<span></span>'}
    ${canAdd?`<button type="button" class="pvBtn pri" data-pvadd${lost?' disabled title="Mất tệp, không chọn được đoạn trích."':''}>${PV_SVG.plus}Thêm đoạn trích</button>`:''}</div>`;

  // sự kiện của bảng
  const $p=s=>panel.querySelector(s);
  $p('[data-pvclose]').onclick=()=>{pv.panel=false;pvPanelPref=false;try{localStorage.setItem(PV_PANEL_KEY,'0')}catch(e){};pvLayout(state);state.box.querySelector('[data-pvtoggle]').focus()};
  const search=$p('.pvSearch input');if(search){search.oninput=()=>{pv.q=search.value;pvRender(state,{keepSearch:true});const s=panel.querySelector('.pvSearch input');s.focus();s.setSelectionRange(s.value.length,s.value.length)}}
  $p('[data-pvpop]')?.addEventListener('click',()=>{pv.popOpen=!pv.popOpen;pvPanel(state);if(pv.popOpen)panel.querySelector('.pvPop input')?.focus()});
  panel.querySelectorAll('.pvPop input').forEach(cb=>cb.onchange=()=>{cb.checked?pv.filter.add(cb.value):pv.filter.delete(cb.value);pvRender(state);panel.querySelector(`.pvPop input[value="${CSS.escape(cb.value)}"]`)?.focus()});
  $p('[data-pvall]')?.addEventListener('click',()=>{pv.filter.clear();pvRender(state);panel.querySelector('.pvPop input')?.focus()});
  // Esc hoặc bấm ra ngoài: đóng danh sách việc (không đóng Trình Preview)
  $p('.pvFilter')?.addEventListener('keydown',e=>{if(e.key==='Escape'&&pv.popOpen){e.stopPropagation();pv.popOpen=false;pvPanel(state);panel.querySelector('[data-pvpop]').focus()}});
  panel.querySelectorAll('[data-pvn]').forEach(b=>b.onclick=()=>{const it=pvItem(pv,+b.dataset.pvn);if(it.c===pv.cur&&!pv.editing){pv.cur=null;return pvRender(state)}pvSelect(state,it)});
  panel.querySelectorAll('[data-pvstep]').forEach(b=>b.onclick=()=>pvStep(state,+b.dataset.pvstep));
  panel.querySelectorAll('[data-pvgo]').forEach(a=>a.onclick=()=>closeFilePreview());
  $p('[data-pvadd]')?.addEventListener('click',()=>pvSetMode(state,'add'));
  const curIt=all.find(e=>e.c===pv.cur);
  $p('[data-pvedit]')?.addEventListener('click',()=>{pv.editing=true;pvPanel(state);const a=panel.querySelector('.pvArea');a.focus();a.setSelectionRange(a.value.length,a.value.length)});
  $p('[data-pvcancel]')?.addEventListener('click',()=>{pv.editing=false;pvPanel(state)});
  $p('[data-pvsave]')?.addEventListener('click',()=>{const v=panel.querySelector('.pvArea').value.trim();if(!v)return panel.querySelector('.pvArea').focus();
    curIt.c.text=v;pv.editing=false;pvPersist(pv,curIt.t);toast('Đã lưu đoạn trích.');pvRender(state)});
  $p('[data-pvdel]')?.addEventListener('click',()=>{const t=curIt.t,c=curIt.c,i=t.cites.indexOf(c);if(i<0)return;
    t.cites.splice(i,1);pv.cur=null;pvPersist(pv,t);pvRender(state);
    undoToast('Đã xóa đoạn trích.',()=>{t.cites.splice(i,0,c);pvPersist(pv,t);if(fvOpen===state){pv.cur=c;pvRender(state,{scroll:true})}})});

  // cuộn danh sách tới đoạn đang chọn
  if(opt.scrollList||opt.scroll)requestAnimationFrame(()=>panel.querySelector('.pvItem.isCur')?.scrollIntoView({block:'nearest',behavior:'smooth'}));
}
/* báo ngắn có nút Hoàn tác, ngay trong Trình Preview (toast của trang nằm dưới lớp tối) */
function undoToast(text,undo){
  const box=fvOpen?.box;if(!box)return toast(text);
  box.querySelector('.pvSnack')?.remove();
  box.insertAdjacentHTML('beforeend',`<div class="pvSnack" role="status"><span>${esc(text)}</span><button type="button">Hoàn tác</button></div>`);
  const s=box.querySelector('.pvSnack'),timer=setTimeout(()=>s.remove(),6000);
  s.querySelector('button').onclick=()=>{clearTimeout(timer);s.remove();undo()};
}

/* chuyển chế độ: Xem (danh sách, bấm khung tô) · Thêm (chọn trên tệp, đưa vào một việc) */
function pvSetMode(state,mode){
  const pv=state.pv;pv.mode=mode;pv.picked=null;pv.msg='';pv.editing=false;
  if(mode==='add'){pv.panel=true;const x=pvTargets(pv),all=[...x.linked,...x.other];
    if(!all.includes(pv.target))pv.target=all.includes(pv.task)?pv.task:all[0]||null;
    if(pv.cur&&!mockOf(pv.file))pv.cur=null}
  getSelection()?.removeAllRanges();
  pvRender(state);
}
/* khung thêm đoạn trích */
function pvCompose(state){
  const pv=state.pv,panel=state.box.querySelector('.fvPanel'),mock=mockOf(pv.file),lost=fileLost(pv.file),x=pvTargets(pv),p=pv.picked;
  const opt=t=>`<option value="${t.id}"${t===pv.target?' selected':''}>${esc(t.title)}</option>`;
  const targetField=pv.draft?`<div class="pvFixed"><span class="pvDot" style="background:${PV_HUES[0][1]}"></span><span class="pvFixedName">${esc(pv.draft.title)}</span><span class="pill s-soon">Đang soạn</span></div>`
    :`<select class="pvSelect" data-pvtarget aria-label="Công việc nhận đoạn trích">${x.linked.length?`<optgroup label="Đang gắn nguồn này">${x.linked.map(opt).join('')}</optgroup>`:''}${x.other.length?`<optgroup label="Việc khác trong nhóm (sẽ gắn thêm nguồn này)">${x.other.map(opt).join('')}</optgroup>`:''}</select>`;
  const hint=lost?'Mất tệp, không chọn được đoạn trích mới.':mock?pickHintOf(mock):'Bản mẫu chưa đọc được nội dung tệp này, chưa chọn được đoạn trích.';
  panel.innerHTML=`<div class="pvHead"><div class="pvTitleRow"><button type="button" class="pvBack" data-pvback>${PV_SVG.back}<span>Đoạn trích</span></button></div>
    <h2 class="pvComposeTitle" id="pvTitle">Thêm đoạn trích</h2></div>
   <div class="pvList pvCompose">
    <div class="pvStep${p?' isDone':''}"><span class="pvStepNo">1</span><div><b>Chọn trên tệp</b><p>${hint}</p>${p?`<p class="pvPicked">${PV_SVG.pin}${esc(citeWhere(p))}</p>`:''}</div></div>
    <div class="pvStep${p?'':' isOff'}"><span class="pvStepNo">2</span><div><b>Kiểm tra nội dung</b><p>${p?(p.text?'Sửa lại nếu máy đọc sai.':'Không đọc được chữ trong vùng này, hãy gõ câu trích.'):'Chữ trong vùng chọn sẽ hiện ở đây.'}</p>
      <textarea class="pvArea" data-pvtext rows="5" aria-label="Nội dung đoạn trích" placeholder="${p?'Gõ câu trích ở vùng này':'Chưa chọn'}"${p?'':' disabled'}>${esc(p?.text||'')}</textarea></div></div>
    <div class="pvStep"><span class="pvStepNo">3</span><div><b>Cho công việc</b>${targetField}</div></div>
    ${pv.msg?`<p class="pvMsg${pv.msgErr?' isErr':''}" role="status">${pv.msg}</p>`:''}
   </div>
   <div class="pvFoot"><button type="button" class="pvBtn" data-pvback>Xong</button><button type="button" class="pvBtn pri" data-pvaddnow${p&&(p.text||'').trim()&&pv.target?'':' disabled'}>${PV_SVG.plus}Thêm đoạn trích</button></div>`;
  const area=panel.querySelector('[data-pvtext]'),addBtn=panel.querySelector('[data-pvaddnow]');
  area.oninput=()=>{addBtn.disabled=!pv.picked||!area.value.trim()||!pv.target};
  panel.querySelectorAll('[data-pvback]').forEach(b=>b.onclick=()=>pvSetMode(state,'view'));
  const sel=panel.querySelector('[data-pvtarget]');if(sel)sel.onchange=()=>{pv.target=db.tasks.find(t=>t.id===+sel.value)||null;addBtn.disabled=!pv.picked||!area.value.trim()||!pv.target};
  addBtn.onclick=()=>{const text=area.value.trim(),t=pv.target;if(!pv.picked||!text||!t)return;
    const c={...pv.picked,text,by:ui.me};delete c.err;(t.cites=t.cites||[]).push(c);
    // việc thật chưa gắn nguồn này: gắn thêm (việc thuộc tổ hợp chứa nguồn thì không cần)
    if(pv.draft!==t&&db.sources.includes(pv.owner)&&!t.grp&&!(t.srcs||[]).includes(pv.owner.id))(t.srcs=t.srcs||[]).push(pv.owner.id);
    pvPersist(pv,t);pv.picked=null;pv.msg=`Đã thêm vào <b>${esc(t.title)}</b>. Chọn tiếp nếu cần trích thêm.`;pv.msgErr=false;
    getSelection()?.removeAllRanges();pvRender(state)};
}
/* chỗ vừa chọn trên tệp (chế độ Thêm) */
function pvPicked(state,cite,err){
  const pv=state.pv;pv.picked=cite;pv.msg=err||'';pv.msgErr=!!err;pvCompose(state);
}

/* chọn trên tệp ở chế độ Thêm: bôi đen chữ (PDF, Word, ghi âm), kéo ô (Excel), kéo khung (ảnh) */
function bindPickSelection(state){
  const pv=state.pv,body=state.box.querySelector('.fvBody');
  const picking=()=>pv.mode==='add'&&!fileLost(pv.file)&&mockOf(pv.file);
  body.addEventListener('mouseup',()=>{const mock=picking();if(!mock||(!mock.pages&&!mock.lines))return;
    const sel=getSelection();if(!sel.rangeCount||!sel.toString().trim())return;
    const range=sel.getRangeAt(0),pageEls=[...body.querySelectorAll('.fvPage')];
    const parts=[...body.querySelectorAll('.fvP')].filter(para=>range.intersectsNode(para)).map(para=>{
      const r=document.createRange();r.selectNodeContents(para);
      if(para.contains(range.startContainer))r.setStart(range.startContainer,range.startOffset);
      if(para.contains(range.endContainer))r.setEnd(range.endContainer,range.endOffset);
      return {para,page:pageEls.indexOf(para.closest('.fvPage'))+1,text:r.toString().trim()}}).filter(x=>x.text);
    if(!parts.length)return;
    // ghi âm: lấy trọn các câu được bôi
    if(mock.lines)return pvPicked(state,{file:pv.file.id,start:hmsText(+parts[0].para.closest('.fvLine').dataset.from),end:hmsText(+parts.at(-1).para.closest('.fvLine').dataset.to),text:parts.map(x=>x.para.textContent.trim()).join('\n')});
    const page=parts[0].page,pageEnd=parts.at(-1).page;
    pvPicked(state,{file:pv.file.id,page,...(pageEnd!==page?{pageEnd}:{}),text:parts.map(x=>x.text).join('\n')})});

  // Excel: nhấn giữ ở một ô rồi kéo tới ô khác
  let anchor=null;
  const cellAt=td=>({r:td.parentElement.rowIndex,c:td.cellIndex-1});
  const paint=(a,b)=>{const r1=Math.min(a.r,b.r),r2=Math.max(a.r,b.r),c1=Math.min(a.c,b.c),c2=Math.max(a.c,b.c),texts=[];
    body.querySelectorAll('.fvSheet tbody td').forEach(td=>{const {r,c}=cellAt(td),inside=r>=r1&&r<=r2&&c>=c1&&c<=c2;td.classList.toggle('fvCellSel',inside);if(inside&&td.textContent.trim())texts.push(td.textContent.trim())});
    const sheet=body.querySelector('.fvTab[aria-selected="true"]')?.textContent,col=i=>String.fromCharCode(65+i);
    pvPicked(state,texts.length?{file:pv.file.id,sheet,range:`${col(c1)}${r1}:${col(c2)}${r2}`,text:texts.join(' · ')}:null,texts.length?'':'Vùng đang chọn không có chữ.')};
  body.addEventListener('mousedown',e=>{const td=e.target.closest('.fvSheet tbody td');if(!td||!picking())return;e.preventDefault();anchor=cellAt(td);paint(anchor,anchor)});
  body.addEventListener('mouseover',e=>{const td=e.target.closest('.fvSheet tbody td');if(picking()&&td&&anchor&&e.buttons===1)paint(anchor,cellAt(td))});
  body.addEventListener('click',e=>{if(pv.mode==='add'&&e.target.closest('.fvTab')){anchor=null;pvPicked(state,null)}});

  // ảnh: kéo khung; chữ trong khung lấy từ các dòng chữ có tâm nằm trong khung
  body.addEventListener('mousedown',e=>{const frame=e.target.closest('.fvShot,.fvChat');if(!frame||!picking())return;e.preventDefault();
    const rect=frame.getBoundingClientRect(),pt=ev=>[Math.min(100,Math.max(0,(ev.clientX-rect.left)/rect.width*100)),Math.min(100,Math.max(0,(ev.clientY-rect.top)/rect.height*100))];
    const [x0,y0]=pt(e);frame.querySelector('.isDraft')?.remove();
    frame.insertAdjacentHTML('beforeend','<div class="fvBox isDraft"></div>');const draft=frame.querySelector('.isDraft');let boxPct=null;
    const move=ev=>{const [x1,y1]=pt(ev),round=n=>Math.round(n*2)/2;boxPct=[round(Math.min(x0,x1)),round(Math.min(y0,y1)),round(Math.abs(x1-x0)),round(Math.abs(y1-y0))];
      Object.assign(draft.style,{left:boxPct[0]+'%',top:boxPct[1]+'%',width:boxPct[2]+'%',height:boxPct[3]+'%'})};
    const up=()=>{removeEventListener('mousemove',move);removeEventListener('mouseup',up);
      if(!boxPct||boxPct[2]<2||boxPct[3]<2){draft.remove();return pvPicked(state,null)}
      const r=draft.getBoundingClientRect(),texts=[...frame.querySelectorAll('.fvEl,.fvMsg')].filter(el=>{const q=el.getBoundingClientRect(),cx=q.left+q.width/2,cy=q.top+q.height/2;return cx>=r.left&&cx<=r.right&&cy>=r.top&&cy<=r.bottom})
        .map(el=>[...el.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim()).filter(Boolean);
      pvPicked(state,{file:pv.file.id,box:boxPct,text:texts.join(' ')})};
    addEventListener('mousemove',move);addEventListener('mouseup',up)});
}

/* biểu tượng nhỏ của Trình Preview */
const pvSvg=(d,s=16)=>`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const PV_SVG={
  list:pvSvg('<path d="M4 6h16M4 12h10M4 18h7"/><path d="M17 15l3 3-3 3" opacity="0"/>'),
  close:pvSvg('<path d="M6 6l12 12M18 6 6 18"/>'),
  search:pvSvg('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',15),
  up:pvSvg('<path d="m6 15 6-6 6 6"/>'),down:pvSvg('<path d="m6 9 6 6 6-6"/>'),
  plus:pvSvg('<path d="M12 5v14M5 12h14"/>'),back:pvSvg('<path d="m15 18-6-6 6-6"/>'),
  edit:pvSvg('<path d="M4 20h4L19 9l-4-4L4 16v4z"/>',14),trash:pvSvg('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',14),
  pin:pvSvg('<path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z"/><circle cx="12" cy="9" r="2.5"/>',14),
  filter:pvSvg('<path d="M4 5h16l-6 8v5l-4 2v-7z"/>',15),
  quote:pvSvg('<path d="M7 7h4v4c0 3-1.5 5-4 6M14 7h4v4c0 3-1.5 5-4 6"/>',28)};

/* ——— các lối vào cũ, nay cùng mở Trình Preview ——— */
/* bấm một đoạn trích (trang việc, trang nguồn): mở Trình Preview, chọn sẵn đoạn đó */
function openCite(t,no=1){const c=fileCites(t)[no-1];if(!c)return;openPreview({file:c.file,task:t,cite:c})}
/**
 * Mở Trình Preview ở chế độ Thêm đoạn trích cho việc t, trên tệp gốc của nguồn.
 * @param onAdd  có thì t là việc nháp của form: thêm xong gọi hàm này, không lưu
 * @param opts   {mode:'view', select: đoạn trích chọn sẵn, file: tệp mở sẵn}
 */
function openCitePicker(t,source,onAdd,opts={}){
  const file=(opts.file&&source.files?.find(f=>f.id===opts.file))||source.files?.[0];if(!file)return;
  openPreview({file,task:t,draft:onAdd?t:null,onDraft:onAdd,cite:opts.select,mode:opts.mode==='view'||fileLost(file)?'view':'add'});
}

// bấm các nút của module này
onClick('cite',(d,el,e)=>{openCite(db.tasks.find(x=>x.id===+d.cite),+d.citeno||1);return;});
onClick('addcite',(d,el,e)=>{openCitePicker(db.tasks.find(x=>x.id===+d.addcite),srcOf(d.citesrc));return;});
