/* Form Thêm / sửa nguồn */

/**
 * Form Thêm nguồn, mở dạng hộp thoại lớn.
 * @param onSaved  gọi với nguồn vừa lưu (dùng ở form việc: gắn nguồn vào việc); bỏ trống thì mở trang nguồn vừa lưu (khi đã thêm xong)
 */
function openSrcForm(onSaved,src=null){
  const srcBody=src?(src.html||src.text||''):'';
  // Thuộc nhóm · Chia sẻ cho (chỉ khi thêm mới): Nguồn của tôi chọn sẵn Cá nhân, Kho nguồn chọn sẵn nhóm đang xem; thêm từ form việc của nhóm thì khóa theo nhóm của việc
  const owners=sourceTeams().filter(T=>canEditSources(T.id)).sort((a,b)=>!!b.personal-!!a.personal);
  const lockTeam=!!onSaved&&!src&&ui.scope!=='all',want=ui.scope==='all'?personalId():ui.team;
  const share={owners:lockTeam?[teamOf(ui.team)].filter(Boolean):owners,value:lockTeam||owners.some(T=>T.id===want)?want:owners[0]?.id,locked:lockTeam,shared:[],
    targets:shareableTeams,canShare:owner=>has('shareSources',owner),
    ownerHint:lockTeam?'Nguồn thêm từ form việc thuộc nhóm của việc.':'Cá nhân: chỉ bạn và các nhóm được chia sẻ thấy.',shareHint:'Nhóm được chia sẻ xem và trích việc được, không sửa, không xóa được.'};
  openModal(src?'Sửa nguồn':'Thêm nguồn',`
  <form class="f" id="sf" novalidate>${fieldGroup('Thông tin nguồn',`${formField('Tên nguồn',`<input name="title" data-field="title" autocomplete="off" placeholder="VD: Kết luận giao ban phòng tuần 49" value="${esc(src?.title||'')}">`,{req:true,name:'title'})}
  ${src?'':ownerShareFields(share)}
  ${formField('Chủ thể ban hành',`<input name="issuer" data-field="issuer" autocomplete="off" list="issuerList" placeholder="VD: Ban giám hiệu, Trưởng phòng Đào tạo" value="${esc(src?.issuer||'')}"><datalist id="issuerList">${[...new Set(['Ban giám hiệu','Trưởng phòng Đào tạo','Phòng Đào tạo',...db.sources.map(x=>x.issuer).filter(Boolean)])].map(x=>`<option value="${esc(x)}">`).join('')}</datalist>`,{req:true,name:'issuer',hint:'Đơn vị hoặc người ban hành nguồn này.'})}
  ${formField('Ngày ban hành',dateTimeInput('date',src?.date||now()),{req:true,name:'date'})}`)}
  ${fieldGroup('Tệp gốc',`${formField('Tệp gốc',modeSwitch({name:'filefrom',label:'Lấy tệp từ',options:[['device','Từ máy'],['drive','Google Drive']],value:src?.files?.[0]?.drive?'drive':'device'})+filePick('Chọn tệp gốc',true).replace('class="dropZone"','class="dropZone" data-field="files" data-filefrombox="device"').replace('<ul class="fileList"',drivePane()+'<ul class="fileList"'),{req:true,tag:'div',name:'files',hint:'Mỗi nguồn một tệp.'})}
  <div class="trBox" hidden>${formField('Transcript',`<div class="trChoice"><button type="button" class="btn" data-tr="ai"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l1.8 4.6L18 9.4l-4.2 1.8L12 16l-1.8-4.8L6 9.4l4.2-1.8z"/><path d="M19 15l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/></svg>Tạo transcript bằng AI</button><button type="button" class="btn" data-tr="paste"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="3" width="8" height="4" rx="1"/><path d="M16 5h2a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2"/></svg>Dán transcript</button></div>
   <p class="trStatus" role="status" hidden></p>
   <textarea name="transcript" class="trText" rows="7" hidden placeholder="Dán transcript lấy từ công cụ khác (phần mềm ghi âm, Word, Google Docs…). Mỗi dòng nên có mốc thời gian, vd [00:12:40]."></textarea>`,{tag:'div',name:'transcript',hint:'Chuyển ghi âm thành chữ để AI trích việc và chọn đoạn trích. Không có AI thì tạo bằng công cụ khác rồi dán vào.'})}</div>`,{solo:true,req:true})}
  ${fieldGroup('Nội dung tóm tắt',formField('Nội dung tóm tắt',richEditor('text',srcBody,'Nội dung tóm tắt','Tóm tắt nội dung tệp gốc…').replace('class="rtBox"','class="rtBox" data-field="text"'),{name:'text',tag:'div'})+`<div class="trChoice sumAi" hidden><button type="button" class="btn" data-sumai>${AI_SPARK}Tóm tắt bằng AI</button></div>`,{solo:true})}
  ${formButtons('Lưu nguồn')}</form>`);
  $('sf').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target);const date=readDateTime(f,'date');
    const errors={};
    if(!f.get('title').trim())errors.title='Nhập tên nguồn.';
    if(!(f.get('issuer')||'').trim())errors.issuer='Nhập chủ thể ban hành.';
    if(date===null)errors.date='Ngày không hợp lệ.';else if(!date)errors.date='Nhập ngày ban hành.';
    if(!chosenFiles.length)errors.files='Chọn tệp gốc.';
    if(!showFormErrors(e.target,errors))return;
    const html=richHtml(f.get('text'));
    if(trBusy){showFormErrors(e.target,{transcript:'Đang tạo transcript, đợi xong rồi lưu.'});return}
    const type=srcTypeOf(chosenFiles[0]),transcript=type==='Ghi âm'?(f.get('transcript')||'').trim():'';
    const fields={type,title:f.get('title').trim(),issuer:f.get('issuer').trim(),date,text:richLines(html),html,files:[...chosenFiles]};
    if(src){change(()=>{Object.assign(src,fields);if(transcript){src.transcript=transcript;delete src.noTranscript}else delete src.transcript},'Đã lưu nguồn','s'+src.id);closeModal();return}
    const {team,shared}=readOwnerShare(e.target,share);if(!lockTeam&&!canEditSources(team))return;
    const source={id:'u'+(db.next++),team,shared,by:ui.me,createdAt:now(),...fields,...(transcript?{transcript}:{})};
    // mở trang nguồn khi nguồn đã thêm xong (hết giờ chờ hoàn tác), như tạo nhóm
    change(()=>{db.sources.push(source);if(!onSaved)location.hash='#nguon/'+encodeURIComponent(source.id)},'Đã lưu nguồn mới');closeModal();
    if(onSaved)onSaved(source)};
  const chosenFiles=bindFilePick($('sf'),src?.files||[],true);

  // Lấy tệp từ máy (kéo thả, chọn tệp) hoặc từ Google Drive của người dùng; tệp đã chọn giữ nguyên khi đổi qua lại
  bindDrivePick($('sf'));bindModeSwitch($('sf'),'filefrom');if(!src)bindOwnerShare($('sf'),share);

  // Transcript: chỉ hiện khi tệp gốc là ghi âm. Tạo bằng AI cục bộ, hoặc dán transcript làm ở nơi khác
  const form=$('sf'),trBox=form.querySelector('.trBox'),trText=form.querySelector('.trText'),trStatus=form.querySelector('.trStatus'),aiBtn=form.querySelector('[data-tr="ai"]');
  let trBusy=false,trRun=0;
  const trSay=(msg,cls='')=>{trStatus.hidden=!msg;trStatus.className='trStatus '+cls;trStatus.innerHTML=(cls==='busy'?'<span class="spin" aria-hidden="true"></span>':'')+`<span>${msg}</span>`};
  const trPick=m=>form.querySelectorAll('[data-tr]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tr===m));
  form.querySelector('[data-tr="paste"]').onclick=()=>{trRun++;trBusy=false;aiBtn.disabled=false;trPick('paste');trText.hidden=false;trSay('Dán transcript vào ô bên dưới (Ctrl+V). Có thể sửa lại trước khi lưu.');trText.focus()};
  aiBtn.onclick=()=>{const file=chosenFiles[0];if(!file)return;const run=++trRun;trPick('ai');
    trBusy=true;aiBtn.disabled=true;trText.hidden=true;trSay('AI cục bộ đang chuyển giọng nói thành chữ…','busy');
    const before=trText.value;
    LOCAL_AI.transcribe(file).then(text=>{if(run!==trRun)return;trText.value=text;trText.hidden=false;trSay('');
      aiNotice({title:'AI tạo transcript',text:'Đã điền transcript vào ô. Kiểm tra, sửa chỗ nghe sai rồi lưu nguồn.',alive:()=>form.isConnected,
        undo:()=>{if(!form.isConnected)return;trText.value=before;trText.hidden=!before;trPick(before?'paste':'')}})})
      .catch(()=>{if(run!==trRun)return;trSay('');trPick('');aiNotice({title:'Chưa tạo được transcript',text:'Không kết nối được AI cục bộ. Hãy tạo transcript bằng công cụ khác rồi bấm Dán transcript.',err:true,alive:()=>form.isConnected})})
      .finally(()=>{if(run!==trRun)return;trBusy=false;aiBtn.disabled=false})};
  const trSync=()=>{const audio=srcTypeOf(chosenFiles[0])==='Ghi âm'&&!!chosenFiles.length;trBox.hidden=!audio;
    if(!audio){trRun++;trBusy=false;aiBtn.disabled=false;trText.value='';trText.hidden=true;trSay('');trPick('')}};
  form.addEventListener('fileschange',trSync);
  // form sửa: ghi âm đã có transcript thì hiện sẵn để sửa
  trSync();if(src?.transcript){trText.value=src.transcript;trText.hidden=false;trPick('paste')}
  form.addEventListener('filesremoved',trSync);

  // Tóm tắt bằng AI: hiện khi đã chọn tệp; ghi âm phải có transcript trong ô trước
  const sumBox=form.querySelector('.sumAi'),sumBtn=sumBox.querySelector('[data-sumai]'),sumArea=form.querySelector('.rtBox .rich');
  let sumBusy=false;
  const sumBlock=()=>trBusy?'Đang tạo transcript, đợi xong rồi tóm tắt.':srcTypeOf(chosenFiles[0])==='Ghi âm'&&!trText.value.trim()?'Tệp ghi âm chưa có transcript. Tạo hoặc dán transcript trước.':'';
  const sumSync=()=>{sumBox.hidden=!chosenFiles.length;if(sumBusy)return;const why=sumBlock();sumBtn.disabled=!!why;sumBtn.title=why};
  sumBtn.onclick=()=>{if(sumBusy||sumBlock()||!chosenFiles.length)return;
    const audio=srcTypeOf(chosenFiles[0])==='Ghi âm',files=[...chosenFiles];
    sumBusy=true;sumBtn.disabled=true;sumBtn.title='';sumBtn.setAttribute('aria-busy','true');sumBtn.innerHTML='<span class="spin" aria-hidden="true"></span>AI đang tóm tắt…';
    AI_SUMMARY.summarize(files.map(f=>({id:f.id,name:f.name,text:audio?trText.value.trim():fileTextOf(f),custom:audio}))).then(html=>{if(!form.isConnected)return;
      const before=sumArea.innerHTML,had=!!richPlain(before);
      const put=h=>{sumArea.innerHTML=h;sumArea.dispatchEvent(new Event('input',{bubbles:true}))};put(html);
      aiNotice({title:'AI tóm tắt',text:`AI đã ${had?'viết lại':'viết'} tóm tắt từ ${files.length} tệp gốc. Hoàn tác để ${had?'lấy lại bản cũ':'bỏ tóm tắt này'}.`,alive:()=>form.isConnected,undo:()=>{if(form.isConnected)put(before)}})})
      .catch(()=>aiNotice({title:'Chưa tóm tắt được',text:'Không kết nối được AI. Thử lại sau hoặc tự viết tóm tắt.',err:true,alive:()=>form.isConnected}))
      .finally(()=>{sumBusy=false;sumBtn.removeAttribute('aria-busy');sumBtn.innerHTML=AI_SPARK+'Tóm tắt bằng AI';sumSync()})};
  ['fileschange','filesremoved'].forEach(ev=>form.addEventListener(ev,sumSync));trText.addEventListener('input',sumSync);
  // trạng thái transcript đổi (bấm Dán, AI tạo xong) thì xét lại nút
  new MutationObserver(()=>setTimeout(sumSync)).observe(trStatus,{attributes:true,childList:true});sumSync();

  // chọn tệp thì bỏ lỗi "Chọn tệp gốc"
  $('sf').addEventListener('fileschange',()=>{const box=$('sf').querySelector('[data-err="files"]');if(box){box.hidden=true;box.textContent=''}
    $('sf').querySelector('[data-field="files"]')?.removeAttribute('aria-invalid')});
}
