/* Thẻ Tin tức của nhóm: thanh tìm, lọc, nút Đăng tin; các tin mới nhất ở trên; tệp đính kèm hiện ngay trên tin; thả cảm xúc (không bình luận, không chia sẻ) */

/* tin dài đang mở hết (bấm Xem thêm) */
const openPosts=new Set();
/* đường dẫn tạm của tệp vừa chọn trong trình duyệt (nghe ghi âm, xem ảnh khi chưa thu nhỏ), mỗi tệp tạo một lần */
const postBlobUrls=new Map();
const blobUrlOf=id=>{if(!postBlobUrls.has(id)&&fileBlobs.has(id))postBlobUrls.set(id,URL.createObjectURL(fileBlobs.get(id)));return postBlobUrls.get(id)||''};
const POST_CLAMP_LINES=6,POST_CLAMP_CHARS=420;
const ICON_EXPAND='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>';
const ICON_DOWNLOAD='<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M7 10l5 5 5-5M5 21h14"/></svg>';

/* đang ở trang Tin của tôi (gom mọi nhóm) hay thẻ Tin tức của một nhóm */
const isMyNews=()=>ui.view==='tintoi';
/* đăng tin được không: Tin của tôi luôn được (ít nhất là tin cá nhân); thẻ Tin tức cần quyền Đăng tin ở nhóm đang xem */
const canPostHere=()=>isMyNews()||canPostNews();
/* tên nhóm trên tin: nhóm mình ở thì bấm được (mở thẻ Tin tức của nhóm); nhóm cá nhân ghi Cá nhân / Cá nhân của … */
const postTeamLink=id=>{const T=teamOf(id);if(!T)return '';return T.personal||!isMember(id)?hl(teamLabel(id)):`<a class="postTeam" href="#nhom/${esc(id)}/tintuc">${hl(T.name)}</a>`};
/**
 * Dòng nhóm của tin (trước giờ đăng): Tin của tôi ghi nhóm sở hữu; thẻ Tin tức ghi "Từ …" khi tin do nhóm khác / cá nhân chia sẻ; kèm "chia sẻ cho …".
 * @returns  HTML, có " · " ở cuối; không có gì thì ''
 */
function postWhere(p){
  const shared=(p.shared||[]).filter(id=>teamOf(id)),names=shared.map(id=>teamOf(id).name);
  const owner=isMyNews()?postTeamLink(p.team):p.team!==ui.team?'Từ '+postTeamLink(p.team):'';
  const sh=shared.length?`<span class="postShared" title="Chia sẻ cho ${esc(names.join(', '))}">chia sẻ cho ${shared.length===1?hl(names[0]):shared.length+' nhóm'}</span>`:'';
  return [owner,sh].filter(Boolean).map(x=>x+' · ').join('');
}
/**
 * Thẻ Tin tức của nhóm, hoặc trang Tin của tôi (tin của mọi nhóm mình ở, mỗi tin ghi tên nhóm, lọc được theo nhóm):
 * thanh tìm, Lọc, nút Đăng tin; tin đang chờ đăng (hoàn tác được); các tin khớp tìm / lọc, mới nhất ở trên.
 * @returns  HTML nội dung trang
 */
function newsPage(){
  const mine=isMyNews(),teamIds=mine?[...newsTeams().map(T=>T.id),personalId()]:[ui.team];
  const waiting=pendingOps.filter(op=>op.newPost&&[op.newPost.team,...(op.newPost.shared||[])].some(id=>teamIds.includes(id))).map(op=>op.newPost).reverse();
  const all=mine?myPosts():teamPosts(ui.team),posts=listRows(all,p=>[p.text||'',nm(p.by),...[p.team,...(p.shared||[])].map(id=>teamLabel(id)),...(p.files||[]).map(f=>f.name)]);
  const postBtn=canPostHere()?'<button type="button" class="btn pri" data-newpost>+ Đăng tin</button>':'';
  const empty=all.length?'Không có tin nào khớp tìm kiếm hoặc bộ lọc.':mine&&!newsTeams().length?'Bạn chưa ở nhóm nào.':'Chưa có tin nào.';
  const head=mine?pageHead('Tin của tôi','Tin của các nhóm bạn đang ở và tin cá nhân.'):teamHeader('tintuc');
  return `${head}<div class="newsFeed"><div class="newsTools">${tableTools('Tìm theo nội dung, người đăng, nhóm, tên tệp','Tìm tin',false,postBtn)}</div>
   ${waiting.map(p=>postCard(p,true)).join('')}
   ${posts.length?posts.map(p=>postCard(p)).join(''):waiting.length&&!all.length?'':`<div class="postEmpty">${emptyNote(empty)}</div>`}</div>`;
}
/**
 * Một tin: người đăng, lúc đăng, nút Sửa / Xóa, nội dung, ảnh, tệp, cảm xúc.
 * @param p  tin · @param waiting  tin vừa đăng, đang chờ 10 giây hoàn tác
 * @returns  HTML
 */
function postCard(p,waiting=false){
  const deleting=isPendingDel('Post',p.id),unsharing=!isMyNews()&&pendingOps.some(op=>op.unshare===p.id+'@'+ui.team);
  // nút: Sửa (người đăng), Xóa (người đăng, người quản lí tin); đang chờ thì ghi trạng thái
  const acts=waiting?'<span class="pendingLabel isWait">Đang chờ đăng</span>':deleting?'<span class="pendingLabel">Đang chờ xóa</span>':unsharing?'<span class="pendingLabel">Đang chờ gỡ</span>'
    :(canEditPost(p)?`<button type="button" class="x" data-editpost="${p.id}" aria-label="Sửa tin" title="Sửa tin">${icon('edit',16)}</button>`:'')
    +(!isMyNews()&&canUnsharePost(p)?`<button type="button" class="x" data-unsharepost="${p.id}" aria-label="Gỡ khỏi nhóm này" title="Gỡ khỏi nhóm này (tin vẫn còn ở ${esc(teamLabel(p.team))})">${icon('unplug',16)}</button>`:'')
    +(canDeletePost(p)?`<button type="button" class="x isDanger" data-delpost="${p.id}" aria-label="Xóa tin" title="${p.by===ui.me?'Xóa tin':'Xóa tin của '+esc(nm(p.by))}">${icon('trash',16)}</button>`:'');
  const imgs=(p.files||[]).filter(f=>previewKindOf(f.name)==='image'&&!fileLost(f)),others=(p.files||[]).filter(f=>!imgs.includes(f));
  return `<article class="post${waiting||deleting||unsharing?' isPending':''}" aria-label="Tin của ${esc(nm(p.by))}">
   <header class="postHead"><span class="avatar">${initials(nm(p.by))}</span><div class="postWho"><strong>${hl(nm(p.by))}</strong><span class="postMeta">${postWhere(p)}${fmt(p.at)}${p.editedAt?` · <span title="Sửa lúc ${fmt(p.editedAt)}">đã sửa</span>`:''}</span></div><div class="postActs">${acts}</div></header>
   ${postText(p)}
   ${imgs.length?postImages(imgs):''}
   ${others.map(postFile).join('')}
   ${waiting?'':postReacts(p)}</article>`;
}
/* nội dung tin: giữ xuống dòng, đường dẫn bấm được; tin dài thì thu lại, có nút Xem thêm */
function postText(p){
  const text=(p.text||'').trim();if(!text)return '';
  const long=text.split('\n').length>POST_CLAMP_LINES||text.length>POST_CLAMP_CHARS,open=openPosts.has(p.id);
  // đang tìm: tô chữ khớp (không dựng đường dẫn); không tìm: đường dẫn bấm được
  const html=tb().q.trim()?hl(text):esc(text).replace(/https?:\/\/[^\s<]+/g,url=>`<a href="${url}" target="_blank" rel="noopener">${url}</a>`);
  return `<div class="postText${long&&!open?' isClamped':''}">${html}</div>${long?`<button type="button" class="linkbtn postMore" data-postmore="${p.id}">${open?'Thu gọn':'Xem thêm'}</button>`:''}`;
}
/* ảnh của tin: một ảnh thì to, nhiều ảnh xếp lưới hai cột; bấm để xem toàn màn hình */
function postImages(imgs){
  return `<div class="postImgs n${Math.min(imgs.length,3)}">${imgs.map(f=>{const src=(fileById(f.id)||f).img||blobUrlOf(f.id);
    // ảnh trên Drive (bản mẫu): dựng ảnh mô phỏng như trình xem tệp
    const mock=!src&&mockOf(f),pic=src?`<img src="${src}" alt="${esc(f.name)}" loading="lazy">`:mock?.kind==='image'?`<span class="postImgMock">${imagePreview(mock)}</span>`:`<span class="postImgNone">${esc(f.name)}</span>`;
    const tag=f.drive||f.fromDrive?`<span class="postImgTag">${fileBadge(f)}</span>`:'';
    return `<button type="button" class="postImg" data-preview="${esc(f.id)}" data-fname="${esc(f.name)}" data-fsize="${f.size}" aria-label="Xem ảnh ${esc(f.name)}">${pic}${tag}</button>`}).join('')}</div>`;
}
/**
 * Tệp đính kèm (PDF, Word, Excel, ghi âm…): thanh trên ghi tên, cỡ, nút Phóng to, Tải về; dưới là khung xem trước cuộn được.
 * @param f  tệp {id, name, size}
 * @returns  HTML
 */
/* thanh tên của khung xem trước tô màu đặc trưng theo đuôi tệp: Word (.doc, .docx) xanh dương, Excel (.xls, .xlsx) xanh lá, PDF đỏ; loại khác giữ màu thường */
const FILE_TONE={doc:'toneWord',docx:'toneWord',xls:'toneExcel',xlsx:'toneExcel',pdf:'tonePdf'};
const fileToneOf=name=>FILE_TONE[name.split('.').pop().toLowerCase()]||'';
function postFile(f){
  const lost=fileLost(f),kind=previewKindOf(f.name);
  const head=`<div class="postFileHead"><span class="fileType">${esc(fileExtLabel(f.name))}</span><span class="postFileName" title="${esc(f.name)}">${hl(f.name)}</span><span class="fileSize">${fileSizeText(f.size)}</span>${fileBadge(f)}${f.drive?driveOpenBtn(f):''}
   <button type="button" class="x" data-preview="${esc(f.id)}" data-fname="${esc(f.name)}" data-fsize="${f.size}" aria-label="Phóng to ${esc(f.name)}" title="Phóng to">${ICON_EXPAND}</button>${lost?'':`<button type="button" class="x" data-postdl="${esc(f.id)}" aria-label="Tải về ${esc(f.name)}" title="Tải về">${ICON_DOWNLOAD}</button>`}</div>`;
  return `<div class="postFile${kind==='audio'?' isAudio':''}${fileToneOf(f.name)?' '+fileToneOf(f.name):''}">${head}${postFilePreview(f,kind,lost)}</div>`;
}
/* khung xem trước của một tệp đính kèm: dùng lại cách dựng của trình xem tệp */
function postFilePreview(f,kind,lost){
  if(lost)return `<div class="postFileBody isMsg">${fvMessage('Mất tệp',esc(fileLostWhy(f)))}</div>`;
  const mock=mockOf(f);
  if(kind==='audio'){const url=blobUrlOf(f.id);
    return `<div class="postFileBody isAudio">${url?`<audio controls preload="metadata" src="${url}" aria-label="Nghe ${esc(f.name)}"></audio>`:`<p class="postNote">${f.drive||f.fromDrive?'Bấm Phóng to để nghe, xem lời thoại.':'Bản mẫu không giữ âm thanh sau khi tải lại trang. Bấm Phóng to để xem.'}</p>`}</div>`}
  if(mock?.pages)return `<div class="postFileBody">${docPreview(mock)}</div>`;
  if(mock?.sheets){const names=Object.keys(mock.sheets);
    return `<div class="postFileBody isSheet"><div class="fvExcel">${sheetPreview(mock,names[0])}${names.length>1?`<div class="fvSheetBar"><span class="postNote">${esc(names[0])} · còn ${names.length-1} sheet khác, bấm Phóng to để xem</span></div>`:''}</div></div>`}
  // tệp người dùng vừa đăng: bản mẫu chưa đọc nội dung thật, dựng trang mô phỏng như trình xem tệp
  if(kind==='pdf'||kind==='word')return `<div class="postFileBody"><div class="fvPages"><div class="fvPage" aria-label="Trang 1"><b>${esc(f.name.replace(/\.[^.]+$/,''))}</b>${Array.from({length:14},(_,i)=>`<i style="width:${[92,100,84,96,70,100,88,60][i%8]}%"></i>`).join('')}</div></div></div>`;
  if(kind==='excel'){const cols=['A','B','C','D'],rows=[['STT','Nội dung','Người làm','Hạn'],...Array.from({length:6},(_,i)=>[String(i+1),'…','…','…'])];
    return `<div class="postFileBody isSheet"><div class="fvExcel"><div class="fvSheetScroll"><table class="fvSheet"><thead><tr><th class="corner" aria-hidden="true"></th>${cols.map(c=>`<th scope="col" class="colHead">${c}</th>`).join('')}</tr></thead><tbody>${rows.map((row,r)=>`<tr><th scope="row" class="rowHead">${r+1}</th>${row.map(text=>`<td>${text}</td>`).join('')}</tr>`).join('')}</tbody></table></div></div></div>`}
  return `<div class="postFileBody isMsg">${fvMessage('Chưa xem trước được loại tệp này','Tải về để mở.')}</div>`;
}
/* hàng cảm xúc: mỗi cảm xúc một nút kèm số người; nút đang chọn tô màu; di chuột thấy tên người đã thả */
function postReacts(p){
  const reacts=p.reacts||{},mine=reacts[ui.me],member=canSeePost(p);
  return `<footer class="postReacts">${REACTIONS.map(([key,label,emoji])=>{const who=Object.keys(reacts).filter(u=>reacts[u]===key),count=who.length;
    const title=count?`${label}: ${who.map(u=>u===ui.me?'Bạn':nm(u)).join(', ')}`:label;
    return `<button type="button" class="reactBtn${mine===key?' isOn':''}" data-react="${p.id}:${key}" aria-pressed="${mine===key}" title="${esc(title)}" ${member?'':'disabled'}><span class="reactEmoji" aria-hidden="true">${emoji}</span><span>${label}</span>${count?`<b>${count}</b>`:''}</button>`}).join('')}</footer>`;
}

// bấm các nút của module này
onClick('newpost',(d,el,e)=>{if(!canPostHere())return false;openPostForm(null);return false});
onClick('editpost',(d,el,e)=>{const p=postOf(d.editpost);if(!p||!canEditPost(p))return false;openPostForm(p);return false});
// Xóa tin: 10 giây hoàn tác, tin mờ đi trong lúc chờ
onClick('delpost',(d,el,e)=>{const p=postOf(d.delpost);if(!p||!canDeletePost(p))return false;
  change(()=>{db.posts=db.posts.filter(x=>x.id!==p.id)},'Đã xóa tin.','post'+p.id,{delPost:p.id,onUndo:render});render();return false});
// Gỡ tin được chia sẻ khỏi nhóm đang xem: 10 giây hoàn tác; tin vẫn còn ở nhóm sở hữu và các nhóm khác
onClick('unsharepost',(d,el,e)=>{const p=postOf(d.unsharepost),team=ui.team;if(!p||!canUnsharePost(p,team))return false;
  change(()=>{p.shared=(p.shared||[]).filter(x=>x!==team)},`Đã gỡ tin khỏi nhóm ${teamOf(team)?.name||''}.`,'post'+p.id,{unshare:p.id+'@'+team,onUndo:render});render();return false});
// thả cảm xúc: lưu ngay; bấm lại cảm xúc đang chọn là bỏ
onClick('react',(d,el,e)=>{const [id,key]=d.react.split(':'),p=postOf(id);if(!p||!canSeePost(p))return false;
  p.reacts=p.reacts||{};if(p.reacts[ui.me]===key)delete p.reacts[ui.me];else p.reacts[ui.me]=key;save();return true});
onClick('postmore',(d,el,e)=>{openPosts.has(d.postmore)?openPosts.delete(d.postmore):openPosts.add(d.postmore);return true});
onClick('postdl',(d,el,e)=>{const f=fileById(d.postdl);if(f)downloadFile(f);return false});
