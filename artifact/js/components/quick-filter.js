/* Lọc nhanh khi bấm vào biểu đồ (chú thích, thanh, thẻ) */

/* các điều kiện có giá trị trên một cột ở tầng ngoài cùng của bộ lọc (bấm ô thống kê chỉ đụng tới tầng này, nhóm con giữ nguyên) */
const topRules=(table,key)=>table.filters.children.filter(r=>!isGroup(r)&&r.key===key&&ruleActive(r));
/* giá trị đang lọc bằng một điều kiện "=" duy nhất trên cột (để tô ô thống kê đang chọn) */
const soleFilter=key=>{const rs=topRules(tb(),key);return rs.length===1&&rs[0].op==='equals'?rs[0].value:''};
/* bấm ô thống kê: lọc bảng theo giá trị đó (thay điều kiện cùng cột ở tầng ngoài cùng), bấm lại thì bỏ */
function setQuickFilter(table,key,value,toggle=false){
  const rules=topRules(table,key);
  const on=toggle&&rules.length===1&&rules[0].op==='equals'&&rules[0].value===value;
  const g=table.filters;g.children=g.children.filter(r=>isGroup(r)||r.key!==key);
  if(!on)g.children.push(newRule(key,value));
  table.page=0;
}
function toggleQuickFilter(key,value){setQuickFilter(tb(),key,value,true)}
