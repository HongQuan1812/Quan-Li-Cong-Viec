/* Bảng đang xem: tìm, sắp xếp, lọc, phân trang, tô chữ khớp */

const tableKey=()=>({nguon:'sources',tohop:'groups',cuatoi:'mine',thanhvien:'members',thietlap:'roles',nguoidung:'users',lich:'calendar',tintuc:'news',tintoi:'myNews',lichtoi:'myCalendar',nguonct:'linked',tohopct:'linked'})[ui.view]||'tasks';
const cfg=()=>TABLES[tableKey()];
const tb=()=>ui.ts[tableKey()];
const sortFields=()=>cfg().fields.filter(f=>f.sort);
const field=k=>cfg().fields.find(f=>f.key===k);
/* điều kiện lọc dùng được theo kiểu cột: [điều kiện, tên hiện]; điều kiện đầu là điều kiện chọn sẵn.
   Cột chữ lọc bằng chữ gõ vào, không liệt kê giá trị có trong dữ liệu (dữ liệu nhiều thì danh sách dài, phải đọc hết mới dựng được) */
const FILTER_OPS={text:[['contains','Chứa'],['startsWith','Bắt đầu bằng'],['endsWith','Kết thúc bằng'],['equals','='],['empty','Trống']],date:[['equals','='],['range','Trong khoảng']],select:[['equals','=']]};
const filterOps=f=>FILTER_OPS[f.type]||FILTER_OPS.select;
const defaultOp=key=>filterOps(field(key))[0][0];
/* điều kiện không cần giá trị (Trống) và điều kiện cần hai ô (Trong khoảng); còn lại một ô giá trị */
const NO_VALUE_OPS=['empty'],TWO_VALUE_OPS=['range'];
const singleValueOp=op=>!NO_VALUE_OPS.includes(op)&&!TWO_VALUE_OPS.includes(op);
/* một điều kiện lọc; thêm từ bảng Lọc thì truyền defaultOp của cột, bấm ô thống kê thì "=" */
const newRule=(key,value='',op='equals')=>({id:nextRuleId++,key,op,value,from:'',to:''});
const isGroup=n=>Array.isArray(n.children);
/* điều kiện / nhóm có tác dụng chưa: điều kiện chưa có giá trị, nhóm chưa có điều kiện nào có giá trị thì không lọc gì, không được đếm */
const ruleActive=r=>NO_VALUE_OPS.includes(r.op)||(r.op==='range'?!!(r.from||r.to):r.value!=='');
const nodeActive=n=>isGroup(n)?n.children.some(nodeActive):ruleActive(n);
/* mọi điều kiện đang có tác dụng, kể cả trong nhóm con (để đếm, để biết cột nào đang lọc) */
const activeRules=(g=tb().filters)=>g.children.flatMap(n=>isGroup(n)?activeRules(n):ruleActive(n)?[n]:[]);
/* tìm một mục trong cây lọc của bảng đang xem theo số định danh */
function findFilterNode(id,g=tb().filters){
  if(g.id===id)return g;
  for(const n of g.children){const hit=n.id===id?n:isGroup(n)&&findFilterNode(id,n);if(hit)return hit}
  return null;
}
/* bỏ một mục khỏi cây lọc; nhóm con không còn mục nào thì bỏ luôn (nhóm gốc thì giữ, thành bộ lọc trống) */
function removeFilterNode(g,id){
  g.children=g.children.filter(n=>n.id!==id);
  g.children.forEach(n=>{if(isGroup(n))removeFilterNode(n,id)});
  g.children=g.children.filter(n=>!isGroup(n)||n.children.length);
}
/* các chữ của một ô cột chữ: cột có nhiều tên (vd Nguồn: tổ hợp và các nguồn) khai báo texts, còn lại một chữ từ get */
const cellTexts=(f,t)=>(f.texts?f.texts(t):[f.get(t)]).filter(Boolean);
/**
 * Dòng có thỏa một điều kiện lọc không.
 * Chữ: một trong các chữ của ô chứa / bắt đầu bằng / kết thúc bằng / bằng chữ đã gõ, không phân biệt hoa thường và dấu; Trống: ô không có chữ nào.
 * @param t  dòng · @param r  điều kiện
 * @returns  true nếu thỏa
 */
function matchRule(t,r){
  const f=field(r.key);
  if(f.match)return f.match(t,r.value);

  // cột chữ
  if(f.type==='text'){
    const cells=cellTexts(f,t).map(normalizeText),typed=normalizeText(r.value.trim());
    if(r.op==='empty')return !cells.length;
    if(r.op==='contains')return cells.some(c=>c.includes(typed));
    if(r.op==='startsWith')return cells.some(c=>c.startsWith(typed));
    if(r.op==='endsWith')return cells.some(c=>c.endsWith(typed));
    return cells.some(c=>c===typed);
  }

  // cột ngày, cột chọn
  const v=f.get(t)||'';
  if(f.type==='date'&&r.op==='range'){const day=v.slice(0,10);return !!v&&(!r.from||day>=r.from)&&(!r.to||day<=r.to)}
  return v===r.value;
}
/**
 * Dòng có thỏa một mục lọc không: điều kiện thì so ô của cột; nhóm thì các mục có tác dụng nối bằng Và / Hoặc (không còn mục nào: thỏa).
 * @param t  dòng · @param n  điều kiện hoặc nhóm (mặc định nhóm gốc của bảng đang xem)
 * @returns  true nếu thỏa
 */
function matchFilters(t,n=tb().filters){
  if(!isGroup(n))return matchRule(t,n);
  const used=n.children.filter(c=>nodeActive(c)&&(isGroup(c)||field(c.key)));
  if(!used.length)return true;
  return n.join==='or'?used.some(c=>matchFilters(t,c)):used.every(c=>matchFilters(t,c));
}
/**
 * So sánh hai công việc theo các dòng sắp xếp; chưa chọn thì xếp hạn gần nhất lên trên.
 * @returns  số âm / 0 / dương như Array.sort
 */
function compareTasks(a,b){
  const rules=tb().sorting.length?tb().sorting:[cfg().defaultSort];
  for(const r of rules){
    const f=field(r.id);const va=(f.sortVal||f.get)(a)||'',vb=(f.sortVal||f.get)(b)||'';
    if(va===vb)continue;
    if(!va)return 1;if(!vb)return -1; // ô trống luôn xuống cuối
    const c=va.localeCompare(vb,'vi',{numeric:true});
    return r.desc?-c:c;
  }
  return String(a.id).localeCompare(String(b.id),'vi',{numeric:true});
}
/* Bộ lọc, tìm kiếm và phân trang dùng chung cho các danh sách. */
function listRows(items,searchFields){
  const query=tb().q.trim().toLowerCase();
  return items.filter(item=>matchFilters(item))
    .filter(item=>!query||searchFields(item).join(' ').toLowerCase().includes(query)).sort(compareTasks);
}
function pageSlice(rows){
  const pages=Math.max(1,Math.ceil(rows.length/PAGE_SIZE));
  if(tb().page>=pages)tb().page=pages-1;
  return rows.slice(tb().page*PAGE_SIZE,(tb().page+1)*PAGE_SIZE);
}
/* tô vàng chữ khớp ô tìm kiếm (như Highlight của cổng) */
function hl(s){
  s=String(s??'');const q=tb().q.trim().toLowerCase();if(!q)return esc(s);
  let out='',i=0;const low=s.toLowerCase();
  for(let j=low.indexOf(q);j>=0;j=low.indexOf(q,i)){out+=esc(s.slice(i,j))+'<mark>'+esc(s.slice(j,j+q.length))+'</mark>';i=j+q.length}
  return out+esc(s.slice(i));
}
