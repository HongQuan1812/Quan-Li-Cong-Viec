/* Form Đăng tin / Sửa tin ở thẻ Tin tức */

/**
 * Thu nhỏ ảnh vừa chọn (cạnh dài tối đa 1024 px, JPEG) để lưu kèm tin; bản thật lưu tệp gốc ở máy chủ.
 * @param blob  tệp ảnh · @returns data URL, '' nếu không đọc được
 */
async function shrinkImage(blob){
  const url=URL.createObjectURL(blob);
  try{
    const img=await new Promise((ok,fail)=>{const el=new Image();el.onload=()=>ok(el);el.onerror=fail;el.src=url});
    const scale=Math.min(1,1024/Math.max(img.naturalWidth,img.naturalHeight)),canvas=document.createElement('canvas');
    canvas.width=Math.round(img.naturalWidth*scale);canvas.height=Math.round(img.naturalHeight*scale);
    canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
    return canvas.toDataURL('image/jpeg',.78);
  }catch(e){return ''}finally{URL.revokeObjectURL(url)}
}
/**
 * Hộp Đăng tin / Sửa tin: nội dung, tệp đính kèm (khung chọn tệp dùng chung: Từ máy / Google Drive, chọn thêm được nhiều tệp). Cần nội dung hoặc ít nhất một tệp.
 * Ở mọi chỗ cùng một hộp: Thuộc nhóm (Cá nhân hoặc nhóm mình có quyền Đăng tin) · Chia sẻ cho (nhóm khác mình có quyền Đăng tin). Sửa tin: không đổi nhóm, đổi được chia sẻ.
 * @param post      tin cần sửa; null là đăng tin mới
 */
function openPostForm(post=null){
  // Thuộc nhóm: chọn sẵn theo chỗ đang đăng: thẻ Tin tức của nhóm → nhóm đó; Tin của tôi → Cá nhân (như Nguồn của tôi)
  const me=teamOf(personalId()),postable=postTeams();
  const value=post?post.team:isMyNews()?me.id:ui.team;
  const share={owners:post?[teamOf(post.team)].filter(Boolean):[me,...postable],value,locked:!!post,shared:post?.shared||[],
    targets:owner=>postTeams().filter(T=>T.id!==owner),canShare:()=>true,
    ownerHint:'Cá nhân: chỉ bạn và các nhóm được chia sẻ thấy.',shareHint:'Tin hiện thêm ở Tin tức của các nhóm này. Chỉ gồm nhóm bạn có quyền Đăng tin.'};
  openModal(post?'Sửa tin':'Đăng tin',`<form class="f" id="postf" novalidate>
   ${ownerShareFields(share)}
   ${formField('Nội dung',`<textarea name="text" data-field="text" rows="6" placeholder="Viết tin cho nhóm…">${esc(post?.text||'')}</textarea>`,{name:'text'})}
   ${formField('Tệp đính kèm',modeSwitch({name:'filefrom',label:'Lấy tệp từ',options:[['device','Từ máy'],['drive','Google Drive']],value:'device'})
     +filePick('Chọn tệp đính kèm').replace('class="dropZone"','class="dropZone" data-field="files" data-filefrombox="device"').replace('<ul class="fileList"',drivePane()+'<ul class="fileList"'),
     {tag:'div',name:'files',hint:'Ảnh, PDF, Word, Excel hiện ngay trên tin. Một tin có thể vừa có tệp từ máy vừa có tệp Drive.'})}
   ${formButtons(post?'Lưu':'Đăng')}</form>`);
  const form=$('postf'),chosenFiles=bindFilePick(form,clone(post?.files||[]));
  bindDrivePick(form);bindModeSwitch(form,'filefrom');bindOwnerShare(form,share);
  form.addEventListener('fileschange',()=>showFormErrors(form,{}));

  form.onsubmit=async e=>{e.preventDefault();
    const text=new FormData(form).get('text').trim(),{team,shared}=readOwnerShare(form,share);
    if(!showFormErrors(form,text||chosenFiles.length?{}:{text:'Viết nội dung hoặc chọn tệp.'}))return;

    // ảnh mới chọn: thu nhỏ để giữ được sau khi tải lại trang (bản mẫu lưu trên trình duyệt)
    const submit=form.querySelector('[type=submit]');submit.disabled=true;
    const files=await Promise.all(chosenFiles.map(async f=>{const blob=fileBlobs.get(f.id);
      return blob&&!f.img&&previewKindOf(f.name)==='image'?{...f,img:await shrinkImage(blob)}:{...f}}));
    closeModal();

    // sửa tin: giữ các nhóm được chia sẻ mà mình không còn quyền Đăng tin (không hiện trong ô nên không bỏ được)
    if(post){const kept=(post.shared||[]).filter(id=>!share.targets(post.team).some(T=>T.id===id));
      change(()=>Object.assign(post,{text,files,shared:[...kept,...shared],editedAt:now()}),'Đã sửa tin.','post'+post.id);return}
    // tin mới: hiện mờ ở đầu bảng tin trong 10 giây chờ hoàn tác
    if(!canPostNews(team))return;
    const newPost={id:'p'+(db.next++),team,shared,by:ui.me,at:now(),text,files,reacts:{}};
    change(()=>{(db.posts=db.posts||[]).push(newPost)},'Đã đăng tin.','',{newPost,onUndo:render});render();
  };
}
