/* Khung biểu đồ: dùng cho mọi biểu đồ thống kê (tiêu đề, nút ↻, phần bên phải tiêu đề, thân, dòng chú thích dưới) */

/**
 * Khung một biểu đồ.
 * @param o  {title: tên khung · refresh: tên đọc cho nút ↻ (bỏ trống thì không có nút) · aside: HTML bên phải tiêu đề (tổng số, nút chọn)
 *            · body: HTML thân biểu đồ · key: HTML dòng chú thích dưới (chartKey) · cls: lớp thêm cho khung}
 * @returns  HTML <section>
 */
const chartCard=({title,refresh='',aside='',body,key='',cls=''})=>`<section class="card${cls?' '+cls:''}"><div class="ph"><div class="titleGroup"><h2>${title}</h2>${refresh?refreshBtn(refresh):''}</div>${aside}</div>
   ${body}
   ${key}
  </section>`;
/* tổng số ở góc phải tiêu đề khung biểu đồ, vd "22 việc" */
const chartTotal=(amount,unit)=>`<div class="total"><b>${amount}</b> ${unit}</div>`;

/**
 * Hàng khung thống kê đầu trang (Phân công, Việc của tôi): đủ chỗ thì các khung nằm cùng một hàng;
 * màn hình hẹp hơn thì hàng này ẩn đi, thay bằng nút Thống kê (statsButton) mở các khung trong khung trượt từ phải.
 * @param cards  HTML các khung · @param three  có ba khung (cần rộng hơn mới vừa một hàng)
 */
function statsRow(cards,three=false){ui.stats=cards;return `<div class="dash two${three?' three':''} statsRow">${cards}</div>`}
/* nút Thống kê ở đầu Danh sách công việc, chỉ hiện khi hàng thống kê bị ẩn; đang lọc theo một ô thống kê thì có chấm xanh */
const statsButton=(three=false)=>{const on=['status','wg','team'].some(k=>soleFilter(k));
  return `<button type="button" class="btn statsBtn${three?' three':''}" data-statsopen title="${on?'Đang lọc theo thống kê. ':''}Xem thống kê">${icon('chart',16,1.8)}Thống kê${on?'<i class="statsDot" aria-label="đang lọc"></i>':''}</button>`};
/* khung vẫn nằm ở trang chính khi hàng thống kê bị ẩn (vd Theo nhóm công việc); hàng thống kê hiện thì khung này ẩn để không lặp */
const statsSolo=(card,three=false)=>`<div class="statsSolo${three?' three':''}">${card}</div>`;
const statsSheet=()=>`<div class="dash two statsSheet">${ui.stats}</div>`;
onClick('statsopen',(d,el,e)=>{if(!ui.stats)return false;openDrawer('Thống kê',statsSheet());ui.drawer='stats';return false});
/* màn hình rộng ra, hàng thống kê hiện lại thì đóng khung trượt */
addEventListener('resize',()=>{const b=document.querySelector('.statsBtn');if(ui.drawer==='stats'&&!b?.offsetParent)closeDrawer()});
