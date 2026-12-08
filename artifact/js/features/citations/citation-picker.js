/* Chọn đoạn trích trong tệp gốc cho công việc, mở đoạn trích */

const pickHintOf=mock=>mock.pages?'Bôi đen câu cần trích, trong một đoạn.':mock.sheets?'Kéo chọn một ô hoặc một vùng ô.':mock.lines?'Bôi đen lời cần trích.':'Kéo khung quanh chỗ cần trích.';
/**
 * Mở tệp gốc của một nguồn để người dùng tự chọn đoạn trích cho việc: bôi đen chữ (PDF, Word), kéo chọn ô (Excel), chọn câu (ghi âm), kéo khung (ảnh).
 * Thêm xong vẫn ở lại trình xem để trích tiếp; đoạn đã có của việc trong tệp được tô sẵn.
 * @param t  việc cần thêm đoạn trích · @param source  nguồn chứa tệp gốc
 * @param onAdd  có thì t là việc nháp của form: thêm xong gọi hàm này, không lưu
 */
function openCitePicker(t,source,onAdd,opts={}){
  // opts: {mode:'view', select: đoạn trích cần mở sẵn, file: tệp chứa đoạn đó, readOnly: chỉ xem}
  const file=(opts.file&&source.files?.find(f=>f.id===opts.file))||source.files?.[0];if(!file)return;
  // mất tệp: không chọn được đoạn mới, chỉ xem / sửa chữ / xóa các đoạn đã lưu
  const lost=fileLost(file);
  openFilePreview(file);
  const state=fvOpen,box=state.box,body=box.querySelector('.fvBody'),mock=mockOf(file);
  let picked=null;

  // dải trên: việc nào, gợi ý cách chọn, chỗ đang chọn, nút Thêm đoạn trích
  // khung dưới: việc nào, vị trí đang chọn; ô chữ hiện đủ đoạn trích, sửa được nếu máy đọc sai; nút Thêm đoạn trích
  box.insertAdjacentHTML('beforeend',`<div class="fvCite fvPick" role="group" aria-label="Chọn đoạn trích"><div class="fvPickHead"><span><span class="fvPickLead">Chọn đoạn trích cho việc</span> <b>${esc(t.title)}</b></span><span class="fvPickWhere"></span></div>
    <div class="fvPickRow"><textarea class="fvPickText" rows="3" aria-label="Nội dung đoạn trích" disabled></textarea><button type="button" class="fvPickAdd" disabled>Thêm đoạn trích</button></div>
    <div class="fvViewRow" hidden><textarea class="fvPickText fvViewText" rows="3" aria-label="Nội dung đoạn trích" disabled placeholder="Bấm vào một khung tô vàng trên tệp để xem, sửa hoặc xóa đoạn trích đó."></textarea><div class="fvViewBtns"><button type="button" class="fvPickAdd fvViewSave" disabled>Lưu</button><button type="button" class="fvPickDel" disabled>Xóa đoạn trích</button></div></div><p class="fvPickMsg" role="status"></p></div>`);
  const whereBox=box.querySelector('.fvPickWhere'),textBox=box.querySelector('.fvPickText'),msgBox=box.querySelector('.fvPickMsg'),addBtn=box.querySelector('.fvPickAdd');
  const showMsg=(text,err)=>{msgBox.textContent=text||'';msgBox.classList.toggle('isErr',!!err)};
  /* hiện chỗ vừa chọn: vị trí, chữ vào ô (trống thì nhắc tự gõ); chưa chọn thì ô khóa, hiện gợi ý cách chọn */
  const showPicked=(cite,err)=>{picked=cite;textBox.disabled=!cite;textBox.value=cite?cite.text:'';
    whereBox.textContent=cite?'Vị trí: '+citeWhere(cite):'';
    textBox.placeholder=cite?'Gõ câu trích ở vùng này':mock?pickHintOf(mock):'Bản mẫu chưa đọc được nội dung tệp này, chưa chọn được đoạn trích.';
    addBtn.disabled=!cite||!textBox.value.trim();
    showMsg(err||(cite&&!cite.text?'Không đọc được chữ trong vùng này, gõ câu trích vào ô.':cite?'Kiểm tra lại chữ, sửa nếu máy đọc sai.':''),!!err)};
  textBox.oninput=()=>{addBtn.disabled=!picked||!textBox.value.trim()};
  // hai chế độ, nút chuyển nằm cạnh Tải về: Xem (bấm khung tô vàng để xem, sửa, xóa đoạn trích) · Thêm (chọn đoạn mới như cũ)
  let mode='add',viewing=null;
  box.querySelector('.fvDownload').insertAdjacentHTML('beforebegin','<div class="fvMode" role="group" aria-label="Chế độ"><button type="button" data-fvmode="view">Xem đoạn trích</button><button type="button" data-fvmode="add">Thêm đoạn trích</button></div>');
  const addRow=box.querySelector('.fvPickRow'),viewRow=box.querySelector('.fvViewRow'),viewText=box.querySelector('.fvViewText'),saveBtn=box.querySelector('.fvViewSave'),delBtn=box.querySelector('.fvPickDel');
  const persist=()=>{if(onAdd)onAdd();else{save();render()}};
  // vẽ lại tệp, tô các đoạn trích của việc; đoạn đang xem viền đậm
  const redraw=()=>{const all=fileCites(t),hits=all.map((c,i)=>({...c,n:i+1,orig:c})).filter(c=>c.file===file.id);
    showFile(state,file,{hits,cur:hits.find(h=>h.orig===viewing)||null,total:all.length});body.classList.toggle('fvPicking',mode==='add'&&!!mock);body.classList.toggle('fvViewing',mode==='view')};
  // nút × ở góc phải trên của khung đang xem: bấm là xóa đoạn trích đó
  const xSvg='<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  const placeX=()=>{body.querySelectorAll('.fvHitX').forEach(x=>x.remove());if(mode!=='view'||!viewing||opts.readOnly||lost)return;
    const n=fileCites(t).indexOf(viewing)+1,els=[...body.querySelectorAll(`[data-hitn="${n}"]`)].filter(el=>!el.classList.contains('fvSeg'));if(!els.length)return;
    const btn=`<button type="button" class="fvHitX" aria-label="Xóa đoạn trích này" title="Xóa đoạn trích">${xSvg}</button>`;
    const path=els.find(el=>el.tagName.toLowerCase()==='path');
    if(path){const host=path.closest('[data-hits]'),hb=host.getBoundingClientRect(),pb=path.getBoundingClientRect();
      host.insertAdjacentHTML('beforeend',btn);const x=host.lastElementChild;x.style.left=(pb.right-hb.left)+'px';x.style.top=(pb.top-hb.top)+'px';return}
    // ô Excel: ô trên cùng bên phải của vùng; ảnh: chính khung
    const host=els.reduce((a,b)=>{const ra=a.getBoundingClientRect(),rb=b.getBoundingClientRect();return rb.top<ra.top-1||(Math.abs(rb.top-ra.top)<=1&&rb.right>ra.right)?b:a});
    host.insertAdjacentHTML('beforeend',btn);const x=host.lastElementChild;x.style.left='100%';x.style.top='0'};
  body.addEventListener('click',e=>{if(e.target.closest('.fvHitX')){e.stopPropagation();delBtn.onclick()}},true);
  const showViewing=()=>{setTimeout(placeX,80);viewText.disabled=!viewing;viewText.value=viewing?viewing.text:'';saveBtn.disabled=true;delBtn.disabled=!viewing;
    whereBox.textContent=viewing?'Vị trí: '+citeWhere(viewing):''};
  viewText.oninput=()=>{saveBtn.disabled=!viewing||!viewText.value.trim()||viewText.value.trim()===viewing.text};
  const setMode=m=>{mode=m;box.querySelectorAll('[data-fvmode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.fvmode===m));
    addRow.hidden=m!=='add';viewRow.hidden=m!=='view';viewing=null;showMsg('');
    box.querySelector('.fvPickLead').textContent=m==='add'?'Chọn đoạn trích cho việc':lost?'Bấm một đoạn trích để xem, sửa, xóa':'Bấm khung tô vàng để xem, sửa, xóa đoạn trích của việc';
    if(m==='add')draw();else{redraw();showViewing();if(!(t.cites||[]).some(c=>c.file===file.id))showMsg('Tệp này chưa có đoạn trích nào của việc này.')}};
  box.querySelectorAll('[data-fvmode]').forEach(b=>b.onclick=()=>setMode(b.dataset.fvmode));
  // chế độ Xem: bấm vào khung tô vàng thì hiện đoạn trích đó để sửa hoặc xóa
  body.addEventListener('click',e=>{if(mode!=='view')return;const hit=e.target.closest('[data-hitn]');if(!hit)return;
    viewing=fileCites(t)[+hit.dataset.hitn-1]||null;redraw();showViewing();showMsg('')});
  saveBtn.onclick=()=>{const text=viewText.value.trim();if(!viewing||!text)return;viewing.text=text;persist();redraw();showViewing();showMsg('Đã lưu đoạn trích.')};
  delBtn.onclick=()=>{if(!viewing)return;const i=t.cites.indexOf(viewing);if(i<0)return;t.cites.splice(i,1);viewing=null;persist();redraw();showViewing();showMsg('Đã xóa đoạn trích.')};

  // vẽ tệp, tô các đoạn trích đã có của việc trong tệp này
  const draw=()=>{const hits=fileCites(t).map((c,i)=>({...c,n:i+1})).filter(c=>c.file===file.id);
    showFile(state,file,{hits,cur:null,total:fileCites(t).length});body.classList.toggle('fvPicking',!!mock&&mode==='add');body.classList.remove('fvViewing');showPicked(null)};
  if(lost){const addMode=box.querySelector('[data-fvmode="add"]');addMode.disabled=true;addMode.title='Mất tệp, không chọn được đoạn trích.'}
  setMode(opts.mode==='view'||lost?'view':'add');
  // mở từ một đoạn trích có sẵn: vào chế độ Xem, chọn sẵn đoạn đó
  if(opts.select){viewing=opts.select;redraw();showViewing()}
  // người không được sửa đoạn trích: chỉ xem, không có nút chuyển chế độ, Lưu, Xóa, ×
  if(opts.readOnly){box.querySelector('.fvMode')?.remove();box.querySelector('.fvViewBtns').style.display='none';viewText.readOnly=true;
    box.querySelector('.fvPickLead').textContent=lost?'Đoạn trích đã lưu của việc':'Bấm khung tô vàng để xem đoạn trích của việc'}
  if(!mock)return;

  // thêm đoạn đang chọn vào việc, vẽ lại để thấy đoạn mới được tô
  addBtn.onclick=()=>{const text=textBox.value.trim();if(!picked||!text)return;(t.cites=t.cites||[]).push({...picked,text,by:ui.me});
    if(onAdd)onAdd();else{if(!t.srcs.includes(source.id))t.srcs.push(source.id);save();render()}
    draw();showMsg('Đã thêm đoạn trích. Chọn tiếp nếu cần trích thêm.')};

  // PDF, Word, ghi âm: bôi đen tới đâu lấy tới đó, qua nhiều đoạn, nhiều trang được; mỗi đoạn một dòng
  body.addEventListener('mouseup',()=>{if(mode!=='add'||(!mock.pages&&!mock.lines))return;
    const sel=getSelection();if(!sel.rangeCount||!sel.toString().trim())return;
    const range=sel.getRangeAt(0),pageEls=[...body.querySelectorAll('.fvPage')];

    // phần được bôi đen của từng đoạn
    const parts=[...body.querySelectorAll('.fvP')].filter(para=>range.intersectsNode(para)).map(para=>{
      const paraRange=document.createRange();paraRange.selectNodeContents(para);
      if(para.contains(range.startContainer))paraRange.setStart(range.startContainer,range.startOffset);
      if(para.contains(range.endContainer))paraRange.setEnd(range.endContainer,range.endOffset);
      return {para,page:pageEls.indexOf(para.closest('.fvPage'))+1,text:paraRange.toString().trim()}}).filter(part=>part.text);
    if(!parts.length)return;
    const text=parts.map(part=>part.text).join('\n');

    // ghi âm: lấy trọn các câu được bôi, từ đầu câu đầu tới hết câu cuối
    if(mock.lines)return showPicked({file:file.id,start:hmsText(+parts[0].para.closest('.fvLine').dataset.from),end:hmsText(+parts.at(-1).para.closest('.fvLine').dataset.to),text:parts.map(part=>part.para.textContent.trim()).join('\n')});

    // trang đầu, trang cuối (khác trang đầu mới ghi)
    const page=parts[0].page,pageEnd=parts.at(-1).page;
    showPicked({file:file.id,page,...(pageEnd!==page?{pageEnd}:{}),text})});

  // Excel: nhấn giữ ở một ô rồi kéo tới ô khác
  const cols=['A','B','C','D','E','F'];let anchor=null;
  const cellAt=td=>({r:td.parentElement.rowIndex,c:td.cellIndex-1});
  const paintCells=(a,b)=>{const r1=Math.min(a.r,b.r),r2=Math.max(a.r,b.r),c1=Math.min(a.c,b.c),c2=Math.max(a.c,b.c),texts=[];
    body.querySelectorAll('.fvSheet tbody td').forEach(td=>{const {r,c}=cellAt(td),inside=r>=r1&&r<=r2&&c>=c1&&c<=c2;td.classList.toggle('fvCellSel',inside);if(inside&&td.textContent.trim())texts.push(td.textContent.trim())});
    const sheet=body.querySelector('.fvTab[aria-selected="true"]')?.textContent;
    showPicked(texts.length?{file:file.id,sheet,range:`${cols[c1]}${r1}:${cols[c2]}${r2}`,text:texts.join(' · ')}:null,texts.length?'':'Vùng đang chọn không có chữ.')};
  body.addEventListener('mousedown',e=>{const td=e.target.closest('.fvSheet tbody td');if(!td||mode!=='add')return;e.preventDefault();anchor=cellAt(td);paintCells(anchor,anchor)});
  body.addEventListener('mouseover',e=>{const td=e.target.closest('.fvSheet tbody td');if(mode==='add'&&td&&anchor&&e.buttons===1)paintCells(anchor,cellAt(td))});
  body.addEventListener('click',e=>{if(mode==='add'&&e.target.closest('.fvTab')){anchor=null;showPicked(null)}});

  // ảnh: kéo khung; chữ trong khung lấy từ các dòng chữ có tâm nằm trong khung
  body.addEventListener('mousedown',e=>{const frame=e.target.closest('.fvShot,.fvChat');if(!frame||mode!=='add')return;e.preventDefault();
    const rect=frame.getBoundingClientRect(),pt=ev=>[Math.min(100,Math.max(0,(ev.clientX-rect.left)/rect.width*100)),Math.min(100,Math.max(0,(ev.clientY-rect.top)/rect.height*100))];
    const [x0,y0]=pt(e);frame.querySelector('.isDraft')?.remove();
    frame.insertAdjacentHTML('beforeend','<div class="fvBox isDraft"></div>');const draft=frame.querySelector('.isDraft');let boxPct=null;
    const move=ev=>{const [x1,y1]=pt(ev),round=n=>Math.round(n*2)/2;boxPct=[round(Math.min(x0,x1)),round(Math.min(y0,y1)),round(Math.abs(x1-x0)),round(Math.abs(y1-y0))];
      Object.assign(draft.style,{left:boxPct[0]+'%',top:boxPct[1]+'%',width:boxPct[2]+'%',height:boxPct[3]+'%'})};
    const up=()=>{removeEventListener('mousemove',move);removeEventListener('mouseup',up);
      if(!boxPct||boxPct[2]<2||boxPct[3]<2){draft.remove();return showPicked(null)}
      const r=draft.getBoundingClientRect(),texts=[...frame.querySelectorAll('.fvEl,.fvMsg')].filter(el=>{const q=el.getBoundingClientRect(),cx=q.left+q.width/2,cy=q.top+q.height/2;return cx>=r.left&&cx<=r.right&&cy>=r.top&&cy<=r.bottom})
        .map(el=>[...el.childNodes].filter(n=>n.nodeType===3).map(n=>n.textContent).join('').trim()).filter(Boolean);
      showPicked({file:file.id,box:boxPct,text:texts.join(' ')})};
    addEventListener('mousemove',move);addEventListener('mouseup',up)});
}
/* mở trình xem tệp đúng đoạn trích thứ no (theo fileCites) của việc t */
/* bấm một đoạn trích: mở cùng trình trích như nút Thêm đoạn trích, ở chế độ Xem, chọn sẵn đoạn đó; người không sửa được thì chỉ xem */
function openCite(t,no=1){const c=fileCites(t)[no-1];if(!c)return;
  const source=db.sources.find(s=>s.files?.some(f=>f.id===c.file));
  const owner=source||grpFileSrcs(db.groups.find(g=>g.files?.some(f=>f.id===c.file))).find(x=>x.files[0].id===c.file);
  if(!owner)return openFilePreview(fileById(c.file),t,no);
  openCitePicker(t,owner,null,{mode:'view',select:c,file:c.file,readOnly:!canEditCites(t)})}

// bấm các nút của module này
onClick('cite',(d,el,e)=>{openCite(db.tasks.find(x=>x.id===+d.cite),+d.citeno||1);return;});
onClick('addcite',(d,el,e)=>{openCitePicker(db.tasks.find(x=>x.id===+d.addcite),srcOf(d.citesrc));return;});
