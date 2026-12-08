/* Mục Chia sẻ ở trang nguồn / tổ hợp */

/**
 * Mục Nhóm trong khung thông tin nguồn / tổ hợp: nhóm sở hữu, các nhóm được chia sẻ; người có quyền Chia sẻ nguồn ở nhóm sở hữu sửa được danh sách chia sẻ.
 * @param x  nguồn hoặc tổ hợp · @param what  'nguồn' | 'tổ hợp'
 * @returns  HTML mục psec
 */
function shareSec(x,what){
  const shared=(x.shared||[]).map(teamOf).filter(Boolean),owner=ownsItem(x);
  return psec('share','Nhóm',`${meta([['Thuộc nhóm',esc(teamLabel(x.team)||'—')],['Chia sẻ cho',shared.length?shared.map(s=>esc(s.name)).join(', '):'<span class="need">Chưa chia sẻ</span>']])}
   ${owner?'':`<p class="metaNote">Nhóm ${esc(teamLabel(x.team)||'khác')} chia sẻ ${what} này cho nhóm bạn: xem và trích việc được, không sửa, không xóa được.</p>`}`,
   {action:canShareItem(x)?`<button type="button" class="psecAction" data-share="${esc(x.id)}">Chia sẻ</button>`:''});
}
