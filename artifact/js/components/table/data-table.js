/* Bảng dữ liệu: tiêu đề cột (sắp xếp / lọc), các dòng của trang đang xem, dòng báo khi trống, phân trang */

/**
 * @param o  {columns: [[tên cột, các khóa cột]] · actions: tên đọc của cột thao tác cuối (bỏ trống thì không có cột này)
 *            · rows: mọi dòng đã tìm / lọc / sắp xếp · render: (dòng) => HTML <tr> · empty: câu khi không có dòng nào}
 * @returns  HTML bảng + phân trang
 */
function dataTable({columns,actions='',rows,render,empty}){
  const pageRows=pageSlice(rows),span=columns.length+(actions?1:0);
  return `<div class="tableWrap"><table class="table"><thead><tr>${columns.map(([label,keys])=>th(label,keys)).join('')}${actions?`<th class="goCell"><span class="sr">${actions}</span></th>`:''}</tr></thead><tbody>
   ${pageRows.length?pageRows.map(render).join(''):`<tr><td colspan="${span}" class="messageCell">${empty}</td></tr>`}
   </tbody></table></div>
   ${pager(rows.length)}`;
}
