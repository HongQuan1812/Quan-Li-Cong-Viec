/* Văn bản có định dạng: lọc thẻ cho phép, đổi sang chữ thường */

/* các thẻ được giữ lại, như bộ định dạng của cổng: đậm, nghiêng, gạch chân, tiêu đề 1–3, gạch đầu dòng, danh sách số */
const RICH_TAGS={P:'p',DIV:'p',H1:'h1',H2:'h2',H3:'h3',UL:'ul',OL:'ol',LI:'li',B:'b',STRONG:'b',I:'i',EM:'i',U:'u',BR:'br'};
/**
 * Đưa nội dung về HTML an toàn chỉ gồm các thẻ cho phép (bỏ mọi thuộc tính, thẻ lạ thì giữ chữ bên trong).
 * @param text  HTML từ ô soạn, hoặc chữ thường (nội dung cũ, đoạn trích từ nguồn): mỗi dòng thành một đoạn
 * @returns     HTML đã lọc
 */
function richHtml(text){
  if(!text)return '';
  if(!/^\s*</.test(text))return String(text).split(/\n/).map(line=>`<p>${esc(line)||'<br>'}</p>`).join('');
  const box=document.createElement('template');box.innerHTML=text;
  const walk=node=>[...node.childNodes].map(child=>{
    if(child.nodeType===3)return esc(child.textContent);
    if(child.nodeType!==1)return '';
    const tag=RICH_TAGS[child.tagName];
    if(tag==='br')return '<br>';
    // đoạn bọc ngoài danh sách, tiêu đề (trình duyệt hay tạo khi soạn): bỏ lớp bọc
    if(tag==='p'&&child.querySelector('p,div,h1,h2,h3,ul,ol'))return walk(child);
    return tag?`<${tag}>${walk(child)}</${tag}>`:walk(child);
  }).join('');
  return walk(box.content);
}
/**
 * Chữ trơn của nội dung, để tìm kiếm, so sánh, kiểm tra trống.
 * @param text  HTML hoặc chữ thường
 * @returns     chữ không còn thẻ
 */
function richPlain(text){
  if(!text)return '';
  const box=document.createElement('template');box.innerHTML=richHtml(text).replace(/<\/(p|h1|h2|h3|li)>/g,'$& ');
  return box.content.textContent.replace(/\s+/g,' ').trim();
}
/**
 * Chữ của nội dung có định dạng, mỗi đoạn / dòng danh sách một dòng (để AI trích việc, tìm đoạn trích).
 * @param html  HTML từ ô soạn
 * @returns     chữ nhiều dòng
 */
function richLines(html){
  const box=document.createElement('template');box.innerHTML=richHtml(html).replace(/<br>/g,'\n').replace(/<\/(p|h1|h2|h3|li)>/g,'$&\n');
  return box.content.textContent.split('\n').map(line=>line.trim()).filter(Boolean).join('\n');
}
