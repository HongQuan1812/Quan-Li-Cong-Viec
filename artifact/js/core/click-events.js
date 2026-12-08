/* Bấm chuột: đóng bảng nổi / menu tài khoản khi bấm ra ngoài, rồi gọi hành động của nút được bấm (đăng kí bằng onClick ở từng module) */

/**
 * Xử lí một cú bấm.
 * @param e  sự kiện click
 * @returns  true nếu cần vẽ lại trang
 */
function handleClick(e){
  // bấm ra ngoài bảng nổi / menu tài khoản: đóng chúng, vẫn làm tiếp việc của nút được bấm
  let dirty=false;
  if(ui.pop&&!e.target.closest('.popWrap')){ui.pop=null;dirty=true}
  if(ui.acct&&!e.target.closest('.acct')){ui.acct=false;dirty=true}

  // hành động của nút được bấm
  const el=e.target.closest('button,a,tr[data-id],tr[data-sid],tr[data-gid]');if(!el)return dirty;
  const action=clickActionOf(el);if(!action)return dirty;
  const redraw=action.run(el.dataset,el,e);
  return redraw===undefined?dirty:redraw;
}
document.addEventListener('click',e=>{if(handleClick(e))render()});
