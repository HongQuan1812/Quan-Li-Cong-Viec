/* Hộp thoại: mở, xếp chồng, đóng */

/**
 * Mở hộp thoại giữa màn hình, nằm trên khung bên (nếu đang mở).
 * @param title  tiêu đề · @param html  nội dung
 */
const modalStack=[];
function openModal(title,html){
  const layer=document.createElement('div');layer.className='backdrop';layer.style.zIndex=70+modalStack.length*2;
  const titleId='modalTitle'+modalStack.length;
  modalStack.push({layer,returnTo:document.activeElement});
  layer.addEventListener('mousedown',e=>{if(e.target===layer)closeModal()});
  layer.innerHTML=`<div class="modal" role="dialog" aria-modal="true" aria-labelledby="${titleId}"><div class="modalHead"><h2 id="${titleId}">${title}</h2><button class="x" type="button" data-mclose aria-label="Đóng"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>${html}</div>`;
  if(modalStack.length>1)layer.classList.add('isStacked');
  document.body.appendChild(layer);ui.modal=true;stackModals();
  setTimeout(()=>layer.querySelector('input,select,textarea')?.focus(),50);
}
/* hộp thoại xếp chồng: hộp trên cùng ở giữa; các hộp cũ lùi sang trái, nhỏ lại một chút và tối đi, không bấm được */
function stackModals(){
  const n=modalStack.length;
  modalStack.forEach(({layer},i)=>{const depth=n-1-i,box=layer.querySelector('.modal');layer.classList.toggle('isBehind',depth>0);
    box.style.transform=depth?`translateX(${-56*depth}px) scale(${1-0.04*depth})`:'';layer.inert=depth>0})}
/** Đóng hộp thoại trên cùng, trả con trỏ về nút đã mở nó. @param all  true thì đóng hết (khi đổi trang) */
function closeModal(all){
  do{const top=modalStack.pop();if(!top)break;top.layer.remove();top.onClose?.(all);if(!all)top.returnTo?.focus?.()}while(all);
  ui.modal=modalStack.length>0;stackModals();
}

// bấm các nút của module này
onClick('mclose',(d,el,e)=>{closeModal();return;});
