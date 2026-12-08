/* Việc cho thành viên tự đăng kí: đăng kí, hạn đăng kí, đầu việc, chốt người tự động */

/* ca đang mở đăng kí; các lượt đăng kí [{user, at}], sớm nhất trước */
const isSignup=t=>t.status==='signup';
const regsOf=t=>[...(t.regs||[])].sort((a,b)=>a.at.localeCompare(b.at));
const isRegistered=(t,u=ui.me)=>(t.regs||[]).some(r=>r.user===u);
/* đã đọc: bấm Đã đọc hoặc đã đăng kí (đăng kí là đã đọc); [{user, at}] sớm nhất trước */
const hasRead=(t,u=ui.me)=>isRegistered(t,u)||(t.reads||[]).some(r=>r.user===u);
/* người đã đọc mà không đăng kí */
const readOnly=t=>[...(t.reads||[])].filter(r=>!isRegistered(t,r.user)).sort((a,b)=>a.at.localeCompare(b.at));
/* thành viên nhóm chưa đọc (trừ người mở đăng kí) */
const unreadOf=t=>(teamOf(t.team)?.members||[]).map(m=>m.user).filter(u=>u!==t.by&&!hasRead(t,u));
/* còn đăng kí / hủy đăng kí được: ca đang mở, chưa tới hạn đăng kí, mình ở nhóm */
const canRegister=t=>isSignup(t)&&isMember(t.team)&&(!t.closeAt||msLeft(t.closeAt)>0);
/* việc chưa giao cho ai (Chờ duyệt, Đang mở đăng kí): không tính vào số việc của người */
const unassigned=t=>t.status==='proposed'||t.status==='signup';
/* việc đang mở đăng kí của nhóm mà mình xem được, đã hết hạn đăng kí (còn hạn thì chưa chốt, để thành viên còn đăng kí), sớm nhất trước: nút Chốt người đếm và xếp các việc này, kiểu xem nào cũng như nhau */
const closedSignups=()=>teamTasks().filter(t=>t.start&&canSee(t)&&isSignup(t)&&!canRegisterUntil(t)).sort((a,b)=>a.start.localeCompare(b.start));
/* việc còn trong hạn đăng kí */
const canRegisterUntil=t=>!!t.closeAt&&msLeft(t.closeAt)>0;
/* các đầu việc (tên chuỗi ca) của nhóm */
const seriesNames=()=>[...new Set(teamTasks().filter(t=>t.series).map(t=>t.series))].sort((a,b)=>a.localeCompare(b,'vi'));
/* số buổi đã được xếp của một người trong tháng, theo đầu việc */
const shiftsIn=(u,series,ym)=>teamTasks().filter(t=>t.series===series&&!unassigned(t)&&t.start?.slice(0,7)===ym&&(t.doers||[]).includes(u)).length;
/**
 * Xếp lịch tự động cho các việc đã hết hạn đăng kí của nhóm (không theo khoảng đang xem); việc còn hạn đăng kí chưa xếp.
 * Ưu tiên: ít buổi (của đầu việc đó, trong tháng của ca) trước; bằng nhau thì đăng kí trước. Xếp lần lượt từ ca sớm nhất, xếp xong một ca thì cộng buổi cho người đó.
 * @returns  [{t, picked:[{user, why}], left:[{user, why}]}]
 */
function planShifts(){
  const slots=closedSignups();
  const counts={};const count=(u,t)=>{const k=u+'|'+t.series+'|'+t.start.slice(0,7);if(counts[k]==null)counts[k]=shiftsIn(u,t.series,t.start.slice(0,7));return k};
  return slots.map(t=>{
    const ranked=regsOf(t).map(r=>({...r,n:counts[count(r.user,t)]})).sort((a,b)=>a.n-b.n||a.at.localeCompare(b.at));
    const picked=ranked.slice(0,t.need||1),left=ranked.slice(t.need||1);
    picked.forEach(r=>counts[count(r.user,t)]++);
    const why=r=>`${r.n} buổi trong tháng · đăng kí ${fmt(r.at)}`;
    return{t,picked:picked.map(r=>({user:r.user,why:why(r)})),left:left.map(r=>({user:r.user,why:why(r)}))}});
}
/* đăng kí / hủy đăng kí một ca */
function toggleRegister(id,on){
  const t=db.tasks.find(x=>x.id===id);if(!t||!canRegister(t))return;
  // hủy đăng kí: vẫn tính là đã đọc
  change(()=>{t.regs=(t.regs||[]).filter(r=>r.user!==ui.me);if(on)t.regs.push({user:ui.me,at:now()});else addRead(t)},on?'Đã đăng kí việc':'Đã hủy đăng kí','t'+id);
}
/* ghi mình đã đọc (nếu chưa ghi) */
const addRead=t=>{if(!(t.reads||[]).some(r=>r.user===ui.me))t.reads=[...(t.reads||[]),{user:ui.me,at:now()}]};
/* bấm Đã đọc: báo đã biết việc, chưa đăng kí; còn hạn thì vẫn đăng kí được */
function markRead(id){
  const t=db.tasks.find(x=>x.id===id);if(!t||!canRegister(t)||hasRead(t))return;
  change(()=>addRead(t),'Đã ghi nhận bạn đã đọc','t'+id);
}
