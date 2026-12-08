/* Khung chọn tệp: kéo thả hoặc bấm để chọn */

/* khung chọn tệp: kéo thả hoặc bấm để chọn, danh sách tệp đã chọn ở dưới · @param label  tên đọc cho khung */
const filePick=(label,single=false,hint=FILE_HINT)=>`<div class="filePick"><div class="dropZone" role="button" tabindex="0" aria-label="${label}"><svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M12 17v-6"/><path d="m9 13 3-3 3 3"/></svg><strong>Kéo thả tệp vào đây hoặc bấm để chọn</strong><span>${hint}</span></div><ul class="fileList" aria-label="Các tệp đã chọn" hidden></ul><p class="fileErr" role="alert" hidden></p><input type="file" ${single?'':'multiple'} hidden accept="${FILE_ACCEPT}"></div>`;
/**
 * Gắn việc chọn tệp cho khung filePick trong form: bấm / Enter / kéo thả; PDF, Word, Excel, ghi âm; nhiều tệp, bấm tên để xem, gỡ được.
 * @param form  form có khung .filePick · @param initialFiles  tệp đã có sẵn (form sửa) · @param single  chỉ một tệp, chọn tệp khác là thay
 * @param rules  giới hạn riêng (trường Tệp của nhóm): {accept: các đuôi tệp, maxMB}; bỏ trống thì nhận mọi định dạng của ứng dụng
 * @returns     mảng các tệp đã chọn ({id, name, size}), tự cập nhật khi chọn / gỡ
 */
function bindFilePick(form,initialFiles=[],single=false,rules=null){
  const accept=rules?.accept?.length?rules.accept.map(ext=>'.'+ext):FILE_ACCEPT.split(','),hint=rules?.accept?.length?acceptText(rules.accept):FILE_HINT;
  const chosenFiles=[...initialFiles];
  const pick=form.querySelector('.filePick'),zone=pick.querySelector('.dropZone'),fileList=pick.querySelector('.fileList'),fileErr=pick.querySelector('.fileErr'),fileInput=pick.querySelector('input[type=file]');
  if(rules?.accept?.length)fileInput.accept=accept.join(',');
  const showFiles=()=>{fileList.hidden=!chosenFiles.length;fileList.innerHTML=chosenFiles.map(file=>fileRow(file,true)).join('')};
  const takeFiles=files=>{const rejected=[];
    [...files].forEach(file=>{
      if(!accept.some(ext=>file.name.toLowerCase().endsWith(ext))){rejected.push(`Tệp ${file.name} không đúng định dạng (${hint}).`);return}
      if(rules?.maxMB&&file.size>rules.maxMB*1048576){rejected.push(`Tệp ${file.name} lớn hơn ${rules.maxMB} MB.`);return}
      const id='f'+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
      if(single)chosenFiles.splice(0).forEach(old=>fileBlobs.delete(old.id));
      fileBlobs.set(id,file);chosenFiles.push({id,name:file.name,size:file.size});
    });
    fileErr.hidden=!rejected.length;fileErr.textContent=rejected.join(' ');showFiles();
    // báo cho form biết đã có tệp (form Thêm nguồn dùng để bỏ lỗi "chọn tệp gốc")
    if(chosenFiles.length)form.dispatchEvent(new Event('fileschange'))};
  zone.onclick=()=>fileInput.click();
  zone.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();fileInput.click()}};
  zone.ondragenter=zone.ondragover=e=>{e.preventDefault();zone.classList.add('over')};
  zone.ondragleave=e=>{e.preventDefault();zone.classList.remove('over')};
  zone.ondrop=e=>{e.preventDefault();zone.classList.remove('over');takeFiles(e.dataTransfer.files)};
  fileInput.onchange=()=>{takeFiles(fileInput.files);fileInput.value=''};
  fileList.addEventListener('click',e=>{const b=e.target.closest('[data-unfile]');if(!b)return;
    chosenFiles.splice(chosenFiles.findIndex(file=>file.id===b.dataset.unfile),1);fileBlobs.delete(b.dataset.unfile);showFiles();zone.focus();form.dispatchEvent(new Event('filesremoved'))});
  // tệp chọn ở nơi khác (khung Google Drive): chỉ một tệp thì thay tệp đã chọn, nhiều tệp thì thêm vào
  pick.addEventListener('filesreplace',e=>{if(single)chosenFiles.splice(0).forEach(old=>fileBlobs.delete(old.id));chosenFiles.push(...e.detail);fileErr.hidden=true;showFiles();form.dispatchEvent(new Event('fileschange'))});
  showFiles();
  return chosenFiles;
}
