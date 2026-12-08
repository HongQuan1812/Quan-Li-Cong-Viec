/* Thẻ theo nhóm: việc chưa xong của tôi ở từng nhóm */

/**
 * Thống kê Việc của tôi theo nhóm: số việc chưa xong mình thực hiện / theo dõi ở mỗi nhóm, bấm một thẻ để lọc. Nhiều nhóm thì cuộn trong khung.
 * Mỗi nhóm một thẻ như thẻ tháng của lịch năm: thanh ngang nhỏ chia đoạn theo trạng thái, dưới là số việc từng trạng thái.
 * @param vis  việc của tôi (đã lọc theo quyền xem)
 * @returns    HTML khung Theo nhóm
 */
function teamLoad(vis){
  // việc chưa xong mình làm / theo dõi, xếp theo thứ tự trạng thái
  const base=vis.filter(t=>t.status!=='done'&&!unassigned(t)&&(isDoer(t)||t.fol===ui.me));
  const segs=STS.filter(([k])=>['assigned','doing','soon','late'].includes(k));
  const lateOf=r=>r.list.filter(t=>stOf(t)==='late').length;
  const rows=myTeams().map(x=>({x,list:base.filter(t=>t.team===x.id)}))
    .sort((a,b)=>b.list.length-a.list.length||lateOf(b)-lateOf(a)||a.x.name.localeCompare(b.x.name,'vi'));
  const sel=soleFilter('team');

  // mỗi nhóm một thẻ số liệu (như thẻ tháng của lịch năm); tên dài bị cắt thì di chuột / nhấn giữ để xem đủ
  const tile=r=>statTile({cls:`tlTile${sel===r.x.id?' on':''}${r.list.length?'':' isZero'}`,attrs:`data-teamf="${r.x.id}" aria-pressed="${sel===r.x.id}" title="Lọc việc của nhóm ${esc(r.x.name)}"`,
    name:esc(r.x.name),count:`${r.list.length} việc`,parts:statusParts(r.list,segs),empty:'Không có việc',peek:true});
  return chartCard({title:'Theo nhóm',refresh:'thống kê theo nhóm',cls:'teamLoadCard',aside:chartTotal(base.length,'việc chưa xong'),
    body:`<div class="tload" role="group" aria-label="Việc chưa xong của bạn theo nhóm">${rows.map(tile).join('')}</div>`,
    key:chartKey({count:[rows.length,'nhóm']})});
}

// bấm các nút của module này
onClick('teamf',(d,el,e)=>{toggleQuickFilter('team',d.teamf);return true});
