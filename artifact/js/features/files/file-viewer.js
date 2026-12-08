/* Trình xem tệp: mở, chuyển đoạn trích, phát ghi âm mô phỏng */

function bindAudioPreview(state,mock,view){
  const body=state.box.querySelector('.fvBody'),total=hms(mock.duration),c=view?.cur?.start?view.cur:null;
  let pos=c?hms(c.start):0,stopAt=c?hms(c.end):total;
  const lines=body.querySelector('.fvLines');
  const paint=()=>{body.querySelector('.fvHead').style.left=pos/total*100+'%';body.querySelector('.fvClock').textContent=`${hmsText(pos)} / ${mock.duration}`;

    // tô câu đang nói; câu mới bắt đầu thì cuộn phần lời thoại tới câu đó (thanh ghi âm đứng yên)
    body.querySelectorAll('.fvLine').forEach(li=>{const now=pos>=+li.dataset.from&&pos<=+li.dataset.to;
      if(now&&!li.classList.contains('isNow')&&state.timer)scrollLineIntoView(lines,li);li.classList.toggle('isNow',now)})};
  const stop=()=>{clearInterval(state.timer);state.timer=null;body.querySelector('.fvPlay').textContent='▶'};
  const play=()=>{stop();body.querySelector('.fvPlay').textContent='❚❚';
    state.timer=setInterval(()=>{pos=Math.min(pos+.25,stopAt);paint();if(pos>=stopAt)stop()},250)};
  body.querySelector('.fvPlay').onclick=()=>{if(state.timer)return stop();if(pos>=stopAt){pos=c?hms(c.start):0;stopAt=c?hms(c.end):total}play()};

  // tua: nhảy tới giây sec rồi phát tiếp tới hết tệp (đang phát thì phát tiếp, đang dừng thì vẫn dừng)
  const seek=(sec,autoplay)=>{pos=Math.max(0,Math.min(sec,total));stopAt=total;paint();if(autoplay||state.timer)play()};
  state.audioSkip=delta=>seek(pos+delta);
  body.querySelectorAll('[data-fvskip]').forEach(btn=>btn.onclick=()=>seek(pos+ +btn.dataset.fvskip));
  body.querySelectorAll('[data-fvseek]').forEach(btn=>btn.onclick=()=>seek(+btn.closest('.fvLine').dataset.from,true));

  // bấm hoặc kéo trên thanh: tua tới chỗ con trỏ; đang phát thì tạm dừng khi kéo, thả ra phát tiếp
  const track=body.querySelector('.fvTrack');
  const secAt=e=>{const r=track.getBoundingClientRect();return Math.round(Math.max(0,Math.min(1,(e.clientX-r.left)/r.width))*total)};
  track.onpointerdown=e=>{e.preventDefault();const wasPlaying=!!state.timer;stop();track.setPointerCapture(e.pointerId);track.classList.add('isDragging');seek(secAt(e));
    track.onpointermove=ev=>seek(secAt(ev));
    track.onpointerup=track.onpointercancel=()=>{track.onpointermove=track.onpointerup=track.onpointercancel=null;track.classList.remove('isDragging');if(wasPlaying)play()}};
  paint();
}
/**
 * Cuộn khung lời thoại để câu nằm giữa khung, chỉ cuộn khung này, không cuộn trang.
 * @param lines  khung lời thoại (.fvLines) · @param li  câu cần thấy
 */
const scrollLineIntoView=(lines,li)=>lines.scrollTo({top:lines.scrollTop+li.getBoundingClientRect().top-lines.getBoundingClientRect().top-(lines.clientHeight-li.offsetHeight)/2,behavior:'smooth'});
/* dựng phần xem của tệp có nội dung mô phỏng · view: {hits: các đoạn trích trong tệp, cur: đoạn đang xem, total} thì tô các đoạn trích, cuộn tới đoạn đang xem */
function renderMockPreview(state,mock,view){
  const body=state.box.querySelector('.fvBody');
  if(mock.pages){body.innerHTML=docPreview(mock,view);drawDocHits(body);if(mock.kind==='pdf')state.box.querySelector('.fvMeta').textContent+=` · ${mock.pages.length} trang`}
  else if(mock.sheets){
    const names=Object.keys(mock.sheets);let current=view?.cur?.sheet||view?.hits.find(c=>c.sheet)?.sheet||names[0];
    const draw=()=>{body.innerHTML=`<div class="fvExcel">${sheetPreview(mock,current,view)}<div class="fvSheetBar"><div class="fvTabs" role="tablist" aria-label="Các sheet">${names.map(name=>`<button type="button" role="tab" class="fvTab" aria-selected="${name===current}">${esc(name)}</button>`).join('')}</div></div></div>`;
      body.querySelectorAll('.fvTab').forEach((tab,i)=>tab.onclick=()=>{current=names[i];draw()})};
    draw();
  }
  else if(mock.lines){body.innerHTML=audioPreview(mock,view);drawDocHits(body);bindAudioPreview(state,mock,view)}
  else body.innerHTML=imagePreview(mock,view);
  // cuộn tới đoạn đang xem; ghi âm thì chỉ cuộn phần lời thoại
  if(view)setTimeout(()=>{const lines=body.querySelector('.fvLines'),curLine=lines?.querySelector('.fvLine.isCur');
    if(lines){if(curLine)scrollLineIntoView(lines,curLine)}else body.querySelector('.isCur')?.scrollIntoView({block:'center'})},30);
}
const fvMessage=(title,text)=>`<div class="fvMessage" role="status">${title?`<strong>${title}</strong>`:''}${text?`<span>${text}</span>`:''}</div>`;
let fvOpen=null;
/**
 * Mở trình xem tệp toàn màn hình (như FilePreview của cổng). Bản demo chỉ dựng giao diện mô phỏng PDF, Word, Excel; ghi âm thì nghe ngay.
 * @param file      {id,name,size}
 * @param citeTask  việc có đoạn trích trong tệp: tô các đoạn trích, mở đúng đoạn citeNo (không bắt buộc)
 * @param citeNo    số thứ tự đoạn trích cần xem, theo fileCites (mặc định đoạn đầu tiên nằm trong tệp này)
 */
function openFilePreview(file,citeTask,citeNo){
  closeFilePreview();

  // khung: thanh trên (tên, cỡ, Tải về, ×) và phần xem
  const box=document.createElement('div');box.className='fv';box.id='fv';box.setAttribute('role','dialog');box.setAttribute('aria-modal','true');box.setAttribute('aria-labelledby','fvName');
  box.innerHTML=`<div class="fvBar"><span class="fvName" id="fvName"></span><span class="fvMeta"></span><button type="button" class="fvDownload" data-fvdownload>Tải về</button><button type="button" class="fvClose" data-fvclose aria-label="Đóng" title="Đóng (Esc)"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div><div class="fvBody"></div>`;
  document.body.append(box);
  const state=fvOpen={box,returnFocus:document.activeElement,overflow:document.body.style.overflow,url:null,timer:null};
  document.body.style.overflow='hidden';box.querySelector('.fvClose').focus();

  // mở từ một việc: xem từng đoạn trích, qua lại được giữa các đoạn (kể cả ở tệp khác)
  const cites=fileCites(citeTask).map((c,i)=>({...c,n:i+1}));
  if(cites.length)return showCite(state,citeTask,cites,citeNo||cites.find(c=>c.file===file.id)?.n||1);
  showFile(state,file,null);
}
/**
 * Hiện một đoạn trích của việc trong trình xem đang mở: dải trên ghi việc, vị trí, Đoạn trích n/N với nút ‹ ›; đổi tệp nếu đoạn đó ở tệp khác.
 * @param state  trình xem đang mở · @param t  việc · @param cites  các đoạn trích trong tệp (có số n) · @param n  đoạn cần xem
 */
function showCite(state,t,cites,n){
  const cur=cites[n-1];

  // dải trên: việc nào, đoạn đang xem ở đâu, nút qua lại khi có nhiều đoạn
  state.box.querySelector('.fvCite')?.remove();
  state.box.querySelector('.fvBar').insertAdjacentHTML('afterend',`<div class="fvCite" role="status"><span>Chỗ trích việc <b>${esc(t.title)}</b> · ${esc(citeWhere(cur))}</span>${cites.length>1?`<span class="fvNav"><span>Đoạn trích ${n}/${cites.length}</span><button type="button" class="fvNavBtn" data-fvnav="-1" aria-label="Đoạn trích trước" title="Đoạn trích trước"${n===1?' disabled':''}>‹</button><button type="button" class="fvNavBtn" data-fvnav="1" aria-label="Đoạn trích sau" title="Đoạn trích sau"${n===cites.length?' disabled':''}>›</button></span>`:''}</div>`);
  state.box.querySelectorAll('[data-fvnav]').forEach(btn=>btn.onclick=()=>{const dir=+btn.dataset.fvnav;showCite(state,t,cites,n+dir);
    const again=state.box.querySelector(`[data-fvnav="${dir}"]`);(again.disabled?state.box.querySelector(`[data-fvnav="${-dir}"]`):again).focus()});

  // phần xem: tệp chứa đoạn này, tô mọi đoạn trích của việc trong tệp
  showFile(state,fileById(cur.file),{hits:cites.filter(c=>c.file===cur.file),cur,total:cites.length});
}
/**
 * Dựng phần xem của một tệp trong trình xem đang mở (tên, cỡ ở thanh trên, nội dung ở dưới).
 * @param state  trình xem đang mở · @param file  {id,name,size} · @param view  các đoạn trích cần tô (null: xem tệp bình thường)
 */
function showFile(state,file,view){
  const box=state.box,body=box.querySelector('.fvBody');
  state.file=file;state.box.querySelector('.fvDlMenu')?.remove();
  clearInterval(state.timer);state.timer=null;state.audioSkip=null;
  box.querySelector('.fvName').textContent=file.name;box.querySelector('.fvMeta').textContent=fileSizeText(file.size)+((fileById(file.id)||file).drive?' · Google Drive '+(fileById(file.id)||file).drive.account:'');
  // tệp Drive còn trên Drive: nút Mở trên Drive cạnh Tải về
  box.querySelector('[data-fvdriveopen]')?.remove();
  if((fileById(file.id)||file).drive&&driveOpenable(file)){box.querySelector('[data-fvdownload]').insertAdjacentHTML('beforebegin',`<button type="button" class="fvDownload" data-fvdriveopen title="${esc(driveOpenWhy(file))}">Mở trên Drive</button>`);
    box.querySelector('[data-fvdriveopen]').onclick=()=>openOnDrive(file.id)}
  body.innerHTML=fvMessage('','Đang tải tệp…');

  // mất tệp (tải lên hay Drive): báo Mất tệp kèm lí do, mọi đoạn trích của việc trong tệp vẫn hiện chữ (đoạn đang xem viền đậm, bấm để chọn);
  // tệp đã sửa sau khi thêm (tải lên hay Drive): dải vàng cảnh báo đoạn trích có thể lệch, người sửa được nguồn / tổ hợp bấm Đã kiểm tra
  const lost=fileLost(file),edited=fileEdited(file);
  box.querySelector('[data-fvdownload]').hidden=lost;box.querySelector('.fvEditNote')?.remove();
  if(lost){const cites=view?.hits?.length?view.hits:view?.cur?[view.cur]:[];
    body.innerHTML=`<div class="fvLostWrap">${fvMessage('Mất tệp',esc(fileLostWhy(file)))}${cites.length?`<div class="fvLostCites">${cites.map(c=>`<q class="fvLostCite${c.cur||c===view.cur?' isCur':''}"${c.n?` data-hitn="${c.n}"`:''}>${esc(c.text)}</q>`).join('')}</div>`:''}</div>`;return}
  if(edited){const owner=itemOfFile(file.id),canCheck=owner&&canEditItem(owner);
    (box.querySelector('.fvCite:not(.fvPick)')||box.querySelector('.fvBar')).insertAdjacentHTML('afterend',`<div class="fvEditNote" role="status"><span>${esc(fileEditedWhy(file))}</span>${canCheck?'<button type="button" class="fvNoteBtn" data-fvcheck title="Đã xem lại đoạn trích, bỏ cảnh báo">Đã kiểm tra</button>':''}</div>`);
    box.querySelector('[data-fvcheck]')?.addEventListener('click',()=>{markFileChecked(file);save();box.querySelector('.fvEditNote').remove();render();toast('Đã bỏ cảnh báo tệp đã sửa.')})}

  // tệp mẫu có nội dung mô phỏng: dựng đủ chữ để chỉ đúng chỗ
  box.querySelectorAll('[data-fvtredit],[data-fvtrdel]').forEach(b=>b.remove());
  const mock=mockOf(file);
  if(mock){renderMockPreview(state,mock,view);
    // ghi âm có transcript: sửa hoặc xóa được (khi xem tệp, không phải lúc chọn đoạn trích)
    const owner=mock.lines&&srcOfFile(file.id);
    if(owner&&!view&&canEditSources(owner.team)){box.querySelector('[data-fvdownload]').insertAdjacentHTML('beforebegin','<button type="button" class="fvDownload fvTrDel" data-fvtrdel>Xóa transcript</button><button type="button" class="fvDownload" data-fvtredit>Sửa transcript</button>');
      box.querySelector('[data-fvtredit]').onclick=()=>{box.querySelectorAll('[data-fvtredit],[data-fvtrdel]').forEach(b=>b.remove());transcriptEditor(state,file,owner,transcriptTextOf(file))};
      box.querySelector('[data-fvtrdel]').onclick=()=>removeTranscript(state,file,owner)}
    return}

  // bản demo: dựng giao diện xem mô phỏng theo loại tệp; ghi âm nghe được nếu tệp còn trong trình duyệt
  const blob=fileBlobs.get(file.id);
  if(blob)state.url=URL.createObjectURL(blob);
  const kind=previewKindOf(file.name);
  if(kind==='audio'){const owner=srcOfFile(file.id);
    body.innerHTML=`<div class="fvAudio"><svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg><strong>${esc(file.name)}</strong><audio controls ${state.url?`autoplay src="${state.url}"`:''} aria-label="Nghe ${esc(file.name)}"></audio>${owner&&!view&&canSources()?'<div class="fvTr"></div>':''}</div>`;
    if(owner&&!view&&canEditSources(owner.team))transcriptAsk(state,file,owner)}
  else if(kind==='pdf'||kind==='word'){
    if(kind==='pdf')box.querySelector('.fvMeta').textContent+=' · 2 trang';
    body.innerHTML=`<div class="fvPages">${[1,2].map(n=>`<div class="fvPage" aria-label="Trang ${n}">${n===1?`<b>${esc(file.name.replace(/\.[^.]+$/,''))}</b>`:''}${Array.from({length:n===1?14:9},(_,i)=>`<i style="width:${[92,100,84,96,70,100,88,60][i%8]}%"></i>`).join('')}</div>`).join('')}</div>`;
  }
  else if(kind==='excel'){
    const cols=['A','B','C','D','E','F'],rows=[['STT','Nội dung','Người làm','Hạn','',''],...Array.from({length:12},(_,i)=>[String(i+1),'…','…','…','',''])];
    body.innerHTML=`<div class="fvExcel"><div class="fvSheetScroll"><table class="fvSheet"><thead><tr><th class="corner" aria-hidden="true"></th>${cols.map(c=>`<th scope="col" class="colHead">${c}</th>`).join('')}</tr></thead><tbody>${rows.map((row,r)=>`<tr><th scope="row" class="rowHead">${r+1}</th>${row.map(text=>`<td>${text}</td>`).join('')}</tr>`).join('')}</tbody></table></div><div class="fvSheetBar"><div class="fvTabs" role="tablist" aria-label="Các sheet"><button type="button" role="tab" class="fvTab" aria-selected="true">Sheet1</button><button type="button" role="tab" class="fvTab" aria-selected="false">Sheet2</button></div></div></div>`;
    body.querySelectorAll('.fvTab').forEach(tab=>tab.onclick=()=>body.querySelectorAll('.fvTab').forEach(x=>x.setAttribute('aria-selected',String(x===tab))));
  }
  else if(kind==='image'){const src=state.url||(fileById(file.id)||file).img;body.innerHTML=src?`<img src="${src}" alt="${esc(file.name)}">`:fvMessage('Ảnh mô phỏng','')}
  else body.innerHTML=fvMessage('Chưa xem trước được loại tệp này','Tải tệp về máy để mở.');
}
/* chữ transcript của tệp ghi âm (transcript người dùng tạo / dán, hoặc lời thoại mẫu); không có thì '' */
function transcriptTextOf(file){
  if(previewKindOf(file.name)!=='audio')return '';
  const owner=srcOfFile(file.id);if(owner?.transcript)return owner.transcript;if(owner?.noTranscript)return '';
  return (FILE_MOCK[file.id]?.lines||[]).map(([from,,text])=>`[${from}] ${text}`).join('\n');
}
/** Đóng trình xem tệp, trả lại cuộn trang và con trỏ. */
function closeFilePreview(){
  if(!fvOpen)return;const state=fvOpen;fvOpen=null;
  clearInterval(state.timer);state.box.remove();if(state.url)URL.revokeObjectURL(state.url);
  document.body.style.overflow=state.overflow;state.returnFocus?.focus?.({preventScroll:true});
}

// bấm các nút của module này
onClick('preview',(d,el,e)=>{openFilePreview({id:d.preview,name:d.fname,size:+d.fsize});return;});
onClick('fvclose',(d,el,e)=>{closeFilePreview();return;});
