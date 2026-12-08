/* Nguồn và tổ hợp nguồn: loại nguồn, nguồn của nhóm, chia sẻ, việc gắn vào, trạng thái trích việc */

/* loại nguồn: thêm loại mới thì thêm vào đây (dùng cho ô Loại khi thêm nguồn, lọc, tệp gốc chọn được) */
const SRC_TYPES=[['Văn bản'],['Ghi âm'],['Hình ảnh']];
/* màu chip loại nguồn: văn bản xanh dương, ghi âm tím, hình ảnh xanh ngọc (tránh vàng, xanh lá của cột Trích việc) */
const SRC_TYPE_CLS={'Văn bản':'s-assigned','Ghi âm':'s-doing','Hình ảnh':'s-overdone'};
/* loại nguồn theo tệp gốc: ghi âm là Ghi âm, ảnh là Hình ảnh, còn lại (PDF, Word, Excel) là Văn bản */
const srcTypeOf=file=>/\.(mp3|m4a|wav)$/i.test(file?.name||'')?'Ghi âm':/\.(png|jpe?g)$/i.test(file?.name||'')?'Hình ảnh':'Văn bản';
const SRC_STS=[['new','Chưa trích việc','s-soon'],['done','Đã trích việc','s-ontime']];
/* nguồn, tổ hợp nhóm dùng được: của nhóm, hoặc nhóm khác chia sẻ cho */
const inTeam=(x,team=ui.team)=>x.team===team||(x.shared||[]).includes(team);
const teamSources=(team=ui.team)=>db.sources.filter(x=>inTeam(x,team));
const teamGroups=(team=ui.team)=>db.groups.filter(x=>inTeam(x,team));
/* phạm vi đang xem: 'mine' Việc của tôi · 'all' Nguồn của tôi (mọi nhóm) · 'teams' Nhóm của tôi · mã nhóm khi đang ở trang của một nhóm */
/* nhóm mình được xem Kho nguồn (vai trò có quyền Xem nguồn hoặc Thêm, sửa nguồn) */
const sourceTeams=()=>myTeams().filter(T=>canSources(T.id));
const anySources=()=>sourceTeams().length>0;
const scopeSources=()=>ui.scope==='all'?db.sources.filter(x=>sourceTeams().some(T=>inTeam(x,T.id))):teamSources();
const scopeGroups=()=>ui.scope==='all'?db.groups.filter(x=>sourceTeams().some(T=>inTeam(x,T.id))):teamGroups();
/* nguồn, tổ hợp chọn được ở form việc: việc cá nhân dùng được mọi nguồn của Nguồn của tôi (chỉ cần quyền Xem nguồn); việc của nhóm thì nguồn của nhóm */
const mySources=()=>db.sources.filter(x=>sourceTeams().some(T=>inTeam(x,T.id)));
const myGroups=()=>db.groups.filter(x=>sourceTeams().some(T=>inTeam(x,T.id)));
const pickSources=()=>isPersonal(ui.team)?mySources():teamSources();
const pickGroups=()=>isPersonal(ui.team)?myGroups():teamGroups();
/* việc cá nhân: ghi nhóm của nguồn, tổ hợp ở dòng phụ để biết nguồn của nhóm nào */
const pickTeamNote=x=>isPersonal(ui.team)?' · '+esc(isPersonal(x.team)?'Cá nhân':'Nhóm '+teamLabel(x.team)):'';
/* đường dẫn trang Nguồn / Tổ hợp theo phạm vi: của nhóm đang xem, hoặc Nguồn của tôi */
const khoHref=k=>ui.scope==='all'||!teamOf(ui.team)?'#'+k:'#nhom/'+ui.team+'/'+k;
/* tệp riêng của tổ hợp, coi như một "nguồn" chỉ để hiện và thêm đoạn trích (mã gf:<tổ hợp>:<tệp>), không nằm trong Kho nguồn */
const grpFileSrcs=g=>(g?.files||[]).map(file=>({id:`gf:${g.id}:${file.id}`,grp:g.id,grpFile:true,title:file.name,type:srcTypeOf(file),date:g.createdAt,files:[file]}));
const srcOf=id=>db.sources.find(s=>s.id===id)||(String(id||'').startsWith('gf:')?grpFileSrcs(grpOf(String(id).split(':')[1])).find(x=>x.id===id):undefined);
/* các nguồn của một việc (bỏ nguồn đã bị xóa) */
const grpOf=id=>db.groups.find(g=>g.id===id);
/* các nguồn của tổ hợp · các tổ hợp chứa nguồn · việc thuộc tổ hợp */
const groupSrcs=g=>(g.srcs||[]).map(srcOf).filter(Boolean);
const srcGroups=s=>scopeGroups().filter(g=>g.srcs.includes(s.id));
/* việc gắn nguồn / thuộc tổ hợp mà mình xem được (canSee), ở mọi nhóm, không phụ thuộc trang đang mở.
   Việc không xem được thì coi như không có: không hiện, không đếm, không báo. */
const linkedSrcTasks=x=>db.tasks.filter(t=>canSee(t)&&(t.srcs||[]).includes(x.id));
const groupTasks=g=>db.tasks.filter(t=>canSee(t)&&t.grp===g.id);
/* mọi việc thuộc tổ hợp, ở mọi nhóm: còn việc thì không cho xóa tổ hợp */
const allGroupTasks=g=>db.tasks.filter(t=>t.grp===g.id);
/* trích việc (AI bên ngoài trích qua MCP, tạo việc vào đây): nguồn đã có việc gắn, tổ hợp đã có việc thuộc tổ hợp thì "Đã trích việc" */
const srcStatus=x=>linkedSrcTasks(x).length?'done':'new';
const groupStatus=g=>groupTasks(g).length?'done':'new';
/* thẻ thống kê dung lượng của Kho nguồn: tổng, và chia theo Văn bản / Ghi âm / Hình ảnh */
const storageSize=b=>!b?'0 KB':b>=1073741824?`${(b/1073741824).toFixed(2)} GB`:fileSizeText(b);
const srcTasks=x=>db.tasks.filter(t=>(t.srcs||[]).includes(x.id));
