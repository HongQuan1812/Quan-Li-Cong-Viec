/* Ô chọn một giá trị, các lựa chọn gom theo nhóm (thay cho <select> có optgroup): nút trông như ô nhập, bấm mở danh sách tự vẽ.
   Giá trị nằm trong ô ẩn (name), chọn xong thì báo sự kiện change như <select>.
   Dòng thêm mới (add) không phải giá trị: bấm thì không đổi giá trị, chỉ báo sự kiện gsaction (detail: value của dòng) để nơi dùng mở form thêm. */

/**
 * @param o  {name: tên ô (FormData, data-field) · value: giá trị đang chọn · placeholder: chữ khi chưa chọn · label: tên đọc cho trình đọc màn hình
 *            · groups: [{label, options: [{value, text, sub?, add?}], action?: {value, text}}] (add: dòng thêm mới, chữ màu nhấn, báo gsaction; action: nút thêm nằm cùng hàng tên nhóm)
 *            · attrs: thuộc tính thêm cho ô ẩn · disabled: khóa, không mở được}
 * @returns  HTML
 */
function groupSelect({name,value='',placeholder='— Chọn —',label,groups,attrs='',disabled=false}){
  const cur=groups.flatMap(g=>g.options).find(o=>o.value===value&&!o.add);
  const option=o=>`<button type="button" role="option" class="gsOpt${o.add?' gsAdd':''}" data-gsval="${esc(o.value)}" ${o.add?'data-gsact':''} data-gstext="${esc(o.text)}" aria-selected="${o.value===value}" tabindex="-1"><span>${esc(o.text)}</span>${o.sub?`<small>${esc(o.sub)}</small>`:''}${o.add?'':`<span class="gsTick" aria-hidden="true">${icon('check',16,2)}</span>`}</button>`;
  return `<div class="gs" data-gs>
   <input type="hidden" name="${name}" value="${esc(value)}" ${attrs}>
   <button type="button" class="gsBtn${cur?'':' isEmpty'}" data-field="${name}" aria-haspopup="listbox" aria-expanded="false" aria-label="${esc(label)}" ${disabled?'disabled':''}><span class="gsText">${esc(cur?.text||placeholder)}</span>${icon('chevronDown',16,2)}</button>
   <div class="gsList" role="listbox" aria-label="${esc(label)}" hidden>${groups.filter(g=>g.options.length||g.action).map(g=>`<div class="gsGroup" role="group" aria-label="${esc(g.label)}">${g.label?`<div class="gsHead"><span>${esc(g.label)}</span>${g.action?option({...g.action,add:true}).replace('gsOpt gsAdd','gsOpt gsAdd gsHeadAdd'):''}</div>`:''}${g.options.map(option).join('')}</div>`).join('')}</div></div>`;
}

/* mở / đóng danh sách; mở thì con trỏ tới dòng đang chọn */
function toggleGroupSelect(box,open){
  const btn=box.querySelector('.gsBtn'),list=box.querySelector('.gsList');
  list.hidden=!open;btn.setAttribute('aria-expanded',open);
  if(open)(list.querySelector('[aria-selected=true]')||list.querySelector('.gsOpt'))?.focus();
}
/* chọn một dòng: ghi vào ô ẩn, đổi chữ trên nút, báo change (dòng thêm mới: báo gsaction) */
function chooseGroupSelect(box,opt){
  const input=box.querySelector('input[type=hidden]'),btn=box.querySelector('.gsBtn');
  // dòng thêm mới: giữ giá trị cũ, báo cho nơi dùng
  if(opt.hasAttribute('data-gsact')){toggleGroupSelect(box,false);btn.focus();input.dispatchEvent(new CustomEvent('gsaction',{bubbles:true,detail:opt.dataset.gsval}));return}
  box.querySelectorAll('.gsOpt').forEach(o=>o.setAttribute('aria-selected',o===opt));
  input.value=opt.dataset.gsval;btn.querySelector('.gsText').textContent=opt.dataset.gstext;btn.classList.remove('isEmpty');
  toggleGroupSelect(box,false);btn.focus();
  input.dispatchEvent(new Event('change',{bubbles:true}));
}

// bấm nút mở / bấm dòng chọn / bấm ra ngoài thì đóng
document.addEventListener('click',e=>{
  const box=e.target.closest?.('[data-gs]');
  document.querySelectorAll('[data-gs] .gsList:not([hidden])').forEach(list=>{if(list.closest('[data-gs]')!==box)toggleGroupSelect(list.closest('[data-gs]'),false)});
  if(!box)return;
  const opt=e.target.closest('.gsOpt');
  if(opt)chooseGroupSelect(box,opt);
  else if(e.target.closest('.gsBtn'))toggleGroupSelect(box,box.querySelector('.gsList').hidden);
});
// bàn phím: ↑ ↓ chuyển dòng · Enter / Space chọn · Esc đóng · ↓ trên nút thì mở
document.addEventListener('keydown',e=>{
  const box=e.target.closest?.('[data-gs]');if(!box)return;
  const list=box.querySelector('.gsList'),opts=[...box.querySelectorAll('.gsOpt')],i=opts.indexOf(document.activeElement);
  if(e.key==='Escape'&&!list.hidden){e.preventDefault();e.stopPropagation();toggleGroupSelect(box,false);box.querySelector('.gsBtn').focus();return}
  if(e.target.closest('.gsBtn')){if(e.key==='ArrowDown'){e.preventDefault();toggleGroupSelect(box,true)}return}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();opts[(i+(e.key==='ArrowDown'?1:-1)+opts.length)%opts.length].focus()}
  else if(e.key==='Tab')toggleGroupSelect(box,false);
},true);
