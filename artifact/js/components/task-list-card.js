/* Khung Danh sách công việc (Phân công, Việc của tôi, trang nguồn, trang tổ hợp): tìm, sắp xếp, lọc, rồi to-do chia nhóm theo trạng thái */

/**
 * @param o  {tasks: các việc xem được · search: (việc) => các chữ để tìm · placeholder: chữ trong ô tìm · actions: HTML nút bên phải tiêu đề
 *            · title: tiêu đề (mặc định Danh sách công việc) · extra: (việc) => HTML thêm dưới dòng việc (đoạn trích ở trang nguồn)}
 * @returns  HTML khung
 */
function taskListCard({tasks,search,placeholder,actions,title='Danh sách công việc',extra}){
  const groupIndex=t=>todoGroups.findIndex(g=>g[0]===todoGroupKey(t));
  const rows=listRows(tasks,search).sort((a,b)=>groupIndex(a)-groupIndex(b)||compareTasks(a,b));
  return listCard({title,refresh:'danh sách công việc',actions,
    tools:tableTools(placeholder,'Tìm công việc'),
    body:`<div class="todoGroups">${renderTodoGroups(rows,{extra})}</div>`});
}
/* các chữ để tìm của một việc: tên, nội dung, người tạo, người theo dõi, người thực hiện, nguồn, tổ hợp (thêm nhóm nếu cần) */
const taskSearchText=(t,withTeam=false)=>[t.title,richPlain(taskContent(t)),...(withTeam?[teamOf(t.team)?.name||'']:[]),creatorOf(t),nm(t.fol),nmList(t.doers),...taskSrcs(t).map(x=>x.title),grpOf(t.grp)?.title||''];
