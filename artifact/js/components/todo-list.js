/* Danh sách việc dạng to-do, chia nhóm theo trạng thái */

// xong phần mình, đã đăng kí, đã đọc: nhóm riêng từng người, không phải trạng thái của việc
// xong phần mình: mình là người làm, đã báo xong, việc chưa hoàn thành
// đã đăng kí: việc đang mở đăng kí, mình đã đăng kí · đã đọc: mình đã bấm Đã đọc, chưa đăng kí
const signupGroupKey=t=>isRegistered(t)?'registered':hasRead(t)?'read':'signup';
const todoGroupKey=t=>pendingRegive(t)&&canApprove(t.team)?'regive':t.status==='done'?'done':t.status==='proposed'?'pending':t.status==='signup'?signupGroupKey(t):isDoer(t)&&t.fin?.[ui.me]?'mine':stOf(t)==='late'?'late':'active';
// [khóa, tên, màu chấm, phần] — màu lấy theo trạng thái tương ứng; Đã đăng kí, Đã đọc nhạt dần từ màu Đang mở đăng kí
// phần 'main': theo trạng thái của việc · 'own': tình trạng riêng của tài khoản (cần giao lại: có người rời nhóm, mình phải giao lại)
const todoGroups=[['active','Cần thực hiện','var(--accent)','main'],['late','Quá hạn','var(--s-tc-fg)','main'],['signup','Đang mở đăng kí','var(--s-reg-fg)','main'],['pending','Chờ duyệt','var(--gray-dot)','main'],['done','Hoàn thành','var(--s-duyet-fg)','main'],
  ['regive','Cần giao lại','var(--s-bs-fg)','own'],['registered','Đã đăng kí','color-mix(in srgb,var(--s-reg-fg) 60%,var(--surface))','own'],['read','Đã đọc','color-mix(in srgb,var(--s-reg-fg) 32%,var(--surface))','own'],['mine','Xong phần mình','var(--s-bsg-fg)','own']];
const TODO_PARTS=[['main','Trạng thái việc'],['own','Riêng bạn']];
// mở trang: mọi nhóm đều đóng, bấm tên nhóm để mở
const todoOpen={regive:false,active:false,late:false,signup:false,registered:false,read:false,pending:false,mine:false,done:false};
// danh sách ngắn ở trang nguồn, tổ hợp: nhóm mở sẵn, chỉ nhớ nhóm bị đóng
const todoClosedCompact={};
// Lưu trạng thái thu gọn trong phiên khi tìm kiếm, lọc hoặc sắp xếp vẽ lại trang.
// bấm nhanh vào ô đánh dấu không bôi chữ của dòng
document.addEventListener('mousedown',e=>{if(e.target.closest('.todoCheck'))e.preventDefault()});
document.addEventListener('click',e=>{const summary=e.target.closest('summary[data-todogroup]');if(!summary)return;const key=summary.dataset.todogroup,opening=!summary.parentElement.open;if(summary.dataset.compact)todoClosedCompact[key]=!opening;else todoOpen[key]=opening},true);
// Phân phối trực tiếp từng nấc wheel: nhóm trước, phần dư chuyển ngay sang trang.
// Xử lý từ nấc đầu để trình duyệt không giữ chuỗi cuộn ở nhóm khi đã tới mép.
function handoffTodoWheel(e){
  if(e.ctrlKey||e.shiftKey||!e.deltaY||Math.abs(e.deltaX)>Math.abs(e.deltaY)||!e.cancelable)return;
  const list=e.target.closest?.('.todoList');if(!list)return;
  const delta=e.deltaY*(e.deltaMode===1?16:e.deltaMode===2?innerHeight:1);
  const page=document.scrollingElement;
  const available=(el,d)=>d>0?Math.max(0,el.scrollHeight-el.clientHeight-el.scrollTop):Math.max(0,el.scrollTop);
  const groupAmount=Math.sign(delta)*Math.min(Math.abs(delta),available(list,delta));
  const rest=delta-groupAmount;
  const pageAmount=Math.sign(rest)*Math.min(Math.abs(rest),available(page,rest));
  // Khi cả nhóm và trang đều hết đường cuộn, để trình duyệt chuyển sang vùng cha.
  if(!groupAmount&&!pageAmount)return;
  e.preventDefault();
  if(groupAmount)list.scrollTop+=groupAmount;
  if(pageAmount)page.scrollTop+=pageAmount;
}
document.addEventListener('wheel',handoffTodoWheel,{passive:false});
// Đang cuộn trong nhóm thì tên nhóm đổ bóng, để thẻ việc trắng không lẫn vào phần tên nhóm trắng.
document.addEventListener('scroll',e=>{const list=e.target.closest?.('.todoList');if(list)list.parentElement.classList.toggle('isScrolled',list.scrollTop>0)},true);
function todoRow(t,extra){
  const more=extra?extra(t):'';
  const completed=t.status==='done',origin=taskOrigin(t),doers=t.status==='signup'?`${(t.regs||[]).length}/${t.need||1} người đã đăng kí`:(t.doers||[]).length?nmList(t.doers):'Chưa phân công';
  const due=t.start?calWhen(t):t.due?fmt(t.due):'Chưa có hạn', follower=t.fol?nm(t.fol):'Chưa có',creator=creatorOf(t)||'Chưa có';
  const sourceIcon=origin?(origin.kind==='grp'?`<span class="originIcon isGrp" aria-hidden="true">${icon('folder')}</span>`:`<span class="originIcon ${SRC_TYPE_CLS[origin.type]||''}" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${SRC_TYPE_ICON[origin.type]||SRC_TYPE_ICON['Văn bản']}</svg></span>`):'';
  const tick=todoTick(t),ticking=tickOpOf(t.id);
  const tickBox=tick.act?`<button type="button" class="todoCheck is-${tick.kind}" data-tick="${t.id}" title="${ticking?'Bấm để hoàn tác':tick.tip}" aria-pressed="${!!ticking}" aria-label="${tick.tip}: ${esc(t.title)}">${TICK_SVG}</button>`:`<a class="todoCheck is-${tick.kind}" href="#viec/${t.id}" title="${tick.tip}" aria-label="${tick.tip}: ${esc(t.title)}" tabindex="-1">${tick.kind==='checked'||tick.mineDone||tick.ticked?TICK_SVG:tick.kind==='go'?DASH_SVG:''}</a>`;
  return `<div class="todoItem${more?' hasExtra':''}${completed?' completed':''}${isPendingDel('Task',t.id)?' isPendingDel':''}${ticking?' isTicking':''}${ticking||tick.mineDone?' isStruck':''}" data-task="${t.id}">${tickBox}<a class="todoLink" href="#viec/${t.id}" aria-label="Mở chi tiết: ${esc(t.title)}">
    <span class="todoMain"><span class="todoTitleRow"><span class="todoTitle"><span class="todoTitleText">${hl(t.title)}</span></span>${ui.view==='cuatoi'?`<span class="chip todoTeam">${isPersonal(t.team)?'Cá nhân':'Nhóm '+hl(teamOf(t.team)?.name||'')}</span>`:''}${wgShown(t)?`<span class="todoWg" title="${mineWgView()?'Nhóm công việc của riêng bạn':'Nhóm công việc'}">${hl(wgShown(t).name)}</span>`:''}</span>
      <span class="todoMeta">${pill(t)}<span class="todoDue ${t.start?'isWhen':''} ${stOf(t)==='late'?'isLate':''}">${due}</span></span>
      <span class="todoPeople"><span><b>Tạo:</b> ${t.ai?`<span class="ai">${hl(creator)}</span>`:hl(creator)}${t.createdAt?` · ${fmt(t.createdAt)}`:''}</span><span><b>Theo dõi:</b> ${hl(follower)}</span><span><b>Thực hiện:</b> ${hl(doers)}</span></span>
      ${origin?`<span class="todoOrigin">${sourceIcon}<span class="todoOriginText">${hl(origin.title)} <span class="todoOriginType">· ${esc(origin.kind==='grp'?'Tổ hợp':origin.type)}</span></span></span>`:`<span class="todoOrigin">Không có nguồn</span>`}
    </span><span class="todoGo" aria-hidden="true">Chi tiết ›</span></a>${more?`<div class="todoExtra">${more}</div>`:''}</div>`;
}
/**
 * Ô đánh dấu ở đầu dòng việc: bước tiếp theo của mình có làm bằng một cú bấm được không.
 * @param t  công việc
 * @returns  {kind, tip, act}: kind là kiểu ô (finish, done, both, mine: mình đã xong phần mình hoặc đã đăng kí, half: người theo dõi chờ người làm, go, checked),
 *           mineDone: mình là người làm và đã xong phần mình (gạch tên), ticked: có dấu tích mà không gạch tên (đã đăng kí), act là thao tác khi bấm (finish báo xong phần mình, done xác nhận hoàn thành, both cả hai), không có thì bấm là mở trang việc
 */
function todoTick(t){
  // xong rồi
  if(t.status==='done')return{kind:'checked',tip:'Đã hoàn thành'};

  // đang mở đăng kí: mình đã đăng kí thì ô có dấu tích (như xong phần mình, không gạch tên); đã đọc thì nhắc còn đăng kí được
  if(t.status==='signup'&&isRegistered(t))return{kind:'mine',tip:'Bạn đã đăng kí · vào trang để xem',ticked:true};
  if(t.status==='signup'&&hasRead(t))return{kind:'go',tip:'Bạn đã đọc · vào trang để đăng kí'};

  // chờ duyệt, đang mở đăng kí, chưa đủ người tiếp nhận: phải vào trang
  if(t.status!=='doing')return{kind:'go',tip:t.status==='proposed'?(canApprove(t.team)?'Vào trang để duyệt':'Chờ duyệt, chỉ xem'):t.status==='signup'?'Vào trang để đăng kí':'Vào trang để tiếp nhận'};

  // đang làm: tùy mình là người làm hay người theo dõi
  const finished=u=>!!(t.fin&&t.fin[u]),left=t.doers.filter(u=>!finished(u)).length,isFol=t.fol===ui.me;
  if(isDoer(t)&&!finished(ui.me))return isFol&&left===1?{kind:'both',tip:'Đánh dấu hoàn thành',act:'both'}:{kind:'finish',tip:'Báo xong phần của bạn',act:'finish'};
  if(isFol&&!left)return{kind:'done',tip:'Mọi người đã xong, xác nhận hoàn thành',act:'done'};
  if(isDoer(t)||isFol)return{kind:isDoer(t)?'mine':'half',tip:(isDoer(t)?'Bạn đã xong phần mình · c':'C')+`òn ${left}/${t.doers.length} người chưa xong`,mineDone:isDoer(t)};
  return{kind:'go',tip:'Mở chi tiết'};
}
/** Thao tác tích ô đang chờ 10 giây của một việc (không có: undefined). */
const tickOpOf=id=>pendingOps.find(op=>op.tick===id);
/**
 * Bấm ô đánh dấu ở danh sách việc: tích ô, gạch tên và chờ 10 giây như mọi thao tác.
 * Hết giờ thì dòng thu lại rồi chuyển sang nhóm Hoàn thành (việc xong hẳn) hoặc Xong phần mình (còn người khác chưa xong); bấm lại ô hoặc Hoàn tác thì bỏ tích. Không vẽ lại cả trang để hiệu ứng chạy mượt.
 * @param id  mã công việc
 */
function tickTodo(id){
  // đang chờ: bấm lại ô = hoàn tác
  const pending=tickOpOf(id);if(pending){undoOp(pending.id);return}

  // chỉ làm thao tác todoTick cho phép
  const t=db.tasks.find(x=>x.id===id),act=t&&canSee(t)&&todoTick(t).act;if(!act)return;
  const time=now(),msg={finish:'Đã báo xong phần việc của bạn',done:'Đã xác nhận hoàn thành công việc',both:'Đã đánh dấu hoàn thành công việc'}[act];
  const rowOf=()=>document.querySelector(`.todoItem[data-task="${id}"]`);
  const setTicked=on=>{const row=rowOf();if(!row)return;row.classList.toggle('isTicking',on);row.classList.toggle('isStruck',on);
    const box=row.querySelector('.todoCheck');box?.setAttribute('aria-pressed',on);box?.setAttribute('title',on?'Bấm để hoàn tác':todoTick(t).tip)};

  // hẹn thao tác, tích ô ngay trên dòng đang thấy
  const before=pendingOps.length;
  change(()=>{
    if(act!=='done'){t.fin=t.fin||{};t.fin[ui.me]=time}
    if(act!=='finish'){t.status='done';t.doneAt=time}
  },msg,'t'+t.id,{tick:id,onUndo:()=>setTicked(false),leaveEl:rowOf});
  if(pendingOps.length>before)setTicked(true);
}
/**
 * Các nhóm to-do theo trạng thái.
 * @param rows  các việc đã sắp xếp
 * @param o     {compact: danh sách ngắn (trang nguồn, tổ hợp): chỉ hiện nhóm có việc, mở sẵn · extra: (việc) => HTML thêm dưới dòng việc}
 * @returns     HTML
 */
function renderTodoGroups(rows,{compact=false,extra}={}){
  // hai phần: trạng thái của việc, tình trạng riêng của tài khoản, mỗi phần một khung có tiêu đề ở trên; danh sách ngắn (trang nguồn, tổ hợp) chung một khung, không tiêu đề
  return TODO_PARTS.map(([part,title])=>{const html=todoGroups.filter(g=>g[3]===part).map(g=>todoGroupHtml(g,rows,compact,extra)).join('');return html&&!compact?`<section class="todoPart"><h2 class="todoPartTitle">${title}</h2><div class="todoBox">${html}</div></section>`:html}).join('');
}
/* một nhóm to-do (details): tên, số việc, các dòng việc; danh sách ngắn mà nhóm trống thì '' */
function todoGroupHtml([key,label,color],rows,compact,extra){
  {const items=rows.filter(t=>todoGroupKey(t)===key);if(compact&&!items.length)return '';
    const open=compact?!todoClosedCompact[key]:todoOpen[key];
    return `<details class="todoGroup${items.length?'':' isEmpty'}" ${open?'open':''}><summary class="todoGroupHead" data-todogroup="${key}"${compact?' data-compact="1"':''}><svg class="todoChevron" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg><span class="todoDot" style="background:${color}" aria-hidden="true"></span><h3>${label}</h3><span class="todoCount">${items.length}</span></summary><div class="todoList" role="region" aria-label="Danh sách ${label}" tabindex="0">${items.length?items.map(t=>todoRow(t,extra)).join(''):'<div class="todoGroupEmpty">Không có công việc trong nhóm này.</div>'}</div></details>`;}
}
// bấm các nút của module này
onClick('tick',(d,el,e)=>{tickTodo(+d.tick);return;});
