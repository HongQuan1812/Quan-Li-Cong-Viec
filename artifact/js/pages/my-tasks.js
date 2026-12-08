/* Trang Việc của tôi: việc mình thực hiện, theo dõi, chờ mình duyệt, gom từ mọi nhóm */

function myTasks(){
  const tasks=db.tasks.filter(isMine);
  return `${pageHead('Việc của tôi',`Việc bạn thực hiện, theo dõi hoặc chờ bạn duyệt, ở cả ${realTeams().length} nhóm của bạn, kèm việc cá nhân bạn tự thêm.`)}
  ${statsRow(statusCard(tasks)+teamLoad(tasks)+wgCard(tasks),true)}${statsSolo(wgCard(tasks),true)}
  ${taskListCard({tasks,search:t=>taskSearchText(t,true),placeholder:'Tìm theo tên, nội dung việc, nhóm, nguồn, người tạo, người theo dõi, người thực hiện',
    actions:statsButton(true)+'<button class="btn pri" id="addMine" title="Việc cá nhân: chỉ mình bạn thấy, bạn tự làm">+ Thêm việc</button>'})}`;
}

// bấm các nút của module này
onClick(el=>el.id==='addMine',(d,el,e)=>{openMyTaskForm();return;});
