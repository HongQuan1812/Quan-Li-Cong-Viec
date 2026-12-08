/* Ô chọn nguồn / tổ hợp của việc: tìm, tích, tạo mới ngay trong form */

/**
 * Một dòng nguồn trong ô chọn nguồn.
 * @param source  nguồn · @param checked  đang tích không · @param isNew  nguồn vừa tạo trong form, chưa lưu
 * @returns       HTML dòng chọn
 */
const srcChoice=(source,checked,isNew=false,single=false)=>`<label class="choice" data-search="${esc((source.title+' '+source.type).toLowerCase())}"><input type="${single?'radio':'checkbox'}" name="srcs" value="${esc(source.id)}" ${checked?'checked':''}><span class="choiceText">${esc(source.title)}<small>${esc(source.type)} · ${fmt(source.date)}${pickTeamNote(source)}${srcFileNote(source)}</small></span>${isNew?'<span class="newTag">Mới</span>':''}</label>`;
/**
 * Ô Nguồn của form việc: tìm nguồn, tích một hoặc nhiều nguồn, hoặc thêm nguồn mới (mở form Thêm nguồn).
 * @param sel  id các nguồn đang gắn
 * @returns    HTML ô chọn nguồn
 */
const srcPicker=sel=>formField('Nguồn',srcPickBody(sel),{name:'srcs',tag:'div'});
/* phần chọn nguồn riêng lẻ: ô tìm, danh sách tích, nút Thêm nguồn */
/* single: chỉ chọn một nguồn (form việc; muốn nhiều nguồn thì chọn tổ hợp) */
const srcPickBody=(sel,single=false)=>`<div class="srcPick"${single?' data-single':''}>
  ${searchField('class="srcSearch" placeholder="Tìm nguồn theo tên…" aria-label="Tìm nguồn" autocomplete="off"')}
  <div class="choiceList" data-field="srcs" role="group" aria-label="Nguồn">${[...pickSources()].sort((x,y)=>(sel||[]).includes(y.id)-(sel||[]).includes(x.id)||String(y.date).localeCompare(String(x.date))).map((x,i)=>srcChoice(x,single?(sel||[])[0]===x.id:(sel||[]).includes(x.id),false,single)).join('')}<p class="srcEmpty" hidden>Không có nguồn nào khớp.</p></div>
  <small>${single?'Chọn một nguồn. Cần nhiều nguồn thì chọn <b>Tổ hợp nguồn</b>.':'Chọn một hoặc nhiều nguồn, hoặc thêm nguồn mới.'}</small>
  ${canEditSources()?'<button type="button" class="btn" data-addsrc>+ Thêm nguồn</button>':''}</div>`;
/**
 * Ô Nguồn của form việc: chọn nguồn riêng lẻ, hoặc chọn một tổ hợp nguồn (việc khi đó thuộc tổ hợp, gắn với mọi nguồn của tổ hợp).
 * @param t  việc đang sửa (srcs, grp)
 * @returns  HTML ô Nguồn
 */
/* một lựa chọn trong danh sách tổ hợp: tên (số nguồn) */
/* một tổ hợp trong danh sách chọn (giống dòng nguồn): tên, số nguồn và tệp riêng */
const grpChoice=(g,checked,isNew=false)=>`<label class="choice" data-search="${esc(g.title.toLowerCase())}"><input type="radio" name="grp" value="${esc(g.id)}" ${checked?'checked':''}><span class="choiceText">${esc(g.title)}<small>Tổ hợp · ${g.srcs.length} nguồn${g.files?.length?` · ${g.files.length} tệp riêng`:''}${pickTeamNote(g)}${grpFileNote(g)}</small></span>${isNew?'<span class="newTag">Mới</span>':''}</label>`;
const taskSrcField=t=>{const byGroup=!!t.grp;
  return formField('Nguồn',`${modeSwitch({name:'srcmode',label:'Cách chọn nguồn',options:[['src','Nguồn riêng lẻ'],['grp','Tổ hợp nguồn']],value:byGroup?'grp':'src'})}
  <div data-srcmodebox="src" ${byGroup?'hidden':''}>${srcPickBody(byGroup?[]:t.srcs,true)}</div>
  <div class="grpPick" data-srcmodebox="grp" ${byGroup?'':'hidden'}>${searchField('class="grpSearch" placeholder="Tìm tổ hợp theo tên…" aria-label="Tìm tổ hợp" autocomplete="off"')}
  <div class="choiceList" data-field="grp" role="radiogroup" aria-label="Tổ hợp nguồn">${[...pickGroups()].sort((x,y)=>(y.id===t.grp)-(x.id===t.grp)||String(y.createdAt).localeCompare(String(x.createdAt))).map(g=>grpChoice(g,t.grp===g.id)).join('')}<p class="grpEmptyPick" hidden>Không có tổ hợp nào khớp.</p></div>
  <small>Chọn một tổ hợp; nguồn và tệp riêng của tổ hợp hiện bên dưới.</small>
  <div class="grpSrcList" role="group" aria-label="Nguồn của tổ hợp" hidden></div>
  ${canEditSources()?'<button type="button" class="btn" data-addgrp>+ Tạo tổ hợp</button>':''}</div>`,{name:'srcs',tag:'div'})};
/**
 * Gắn hành vi cho ô Nguồn của form việc: tìm nguồn, nút Thêm nguồn (lưu xong thì nguồn mới hiện đầu danh sách, tích sẵn).
 * @param form  thẻ form việc · @param onAdded  gọi sau khi thêm nguồn mới vào danh sách
 */
function bindSrcPicker(form,onAdded,defaultTitle){
  const pick=form.querySelector('.srcPick');if(!pick)return;
  const list=pick.querySelector('.choiceList');

  // tìm nguồn theo tên, loại
  const search=pick.querySelector('.srcSearch');
  const filterList=()=>{const q=search.value.trim().toLowerCase();let shown=0;
    list.querySelectorAll('.choice').forEach(c=>{c.hidden=!!q&&!c.dataset.search.includes(q);if(!c.hidden)shown++});
    list.querySelector('.srcEmpty').hidden=shown>0};
  search.oninput=filterList;
  search.onkeydown=e=>{if(e.key==='Enter')e.preventDefault()};

  // Thêm nguồn: mở form Thêm nguồn (tên lấy sẵn từ ô tìm); lưu xong thì đưa nguồn lên đầu danh sách, tích sẵn
  const addSrcBtn=pick.querySelector('[data-addsrc]');if(addSrcBtn)addSrcBtn.onclick=()=>{
    openSrcForm(source=>{list.insertAdjacentHTML('afterbegin',srcChoice(source,true,true,pick.hasAttribute('data-single')));search.value='';filterList();showFormErrors(form,{});onAdded?.()});
    // tên nguồn: lấy từ ô tìm; trống thì dùng tên mặc định theo công việc (tạo từ form việc), người dùng tự đổi được
    const titleInput=$('sf').querySelector('[name=title]');titleInput.value=search.value.trim()||(defaultTitle?defaultTitle():'');
  };
}
