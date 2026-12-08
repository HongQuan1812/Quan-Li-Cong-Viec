/* Tệp gốc: loại tệp, cách xem, tìm tệp, vị trí đoạn trích */

/** Cỡ tệp dễ đọc, vd 1,2 MB. @param bytes  số byte @returns chữ */
const fileSizeText=bytes=>bytes<1048576?`${Math.max(1,Math.round(bytes/1024))} KB`:`${(bytes/1048576).toFixed(1)} MB`;
const FILE_ACCEPT='.pdf,.doc,.docx,.xls,.xlsx,.mp3,.m4a,.wav,.png,.jpg,.jpeg';
const FILE_HINT='PDF, Word, Excel, ghi âm (MP3, M4A, WAV), hình ảnh (PNG, JPG)';
const PREVIEW_KIND={pdf:'pdf',docx:'word',xlsx:'excel',mp3:'audio',m4a:'audio',wav:'audio',png:'image',jpg:'image',jpeg:'image'};
/** Cách xem theo đuôi tệp: pdf / word / excel / audio / image / none (.doc, .xls cũ chưa xem được). */
const previewKindOf=name=>PREVIEW_KIND[name.split('.').pop().toLowerCase()]||'none';
const fileExtLabel=name=>name.includes('.')?name.split('.').pop().toUpperCase():'TỆP';
/* bản demo: tệp vừa chọn giữ trong bộ nhớ để nghe ghi âm; tải lại trang là mất (bản thật lưu ở máy chủ) */
const fileBlobs=new Map();
/**
 * Một dòng tệp như danh sách tệp của cổng: nhãn đuôi, tên (bấm để xem), cỡ, nút gỡ (nếu cho gỡ).
 * @param file  {id,name,size} · @param removable  có nút gỡ không
 * @returns     HTML thẻ li
 */
const fileRow=(file,removable)=>`<li><span class="fileType">${esc(fileExtLabel(file.name))}</span><button type="button" class="fileName" data-preview="${esc(file.id)}" data-fname="${esc(file.name)}" data-fsize="${file.size}" title="Xem trước ${esc(file.name)}" aria-label="Xem trước tệp ${esc(file.name)}">${esc(file.name)}</button><span class="fileSize">${fileSizeText(file.size)}</span>${fileBadge(file)}${driveOpenBtn(file)}${removable?`<button type="button" class="x" data-unfile="${esc(file.id)}" aria-label="Gỡ tệp ${esc(file.name)}" title="Gỡ tệp"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>`:''}</li>`;
/**
 * Mất tệp (chung cho mọi cách lưu): tệp tải lên không còn trên máy chủ (missing, vd bị xóa nhầm, lỗi ổ đĩa) hoặc tệp Drive không đọc được.
 * Bản thật: máy chủ biết khi đọc tệp (không thấy tệp trên ổ đĩa; Drive trả 404 / token bị thu hồi).
 * @param file  tệp gốc / tệp riêng (hoặc {id}) · @returns true nếu mất
 */
const fileLost=file=>{const f=fileById(file?.id)||file;return !!f?.missing||!!driveState(f)?.lost};
/* lí do mất tệp, ghi ở title của nhãn và trong trình xem */
const fileLostWhy=file=>(fileById(file?.id)||file)?.drive?'Không đọc được tệp trên Google Drive: tệp đã bị xóa, hoặc người thêm đã ngắt kết nối / ngừng chia sẻ với nhóm.':'Không còn tệp trên máy chủ.';
/* nhãn đỏ Mất tệp, dùng ở dòng tệp, cột Tệp gốc, khung Nguồn của trang việc; text: chữ khác, vd "Mất 1 tệp" ở thẻ tổ hợp */
const lostBadge=(file,text='Mất tệp')=>`<span class="fileLost" title="${esc(fileLostWhy(file))}">${text}</span>`;
/* nguồn / tổ hợp có tệp bị mất */
const srcFileLost=s=>(s.files||[]).some(fileLost);
/* số tệp bị mất của một nguồn / tổ hợp */
const lostCount=s=>(s.files||[]).filter(fileLost).length;
/**
 * Tệp đã sửa (chung cho mọi cách lưu): tệp còn đọc được nhưng nội dung đã đổi sau khi thêm vào nguồn / tổ hợp, đoạn trích có thể lệch.
 * Tải lên: changedAt (bản mẫu đặt sẵn; bản thật: máy chủ so mã băm lúc tải lên với tệp trên ổ đĩa). Drive: modifiedTime mới hơn lúc chọn.
 * @param file  tệp gốc / tệp riêng (hoặc {id}) · @returns lúc sửa, '' nếu không sửa hoặc đã mất
 */
const fileEdited=file=>{const f=fileById(file?.id)||file;if(!f||fileLost(f))return '';return f.drive?driveState(f)?.editedAt||'':f.changedAt||''};
/* lí do tệp đã sửa, ghi ở title của nhãn và dải cảnh báo trong trình xem */
const fileEditedWhy=file=>{const f=fileById(file?.id)||file;return `Tệp đã sửa ${f?.drive||f?.fromDrive&&fileEdited(f)<=f.fromDrive.at?'trên Google Drive':'trên máy chủ'} lúc ${fmt(fileEdited(f))}, sau khi thêm. Đoạn trích có thể lệch.`};
/* nhãn vàng Tệp đã sửa; text: chữ khác, vd "1 nguồn đã sửa tệp" */
const editedBadge=(file,text='Tệp đã sửa')=>`<span class="fileEdited" title="${esc(fileEditedWhy(file))}">${text}</span>`;
/* nguồn / tổ hợp có tệp đã sửa · số tệp đã sửa */
const srcFileEdited=s=>(s.files||[]).some(fileEdited);
const editedCount=s=>(s.files||[]).filter(fileEdited).length;
/* nhãn tình trạng tệp của một nguồn (dòng nguồn ở trang việc, form việc): Mất tệp, hoặc Tệp đã sửa; '' khi bình thường */
const srcFileNote=x=>{const fs=x?.files||[],lost=fs.find(fileLost),edited=fs.find(fileEdited);return lost?' '+lostBadge(lost):edited?' '+editedBadge(edited):''};
/* đã kiểm tra tệp đã sửa: bỏ cảnh báo (Drive: ghi lần sửa mới là lần đã xem; tải lên: bỏ changedAt) */
function markFileChecked(file){const f=fileById(file.id);if(!f)return;if(f.drive){const st=driveState(f);if(st?.editedAt)f.drive.modifiedAt=st.editedAt}else delete f.changedAt}
/* nguồn hoặc tổ hợp chứa tệp (để xét quyền Thay tệp, Đã kiểm tra) */
const itemOfFile=id=>db.sources.find(x=>x.files?.some(f=>f.id===id))||db.groups.find(g=>g.files?.some(f=>f.id===id));
/* nhãn của một dòng tệp: nơi lưu (Drive / Bản sao từ Drive; tệp tải lên không có) luôn hiện, rồi Mất tệp hoặc Tệp đã sửa */
const fileBadge=file=>{const f=fileById(file?.id)||file;
  const where=f?.drive?driveTag(f):f?.fromDrive?`<span class="fileDrive" title="${esc(fromDriveWhy(f))}">Bản sao từ Drive</span>`:'';
  return where+(fileLost(f)?lostBadge(f):fileEdited(f)?editedBadge(f):'')};
/* tệp Drive đã chép lên máy chủ khi người thêm rời nhóm: chép lúc nào, từ Drive của ai */
const fromDriveWhy=file=>{const c=(fileById(file?.id)||file)?.fromDrive;return c?`Chép từ Google Drive ${c.account} lúc ${fmt(c.at)}, khi ${nm(c.by)} không còn ở nhóm. Lưu ở máy chủ.`:''};
/* tệp Drive còn trên Drive (chưa bị xóa): mở được trên Google Drive. Bản thật: webViewLink của tệp; Google tự hiện thư mục chứa tệp */
const driveOpenable=file=>{const f=fileById(file?.id)||file,d=driveFileOf(f);return !!d&&!d.gone};
const driveOpenWhy=file=>{const f=fileById(file?.id)||file;return `Mở trên Google Drive (Drive của ${f.drive.account}). Cần quyền xem tệp trên Drive.`};
/* nút ↗ Mở trên Drive ở dòng tệp; ai cũng thấy, người chưa được chia sẻ tệp trên Drive thì Google hiện trang xin quyền */
const driveOpenBtn=file=>driveOpenable(file)?`<button type="button" class="driveOpen" data-driveopen="${esc(file.id)}" title="${esc(driveOpenWhy(file))}" aria-label="Mở ${esc(file.name)} trên Google Drive"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg></button>`:'';
/* mở tệp trên Drive. Bản mẫu: tệp Drive giả nên chỉ báo; bản thật: window.open(webViewLink) */
function openOnDrive(fileId){const f=fileById(fileId);if(!f?.drive)return;toast('Bản mẫu. Bản thật mở tệp trên Google Drive '+f.drive.account+'.')}
onClick('driveopen',d=>{openOnDrive(d.driveopen);return false});
/* nhãn nơi lưu Drive (không xét Mất tệp / Tệp đã sửa) */
const driveTag=file=>`<span class="fileDrive" title="Trên Google Drive của ${esc(file.drive.account)}. Không lưu ở máy chủ.">${DRIVE_ICON}Drive</span>`;
/* transcript người dùng tạo bằng AI / dán vào nguồn ghi âm: mỗi dòng "[00:01:40] lời"; dòng không có mốc thì nối tiếp dòng trước */
// nơi giữ transcript của một tệp: nguồn chứa tệp; tệp riêng của tổ hợp thì chính mục tệp đó trong tổ hợp
const srcOfFile=id=>db.sources.find(x=>x.files?.some(f=>f.id===id))||db.groups.flatMap(g=>g.files||[]).find(f=>f.id===id);
function transcriptMock(text){
  let at=0;const rows=String(text).split('\n').map(x=>x.trim()).filter(Boolean).map(line=>{const m=/^\[?(\d{1,2}:\d{2}(?::\d{2})?)\]?\s*(.*)$/.exec(line);
    if(m){at=hms(m[1]);return [at,m[2]||'…']}at+=6;return [at,line]});
  const lines=rows.map(([from,text],i)=>[hmsText(from),hmsText(Math.max(from+1,(rows[i+1]?.[0]??from+6)-1)),text]);
  return {kind:'audio',duration:lines.length?lines[lines.length-1][1]:'00:00:00',lines,fromTranscript:true};
}
// ghi âm của một nguồn: transcript người dùng tạo / dán trước, đã xóa transcript thì không có lời thoại, còn lại là lời thoại mẫu
const mockOf=file=>{const owner=previewKindOf(file.name)==='audio'&&srcOfFile(file.id);
  if(owner?.transcript)return transcriptMock(owner.transcript);
  if(owner?.noTranscript)return null;
  return FILE_MOCK[file.id]||null};
/* tìm tệp theo id trong mọi nguồn và tệp riêng của việc */
const fileById=id=>db.sources.flatMap(x=>x.files||[]).concat(db.groups.flatMap(g=>g.files||[]),db.tasks.flatMap(t=>t.reports||[]).flatMap(r=>r.files||[]),(db.posts||[]).flatMap(p=>p.files||[])).find(file=>file.id===id);
/* vị trí trích, ghi bằng lời: Trang 2, Trang 2–3 (PDF, Word) · Sheet Phân công, ô B4:D4 · Vùng khoanh trên ảnh · 00:14:05 → 00:14:32 */
function citeWhere(c){
  if(c.page)return 'Trang '+c.page+(c.pageEnd?'–'+c.pageEnd:'');
  if(c.sheet)return `Sheet ${c.sheet}, ô ${c.range}`;
  if(c.box)return 'Vùng khoanh trên ảnh';
  if(c.start)return `${c.start} → ${c.end}`;
  return '';
}
/**
 * Vị trí các đoạn trích trong một dãy đoạn văn, để drawDocHits vẽ.
 * @param paras  chữ của các đoạn văn · @param cites  các đoạn trích (text: mỗi đoạn văn một dòng) · @param cur  đoạn đang xem
 * @returns [{from:[đoạn văn, chữ bắt đầu], to:[đoạn văn, chữ kết thúc], cur}], đoạn đang xem xếp cuối để vẽ đè lên
 */
function hitMarks(paras,cites,cur){
  const linesOf=c=>(c.text||'').split('\n').map(line=>line.trim()).filter(Boolean);
  // các dòng của đoạn trích tìm lần lượt từ trên xuống
  return cites.map(c=>{let from=null,to=null,at=0;
    for(const line of linesOf(c)){const index=paras.findIndex((text,i)=>i>=at&&text.includes(line));if(index<0)continue;
      const offset=paras[index].indexOf(line);if(!from)from=[index,offset];to=[index,offset+line.length];at=index+1}
    return from&&{from,to,cur:c===cur,n:c.n}}).filter(Boolean).sort((x,y)=>x.cur-y.cur);
}
/* nhãn tình trạng tệp của tổ hợp (ô chọn ở form việc, thẻ tổ hợp ở Kho nguồn): đỏ cho tệp mất, vàng cho tệp đã sửa; tính cả tệp riêng và nguồn trong tổ hợp · '' khi bình thường */
const grpFileNote=g=>{const srcs=g.srcs.map(srcOf).filter(Boolean),files=g.files||[];
  const lostSrcs=srcs.filter(srcFileLost),editSrcs=srcs.filter(x=>!srcFileLost(x)&&srcFileEdited(x)),lost=[],edited=[];
  if(lostCount(g))lost.push(`Mất ${lostCount(g)} tệp riêng`);if(lostSrcs.length)lost.push(`${lostSrcs.length} nguồn mất tệp`);
  if(editedCount(g))edited.push(`${editedCount(g)} tệp riêng đã sửa`);if(editSrcs.length)edited.push(`${editSrcs.length} nguồn đã sửa tệp`);
  return [lost.length?lostBadge(files.find(fileLost)||lostSrcs[0].files.find(fileLost),lost.join(', ')):'',
    edited.length?editedBadge(files.find(fileEdited)||editSrcs[0].files.find(fileEdited),edited.join(', ')):''].filter(Boolean).map(b=>' '+b).join('')};
