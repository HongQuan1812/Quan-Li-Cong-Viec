/* Form Chia sẻ nguồn / tổ hợp cho nhóm khác */

/**
 * Form chia sẻ nguồn / tổ hợp cho các nhóm khác (nhóm được chia sẻ xem, trích việc được, không sửa được).
 * @param x  nguồn hoặc tổ hợp của nhóm đang chọn
 */
function openShareForm(x){
  // chỉ nhóm mình ở hoặc nhóm công khai; nhóm riêng tư khác đã được chia sẻ trước đó không hiện, vẫn giữ khi lưu
  const others=shareableTeams(x.team),hidden=(x.shared||[]).filter(id=>!others.some(T=>T.id===id));
  openModal('Chia sẻ cho nhóm khác',`
  <form class="f" id="shf" novalidate><b>${esc(x.title)}</b>
  ${others.length?formField('Nhóm được chia sẻ',`<div class="choiceList" role="group" aria-label="Nhóm">${others.map(T=>`<label class="choice"><input type="checkbox" name="teams" value="${T.id}" ${(x.shared||[]).includes(T.id)?'checked':''}>${esc(T.name)}</label>`).join('')}</div>`,{tag:'div',hint:'Nhóm được chia sẻ xem và trích việc được, không sửa, không xóa được.'}):'<p class="demo">Chưa có nhóm nào khác.</p>'}
  ${formButtons('Lưu')}</form>`);
  $('shf').onsubmit=e=>{e.preventDefault();const teams=[...hidden,...new FormData(e.target).getAll('teams')];
    change(()=>{x.shared=teams},'Đã lưu chia sẻ','share'+x.id);closeModal()};
}

// bấm các nút của module này
onClick('share',(d,el,e)=>{const x=srcOf(d.share)||grpOf(d.share);if(!canShareItem(x))return false;openShareForm(x);return false});
