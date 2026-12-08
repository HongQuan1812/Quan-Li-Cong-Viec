/* Trạng thái công việc: danh sách, nhãn, màu, cách tính trạng thái của một việc */

/* trạng thái: mã · tên · màu (biến màu trạng thái của cổng) */
const STS=[['proposed','Chờ duyệt','var(--gray-dot)'],['signup','Đang mở đăng kí','var(--s-reg-fg)'],['assigned','Đã giao','var(--s-xet-fg)'],['doing','Đang làm','var(--s-bsg-fg)'],['soon','Sắp tới hạn','var(--s-bs-fg)'],['late','Quá hạn','var(--s-tc-fg)'],['ontime','Hoàn thành đúng hạn','var(--s-duyet-fg)'],['overdone','Hoàn thành trễ hạn','var(--s-nop-fg)']];
const LBL=Object.fromEntries(STS.map(([k,l])=>[k,l]));
const ORD=Object.fromEntries(STS.map(([k],i)=>[k,i]));
const allAcc=t=>t.folOk&&t.doers.length&&t.doers.every(u=>t.acc&&t.acc[u]);
const allFin=t=>t.doers.length&&t.doers.every(u=>t.fin&&t.fin[u]);
const stOf=t=>{
  if(t.status==='proposed'||t.status==='signup')return t.status;
  if(t.status==='done')return t.due&&t.doneAt>t.due?'overdone':'ontime';
  if(t.due&&msLeft(t.due)<0)return 'late';
  if(t.due&&msLeft(t.due)<=SOON_DAYS*864e5)return 'soon';
  return t.status;};
/* trạng thái hiện ở thống kê, bộ lọc: Chờ duyệt chỉ hiện cho vai trò có quyền Duyệt hoặc Xem mọi việc (Việc của tôi: ở bất kì nhóm nào) */
const visibleStatuses=()=>STS.filter(([k])=>k!=='proposed'||(ui.scope==='mine'?myTeams().some(x=>canApprove(x.id)||seeAll(x.id)):canApprove()||seeAll()));
/* Mốc công việc gắn nguồn / tổ hợp và màu trạng thái dùng chung. */
const statusColor=key=>STS.find(x=>x[0]===key)[2];
