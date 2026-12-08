/* Nút chọn một trong vài lựa chọn nằm liền nhau (Năm / Tháng / Tuần, Chưa xong / Tất cả…); danh sách dài thì dùng pickMenu */

/**
 * @param o  {label: tên đọc cho nhóm nút · attr: thuộc tính data-* của từng nút (vd 'data-calview') · options: [[giá trị, chữ]] · value: giá trị đang chọn · cls: lớp thêm · extra: thuộc tính thêm cho nhóm nút}
 * @returns  HTML
 */
const segmented=({label,attr,options,value,cls='',extra=''})=>`<div class="seg${cls?' '+cls:''}" role="group" aria-label="${label}"${extra?' '+extra:''}>${options.map(([v,text])=>`<button type="button" ${attr}="${esc(v)}" aria-pressed="${v===value}">${text}</button>`).join('')}</div>`;

/**
 * Chọn một trong vài cách, mỗi cách một khung bên dưới (Nguồn riêng lẻ / Tổ hợp nguồn, Hạn chót / Khung thời gian,
 * Giao cho người / Cho thành viên tự đăng kí, Từ máy / Google Drive). Nút mang data-<name>="giá trị";
 * khung của từng cách mang data-<name>box="giá trị", khung của cách không chọn thì ẩn (bindModeSwitch).
 * @param o  {name: tên, vd 'srcmode' · label: tên đọc · options: [[giá trị, chữ]] · value: cách đang chọn · field: data-field để báo lỗi dưới ô (không bắt buộc)}
 * @returns  HTML hàng nút
 */
const modeSwitch=({name,label,options,value,field=''})=>segmented({label,attr:'data-'+name,options,value,extra:field?`data-field="${field}"`:''});
/** cách đang chọn của modeSwitch tên name trong root; không có ô này thì '' */
const modeOf=(root,name)=>root.querySelector(`[data-${name}][aria-pressed="true"]`)?.getAttribute('data-'+name)||'';
/**
 * Gắn modeSwitch: bấm một nút thì đánh dấu nút đó, hiện khung của cách đó, ẩn khung khác, rồi gọi onChange.
 * Lúc gắn thì ẩn / hiện khung theo cách đang chọn (không gọi onChange).
 * @param root  phần tử chứa nút và khung (thường là form) · @param name  tên của modeSwitch · @param onChange  gọi với cách vừa chọn
 */
function bindModeSwitch(root,name,onChange){
  const show=value=>{root.querySelectorAll(`[data-${name}]`).forEach(b=>b.setAttribute('aria-pressed',b.getAttribute('data-'+name)===value));
    root.querySelectorAll(`[data-${name}box]`).forEach(box=>box.hidden=box.getAttribute(`data-${name}box`)!==value)};
  root.querySelectorAll(`[data-${name}]`).forEach(b=>b.onclick=()=>{const value=b.getAttribute('data-'+name);show(value);onChange?.(value)});
  show(modeOf(root,name));
}
