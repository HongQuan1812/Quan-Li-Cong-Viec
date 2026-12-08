/* Tải tệp về máy */

/**
 * Tải một tệp về máy. Bản xem thử chạy trong khung của trang khác (vd Claude) thì không tải, chỉ báo bằng thông báo của app;
 * chạy thật trên máy chủ trường thì tải thẳng.
 * @param name  tên tệp · @param data  nội dung (chữ hoặc Blob)
 */
function saveDownload(name,data){
  let embedded=true;try{embedded=window.top!==window.self}catch(e){}
  if(embedded)return toast('Bản xem thử chưa tải tệp về được. Khi chạy trên máy chủ trường sẽ tải bình thường.');
  const url=URL.createObjectURL(data instanceof Blob?data:new Blob([data],{type:'text/plain;charset=utf-8'})),a=document.createElement('a');
  a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  toast('Đã tải về '+name);
}
const downloadText=(name,text)=>saveDownload(name,text);
const downloadFile=file=>{const blob=fileBlobs.get(file.id);file=fileById(file.id)||file;
  if(file.drive)return toast('Tệp trên Google Drive. Bản xem thử chưa tải về được.');
  if(!blob)return toast('Đây là tệp mẫu, không có tệp thật để tải về.');
  saveDownload(file.name,blob)};
/**
 * Nút Tải về của trình xem: ghi âm có transcript thì mở menu chọn tải tệp ghi âm hay transcript (.txt); tệp khác tải luôn.
 * @param btn  nút Tải về vừa bấm
 */
function fvDownload(btn){
  const state=fvOpen,file=state?.file;if(!file)return;
  const old=state.box.querySelector('.fvDlMenu');if(old){old.remove();btn.setAttribute('aria-expanded','false');return}
  const text=transcriptTextOf(file);
  if(!text)return downloadFile(file);
  const base=file.name.replace(/\.[^.]+$/,''),ext=(file.name.match(/\.([^.]+)$/)||[,''])[1].toUpperCase();
  btn.insertAdjacentHTML('afterend',`<div class="fvDlMenu" role="menu" aria-label="Chọn tệp tải về"><button type="button" role="menuitem" data-fvdl="audio"><span class="fvDlTag">${esc(ext)}</span><span><b>Tệp ghi âm</b><small>${esc(file.name)} · ${fileSizeText(file.size)}</small></span></button><button type="button" role="menuitem" data-fvdl="text"><span class="fvDlTag">TXT</span><span><b>Transcript</b><small>${esc(base)}-transcript.txt</small></span></button></div>`);
  btn.setAttribute('aria-expanded','true');
  const menu=state.box.querySelector('.fvDlMenu');menu.style.right=state.box.querySelector('.fvBar').getBoundingClientRect().right-btn.getBoundingClientRect().right+'px';
  const close=()=>{menu.remove();btn.setAttribute('aria-expanded','false');document.removeEventListener('pointerdown',outside,true);menu.removeEventListener('keydown',key)};
  const outside=e=>{if(!menu.contains(e.target)&&e.target!==btn)close()};
  const key=e=>{if(e.key==='Escape'){e.stopPropagation();close();btn.focus()}
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();const items=[...menu.querySelectorAll('button')],i=items.indexOf(document.activeElement);items[(i+(e.key==='ArrowDown'?1:-1)+items.length)%items.length].focus()}};
  document.addEventListener('pointerdown',outside,true);menu.addEventListener('keydown',key);
  menu.querySelector('[data-fvdl="audio"]').onclick=()=>{close();downloadFile(file)};
  menu.querySelector('[data-fvdl="text"]').onclick=()=>{close();downloadText(base+'-transcript.txt',text)};
  menu.querySelector('button').focus();
}

// bấm các nút của module này
onClick('fvdownload',(d,el,e)=>{fvDownload(el);return;});
