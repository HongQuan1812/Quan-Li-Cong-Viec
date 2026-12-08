/* Lịch sử của nguồn / tổ hợp: thêm mốc các việc gắn vào */

function appendLinkedTaskHistory(history,tasks){
  tasks.forEach(t=>{if(t.createdAt)history.push([`Gắn vào việc <a href="#viec/${t.id}">#${t.id} ${esc(t.title)}</a>`,creatorOf(t)||'—',t.createdAt,statusColor(stOf(t))])});
}
