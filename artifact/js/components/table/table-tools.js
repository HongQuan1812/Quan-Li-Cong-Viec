/* Thanh công cụ của bảng: ô tìm, bảng nổi Sắp xếp / Lọc, tiêu đề cột, phân trang */

function sortPanel(){
  const used=tb().sorting.map(r=>r.id);const unused=sortFields().find(f=>!used.includes(f.key));
  return `<p class="popTitle">Sắp xếp theo</p>
  ${tb().sorting.length?tb().sorting.map((r,i)=>{const f=field(r.id);const [a,d]=SORT_DIR[f.type];
    return `<div class="popRow"><span class="priority">${i+1}</span>
     <select aria-label="Cột" data-fk="s${i}c" data-sorti="${i}" data-part="id">${sortFields().filter(c=>c.key===r.id||!used.includes(c.key)).map(c=>`<option value="${c.key}" ${c.key===r.id?'selected':''}>${c.label}</option>`).join('')}</select>
     <select aria-label="Thứ tự" data-fk="s${i}d" data-sorti="${i}" data-part="dir"><option value="asc">${a}</option><option value="desc" ${r.desc?'selected':''}>${d}</option></select>
     <span class="moveButtons"><button type="button" class="tIcon" aria-label="Ưu tiên cao hơn" data-sortmove="${i}:-1" ${i===0?'disabled':''}>↑</button><button type="button" class="tIcon" aria-label="Ưu tiên thấp hơn" data-sortmove="${i}:1" ${i===tb().sorting.length-1?'disabled':''}>↓</button></span>
     <button type="button" class="tIcon removeButton" aria-label="Bỏ dòng sắp xếp" data-sortrm="${i}">×</button></div>`}).join('')
   :`<p class="emptyNote">${cfg().emptySort}</p>`}
  ${tb().sorting.length>1?'<p class="emptyNote">Dòng trên được ưu tiên trước. Bấm ↑ ↓ để đổi thứ tự.</p>':''}
  <div class="popFoot">${unused?`<button type="button" class="linkbtn" data-sortadd="${unused.key}">+ Thêm sắp xếp</button>`:'<span></span>'}
   ${tb().sorting.length?'<button type="button" class="linkbtn mutedLink" data-sortclear>Xóa tất cả</button>':''}</div>`;
}
function filterValue(f,r){
  const attrs=p=>`data-rule="${r.id}" data-part="${p}" data-fk="r${r.id}${p}"`;
  if(NO_VALUE_OPS.includes(r.op))return '<span></span>';
  if(f.type==='select')return `<select aria-label="Giá trị" ${attrs('value')}><option value="">Chọn</option>${f.options().map(([v,l])=>`<option value="${esc(v)}" ${r.value===v?'selected':''}>${esc(l)}</option>`).join('')}</select>`;
  if(f.type==='text')return `<input aria-label="Giá trị" placeholder="Nhập giá trị" value="${esc(r.value)}" ${attrs('value')}>`;
  if(r.op==='range')return `<div class="rangeGroup"><input type="date" aria-label="Từ ngày" value="${esc(r.from)}" ${attrs('from')}><span class="rangeTo">đến</span><input type="date" aria-label="Đến ngày" value="${esc(r.to)}" ${attrs('to')}></div>`;
  return `<input type="date" aria-label="Ngày" value="${esc(r.value)}" ${attrs('value')}>`;
}
/* Bảng nổi Lọc: cây điều kiện. Nhóm gốc gồm điều kiện và nhóm con (lồng tối đa MAX_FILTER_DEPTH tầng), mỗi nhóm nối các mục bằng Và / Hoặc.
   Mỗi nhóm một đường dọc bên trái, nhánh ngang vào từng mục; Và màu xanh, Hoặc màu cam; nút giữa hai mục ghi cách nối, bấm để đổi cả nhóm (như FilterPanel của cổng) */
const MAX_FILTER_DEPTH=2,JOIN_LABELS={and:'Và',or:'Hoặc'},GROUP_JOIN_NOTES={and:'thỏa tất cả',or:'thỏa ít nhất một'};
/* hai nút thêm của một nhóm · @param g  nhóm · @param depth  tầng (gốc là 0): tầng cuối không thêm được nhóm con */
const filterAdds=(g,depth)=>`<div class="filterAdds"><button type="button" class="linkbtn" data-ruleadd="${g.id}">+ Thêm điều kiện</button>${depth<MAX_FILTER_DEPTH?`<button type="button" class="linkbtn" data-groupadd="${g.id}">+ Thêm nhóm</button>`:''}</div>`;
/* các mục của một nhóm, nối bằng đường dọc; giữa hai mục là nút đổi cách nối */
const filterItems=(g,depth)=>`<div class="filterGroup ${g.join==='or'?'filterGroupOr':''}">${g.children.map((n,i)=>`${i?`<div class="filterJoinRow"><span class="filterWire"></span><button type="button" class="filterJoin" title="Bấm để đổi Và / Hoặc cho cả nhóm" aria-label="Cách nối: ${JOIN_LABELS[g.join]}. Bấm để đổi" data-joinflip="${g.id}">${JOIN_LABELS[g.join]}</button></div>`:''}
  <div class="filterItem"><span class="filterWire"></span><span class="filterBranch"></span>${isGroup(n)?filterSubGroup(n,depth+1):filterRuleRow(n)}</div>`).join('')}</div>`;
/* khung một nhóm con: tên cách nối, nút bỏ nhóm, các mục, nút thêm */
const filterSubGroup=(g,depth)=>`<div class="filterSubGroup"><div class="filterSubHead"><span>Nhóm: ${GROUP_JOIN_NOTES[g.join]}</span><button type="button" class="tIcon removeButton" aria-label="Bỏ nhóm lọc" data-rulerm="${g.id}">×</button></div>${filterItems(g,depth)}${filterAdds(g,depth)}</div>`;
/* một điều kiện: cột, điều kiện ("=", "Trong khoảng" ở cột ngày, "Chứa" / "Bắt đầu bằng" / "Kết thúc bằng" / "Trống" ở cột chữ), giá trị (Trống thì không có), nút bỏ */
function filterRuleRow(r){
  const f=field(r.key);if(!f)return '';
  return `<div class="filterRule ${r.op==='range'?'filterRuleRange':''}">
   <select aria-label="Cột" data-rule="${r.id}" data-part="key" data-fk="r${r.id}key">${cfg().fields.filter(c=>c.filter!==false).map(c=>`<option value="${c.key}" ${c.key===r.key?'selected':''}>${c.label}</option>`).join('')}</select>
   <select aria-label="Điều kiện" data-rule="${r.id}" data-part="op" data-fk="r${r.id}op">${filterOps(f).map(([op,l])=>`<option value="${op}" ${op===r.op?'selected':''}>${l}</option>`).join('')}</select>
   ${filterValue(f,r)}</div>
  <button type="button" class="tIcon removeButton" aria-label="Bỏ điều kiện lọc" data-rulerm="${r.id}">×</button>`;
}
function filterPanel(){
  const g=tb().filters;
  return `<p class="popTitle">Lọc theo</p>
  ${g.children.length?filterItems(g,0):'<p class="emptyNote">Chưa có bộ lọc nào.</p>'}
  <div class="popFoot">${filterAdds(g,0)}${g.children.length?'<button type="button" class="linkbtn mutedLink" data-ruleclear>Xóa tất cả</button>':''}</div>`;
}
/* tiêu đề cột: mũi tên khi đang sắp xếp (kèm số ưu tiên), phễu khi đang lọc */
function th(label,keys,cls=''){
  const si=tb().sorting.findIndex(r=>keys.includes(r.id));const sr=tb().sorting[si];
  const filtered=activeRules().some(r=>keys.includes(r.key));
  return `<th class="${cls} ${sr||filtered?'headerActive':''}"><span class="headerLabel">${label}${sr?`<span class="indicator" title="Đang sắp xếp">${sr.desc?IC.down:IC.up}${tb().sorting.length>1?`<small>${si+1}</small>`:''}</span>`:''}${filtered?`<span class="indicator" title="Đang lọc theo cột này">${IC.filter(14)}</span>`:''}</span></th>`;
}
function pager(total){
  if(!total)return '';
  if(total<=PAGE_SIZE)return `<div class="pager"><span>${total} ${cfg().unit}</span></div>`;
  const pc=Math.ceil(total/PAGE_SIZE),p=tb().page,from=p*PAGE_SIZE+1,to=Math.min(total,from+PAGE_SIZE-1);
  return `<div class="pager"><span>Hiển thị ${from}–${to} trong ${total} ${cfg().unit}</span><nav class="pages" aria-label="Phân trang">
   <button type="button" class="pageButton" aria-label="Trang trước" data-page="${p-1}" ${p===0?'disabled':''}>‹</button>
   ${Array.from({length:pc},(_,i)=>`<button type="button" class="pageButton" data-page="${i}" ${i===p?'aria-current="page"':''}>${i+1}</button>`).join('')}
   <button type="button" class="pageButton" aria-label="Trang sau" data-page="${p+1}" ${p>=pc-1?'disabled':''}>›</button></nav></div>`;
}
/**
 * Thanh công cụ của bảng: ô tìm kiếm, nút Sắp xếp, nút Lọc (theo bảng đang xem).
 * @param placeholder  chữ mờ trong ô tìm · @param label  tên ô tìm cho trình đọc màn hình
 * @param withSort  có nút Sắp xếp không (Lịch xếp theo giờ, Tin tức xếp tin mới lên trên nên không có)
 * @param extra  HTML nút đặt sau nút Lọc (vd Đăng tin)
 * @returns  HTML
 */
function tableTools(placeholder,label,withSort=true,extra=''){
  const activeCount=activeRules().length;
  return `   <div class="toolbar">
    ${searchField(`data-fk="q" placeholder="${placeholder}" aria-label="${label}" value="${esc(tb().q)}"`)}
    <div class="toolButtons">
     ${withSort?`<div class="popWrap"><button type="button" class="toolButton ${tb().sorting.length?'on':''}" data-pop="sort" aria-haspopup="dialog" aria-expanded="${ui.pop==='sort'}">${IC.sort}Sắp xếp${tb().sorting.length?`<span class="count">${tb().sorting.length}</span>`:''}</button>
      ${ui.pop==='sort'?`<div class="popover" role="dialog" aria-label="Sắp xếp">${sortPanel()}</div>`:''}</div>`:''}
     <div class="popWrap"><button type="button" class="toolButton ${activeCount?'on':''}" data-pop="filter" aria-haspopup="dialog" aria-expanded="${ui.pop==='filter'}">${IC.filter(16)}Lọc${activeCount?`<span class="count">${activeCount}</span>`:''}</button>
      ${ui.pop==='filter'?`<div class="popover popoverWide" role="dialog" aria-label="Lọc">${filterPanel()}</div>`:''}</div>${extra}
    </div>
   </div>`;
}
/* ô tiêu đề thường, không sắp xếp / lọc (bảng ở trang nguồn) */
const plainTh=(label,keys,cls='')=>`<th class="${cls}">${label}</th>`;
/* sửa một phần của điều kiện lọc: đổi cột thì xóa giá trị cũ; đổi giữa các điều kiện một ô (=, Chứa…) thì giữ chữ đã gõ, sang / bỏ "Trong khoảng", "Trống" thì xóa */
function setRulePart(el){
  const r=findFilterNode(+el.dataset.rule);if(!r)return;const p=el.dataset.part,cleared={value:'',from:'',to:''};
  if(p==='key')Object.assign(r,{key:el.value,op:defaultOp(el.value)},cleared);
  else if(p==='op'){const keep=singleValueOp(el.value)&&singleValueOp(r.op);r.op=el.value;if(!keep)Object.assign(r,cleared)}
  else r[p]=el.value;
  tb().page=0;
}
/* điều kiện trống mới, trên cột lọc mặc định của bảng */
const blankRule=()=>newRule(cfg().defaultFilter,'',defaultOp(cfg().defaultFilter));

// bấm các nút của module này
onClick('pop',(d,el,e)=>{const opening=ui.pop!==d.pop;ui.pop=opening?d.pop:null;if(opening){const r=el.getBoundingClientRect();ui.popAt={top:r.bottom+6,right:innerWidth-r.right}}if(opening&&d.pop==='filter'&&!tb().filters.children.length)tb().filters.children.push(blankRule());return true});
onClick('sortadd',(d,el,e)=>{tb().sorting.push({id:d.sortadd,desc:false});tb().page=0;return true});
onClick('sortclear',(d,el,e)=>{tb().sorting=[];tb().page=0;return true});
onClick('sortrm',(d,el,e)=>{tb().sorting.splice(+d.sortrm,1);tb().page=0;return true});
onClick('sortmove',(d,el,e)=>{const [i,dir]=d.sortmove.split(':').map(Number);const j=i+dir;if(j>=0&&j<tb().sorting.length){const [r]=tb().sorting.splice(i,1);tb().sorting.splice(j,0,r);tb().page=0}return true});
onClick('ruleadd',(d,el,e)=>{findFilterNode(+d.ruleadd)?.children.push(blankRule());return true});
// thêm nhóm con: nối ngược với nhóm cha, có sẵn hai điều kiện trống
onClick('groupadd',(d,el,e)=>{const g=findFilterNode(+d.groupadd);if(g)g.children.push(newFilterGroup(g.join==='and'?'or':'and',[blankRule(),blankRule()]));return true});
onClick('joinflip',(d,el,e)=>{const g=findFilterNode(+d.joinflip);if(g){g.join=g.join==='and'?'or':'and';tb().page=0}return true});
onClick('ruleclear',(d,el,e)=>{tb().filters.children=[];tb().page=0;return true});
onClick('rulerm',(d,el,e)=>{removeFilterNode(tb().filters,+d.rulerm);tb().page=0;return true});
onClick('page',(d,el,e)=>{tb().page=+d.page;return true});

// gõ ô tìm kiếm, sửa điều kiện lọc, đổi cột / chiều sắp xếp
document.addEventListener('input',e=>{
  const el=e.target;
  if(el.dataset.fk==='q'){tb().q=el.value;tb().page=0;render();return}
  if(el.dataset.rule&&el.type!=='date'&&el.tagName==='INPUT'){setRulePart(el);render()}
});
document.addEventListener('change',e=>{
  const el=e.target;
  if(el.dataset.rule&&(el.tagName==='SELECT'||el.type==='date')){setRulePart(el);render();return}
  if(el.dataset.sorti){const r=tb().sorting[+el.dataset.sorti];if(el.dataset.part==='id')r.id=el.value;else r.desc=el.value==='desc';tb().page=0;render()}
});
