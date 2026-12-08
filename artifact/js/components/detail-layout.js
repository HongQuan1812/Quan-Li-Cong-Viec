/* Khung trang chi tiết: nút quay lại, khung Thông tin bên phải, mục thu gọn, dòng nhãn – giá trị, Lịch sử */

/* tên trang của một đường dẫn, cho nút quay lại */
function pageLabel(hash){
  const h=hash.slice(1);let m;
  if((m=h.match(/^viec\/(\d+)$/)))return db.tasks.find(t=>t.id===+m[1])?.title||'công việc';
  if((m=h.match(/^nguon\/([^/]+)/)))return srcOf(decodeURIComponent(m[1]))?.title||'nguồn';
  if((m=h.match(/^tohop\/([^/]+)/)))return grpOf(decodeURIComponent(m[1]))?.title||'tổ hợp';
  if((m=h.match(/^nhom\/([^/]+)(?:\/(\w+))?$/)))return (teamOf(m[1])?.name||'nhóm')+(m[2]==='thanhvien'?' · Thành viên':m[2]==='vaitro'||m[2]==='thietlap'?' · Thiết lập':m[2]==='lich'?' · Lịch':m[2]==='tintuc'?' · Tin tức':m[2]==='tongket'?' · Thành viên':m[2]?' · Kho nguồn':'');
  return {'':'Việc của tôi',cuatoi:'Việc của tôi',lichtoi:'Lịch của tôi',tintoi:'Tin của tôi',nguon:'Nguồn của tôi',tohop:'Nguồn của tôi',nhom:'Nhóm của tôi',thanhvien:'Thành viên',cauhinh:'Cấu hình','cauhinh/giao-dien':'Giao diện','cauhinh/nguoi-dung':'Người dùng'}[h]||'Bảng phân công';
}
/* nút "‹ Quay lại <trang trước>"; mở thẳng trang này thì quay về danh sách */
function backBtn(fallbackHash){
  const prev=pageStack[pageStack.length-2];
  return `<button type="button" class="back" data-goback="${prev?'':fallbackHash}">‹ Quay lại ${esc(pageLabel(prev?prev:fallbackHash))}</button>`;
}
/**
 * Một mục thu gọn được trong khung Thông tin.
 * @param key  khóa nhớ thu gọn · @param title  tên mục (hiện chữ hoa) · @param body  HTML nội dung
 * @param opt  {count, action: HTML bên phải hàng tiêu đề}
 * @returns  HTML
 */
function psec(key,title,body,opt={}){
  const c=!!collapsed[key];
  return `<section class="psec" data-collapsed="${c}"><div class="psecHead"><button type="button" class="psecToggle" aria-expanded="${!c}" data-psec="${key}">
   <svg class="chev" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>
   <h3>${title}</h3>${opt.count!=null?`<span class="psecCount">${opt.count}</span>`:''}</button>${opt.action||''}</div>
   <div class="psecBody" ${c?'hidden':''}>${body}</div></section>`;
}
/* khung thông tin bên phải trang chi tiết: màn hình rộng ẩn / hiện được (nhớ trên trình duyệt), màn hình hẹp (≤ 1100px) trượt ra từ bên phải */
const PANEL_NARROW=matchMedia('(max-width:1100px)');
let panelHidden={};
try{panelHidden=JSON.parse(localStorage.getItem(KEY+'-panelHidden'))||{}}catch(e){}
/**
 * Nội dung chính và khung thông tin của trang chi tiết.
 * @param kind      loại khung ('task' | 'src'), mỗi loại nhớ ẩn / hiện riêng
 * @param title     tên khung · @param main  HTML cột nội dung · @param sections  HTML các mục (psec)
 * @returns         HTML lưới nội dung + khung (khung chỉ có ở màn hình rộng, khi không ẩn)
 */
function detailLayout(kind,title,main,sections){
  const open=!PANEL_NARROW.matches&&!panelHidden[kind];
  ui.panel={kind,title,html:sections};
  return `<div class="detailGrid ${open?'':'noSide'}"><div class="detailMain">${main}</div>${open?`<aside class="side" aria-label="${title}"><section class="infoCard"><div class="infoHead"><h2>${title}</h2><button type="button" class="panelHide" data-panelhide="${kind}" aria-label="Ẩn khung ${title.toLowerCase()}" title="Ẩn"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg></button></div>${sections}</section></aside>`:''}</div>`;
}
/**
 * Nút mở khung thông tin ở đầu trang: hiện khi khung đang ẩn (màn hình rộng) hoặc luôn hiện (màn hình hẹp).
 * @param kind  loại khung · @param title  chữ trên nút
 */
const panelToggle=(kind,title)=>PANEL_NARROW.matches||panelHidden[kind]?`<button class="btn" data-panelopen="${kind}" ${PANEL_NARROW.matches?'aria-haspopup="dialog"':''}><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M15 4v16"/></svg>${title}</button>`:'';
const savePanelHidden=()=>{try{localStorage.setItem(KEY+'-panelHidden',JSON.stringify(panelHidden))}catch(e){}};
const meta=rows=>`<dl class="meta">${rows.map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
/* dòng thời gian Lịch sử: [việc gì (html), ai, lúc nào, màu chấm] */
const timeline=rows=>`<ol class="timeline">${rows.map(([what,who,time,color])=>`<li class="event"><span class="dot" style="${color?'background:'+color:''}" aria-hidden="true"></span><div class="evText"><span class="evWhat">${what}</span><span class="evWho">${who==='AI'?'<span class="ai">AI</span>':who.startsWith('AI · theo yêu cầu của ')?'<span class="ai">AI</span>'+esc(who.slice(2)):esc(who)} · <time datetime="${time}">${fmt(time)}</time></span></div></li>`).join('')}</ol>`;
const notFound=(what,fallback)=>`${backBtn(fallback)}<section class="dsec"><p>Không tìm thấy ${what}, hoặc bạn không có quyền xem.</p></section>`;
PANEL_NARROW.addEventListener('change',()=>{if(ui.view==='viec'||ui.view==='nguonct'||ui.view==='toi')render()});

// bấm các nút của module này
onClick('goback',(d,el,e)=>{if(d.goback)location.hash=d.goback;else history.back();return;});
onClick('psec',(d,el,e)=>{collapsed[d.psec]=!collapsed[d.psec];try{localStorage.setItem(KEY+'-collapsed',JSON.stringify(collapsed))}catch(er){}return true});
onClick('panelhide',(d,el,e)=>{panelHidden[d.panelhide]=true;savePanelHidden();setTimeout(()=>document.querySelector('[data-panelopen]')?.focus());return true});
onClick('panelopen',(d,el,e)=>{
    if(PANEL_NARROW.matches&&ui.panel){openDrawer(ui.panel.title,`<div class="panelSheet">${ui.panel.html}</div>`);ui.drawer='panel';$('drawer').classList.add('panelMode');return false}
    panelHidden[d.panelopen]=false;savePanelHidden();setTimeout(()=>document.querySelector('[data-panelhide]')?.focus());return true});
