/* Hành động khi bấm: mỗi module đăng kí hành động cho nút do chính nó vẽ ra; click-events.js chỉ tìm đúng hành động rồi gọi */

const clickActions=[];
/**
 * Đăng kí hành động khi bấm một nút.
 * @param match  tên trong dataset của nút (vd 'calnav' cho data-calnav), hoặc hàm (el) => true nếu đúng là nút này
 * @param run    (dataset, el, event) => true: vẽ lại trang · false: không vẽ lại (hành động tự vẽ hoặc đổi trang) · không trả gì: chỉ vẽ lại khi vừa đóng bảng nổi
 */
function onClick(match,run){clickActions.push({match,run})}
/* hành động của nút được bấm (mỗi nút chỉ khớp một hành động) */
const clickActionOf=el=>clickActions.find(a=>typeof a.match==='function'?a.match(el):a.match in el.dataset);
