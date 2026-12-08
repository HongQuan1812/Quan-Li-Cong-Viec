/* Ô chọn nhiều trong danh sách dài (mặc định tích hết) (vd tên việc ở khung Công việc theo thành viên): nút ghi các lựa chọn đang chọn, bấm mở danh sách có ô tìm và ô tích.
   Ít lựa chọn, cố định (Năm / Tháng…) thì dùng segmented. Gõ ô tìm chỉ ẩn / hiện dòng, không vẽ lại trang; vẽ lại thì giữ chữ đang tìm. */

/* chữ đang gõ ở ô tìm của từng ô chọn (theo tên bảng nổi), để tích xong vẽ lại trang không mất chữ */
const pickSearchText={};

/**
 * @param o  {pop: tên bảng nổi (ui.pop) · label: tên ô (vd 'Việc') · attr: thuộc tính data-* của ô tích từng lựa chọn và của dòng "tất cả" (giá trị '')
 *            · options: [[giá trị, chữ]] · values: các giá trị đang tích · all: chữ trên nút khi tích đủ · none: chữ khi chưa tích gì
 *            · unit: đơn vị khi tích nhiều (vd 'việc') · bulk: thuộc tính data-* của hai nút Chọn tất cả ("1") / Bỏ chọn hết ("0")}
 * @returns  HTML
 */
function pickMenu({pop,label,attr,options,values,all,none,unit,bulk}){
  const open=ui.pop===pop;if(!open)delete pickSearchText[pop];
  const chosen=options.filter(([v])=>values.includes(v)),typed=normalizeText((pickSearchText[pop]||'').trim());
  const allChosen=chosen.length===options.length,current=allChosen?all:!chosen.length?none:chosen.length===1?chosen[0][1]:`${chosen.length} ${unit}`;

  // từng dòng: ô tích; dòng không khớp chữ đang tìm thì ẩn sẵn
  const item=([v,text])=>{const name=normalizeText(text);
    return `<label class="pickRow" data-pickname="${esc(name)}" ${typed&&!name.includes(typed)?'hidden':''}><input type="checkbox" ${attr}="${esc(v)}" ${values.includes(v)?'checked':''}><span>${esc(text)}</span></label>`};
  const bulkRow=`<div class="pickBulk"><button type="button" ${bulk}="1">Chọn tất cả</button><button type="button" ${bulk}="0">Bỏ chọn hết</button></div>`;
  const shown=options.filter(([,text])=>!typed||normalizeText(text).includes(typed)).length;

  return `<div class="popWrap pickMenu"><button type="button" class="toolButton ${allChosen?'':'on'}" data-pop="${pop}" aria-haspopup="dialog" aria-expanded="${open}" title="${esc(allChosen?all:chosen.map(c=>c[1]).join(', ')||none)}">${esc(label)}: <b class="pickCurrent">${esc(current)}</b>${icon('chevronDown',14,2)}</button>
    ${open?`<div class="popover pickList" role="dialog" aria-label="${esc(label)}">${searchField(`placeholder="Tìm" aria-label="Tìm ${esc(label.toLowerCase())}" value="${esc(pickSearchText[pop]||'')}" data-picksearch="${pop}" data-fk="pick-${pop}"`)}
      ${bulkRow}<div class="pickItems" role="group" aria-label="${esc(label)}">${options.map(item).join('')}</div><p class="pickNone" ${shown?'hidden':''}>Không có kết quả</p></div>`:''}</div>`;
}

// gõ ô tìm: ẩn các dòng không khớp (không phân biệt hoa thường, dấu), nhớ chữ đang gõ
document.addEventListener('input',e=>{
  const input=e.target.closest?.('[data-picksearch]');if(!input)return;
  pickSearchText[input.dataset.picksearch]=input.value;
  const typed=normalizeText(input.value.trim()),list=input.closest('.pickList');let shown=0;
  list.querySelectorAll('[data-pickname]').forEach(b=>{b.hidden=!!typed&&!b.dataset.pickname.includes(typed);shown+=!b.hidden});
  list.querySelector('.pickNone').hidden=shown>0;
});
