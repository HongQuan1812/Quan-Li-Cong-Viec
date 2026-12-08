/* Transcript của ghi âm: tạo bằng AI hoặc dán, sửa, xóa */

function transcriptAsk(state,file,owner,msg=''){
  const tr=state.box.querySelector('.fvTr');if(!tr)return;
  tr.innerHTML=`<p class="fvTrTitle">Chưa có transcript</p><p class="fvTrHint">Chuyển ghi âm thành chữ để đọc lại, chọn đoạn trích và để AI trích việc.</p>
   <div class="fvTrBtns"><button type="button" class="fvDownload" data-fvtr="ai">${TR_AI_SVG}Tạo transcript bằng AI</button><button type="button" class="fvDownload" data-fvtr="paste">${TR_PASTE_SVG}Dán transcript</button></div>${msg?`<p class="fvTrMsg isErr" role="status">${msg}</p>`:''}`;
  tr.querySelector('[data-fvtr="paste"]').onclick=()=>transcriptEditor(state,file,owner,'');
  tr.querySelector('[data-fvtr="ai"]').onclick=()=>{
    tr.innerHTML='<p class="fvTrMsg" role="status"><span class="spin" aria-hidden="true"></span>AI cục bộ đang chuyển giọng nói thành chữ…</p>';
    // kết quả AI có hiệu lực ngay (hiện lời thoại); hộp AI có Hoàn tác để bỏ, Sửa transcript để chỉnh chỗ nghe sai
    LOCAL_AI.transcribe(file).then(text=>{
      const prev={transcript:owner.transcript,noTranscript:owner.noTranscript};
      owner.transcript=text;delete owner.noTranscript;save();
      if(fvOpen===state&&state.file===file)showFile(state,file,null);
      aiNotice({title:'AI tạo transcript',text:`Đã tạo transcript cho <b>${esc(file.name)}</b>. Nghe sai chỗ nào thì bấm Sửa transcript.`,
        undo:()=>{delete owner.transcript;delete owner.noTranscript;if(prev.transcript)owner.transcript=prev.transcript;if(prev.noTranscript)owner.noTranscript=true;save();
          if(fvOpen?.file===file)showFile(fvOpen,file,null)}})})
      .catch(()=>{if(fvOpen===state)transcriptAsk(state,file,owner);aiNotice({title:'Chưa tạo được transcript',text:'Không kết nối được AI cục bộ. Hãy tạo transcript bằng công cụ khác rồi bấm Dán transcript.',err:true})})};
}
/* xóa transcript của ghi âm: xóa ngay, khung "Chưa có transcript" hiện dòng báo kèm nút Hoàn tác */
function removeTranscript(state,file,owner){
  const before={transcript:owner.transcript,noTranscript:owner.noTranscript};
  delete owner.transcript;owner.noTranscript=true;save();
  showFile(state,file,null);
  const tr=state.box.querySelector('.fvTr');if(!tr)return;
  tr.insertAdjacentHTML('afterbegin','<p class="fvTrDone" role="status">Đã xóa transcript. <button type="button" class="fvTrUndo">Hoàn tác</button></p>');
  tr.querySelector('.fvTrUndo').onclick=()=>{delete owner.noTranscript;if(before.transcript)owner.transcript=before.transcript;if(before.noTranscript)owner.noTranscript=true;save();
    toast('Đã hoàn tác, transcript vẫn còn.');showFile(state,file,null)};
}
/* ô sửa transcript (dán / kết quả AI / sửa lại): Lưu thì ghi vào nguồn và hiện lời thoại theo mốc giờ */
function transcriptEditor(state,file,owner,text,note=''){
  clearInterval(state.timer);state.timer=null;
  const had=!!transcriptTextOf(file),body=state.box.querySelector('.fvBody');
  body.innerHTML=`<div class="fvAudio fvTrEdit"><strong>Transcript · ${esc(file.name)}</strong>
   <textarea class="fvTrText" rows="12" aria-label="Transcript" placeholder="Dán transcript lấy từ công cụ khác (phần mềm ghi âm, Word, Google Docs…). Mỗi dòng nên có mốc thời gian, vd [00:12:40].">${esc(text)}</textarea>
   <p class="fvTrMsg" role="status">${note}</p>
   <div class="fvTrBtns"><button type="button" class="fvDownload" data-fvtrcancel>Hủy</button><button type="button" class="fvDownload fvTrSave" data-fvtrsave>Lưu transcript</button></div></div>`;
  const area=body.querySelector('.fvTrText'),msg=body.querySelector('.fvTrMsg');area.focus();
  body.querySelector('[data-fvtrcancel]').onclick=()=>showFile(state,file,null);
  body.querySelector('[data-fvtrsave]').onclick=()=>{const v=area.value.trim();
    if(!v){msg.textContent='Transcript đang trống.';msg.classList.add('isErr');area.focus();return}
    owner.transcript=v;delete owner.noTranscript;save();toast(had?'Đã lưu transcript.':'Đã thêm transcript cho ghi âm.');showFile(state,file,null)};
}
