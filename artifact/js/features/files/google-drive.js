/* Google Drive: kết nối tài khoản, chọn tệp trên Drive cho nguồn, tổ hợp, tin (như nơi lưu Google Drive ở trang Sao lưu của Cổng xử lí đơn) */

/* biểu tượng Google Drive (màu của Google), dùng ở nhãn tệp, nút Chọn tệp, trang Tôi */
const DRIVE_ICON='<svg class="driveIcon" width="15" height="13" viewBox="0 0 87.3 78" aria-hidden="true"><path d="m6.6 66.85 3.85 6.65c.8 1.4 1.95 2.5 3.3 3.3l13.75-23.8h-27.5c0 1.55.4 3.1 1.2 4.5z" fill="#0066da"/><path d="m43.65 25-13.75-23.8c-1.35.8-2.5 1.9-3.3 3.3l-25.4 44a9.06 9.06 0 0 0-1.2 4.5h27.5z" fill="#00ac47"/><path d="m73.55 76.8c1.35-.8 2.5-1.9 3.3-3.3l1.6-2.75 7.65-13.25c.8-1.4 1.2-2.95 1.2-4.5h-27.502l5.852 11.5z" fill="#ea4335"/><path d="m43.65 25 13.75-23.8c-1.35-.8-2.9-1.2-4.5-1.2h-18.5c-1.6 0-3.15.45-4.5 1.2z" fill="#00832d"/><path d="m59.8 53h-32.3l-13.75 23.8c1.35.8 2.9 1.2 4.5 1.2h50.8c1.6 0 3.15-.45 4.5-1.2z" fill="#2684fc"/><path d="m73.4 26.5-12.7-22c-.8-1.4-1.95-2.5-3.3-3.3l-13.75 23.8 16.15 28h27.45c0-1.55-.4-3.1-1.2-4.5z" fill="#ffba00"/></svg>';
/* các tài khoản Google đã kết nối của một người (email); [] = chưa. Bản thật: máy chủ giữ refresh token đã mã hóa của từng tài khoản, giao diện chỉ thấy email */
const driveAccountsOf=userId=>{const v=db.drive?.[userId];return Array.isArray(v)?v:v?[v]:[]};
/* dữ liệu cũ: mỗi người một tài khoản (chuỗi) → danh sách */
Object.keys(db.drive||{}).forEach(k=>{if(!Array.isArray(db.drive[k]))db.drive[k]=db.drive[k]?[db.drive[k]]:[]});
/* tệp trên Drive mà một tệp gốc trỏ tới (bản demo: tra DRIVE_FILES); không phải tệp Drive thì null */
const driveFileOf=file=>file?.drive?DRIVE_FILES.find(d=>d.id===file.drive.fileId)||null:null;
/* bản demo: tệp lấy từ Drive (cả bản đã chép lên máy chủ) mượn nội dung mô phỏng của tệp mẫu để xem trước, chọn đoạn trích, cho AI đọc */
const linkDriveMock=file=>{const fileId=file?.drive?.fileId||file?.fromDrive?.fileId,mockKey=DRIVE_FILES.find(d=>d.id===fileId)?.mock;if(mockKey&&FILE_MOCK[mockKey])FILE_MOCK[file.id]=FILE_MOCK[mockKey]};
/* những thứ có thể chứa tệp Drive: nguồn, tổ hợp (tệp riêng), tin của thẻ Tin tức */
const driveHolders=()=>[...db.sources,...db.groups,...(db.posts||[])];
/* tệp Drive chọn trước khi có người thêm (by), lần sửa lúc chọn (modifiedAt): lấy theo người đang kết nối tài khoản đó, lần sửa hiện tại */
driveHolders().forEach(s=>(s.files||[]).forEach(file=>{linkDriveMock(file);if(!file.drive)return;
  if(!file.drive.by)file.drive.by=USERS.find(u=>driveAccountsOf(u.id).includes(file.drive.account))?.id||s.by;
  if(!file.drive.modifiedAt)file.drive.modifiedAt=driveFileOf(file)?.at||''}));
/**
 * Tình trạng một tệp gốc trên Drive. Bản thật: máy chủ biết khi đọc tệp (lỗi 404, token bị thu hồi; so modifiedTime).
 * Mất tệp khi: người thêm đã ngắt kết nối tài khoản đó, đã ngừng chia sẻ với nhóm (stopped), hoặc tệp đã bị xóa trên Drive.
 * @param file  tệp gốc (hoặc {id} của tệp)
 * @returns     null: không phải tệp Drive · {lost:true}: không đọc được · {editedAt}: đã sửa trên Drive sau khi chọn · {}: bình thường
 */
function driveState(file){
  const f=fileById(file?.id)||file;if(!f?.drive)return null;
  const {account,by,modifiedAt,stopped}=f.drive,d=driveFileOf(f);
  if(stopped||!driveAccountsOf(by).includes(account)||!d||d.gone)return {lost:true};
  if(modifiedAt&&d.at>modifiedAt)return {editedAt:d.at};
  return {};
}
/* tệp Drive còn đọc được do một người thêm; account: chỉ tệp của tài khoản đó */
const ownDriveFile=(f,userId,account)=>f.drive?.by===userId&&(!account||f.drive.account===account)&&!driveState(f)?.lost;
/* nguồn, tổ hợp (tệp riêng), tin đang đọc tệp từ Drive của một người (mọi nhóm); account: chỉ một tài khoản */
const driveUses=(userId,account)=>driveHolders().filter(s=>(s.files||[]).some(f=>ownDriveFile(f,userId,account)));
/* "2 nguồn, 1 tổ hợp, 3 tin" */
const driveItemsText=list=>{const g=list.filter(x=>db.groups.includes(x)).length,p=list.filter(x=>(db.posts||[]).includes(x)).length,s=list.length-g-p;return [s?s+' nguồn':'',g?g+' tổ hợp':'',p?p+' tin':''].filter(Boolean).join(', ')};
/* nhóm sở hữu các nguồn / tổ hợp trên: [{team, list}] */
const driveUseTeams=uses=>[...new Set(uses.map(s=>s.team))].map(team=>({team,list:uses.filter(s=>s.team===team)}));
/* "3 nguồn, 1 tổ hợp · 2 nhóm" */
const driveUseText=uses=>`${driveItemsText(uses)} · ${driveUseTeams(uses).length} nhóm`;
/**
 * Người thêm tệp Drive rời nhóm / bị bỏ khỏi nhóm: chép các tệp Drive còn đọc được của người đó (nguồn, tệp riêng của tổ hợp, tin của nhóm) lên máy chủ,
 * thành tệp tải lên của nhóm (tính vào dung lượng). Tệp đã sửa trên Drive: chép bản mới, giữ cảnh báo Tệp đã sửa. Tệp đã mất: giữ Mất tệp.
 * Bản thật: máy chủ tải tệp bằng token của người đó (Google Docs / Sheets / Slides: export) rồi lưu như tệp tải lên, tính mã băm.
 * @param userId  người rời · @param teamId  nhóm · @returns số tệp đã chép
 */
function copyDriveToServer(userId,teamId){
  let copied=0;
  driveHolders().filter(s=>s.team===teamId).forEach(s=>(s.files||[]).forEach(f=>{if(!ownDriveFile(f,userId))return;
    const st=driveState(f),d=driveFileOf(f);
    if(d)f.size=d.size;if(st?.editedAt)f.changedAt=st.editedAt;
    f.fromDrive={account:f.drive.account,fileId:f.drive.fileId,by:userId,at:now()};delete f.drive;copied++}));
  return copied;
}
/* dữ liệu cũ: tệp Drive của người đã không còn ở nhóm (rời trước khi có luật chép) → chép lên máy chủ */
driveHolders().forEach(s=>{const T=teamOf(s.team);if(!T||T.personal)return;
  (s.files||[]).forEach(f=>{if(f.drive?.by&&!isMember(s.team,f.drive.by))copyDriveToServer(f.drive.by,s.team)})});
/**
 * Ngừng chia sẻ: nhóm không đọc tệp Drive của mình nữa (nguồn, tệp riêng của tổ hợp, tin của nhóm thành Mất tệp), nhóm khác không đổi.
 * Bản thật: máy chủ không dùng token của người này để đọc tệp cho nhóm đó; không gọi Google.
 * @param userId  người thêm tệp · @param teamId  nhóm · @param account  chỉ một tài khoản (không có: mọi tài khoản)
 */
function stopDriveShare(userId,teamId,account){
  driveHolders().filter(s=>s.team===teamId).forEach(s=>(s.files||[]).forEach(f=>{if(ownDriveFile(f,userId,account))f.drive.stopped=true}));
}
/* ngắt kết nối một tài khoản Drive của mình: lưu ngay (bản thật: máy chủ thu hồi token ở Google rồi xóa) */
function disconnectDrive(account){
  db.drive[ui.me]=driveAccountsOf(ui.me).filter(a=>a!==account);save();toast('Đã ngắt kết nối Google Drive '+account);
}
const EMAIL_RE=/^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/* lỗi khi thêm tài khoản: email sai dạng, đã kết nối; '' = thêm được */
const driveConnectError=email=>!EMAIL_RE.test(email)?'Email không hợp lệ.':driveAccountsOf(ui.me).includes(email)?'Đã kết nối tài khoản này.':'';
/* thêm một tài khoản Drive của mình: lưu ngay (bản thật: sau khi đăng nhập Google, máy chủ giữ refresh token) */
function connectDrive(email){
  (db.drive||(db.drive={}))[ui.me]=[...driveAccountsOf(ui.me),email];save();toast('Đã kết nối Google Drive '+email);
}

/**
 * Khung Google Drive đặt trong khung chọn tệp (filePick) của form: kết nối tài khoản, chọn một tệp trên Drive.
 * @returns HTML, ẩn sẵn; là khung "Google Drive" của nút Từ máy / Google Drive (data-filefrombox); bindDrivePick vẽ nội dung
 */
const drivePane=()=>'<div class="drivePane" data-filefrombox="drive" hidden></div>';
/**
 * Gắn khung Google Drive: chưa kết nối thì nút Kết nối Google (bản demo: khung giả lập chọn tài khoản);
 * đã kết nối thì mỗi tài khoản một dòng (Chọn tệp) và Thêm tài khoản; ngắt kết nối ở trang Tôi. Chọn tệp: bản demo mở khung giả lập Google Picker.
 * Chọn xong thì thay tệp đã chọn (sự kiện filesreplace nổi lên khung filePick, bindFilePick nhận). Kết nối lưu ngay, không chờ hoàn tác.
 * @param form  form có khung .filePick chứa .drivePane
 */
function bindDrivePick(form){
  const pane=form.querySelector('.drivePane');
  let mode='',account='';// mode: '' · 'account': đang thêm tài khoản · 'pick': đang chọn tệp của account
  const render=()=>{const accounts=driveAccountsOf(ui.me);
    if(mode==='account'){pane.innerHTML=`<div class="driveBox" role="group" aria-label="Chọn tài khoản Google"><strong>Chọn tài khoản Google (giả lập)</strong><span class="driveHint">Bản thật mở cửa sổ đăng nhập của Google.</span>
      <input type="email" data-drivemail aria-label="Email tài khoản Google" value="${accounts.length?'':esc(userEmail(ui.me))}"><p class="fileErr" data-driveerr hidden></p>
      <div class="driveBtns"><button type="button" class="btn ghost" data-drive="cancel">Hủy</button><button type="button" class="btn pri" data-drive="connected">Tiếp tục</button></div></div>`;
      const input=pane.querySelector('[data-drivemail]');input.focus();input.select();
      input.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();pane.querySelector('[data-drive="connected"]').click()}};return}
    if(mode==='pick'){pane.innerHTML=`<div class="driveBox" role="group" aria-label="Chọn tệp trên Google Drive"><strong>${DRIVE_ICON} Chọn tệp trên Google Drive (giả lập)</strong><span class="driveHint">${esc(account)}</span>
      <input type="search" data-drivesearch placeholder="Tìm trong Drive" aria-label="Tìm tệp trên Drive"><ul class="driveFiles" aria-label="Tệp trên Drive"></ul>
      <div class="driveBtns"><button type="button" class="btn ghost" data-drive="cancel">Hủy</button></div></div>`;
      const search=pane.querySelector('[data-drivesearch]'),list=pane.querySelector('.driveFiles');
      const accept=FILE_ACCEPT.split(',');
      const draw=()=>{const q=normalizeText(search.value.trim()),rows=DRIVE_FILES.filter(d=>!d.gone&&accept.some(ext=>d.name.toLowerCase().endsWith(ext))&&(!q||normalizeText(d.name).includes(q)));
        list.innerHTML=rows.length?rows.map(d=>`<li><button type="button" data-drivefile="${d.id}"><span class="fileType">${esc(fileExtLabel(d.name))}</span><span class="driveName"><b>${esc(d.name)}</b><small>${esc(d.folder)} · ${fmt(d.at)}</small></span><span class="fileSize">${fileSizeText(d.size)}</span></button></li>`).join(''):'<li class="driveNone">Không có tệp khớp.</li>'};
      search.oninput=draw;search.onkeydown=e=>{if(e.key==='Enter')e.preventDefault()};draw();search.focus();return}
    pane.innerHTML=accounts.length
      ?`<div class="driveAccList">${accounts.map(a=>`<span class="driveMail"><i aria-hidden="true">✓</i>${esc(a)}</span><button type="button" class="btn sm" data-drive="pick" data-driveacc="${esc(a)}">${DRIVE_ICON}Chọn tệp</button>`).join('')}</div>
        <button type="button" class="linkbtn" data-drive="account">+ Thêm tài khoản</button>`
      :`<button type="button" class="btn" data-drive="account">${DRIVE_ICON}Kết nối Google</button>`;
    pane.insertAdjacentHTML('beforeend','<span class="driveHint">Tệp vẫn nằm trên Drive của bạn, không tải lên máy chủ. Ứng dụng chỉ đọc tệp bạn chọn.</span>')};
  pane.addEventListener('click',e=>{const b=e.target.closest('[data-drive],[data-drivefile]');if(!b)return;
    if(b.dataset.drivefile){const d=DRIVE_FILES.find(x=>x.id===b.dataset.drivefile);
      const file={id:'f'+Date.now().toString(36)+Math.random().toString(36).slice(2,6),name:d.name,size:d.size,drive:{account,fileId:d.id,by:ui.me,modifiedAt:d.at}};
      linkDriveMock(file);mode='';render();pane.dispatchEvent(new CustomEvent('filesreplace',{detail:[file],bubbles:true}));return}
    const act=b.dataset.drive;
    if(act==='connected'){const email=pane.querySelector('[data-drivemail]').value.trim().toLowerCase(),err=pane.querySelector('[data-driveerr]');
      const msg=driveConnectError(email);
      if(msg){err.hidden=false;err.textContent=msg;return}
      connectDrive(email);mode='';render();
      pane.querySelector(`[data-drive="pick"][data-driveacc="${CSS.escape(email)}"]`)?.focus();return}
    if(b.dataset.driveacc)account=b.dataset.driveacc;
    mode=act==='cancel'?'':act;render();if(act==='cancel')pane.querySelector('.btn,.linkbtn')?.focus()});
  render();
}

/* tài khoản đang mở danh sách nhóm ở trang Tôi */
const driveOpenAccounts=new Set();
const CHEV_DOWN='<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
/**
 * Mục Google Drive ở khung bên phải trang Tôi, cùng kiểu thẻ với mục Cung cấp cho nhóm: nút + Thêm tài khoản ở đầu mục;
 * mỗi tài khoản một thẻ (email; số nguồn, số nhóm đang đọc; Ngắt kết nối). Bấm số nguồn thì mở danh sách nhóm, mỗi nhóm một dòng có Ngừng chia sẻ (nhóm cá nhân không có).
 * @returns HTML mục psec (luôn có, chưa kết nối thì ghi chưa có tài khoản)
 */
function meDriveSection(){
  const accounts=driveAccountsOf(ui.me);
  const teamRow=(a,{team,list})=>{const T=teamOf(team),name=T?.personal?'Cá nhân':esc(T?.name||'');
    return `<li><div class="driveTeamName"><span title="${name}">${name}</span><small>${driveItemsText(list)}</small></div>${T?.personal?'':`<button type="button" class="linkbtn dangerLink" data-drivestop="${esc(team)}" data-driveacc="${esc(a)}">Ngừng chia sẻ</button>`}</li>`};
  const card=a=>{const uses=driveUses(ui.me,a),open=uses.length&&driveOpenAccounts.has(a);
    const usesText=uses.length?`<button type="button" class="driveToggle" data-drivegroups="${esc(a)}" aria-expanded="${!!open}"><span>${driveItemsText(uses)}</span> · <span>${driveUseTeams(uses).length} nhóm${CHEV_DOWN}</span></button>`:'<span>Chưa dùng ở nguồn, tin nào</span>';
    return `<li class="profTeam"><div class="profTeamHead"><strong class="driveMail" title="${esc(a)}">${DRIVE_ICON}<span>${esc(a)}</span></strong></div>
     <div class="profTeamFoot">${usesText}<button type="button" class="x isDanger" data-drivedisconnect="${esc(a)}" aria-label="Ngắt kết nối ${esc(a)}" title="Ngắt kết nối">${icon('unplug',16)}</button></div>
     ${open?`<ul class="driveTeams">${driveUseTeams(uses).map(x=>teamRow(a,x)).join('')}</ul>`:''}</li>`};
  return psec('meDrive','Google Drive',accounts.length?`<ul class="profTeams driveAccs">${accounts.map(card).join('')}</ul>`:'<p class="infoEmpty">Chưa kết nối tài khoản nào.</p>',
    {count:accounts.length,action:'<button type="button" class="psecAction" data-driveadd>+ Thêm tài khoản</button>'});
}
/* Thêm tài khoản từ trang Tôi (bản demo: gõ email thay cho cửa sổ đăng nhập Google), lưu ngay */
onClick('driveadd',()=>{
  openModal('Thêm tài khoản Google Drive',`<form class="f" id="driveaddf" novalidate>${formField('Email tài khoản Google',`<input type="email" name="email" data-field="email" value="${driveAccountsOf(ui.me).length?'':esc(userEmail(ui.me))}">`,{req:true,name:'email',hint:'Giả lập. Bản thật mở cửa sổ đăng nhập của Google.'})}
   <div class="formButtons"><button class="btn ghost" type="button" data-mclose>Hủy</button><button class="btn pri" type="submit">Kết nối</button></div></form>`);
  const form=$('driveaddf'),input=form.email;input.focus();input.select();
  form.onsubmit=e=>{e.preventDefault();const email=input.value.trim().toLowerCase(),msg=driveConnectError(email);
    if(!showFormErrors(form,msg?{email:msg}:{}))return;closeModal();connectDrive(email);render()};return false});
onClick('drivegroups',d=>{const a=d.drivegroups;driveOpenAccounts.has(a)?driveOpenAccounts.delete(a):driveOpenAccounts.add(a);return true});
/* Ngắt kết nối từ trang Tôi: hỏi lại kèm số nguồn sẽ thành Mất tệp */
onClick('drivedisconnect',d=>{const account=d.drivedisconnect,uses=driveUses(ui.me,account);
  openModal('Ngắt kết nối Google Drive?',`<form class="f" id="drivef"><p>Ứng dụng sẽ không đọc được Drive <b>${esc(account)}</b> nữa.${uses.length?` ${driveUseText(uses)} đang đọc tệp từ Drive này sẽ thành Mất tệp.`:''}</p>
   <div class="formButtons"><button class="btn ghost" type="button" data-mclose>Hủy</button><button class="btn btnDangerFill" type="submit">Ngắt kết nối</button></div></form>`);
  $('drivef').onsubmit=e=>{e.preventDefault();closeModal();disconnectDrive(account);render()};return false});
/* Ngừng chia sẻ một tài khoản Drive với một nhóm: hỏi lại, lưu ngay */
onClick('drivestop',d=>{const team=d.drivestop,account=d.driveacc,T=teamOf(team),list=driveUses(ui.me,account).filter(s=>s.team===team);
  openModal('Ngừng chia sẻ?',`<form class="f" id="drivestopf"><p>${driveItemsText(list)} của nhóm <b>${esc(T?.name||'')}</b> đang đọc tệp từ Drive <b>${esc(account)}</b> sẽ thành Mất tệp. Nhóm khác không đổi.</p>
   <div class="formButtons"><button class="btn ghost" type="button" data-mclose>Hủy</button><button class="btn btnDangerFill" type="submit">Ngừng chia sẻ</button></div></form>`);
  $('drivestopf').onsubmit=e=>{e.preventDefault();closeModal();stopDriveShare(ui.me,team,account);save();render();toast(`Đã ngừng chia sẻ Drive ${account} với nhóm ${T?.name||''}`)};return false});
/**
 * Hộp Rời nhóm: nguồn, tổ hợp, tin của nhóm đang đọc tệp từ Drive của mình sẽ được chép lên máy chủ khi rời.
 * @param teamId  nhóm sắp rời · @returns HTML; không có nguồn nào thì ''
 */
function driveLeaveNote(teamId){
  const list=driveUses(ui.me).filter(s=>s.team===teamId);if(!list.length)return '';
  return `<div class="driveUses"><p>${driveItemsText(list)} của nhóm đang đọc tệp từ Google Drive của bạn. Khi rời nhóm, các tệp này được chép lên máy chủ của nhóm, nhóm không đọc Drive của bạn nữa.</p></div>`;
}
