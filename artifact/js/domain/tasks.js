/* Công việc: nguồn, đoạn trích, nội dung, người tạo, nơi gốc của việc */

const taskSrcs=t=>(t.srcs||[]).map(srcOf).filter(Boolean);
/* các đoạn trích của việc, theo thứ tự trong nguồn: {file, vị trí (page | sheet + range | box | start + end), text: nguyên văn} */
const quotesOf=t=>t?.cites||[];
/* các đoạn trích nằm trong tệp còn mở được; trình xem đánh số đoạn trích theo danh sách này */
const fileCites=t=>quotesOf(t).filter(c=>c.file&&fileById(c.file));
/* các đoạn trích thuộc một nguồn: nằm trong tệp gốc của nguồn, hoặc (không có tệp) có trong nội dung nguồn */
const srcQuotes=(t,s)=>quotesOf(t).filter(c=>c.file?(s.files||[]).some(file=>file.id===c.file):richPlain(s.html||s.text).includes(c.text));
/* nội dung mặc định của việc AI đề xuất: nguyên văn các đoạn trích nối lại */
const taskContent=t=>t.desc??(t.ai?quotesOf(t).map(c=>c.text).join(' … '):'')??'';
/* nguồn của việc: mỗi việc thuộc một tổ hợp hoặc một nguồn → {kind:'grp'|'src', title, sub, href} */
const taskOrigin=t=>{const g=t.grp&&grpOf(t.grp);if(g){const n=groupSrcs(g).length,f=(g.files||[]).length;return{kind:'grp',title:g.title,sub:'Tổ hợp · '+[n?n+' nguồn':'',f?f+' tệp riêng':''].filter(Boolean).join(', ')||'Tổ hợp trống'}}
  const s=t.srcs?.[0]&&srcOf(t.srcs[0]);return s?{kind:'src',title:s.title,sub:s.type,type:s.type}:null};
const originType=t=>{const o=taskOrigin(t);return !o?'_none':o.kind==='grp'?'Tổ hợp':o.type};
/* người tạo việc: 'AI' khi AI trích từ nguồn, còn lại là tên người tạo */
const creatorOf=t=>t.ai?'AI':t.by?nm(t.by):'';
/* lần giao lại đang chờ của việc (người rời nhóm làm việc về Chờ duyệt) → {at, doers, fol} | undefined */
const pendingRegive=t=>t.status==='proposed'?(t.regives||[]).find(r=>!r.doneAt):undefined;
/* tên người đã rời của một lần giao lại, vd 'An (thực hiện), Bình (theo dõi)' */
const goneText=r=>[...r.doers.map(u=>nm(u)+' (thực hiện)'),...(r.fol?[nm(r.fol)+' (theo dõi)']:[])].join(', ');
/**
 * Người rời nhóm (bị bỏ hoặc tự rời): mọi việc đã giao, chưa xong có người đó (theo dõi hoặc thực hiện) về Chờ duyệt.
 * Người còn lại giữ nguyên (cả mốc tiếp nhận, xong phần việc), người có quyền Duyệt và giao việc chọn người thay rồi giao lại.
 * Gọi bên trong change() để hoàn tác được.
 * @param team  mã nhóm · @param u  người rời nhóm
 */
function sendBackToPending(team,u){
  teamTasks(team).filter(t=>t.status!=='done'&&!unassigned(t)&&(t.fol===u||(t.doers||[]).includes(u))).forEach(t=>{
    const at=now(),wasFol=t.fol===u,wasDoer=t.doers.includes(u);
    // gộp vào lần giao lại đang chờ (nhiều người rời liên tiếp), hoặc mở lần mới
    let r=pendingRegive(t);if(!r){r={at,doers:[],fol:'',from:t.status};(t.regives=t.regives||[]).push(r)}
    if(wasDoer){r.doers.push(u);t.doers=t.doers.filter(x=>x!==u);if(t.acc)delete t.acc[u];if(t.fin)delete t.fin[u]}
    if(wasFol){r.fol=u;t.fol='';t.folOk=false}
    t.status='proposed';
  });
}
/* số việc chưa xong một người thực hiện hoặc theo dõi trong nhóm đang chọn */
const memberOpen=u=>teamTasks().filter(t=>t.status!=='done'&&!unassigned(t)&&(t.fol===u||(t.doers||[]).includes(u))).length;
