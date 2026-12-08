/* Phần dùng chung của trang chi tiết (việc, nguồn, tổ hợp, nhóm): đầu trang, nút Sửa, mục nội dung, quay lại */

/**
 * Đầu trang chi tiết: nhãn loại trang, tên, các nút (dính dưới thanh menu khi cuộn).
 * @param o  {kind: 'Task' | 'Src' | 'Grp' (màu nhãn) · icon: HTML biểu tượng 14px · label: chữ nhãn · title: tên · actions: HTML các nút
 *             · below: HTML dính cùng đầu trang, nằm dưới tên (vd hàng thẻ của trang nhóm), không bắt buộc
 *             · after: HTML ngay sau tên (vd mã #1234 của nhóm), không bắt buộc}
 * @returns  HTML
 */
const detailHead=({kind,icon,label,title,actions,below='',after=''})=>`<div class="detailHead${below?' hasBelow':''}"><div class="kindRow"><p class="kind kind${kind}">${icon}${label}</p>${headMinButton()}</div><h1 class="detailTitle">${esc(title)}${after}</h1><div class="headActions">${actions}</div>${below?`<div class="headBelow">${below}</div>`:''}</div>`;
/* Thu gọn đầu trang dính (máy tính): bấm để đầu trang chỉ còn một dòng tên + nút, chừa chỗ khi cuộn; bấm lại để mở đủ.
   Chọn một lần áp dụng cho mọi trang có đầu trang dính, nhớ qua các lần mở. Điện thoại: đầu trang không dính nên không có nút này. */
let headMinOn=false;try{headMinOn=localStorage.getItem(KEY+'-headmin')==='1'}catch(e){}
document.documentElement.toggleAttribute('data-headmin',headMinOn);
const headMinText=()=>headMinOn?'Mở rộng đầu trang':'Thu gọn đầu trang';
const headMinButton=()=>`<button type="button" class="headMin" data-headmin aria-pressed="${headMinOn}" aria-label="${headMinText()}" title="${headMinText()}"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m7 10 5-5 5 5M7 19l5-5 5 5"/></svg></button>`;
/* đã cuộn xuống chưa: cuộn quá 120px thì bật (đầu trang đang dính), về gần đầu trang (dưới 8px) mới tắt; khoảng giữa giữ nguyên để đầu trang không nháy khi đổi chiều cao */
let scrolledOn=false;
const syncScrolled=()=>{const on=scrolledOn?scrollY>8:scrollY>120;if(on!==scrolledOn){scrolledOn=on;document.documentElement.toggleAttribute('data-scrolled',on)}};
addEventListener('scroll',()=>requestAnimationFrame(syncScrolled),{passive:true});
onClick('headmin',(d,el,e)=>{headMinOn=!headMinOn;document.documentElement.toggleAttribute('data-headmin',headMinOn);try{localStorage.setItem(KEY+'-headmin',headMinOn?'1':'0')}catch(er){}
  document.querySelectorAll('[data-headmin]').forEach(b=>{if(b.tagName!=='BUTTON')return;b.setAttribute('aria-pressed',headMinOn);b.setAttribute('aria-label',headMinText());b.title=headMinText()});return false});
/* nút Sửa ở đầu trang chi tiết · @param attr  thuộc tính để nhận nút (id hoặc data-*) */
const editButton=attr=>`<button class="btn" ${attr}>${icon('edit')}Sửa</button>`;
/**
 * Một mục ở cột nội dung trang chi tiết.
 * @param o  {title · body: HTML · actions: HTML nút bên phải tiêu đề · note: HTML chữ phụ cạnh tiêu đề}
 * @returns  HTML <section>
 */
const detailSection=({title,body,actions='',note=''})=>`<section class="dsec">${actions||note?`<div class="dsecHead"><h2>${title}</h2>${note}${actions?`<div class="dsecBtns">${actions}</div>`:''}</div>`:`<h2>${title}</h2>`}${body}</section>`;
/* câu xám khi mục chưa có gì, vd "Chưa có mô tả." */
const emptyNote=text=>`<p class="readValue empty">${text}</p>`;
/* liên kết "‹ Quay lại …" tới một trang cố định · @param href  đường dẫn · @param label  tên trang (mặc định theo đường dẫn) */
const backLink=(href,label=pageLabel(href))=>`<a class="back" href="${esc(href)}">‹ Quay lại ${esc(label)}</a>`;
