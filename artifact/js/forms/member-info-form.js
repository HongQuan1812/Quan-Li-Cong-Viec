/* Form thông tin thành viên: trường, giá trị trong hồ sơ Tôi · điền thông tin cho nhóm (tự điền, hoặc lấy từ trang Tôi) · trường của nhóm · xem thông tin một thành viên */

/* ô nhập theo kiểu (trả lời dài: ô nhiều dòng; ngày: ô chọn ngày; số điện thoại, chuỗi số: bàn phím số; tệp: chọn tệp) */
const infoInput=(kind,name,value='',extra='')=>kind==='long'?`<textarea name="${name}" data-field="${name}" rows="4" ${extra}>${esc(value)}</textarea>`:kind==='file'?`<input type="file" name="${name}" data-field="${name}" ${extra}>`:`<input name="${name}" data-field="${name}" autocomplete="off" value="${esc(value)}" ${kind==='date'?'type="date"':kind==='email'?'type="email"':kind==='phone'||kind==='number'?'inputmode="numeric"':kind==='amount'?'inputmode="decimal"':''} ${extra}>`;
/* ô nhập cho trường của nhóm: câu chọn hiện các lựa chọn (Chọn một: nút tròn, Chọn nhiều: ô vuông), kiểu khác như infoInput */
const answerInput=(tf,name)=>isChoiceKind(tf.kind)?`<div class="choiceList" data-field="${name}" role="group">${(tf.options||[]).map(o=>`<label class="choice"><input type="${tf.kind==='multi'?'checkbox':'radio'}" name="${name}" value="${esc(o)}">${esc(o)}</label>`).join('')}</div>`:infoInput(tf.kind,name);
/* đọc giá trị một ô: tệp lấy tên tệp, Chọn nhiều nối các lựa chọn bằng dấu phẩy · @returns chuỗi */
const readInput=(data,name,kind)=>kind==='file'?(data.get(name)?.name||''):kind==='multi'?data.getAll(name).join(', '):String(data.get(name)||'').trim();
/* ô chọn kiểu: hồ sơ chỉ có kiểu lưu được; trường của nhóm có thêm Chọn một, Chọn nhiều */
/* ô chọn kiểu (cùng một ô cho trường ở trang Tôi và trường của nhóm): trang Tôi chỉ có kiểu nhập giá trị; nhóm có thêm Chọn một, Chọn nhiều */
const kindOptions=kinds=>kinds.map(([value,text])=>({value,text}));
const kindSelect=(sel,disabled=false,team=false)=>groupSelect({name:'kind',value:sel,label:'Kiểu',disabled,
  groups:team?[{label:'Nhập giá trị',options:kindOptions(INFO_KINDS)},{label:'Chọn từ danh sách của nhóm',options:kindOptions(CHOICE_KINDS)}]:[{label:'',options:kindOptions(INFO_KINDS)}]});

/**
 * Ô nhập một giá trị của hồ sơ. Thêm từ form điền cho nhóm (tf) thì nhập như câu hỏi của nhóm: câu chọn hiện các lựa chọn, tệp dùng khung kéo thả theo định dạng của nhóm.
 * @param kind  kiểu trường · @param value  giá trị đang có · @param tf  trường của nhóm (không bắt buộc) · @returns  HTML
 */
const valueControl=(kind,value,tf)=>tf&&isChoiceKind(tf.kind)?answerInput(tf,'value')
  :kind==='file'?`<div data-valuefile>${filePick('Chọn tệp',true,tf?`${acceptText(tf.accept||DEFAULT_FILE_ACCEPT)} · tối đa ${tf.maxMB||DEFAULT_MAX_MB} MB`:FILE_HINT).replace('class="dropZone"','class="dropZone" data-field="value"')}</div>`
  :infoInput(kind,'value',value,tf?.placeholder?`placeholder="${esc(tf.placeholder)}"`:'');
/**
 * Gắn khung chọn tệp cho ô giá trị (nếu là tệp). @returns  danh sách tệp đang chọn (mảng sống), hoặc null
 */
const bindValueFile=(form,kind,tf,current)=>kind==='file'?bindFilePick(form.querySelector('[data-valuefile]'),current?[{id:current.file?.id||'info-'+current.id,name:current.v,size:current.file?.size||0}]:[],true,tf?{accept:tf.accept||DEFAULT_FILE_ACCEPT,maxMB:tf.maxMB||DEFAULT_MAX_MB}:null):null;
/**
 * Đọc và kiểm giá trị vừa nhập. @returns  {v, file?, error}
 */
function readValue(data,kind,tf,files){
  const file=files?.[0],v=kind==='file'?file?.name||'':readInput(data,'value',tf&&isChoiceKind(tf.kind)?tf.kind:kind);
  const error=!v?checkInfo(tf?.kind||kind,''):checkInfo(kind,v)||(tf&&!fitsField(tf,v)?'Chọn một lựa chọn.':'');
  return {v,error,...(file?{file:{id:file.id,size:file.size}}:{})};
}

/**
 * Thêm / sửa một trường trong hồ sơ Tôi: tên trường, kiểu (đã có giá trị thì không đổi kiểu), giá trị đầu tiên khi thêm.
 * Mở từ form điền cho nhóm (opts.tf): kiểu cố định theo trường của nhóm, tên điền sẵn, giá trị đầu tiên bắt buộc; lưu xong gọi opts.onSaved(trường, giá trị).
 * @param fieldId  trường đang sửa; bỏ trống là thêm trường mới · @param opts  {tf, onSaved}
 */
function openInfoFieldForm(fieldId,{tf=null,onSaved=null}={}){
  const P=profileOf(),f=fieldId&&infoFieldOf(ui.me,fieldId),fixedKind=tf?profileKind(tf.kind):null;
  openModal(f?'Sửa trường':tf?'Thêm trường vào trang Tôi':'Thêm trường',`<form class="f" id="inff" novalidate>
   <div class="tfTop">
   ${formField('Tên trường',`<input name="label" data-field="label" autocomplete="off" placeholder="VD: Số điện thoại, MSSV" value="${esc(f?.label||tf?.label||'')}">`,{req:true,name:'label'})}
   ${formField('Kiểu',kindSelect(fixedKind||f?.kind||'text',!!fixedKind||!!f?.values.length),{name:'kind',hint:f?.values.length?'Trường đã có giá trị, không đổi kiểu được.':fixedKind?'Theo kiểu trường của nhóm.':''})}
   </div>
   ${f?'':formField(tf?'Giá trị':'Giá trị đầu tiên',`<div data-firstval>${valueControl(fixedKind||'text','',tf)}</div>`,{req:!!tf,name:'value',tag:'div',hint:tf?'':'Không bắt buộc.'})}
   ${formButtons(f?'Lưu':'Thêm trường')}</form>`);
  const form=$('inff');let files=bindValueFile(form,fixedKind,tf);
  // đổi kiểu thì đổi ô giá trị đầu tiên theo
  form.kind?.addEventListener('change',()=>{const box=form.querySelector('[data-firstval]');if(box){box.innerHTML=valueControl(form.kind.value,'');files=bindValueFile(form,form.kind.value)}});
  form.onsubmit=e=>{e.preventDefault();const data=new FormData(form),label=data.get('label').trim(),kind=fixedKind||(f?.values.length?f.kind:data.get('kind')),errors={};
    const value=f?{v:''}:readValue(data,kind,tf,files);
    if(!label)errors.label='Nhập tên trường.';
    else if(P.fields.some(x=>x!==f&&infoKey(x.label)===infoKey(label)))errors.label='Trang Tôi đã có trường này. Thêm giá trị vào trường đó.';
    if(!f&&(value.v||tf)&&value.error)errors.value=value.error;
    if(!showFormErrors(form,errors))return;
    let saved=null;
    if(f)Object.assign(f,{label,kind});
    else{const {error,...stored}=value;saved=value.v?{id:'v'+(db.next++),note:'',...stored}:null;
      P.fields.push({id:'f'+(db.next++),label,kind,values:saved?[saved]:[]})}
    save();closeModal();toast(f?'Đã lưu trường':`Đã thêm trường “${label}” vào trang Tôi`);
    if(onSaved)onSaved(P.fields.at(-1),saved);else render()};
}
/**
 * Thêm / sửa một giá trị của một trường: giá trị, nhãn ngắn (vd Cá nhân, Công việc).
 * @param fieldId  trường · @param valueId  giá trị đang sửa; bỏ trống là thêm
 * @param onSaved  gọi với giá trị vừa lưu (dùng khi thêm từ form điền thông tin cho nhóm) · @param tf  trường của nhóm đang điền (ô nhập theo câu hỏi của nhóm)
 */
function openInfoValueForm(fieldId,valueId,onSaved,tf=null){
  const f=infoFieldOf(ui.me,fieldId),val=valueId&&f.values.find(x=>x.id===valueId);
  const uses=val?valueUses(ui.me,val.id):[];
  openModal(`${val?'Sửa':'Thêm'} giá trị · ${esc(f.label)}`,`<form class="f" id="invf" novalidate>
   ${formField(esc(f.label),valueControl(f.kind,val?.v||'',tf),{req:true,name:'value',tag:'div'})}
   ${formField('Nhãn',`<input name="note" autocomplete="off" placeholder="VD: Cá nhân, Công việc" value="${esc(val?.note||'')}">`,{name:'note',hint:'Không bắt buộc. Phân biệt khi trường có nhiều giá trị.'})}
   ${uses.length?`<p class="infoNote">${icon('info',14)} Nhóm đang dùng: ${uses.map(x=>`<b>${esc(x.team.name)}</b>`).join(', ')}.</p>`:''}
   ${formButtons(val?'Lưu':'Thêm')}</form>`);
  const form=$('invf'),files=bindValueFile(form,f.kind,tf,val);
  form.onsubmit=e=>{e.preventDefault();const data=new FormData(form),{error,...value}=readValue(data,f.kind,tf,files),note=data.get('note').trim();
    if(!showFormErrors(form,error?{value:error}:{}))return;
    const saved=val?Object.assign(val,value,{note}):{id:'v'+(db.next++),...value,note};
    if(!val)f.values.push(saved);
    save();closeModal();toast(val?'Đã lưu giá trị':'Đã thêm giá trị vào trang Tôi');if(onSaved)onSaved(saved);else render()};
}

/* một ô lựa chọn trong khối Các lựa chọn: dấu tròn (Chọn một) / vuông (Chọn nhiều), ô chữ, nút xóa */
const optionRow=option=>`<div class="optRow"><span class="optMark" aria-hidden="true"></span><input name="opt" autocomplete="off" placeholder="Lựa chọn" aria-label="Lựa chọn" value="${esc(option)}"><button type="button" class="x isDanger" data-optrm aria-label="Xóa lựa chọn" title="Xóa"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>`;

/**
 * Thêm / sửa một trường thông tin của nhóm (người quản lí nhóm), như soạn một câu hỏi ở trình soạn loại đơn:
 * tên trường, kiểu, mô tả ngắn, chữ gợi ý (kiểu gõ chữ), khối cài đặt riêng theo kiểu
 * (Chọn một / Chọn nhiều: các lựa chọn · Tệp: định dạng cho phép, dung lượng tối đa), công tắc Bắt buộc.
 * @param tfId  trường đang sửa; bỏ trống là thêm
 */
function openTeamFieldForm(tfId){
  const T=teamOf(ui.team),tf=tfId&&teamInfoFields(T.id).find(x=>x.id===tfId);
  const linked=tf?T.members.filter(m=>m.info?.[tf.id]).length:0,kind0=tf?.kind||'text';
  const options0=tf?.options?.length?tf.options:['',''],accept0=tf?.accept||DEFAULT_FILE_ACCEPT;
  openModal(tf?'Sửa trường':'Thêm trường',`<form class="f tfForm" id="tff" novalidate>
   <div class="tfTop">
    ${formField('Tên trường',`<input name="label" data-field="label" autocomplete="off" placeholder="VD: Số điện thoại, MSSV" value="${esc(tf?.label||'')}">`,{req:true,name:'label'})}
    ${formField('Kiểu',kindSelect(kind0,linked>0,true),{name:'kind',hint:linked?`${linked} thành viên đã điền, không đổi kiểu được.`:''})}
   </div>
   ${formField('Mô tả ngắn',`<input name="help" autocomplete="off" placeholder="Làm rõ trường này" value="${esc(tf?.help||'')}">`,{name:'help'})}
   <div data-phbox>${formField('Chữ gợi ý trong ô trả lời',`<input name="placeholder" autocomplete="off" placeholder="VD: 0901 234 567" value="${esc(tf?.placeholder||'')}">`,{name:'placeholder'})}</div>
   <div class="tfSettings" data-choicebox>
    <div class="tfSetHead"><span>Các lựa chọn<span class="reqMark" aria-hidden="true"> *</span></span><span data-optcount></span></div>
    <div class="optList" data-optlist data-field="opts">${options0.map(optionRow).join('')}</div>
    <button type="button" class="btn ghost optAdd" data-optadd>+ Thêm lựa chọn</button>
    <span class="fieldError" role="alert" data-err="opts" hidden></span>
   </div>
   <div class="tfSettings" data-filebox>
    <div class="tfFileGrid">
     <div class="tfFormats"><span class="tfSetHead"><span>Định dạng cho phép<span class="reqMark" aria-hidden="true"> *</span></span></span>
      <div class="tfChecks" data-field="accept">${FILE_FORMAT_GROUPS.map(([exts,label],i)=>`<label class="tfCheck"><input type="checkbox" name="fmt" value="${i}" ${exts.every(x=>accept0.includes(x))?'checked':''}>${label}</label>`).join('')}</div>
      <span class="fieldError" role="alert" data-err="accept" hidden></span></div>
     ${formField('Tối đa mỗi tệp (MB)',`<input type="number" name="maxMB" data-field="maxMB" min="1" max="${MAX_MB_LIMIT}" value="${tf?.maxMB||DEFAULT_MAX_MB}">`,{name:'maxMB'})}
    </div>
   </div>
   <label class="tfSwitch"><input type="checkbox" role="switch" name="req" ${!tf||tf.req?'checked':''}><span class="swTrack" aria-hidden="true"></span>Bắt buộc trả lời</label>
   ${formButtons(tf?'Lưu':'Thêm trường')}</form>`);
  const form=$('tff'),optList=form.querySelector('[data-optlist]');

  // hiện khối theo kiểu: chữ gợi ý (kiểu gõ chữ), các lựa chọn (Chọn một / Chọn nhiều), cài đặt tải tệp (Tệp)
  const showKind=()=>{const kind=linked?tf.kind:form.kind.value;
    form.querySelector('[data-phbox]').hidden=!PLACEHOLDER_KINDS.includes(kind);
    form.querySelector('[data-choicebox]').hidden=!isChoiceKind(kind);
    form.querySelector('[data-filebox]').hidden=kind!=='file';
    optList.classList.toggle('isMulti',kind==='multi')};
  // đếm lựa chọn; còn một ô thì không xóa được
  const syncOptions=()=>{const rows=optList.querySelectorAll('.optRow');
    form.querySelector('[data-optcount]').textContent=`${rows.length} lựa chọn`;
    rows.forEach(row=>row.querySelector('[data-optrm]').disabled=rows.length<2)};
  // thêm ô lựa chọn sau một ô (bỏ trống: cuối danh sách), đưa con trỏ vào
  const addOption=(after,text='')=>{const holder=document.createElement('div');holder.innerHTML=optionRow(text);const row=holder.firstElementChild;
    after?after.after(row):optList.append(row);syncOptions();row.querySelector('input').focus();return row};
  const removeOption=row=>{if(optList.children.length<2)return;const prev=row.previousElementSibling||row.nextElementSibling;row.remove();syncOptions();
    const input=prev?.querySelector('input');if(input){input.focus();input.setSelectionRange(input.value.length,input.value.length)}};
  showKind();syncOptions();
  form.kind?.addEventListener('change',showKind);

  // soạn lựa chọn bằng bàn phím như danh sách: Enter ở cuối ô thêm ô dưới, Enter / Backspace ở ô trống thì bỏ ô, ↑ ↓ chuyển ô
  form.querySelector('[data-optadd]').onclick=()=>addOption();
  optList.addEventListener('click',e=>{const b=e.target.closest('[data-optrm]');if(b)removeOption(b.closest('.optRow'))});
  optList.addEventListener('keydown',e=>{const input=e.target.closest('input[name=opt]');if(!input||e.isComposing)return;const row=input.closest('.optRow'),empty=!input.value.trim();
    if(e.key==='Enter'){e.preventDefault();if(empty)removeOption(row);else if(input.selectionStart===input.value.length)addOption(row);return}
    if(e.key==='Backspace'&&input.value===''){e.preventDefault();removeOption(row);return}
    const next=e.key==='ArrowUp'?row.previousElementSibling:e.key==='ArrowDown'?row.nextElementSibling:null;
    if(next){e.preventDefault();next.querySelector('input').focus()}});
  // dán nhiều dòng: mỗi dòng một lựa chọn
  optList.addEventListener('paste',e=>{const input=e.target.closest('input[name=opt]');if(!input)return;
    const lines=e.clipboardData.getData('text').split(/\r?\n/).map(s=>s.trim()).filter(Boolean);if(lines.length<2)return;
    e.preventDefault();let row=input.closest('.optRow');
    if(input.value.trim())row=addOption(row,lines.shift());else input.value=lines.shift();
    lines.forEach(line=>{row=addOption(row,line)})});

  form.onsubmit=e=>{e.preventDefault();const data=new FormData(form),label=data.get('label').trim(),kind=linked?tf.kind:data.get('kind'),errors={};
    const options=[...new Set(data.getAll('opt').map(s=>String(s).trim()).filter(Boolean))];
    const accept=data.getAll('fmt').flatMap(i=>FILE_FORMAT_GROUPS[i][0]),maxMB=Math.round(Number(data.get('maxMB')));
    if(!label)errors.label='Nhập tên trường.';
    if(isChoiceKind(kind)){if(options.length<2)errors.opts='Ít nhất 2 lựa chọn.';else if(options.some(o=>o.includes(',')))errors.opts='Lựa chọn không được có dấu phẩy.'}
    if(kind==='file'){if(!accept.length)errors.accept='Chọn ít nhất một định dạng.';if(!(maxMB>=1&&maxMB<=MAX_MB_LIMIT))errors.maxMB=`Từ 1 đến ${MAX_MB_LIMIT} MB.`}
    if(!showFormErrors(form,errors))return;

    // chỉ giữ cài đặt hợp với kiểu
    const help=String(data.get('help')||'').trim(),placeholder=String(data.get('placeholder')||'').trim();
    const fieldInput={label,kind,req:!!data.get('req'),...(help?{help}:{}),...(placeholder&&PLACEHOLDER_KINDS.includes(kind)?{placeholder}:{}),
      ...(isChoiceKind(kind)?{options}:{}),...(kind==='file'?{accept,maxMB}:{})};
    if(tf){['help','placeholder','options','accept','maxMB'].forEach(k=>delete tf[k]);Object.assign(tf,fieldInput)}
    else (T.infoFields=T.infoFields||[]).push({id:'tf'+(db.next++),...fieldInput});
    save();closeModal();
    const missing=T.members.filter(m=>missingInfo(T.id,m.user).length).length;
    toast((tf?'Đã lưu trường':'Đã thêm trường')+(missing?`. ${missing} thành viên đang thiếu thông tin.`:''));render()};
}
/* bỏ một trường của nhóm (có hoàn tác); giá trị trong hồ sơ của thành viên giữ nguyên */
function removeTeamField(tfId){
  const T=teamOf(ui.team),tf=teamInfoFields(T.id).find(x=>x.id===tfId);if(!tf)return;
  change(()=>{T.infoFields=T.infoFields.filter(x=>x!==tf);T.members.forEach(m=>{if(m.info)delete m.info[tf.id]})},`Đã bỏ trường ${tf.label}.`,'team'+T.id);
}
/**
 * Thông tin của một thành viên cho nhóm, như lá đơn ở cổng xử lí đơn: hai chế độ.
 * Xem: câu trả lời dạng chữ trong khung xám, câu chọn hiện các lựa chọn (khóa); thông tin của mình thì ghi nguồn và có nút Sửa.
 * Sửa: mỗi trường chọn nguồn giá trị:
 *   Tự điền: ô nhập theo kiểu, chỉ lưu cho nhóm này (không vào trang Tôi);
 *   Từ trang Tôi: chọn một giá trị theo trường (nhóm thấy giá trị đó); thêm giá trị vào một trường, tạo trường mới thì mở form của trang Tôi chồng lên, lưu xong chọn sẵn.
 * Chỉ chính chủ sửa được; người khác (kể cả Quản lí nhóm) chỉ xem.
 * @param teamId  nhóm · @param userId  thành viên (mặc định: mình)
 * @param mode  'view' (Xem thông tin) | 'edit' (Điền thông tin) · @param fromView  mở Sửa từ chế độ Xem: Hủy thì quay lại Xem
 * @param opts  {gate: true: còn thiếu thông tin bắt buộc khi mở trang nhóm, đóng mà chưa lưu thì ra khỏi trang nhóm (vẫn là thành viên)
 *              · join: {review}: điền để vào nhóm, lưu xong gọi onDone(info) thay vì lưu vào thành viên · onDone}
 */
function openMemberFillForm(teamId,userId=ui.me,mode='edit',fromView=false,opts={}){
  const T=teamOf(teamId),P=profileOf(userId),fields=teamInfoFields(teamId),mine=userId===ui.me,canEdit=mine;
  const editing=mode==='edit'&&canEdit;

  // giá trị đang có của từng trường: {src: 'own' | 'profile', ref, field, v, note, file, suggested}; sửa của mình mà chưa có thì gợi ý từ hồ sơ
  const current={};
  fields.forEach(tf=>{const got=memberInfo(teamId,userId,tf);
    if(got){current[tf.id]=got.own?{src:'own',...got.value}:{src:'profile',ref:memberOf(teamId,userId).info[tf.id],field:got.field,...got.value};return}
    const ref=editing?suggestInfo(teamId,tf):null,field=ref&&infoFieldOf(userId,ref.f),value=field?.values.find(x=>x.id===ref.v);
    current[tf.id]=value?{src:'profile',ref,field,...value,suggested:true}:null});
  // tệp đang dùng dạng {id, name, size} cho khung chọn tệp, danh sách tệp
  const fileOf=(tf,got)=>got&&{id:got.file?.id||'info-'+(got.ref?.v||tf.id),name:got.v,size:got.file?.size||0};

  // câu chọn: các lựa chọn, đánh dấu cái đã chọn (chế độ xem: khóa)
  const choiceBox=(tf,name,got)=>{const picked=got?(tf.kind==='multi'?splitChoices(got.v):[got.v]):[];
    return `<div class="choiceList ${editing?'':'choicesRO'}" data-field="${name}" role="group">${(tf.options||[]).map(o=>`<label class="choice"><input type="${tf.kind==='multi'?'checkbox':'radio'}" name="${name}" value="${esc(o)}" ${picked.includes(o)?'checked':''} ${editing?'':'disabled'}>${esc(o)}</label>`).join('')}</div>`};
  // chế độ xem: câu trả lời trong khung xám, chưa có thì —
  const readBox=(tf,got)=>got?`<p class="readBox">${esc(showInfo(tf.kind,got.v))}${got.note?` <span class="chip">${esc(got.note)}</span>`:''}</p>`:'<p class="readBox emptyValue">—</p>';
  // ô trả lời (sửa) hoặc câu trả lời (xem)
  const answerBox=tf=>{const got=current[tf.id],name='a-'+tf.id;
    if(isChoiceKind(tf.kind))return choiceBox(tf,name,got);
    // tệp: khung kéo thả như cổng (sửa), danh sách tệp bấm để xem (xem)
    if(tf.kind==='file')return editing?`<div data-filebox="${tf.id}">${filePick('Chọn '+esc(tf.label),true,`${acceptText(tf.accept||DEFAULT_FILE_ACCEPT)} · tối đa ${tf.maxMB||DEFAULT_MAX_MB} MB`).replace('class="dropZone"',`class="dropZone" data-field="${name}"`)}</div>`:got?`<ul class="fileList">${fileRow(fileOf(tf,got),false)}</ul>`:'<p class="readBox emptyValue">—</p>';
    if(!editing)return readBox(tf,got);
    return infoInput(tf.kind,name,got?.v||'',tf.placeholder?`placeholder="${esc(tf.placeholder)}"`:'')};

  // Từ trang Tôi: các giá trị dùng được, gom theo trường · thêm giá trị vào trường cùng kiểu · tạo trường mới
  const profileChoices=tf=>{const same=P.fields.filter(f=>f.kind===profileKind(tf.kind));
    const groups=same.map(f=>({f,values:f.values.filter(v=>fitsField(tf,v.v))})).filter(g=>g.values.length);
    // câu chọn: chỉ thêm vào trường cùng tên (trường chữ khác tên như Địa chỉ không hợp)
    const addable=isChoiceKind(tf.kind)?same.filter(f=>sameInfoName(f.label,tf.label)):same;
    return {groups,addable}};
  const pickValueOf=tf=>{const got=current[tf.id];return got?.src==='profile'?got.ref.f+'|'+got.ref.v:''};
  const pickSelect=tf=>{const {groups,addable}=profileChoices(tf);
    // mỗi trường một nhóm: các giá trị dùng được (nhãn ghi bên cạnh), nút thêm giá trị mới nằm cùng hàng tên trường; cuối cùng là tạo trường mới
    const fieldGroups=P.fields.map(f=>({label:f.label,
      options:(groups.find(g=>g.f===f)?.values||[]).map(v=>({value:f.id+'|'+v.id,text:showInfo(f.kind,v.v),sub:v.note})),
      action:addable.includes(f)?{value:'add|'+f.id,text:'+ Thêm giá trị mới'}:null}));
    return groupSelect({name:'pick-'+tf.id,value:pickValueOf(tf),placeholder:'Chọn giá trị',label:'Giá trị từ trang Tôi: '+tf.label,attrs:`data-infopick="${tf.id}"`,
      groups:[...fieldGroups,{label:'',options:[{value:'new',text:'+ Tạo trường mới',add:true}]}]})};
  // dòng cho biết giá trị được lưu ở đâu
  const srcNote=(tf,src,pick)=>{
    if(src==='own')return 'Chỉ lưu cho nhóm này, không lưu vào trang Tôi.';
    const f=pick&&infoFieldOf(userId,pick.split('|')[0]);
    return f?`Lấy từ trường “${esc(f.label)}” ở trang Tôi. Sửa ở trang Tôi thì nhóm thấy giá trị mới.`:'Chọn một giá trị ở trang Tôi, hoặc thêm mới.'};
  // một trường ở chế độ sửa: tên + nút chọn nguồn · mô tả · ô chọn giá trị (Từ trang Tôi) · tên trường mới · ô trả lời · nơi lưu
  const editQuestion=tf=>{const got=current[tf.id],src=got?.src||'own',pick=pickValueOf(tf);
    const seg=`<div class="seg srcSeg" role="radiogroup" aria-label="Nguồn giá trị: ${esc(tf.label)}">${[['own','Tự điền'],['profile','Từ trang Tôi']].map(([v,t])=>`<label><input type="radio" class="sr" name="src-${tf.id}" value="${v}" data-srcpick="${tf.id}" ${v===src?'checked':''}>${t}</label>`).join('')}</div>`;
    return `<div class="field srcField" data-srcfield="${tf.id}">
     <div class="srcHead"><span>${esc(tf.label)} <small class="chip">${kindLabel(tf.kind)}</small>${tf.req?'<span class="reqMark" aria-hidden="true"> *</span>':''}</span>${seg}</div>
     ${tf.help?`<small class="fieldHelp">${esc(tf.help)}</small>`:''}
     <div data-pickbox ${src==='profile'?'':'hidden'}>${pickSelect(tf)}<span class="fieldError" role="alert" data-err="pick-${tf.id}" hidden></span></div>
     <div data-answerbox ${src==='own'?'':'hidden'}>${answerBox(tf)}<span class="fieldError" role="alert" data-err="a-${tf.id}" hidden></span></div>
     <small class="srcNote" data-srcnote>${srcNote(tf,src,pick)}</small>
     ${got?.suggested?'<small>Gợi ý từ trang Tôi, kiểm tra lại.</small>':''}</div>`};
  // chế độ xem: thông tin của mình thì ghi nguồn
  const viewHint=tf=>{const got=current[tf.id];
    if(!got)return tf.req?'<span class="need">Thiếu</span>':'';
    return mine?(got.src==='own'?'Tự điền · chỉ lưu cho nhóm này.':`Từ trang Tôi · trường “${esc(got.field.label)}”.`):''};
  const question=tf=>editing?editQuestion(tf):formField(`${esc(tf.label)} <small class="chip">${kindLabel(tf.kind)}</small>`,(tf.help?`<small class="fieldHelp">${esc(tf.help)}</small>`:'')+answerBox(tf),{req:tf.req,name:'a-'+tf.id,tag:'div',hint:viewHint(tf)});

  // hàng nút: xem → Sửa (có quyền) · sửa → Hủy (quay lại xem hoặc đóng) + Lưu
  const submitLabel=opts.join?(opts.join.review?'Gửi yêu cầu':'Tham gia'):'Lưu thông tin';
  const buttons=editing?`<div class="formButtons"><button class="btn ghost" type="button" ${fromView?'data-backview':'data-mclose'}>${opts.gate?'Để sau':'Hủy'}</button><button class="btn pri" type="submit">${submitLabel}</button></div>`
    :canEdit?'<div class="formButtons"><button class="btn pri" type="button" data-toedit>Sửa</button></div>':'<p class="infoNote">Chỉ chính chủ sửa được.</p>';
  // vào nhóm / bị chặn ở trang nhóm: tiêu đề, dòng nói vì sao phải điền
  const title=opts.join?`Tham gia nhóm ${esc(T.name)}`:opts.gate?`Nhóm cần thông tin của bạn · ${esc(T.name)}`:`Thông tin của ${mine?'bạn':esc(nm(userId))} · ${esc(T.name)}`;
  const lead=opts.join?(opts.join.review?'Thông tin gửi kèm yêu cầu tham gia.':'Điền thông tin nhóm yêu cầu để tham gia.'):opts.gate?'Điền đủ trường bắt buộc để vào trang nhóm.':'';
  openModal(title,`<form class="f" id="mfill" novalidate>
   ${lead?`<p class="infoNote">${lead}</p>`:''}
   ${meta([['Họ tên',esc(nm(userId))],['Email',esc(userEmail(userId))]])}
   ${fields.length?fields.map(question).join(''):emptyNote('Nhóm chưa yêu cầu thông tin nào.')}
   ${fields.length?buttons:''}</form>`);
  const form=$('mfill');
  // bị chặn ở trang nhóm: đóng mà chưa lưu (✕, Ra khỏi nhóm, Esc, bấm ra ngoài) thì ra khỏi trang nhóm; đóng do đổi trang thì thôi
  let saved=false;
  if(opts.gate)modalStack[modalStack.length-1].onClose=all=>{if(!saved&&!all)leaveTeamPage(teamId)};

  // gắn khung chọn tệp cho từng trường Tệp (một tệp; chọn tệp khác là thay, gỡ được)
  const chosenFiles={};
  if(editing)fields.filter(tf=>tf.kind==='file').forEach(tf=>{const got=current[tf.id];chosenFiles[tf.id]=bindFilePick(form.querySelector(`[data-filebox="${tf.id}"]`),got?[fileOf(tf,got)]:[],true,{accept:tf.accept||DEFAULT_FILE_ACCEPT,maxMB:tf.maxMB||DEFAULT_MAX_MB})});

  // đổi nguồn / đổi giá trị chọn: hiện, ẩn ô chọn giá trị, ô trả lời; đổi dòng nơi lưu
  const sourceOf=tf=>form.querySelector(`[name="src-${tf.id}"]:checked`).value,pickOf=tf=>form.querySelector(`[name="pick-${tf.id}"]`).value;
  const refreshField=tf=>{const box=form.querySelector(`[data-srcfield="${tf.id}"]`),src=sourceOf(tf),pick=pickOf(tf);
    box.querySelector('[data-pickbox]').hidden=src!=='profile';
    box.querySelector('[data-answerbox]').hidden=src!=='own';
    box.querySelector('[data-srcnote]').innerHTML=srcNote(tf,src,pick)};
  // nhớ giá trị đang chọn ở trang Tôi (để vẽ lại ô chọn không mất)
  const rememberPick=tf=>{const pick=pickOf(tf);if(!pick)return;const [f,v]=pick.split('|'),field=infoFieldOf(userId,f),value=field?.values.find(x=>x.id===v);
    if(value)current[tf.id]={src:'profile',ref:{f,v},field,...value}};
  form.addEventListener('change',e=>{const id=e.target.dataset.srcpick||e.target.dataset.infopick;if(!id)return;
    const tf=fields.find(x=>x.id===id);if(e.target.dataset.infopick)rememberPick(tf);refreshField(tf);
    if(e.target.dataset.srcpick&&sourceOf(tf)==='profile')form.querySelector(`[data-srcfield="${tf.id}"] .gsBtn`).focus()});

  // + Thêm giá trị mới / + Tạo trường mới: mở form của trang Tôi chồng lên (như Thêm nguồn ở form việc); lưu xong thì giá trị mới được chọn sẵn
  form.addEventListener('gsaction',e=>{const tf=fields.find(x=>x.id===e.target.dataset.infopick);if(!tf)return;
    const useNew=(field,value)=>{if(!value)return;
      current[tf.id]={src:'profile',ref:{f:field.id,v:value.id},field,...value};
      // vẽ lại ô chọn của mọi trường đang lấy từ trang Tôi: trường khác cùng kiểu cũng thấy giá trị mới
      fields.forEach(x=>{const box=form.querySelector(`[data-srcfield="${x.id}"] [data-pickbox]`);if(!box)return;
        box.innerHTML=pickSelect(x)+`<span class="fieldError" role="alert" data-err="pick-${x.id}" hidden></span>`;refreshField(x)});
      form.querySelector(`[data-srcfield="${tf.id}"] .gsBtn`).focus()};
    if(e.detail==='new')openInfoFieldForm(null,{tf,onSaved:useNew});
    else{const fieldId=e.detail.slice(4);openInfoValueForm(fieldId,null,value=>useNew(infoFieldOf(userId,fieldId),value),tf)}});

  // chuyển chế độ: thay hộp thoại hiện tại, không xếp chồng
  const switchTo=(nextMode,nextFromView=false)=>{closeModal();openMemberFillForm(teamId,userId,nextMode,nextFromView)};
  form.addEventListener('click',e=>{
    if(e.target.closest('[data-toedit]'))switchTo('edit',true);
    else if(e.target.closest('[data-backview]'))switchTo('view')});

  form.onsubmit=e=>{e.preventDefault();if(!editing)return;const data=new FormData(form),plan={},errors={};
    // kiểm từng trường theo nguồn; tệp lấy từ khung chọn tệp
    fields.forEach(tf=>{const name='a-'+tf.id,src=sourceOf(tf),pick=pickOf(tf),file=chosenFiles[tf.id]?.[0];
      const answer=tf.kind==='file'?file?.name||'':readInput(data,name,tf.kind);
      plan[tf.id]={src,pick,answer,file};
      if(src==='profile'){if(!pick&&tf.req)errors['pick-'+tf.id]='Chọn một giá trị, hoặc thêm mới.';return}
      // tự điền bỏ trống: trường không bắt buộc thì bỏ
      if(!answer){if(tf.req)errors[name]=checkInfo(tf.kind,'');return}
      const error=checkInfo(profileKind(tf.kind),answer);if(error)errors[name]=error});
    if(!showFormErrors(form,errors))return;

    // lưu: tự điền giữ ở nhóm · từ trang Tôi thì nối tới giá trị đã chọn
    const info={};
    fields.forEach(tf=>{const {src,pick,answer,file}=plan[tf.id];
      if(src==='own'){if(answer)info[tf.id]={own:{v:answer,...(file?{file:{id:file.id,size:file.size}}:{})}};return}
      if(pick){const [f,v]=pick.split('|');info[tf.id]={f,v}}});
    saved=true;
    if(opts.onDone){closeModal();opts.onDone(info);return}
    memberOf(teamId,userId).info=info;save();render();
    toast(missingInfo(teamId,userId).length?'Đã lưu. Còn thiếu thông tin bắt buộc.':'Đã lưu thông tin');
    // sửa từ chế độ xem thì quay lại xem, điền trực tiếp thì đóng
    if(fromView)switchTo('view');else closeModal()};
}

// bấm các nút của module này
onClick('fillinfo',(d,el,e)=>{if(isMember(d.fillinfo))openMemberFillForm(d.fillinfo);return false});
onClick('teaminfo',(d,el,e)=>{if(isMember(d.teaminfo))openMemberFillForm(d.teaminfo);return false});
onClick('addteamfield',(d,el,e)=>{if(canEditSettings())openTeamFieldForm();return false});
onClick('teamfieldedit',(d,el,e)=>{if(canEditSettings())openTeamFieldForm(d.teamfieldedit);return false});
onClick('teamfieldrm',(d,el,e)=>{if(canEditSettings())removeTeamField(d.teamfieldrm);return false});
onClick('memberinfo',(d,el,e)=>{if(canViewInfo())openMemberFillForm(ui.team,d.memberinfo,'view');return false});
