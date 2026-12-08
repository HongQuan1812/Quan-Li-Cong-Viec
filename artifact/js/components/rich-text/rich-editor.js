/* Ô soạn văn bản có định dạng: thanh nút, gõ tắt kiểu Notion, dán */

/* các nút của thanh định dạng: [nhãn, chữ trên nút, phím tắt, lệnh] */
const RICH_TOOLS=[['In đậm','B','Ctrl+B','bold'],['In nghiêng','I','Ctrl+I','italic'],['Gạch chân','U','Ctrl+U','underline'],
  ['Tiêu đề 1','H1','# + dấu cách','h1'],['Tiêu đề 2','H2','## + dấu cách','h2'],['Tiêu đề 3','H3','### + dấu cách','h3'],
  ['Gạch đầu dòng','•','- hoặc * + dấu cách','insertUnorderedList'],['Danh sách số','1.','1. + dấu cách','insertOrderedList']];
/**
 * Ô soạn văn bản có định dạng, như RichTextEditor của cổng.
 * @param name  tên ô (ô ẩn mang nội dung HTML khi gửi form) · @param value  nội dung ban đầu
 * @param label  tên ô cho trình đọc màn hình · @param placeholder  chữ mờ khi ô trống
 * @returns     HTML thanh nút và vùng soạn
 */
const richEditor=(name,value,label,placeholder)=>`<div class="rtBox" data-rich="${name}"><div class="rtToolbar" role="toolbar" aria-label="Định dạng ${label}">${RICH_TOOLS.map(([l,text,key,cmd])=>`<button type="button" class="rtTool ${text==='I'?'i':text==='U'?'u':''}" data-rt="${cmd}" title="${l} (${key})" aria-label="${l}" aria-pressed="false">${text}</button>`).join('')}</div><div class="rich" contenteditable="true" role="textbox" aria-multiline="true" aria-label="${label}" data-placeholder="${esc(placeholder)}">${richHtml(value)}</div><input type="hidden" name="${name}" value="${esc(richHtml(value))}"></div>`;
/**
 * Chạy một lệnh định dạng trong ô soạn đang có con trỏ.
 * @param cmd  bold / italic / underline / h1–h3 (bấm lại thì về đoạn thường) / insertUnorderedList / insertOrderedList
 */
function runRich(cmd){
  if(/^h[1-3]$/.test(cmd)){const cur=(document.queryCommandValue('formatBlock')||'').toLowerCase();document.execCommand('formatBlock',false,cur===cmd?'p':cmd)}
  else document.execCommand(cmd);
}
/** Cập nhật nút đang bật (aria-pressed) của ô soạn có con trỏ, theo chỗ đặt con trỏ. */
function syncRichTools(){
  const area=document.activeElement?.closest?.('.rtBox .rich');if(!area)return;
  const block=(document.queryCommandValue('formatBlock')||'').toLowerCase();
  area.parentNode.querySelectorAll('[data-rt]').forEach(b=>{const c=b.dataset.rt;
    b.setAttribute('aria-pressed',String(/^h[1-3]$/.test(c)?block===c:document.queryCommandState(c)))});
}
/* ô soạn có định dạng: bấm nút trên thanh (giữ con trỏ trong ô), gõ tắt kiểu Notion, chép nội dung vào ô ẩn */
document.addEventListener('mousedown',e=>{if(e.target.closest('[data-rt]'))e.preventDefault()});
document.addEventListener('click',e=>{
  const b=e.target.closest('[data-rt]');if(!b)return;
  const area=b.closest('.rtBox').querySelector('.rich');
  if(document.activeElement!==area)area.focus();
  runRich(b.dataset.rt);syncRichTools();
  area.dispatchEvent(new Event('input',{bubbles:true}));
});
/* gõ tắt ở đầu dòng (như Notion): "- " / "* " gạch đầu dòng, "1. " danh sách số, "# " "## " "### " tiêu đề */
const RICH_SHORTCUTS=[[/^[-*]$/,'insertUnorderedList'],[/^1\.$/,'insertOrderedList'],[/^###$/,'h3'],[/^##$/,'h2'],[/^#$/,'h1']];
document.addEventListener('focusin',e=>{if(e.target.closest?.('.rtBox .rich'))document.execCommand('defaultParagraphSeparator',false,'p')});
document.addEventListener('beforeinput',e=>{
  const area=e.target.closest?.('.rtBox .rich');if(!area||e.inputType!=='insertText'||e.data!==' ')return;

  // chỉ khi con trỏ ở cuối mẩu chữ đầu tiên của dòng
  const sel=getSelection(),node=sel.anchorNode;
  if(!node||node.nodeType!==3||sel.anchorOffset!==node.textContent.length)return;
  const prev=node.previousSibling;
  if(prev&&!(prev.nodeName==='BR'||/^(P|DIV|H[1-3]|UL|OL)$/.test(prev.nodeName)))return;
  if(node.parentNode!==area&&node.parentNode.firstChild!==node)return;
  const shortcut=RICH_SHORTCUTS.find(([re])=>re.test(node.textContent));if(!shortcut)return;

  // bỏ ký tự gõ tắt, đổi dòng sang định dạng tương ứng
  e.preventDefault();
  const marker=document.createRange();marker.selectNodeContents(node);sel.removeAllRanges();sel.addRange(marker);
  document.execCommand('delete');runRich(shortcut[1]);
  area.dispatchEvent(new Event('input',{bubbles:true}));
});
document.addEventListener('input',e=>{
  const area=e.target.closest?.('.rtBox .rich');if(!area)return;

  // nội dung trống hẳn thì xóa sạch để hiện chữ mờ; chép HTML vào ô ẩn
  if(!area.textContent&&!area.querySelector('li,h1,h2,h3'))area.innerHTML='';
  area.parentNode.querySelector('input[type=hidden]').value=area.innerHTML;
  syncRichTools();
});
document.addEventListener('selectionchange',syncRichTools);
