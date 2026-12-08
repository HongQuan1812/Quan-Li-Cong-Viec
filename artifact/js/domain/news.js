/* Tin tức của nhóm: ai được đăng, sửa, xóa tin; cảm xúc */

/* các cảm xúc thả được [mã, tên, biểu tượng]; mỗi người một cảm xúc cho một tin, bấm lại là bỏ */
const REACTIONS=[
 ['like','Thích','<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="#1877F2"/><path d="M7 11h2.2v6.5H7zM10.2 17.5V11l2.6-4.2c.3-.5 1.1-.4 1.3.2.1.4.1.8 0 1.2l-.6 2.3h3.2c.8 0 1.4.8 1.2 1.6l-1.1 4.6c-.2.6-.7 1-1.3 1z" fill="#fff"/></svg>'],
 ['love','Yêu thích','<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="#F02849"/><path d="M12 17.6s-5.2-3-5.2-6.6c0-1.6 1.2-2.9 2.7-2.9 1.1 0 2 .6 2.5 1.5.5-.9 1.4-1.5 2.5-1.5 1.5 0 2.7 1.3 2.7 2.9 0 3.6-5.2 6.6-5.2 6.6z" fill="#fff"/></svg>'],
 ['haha','Haha','<svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="#F7B928"/><path d="M6.8 9.6l2.4.9-2.4.9M17.2 9.6l-2.4.9 2.4.9" stroke="#5B3A00" stroke-width="1.3" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M6.5 13.2h11c0 3.2-2.5 5.4-5.5 5.4s-5.5-2.2-5.5-5.4z" fill="#5B3A00"/><path d="M9 17.4c.8-.8 1.8-1.2 3-1.2s2.2.4 3 1.2c-.9.7-1.9 1.1-3 1.1s-2.1-.4-3-1.1z" fill="#F0506E"/></svg>']];
/* thẻ Tin tức: mọi nhóm trừ nhóm cá nhân */
const hasNews=team=>!isPersonal(team??ui.team);
/* viết tin mới, sửa / xóa tin của mình: quyền Đăng tin; tin cá nhân (thuộc nhóm cá nhân của mình) ai cũng đăng được */
const canPostNews=team=>{team=team??ui.team;return team===personalId()||(hasNews(team)&&has('postNews',team))};
/* xóa tin của người khác: quyền Quản lí tin */
const canManageNews=team=>hasNews(team)&&has('manageNews',team);
/* sửa tin: chỉ người đăng, còn quyền Đăng tin */
const canEditPost=p=>p.by===ui.me&&canPostNews(p.team);
/* xóa tin: người đăng (còn quyền Đăng tin), hoặc người có quyền Quản lí tin */
const canDeletePost=p=>canEditPost(p)||canManageNews(p.team);
/* tin có hiện ở nhóm này không: tin của nhóm, hoặc nhóm khác / cá nhân chia sẻ cho */
const postIn=(p,team)=>p.team===team||(p.shared||[]).includes(team);
/* xem được tin không: ở nhóm sở hữu (cá nhân: chính mình) hoặc một nhóm được chia sẻ */
const canSeePost=p=>[p.team,...(p.shared||[])].some(id=>isMember(id));
/* gỡ tin được chia sẻ khỏi nhóm đang xem: tin do nhóm khác / cá nhân chia sẻ vào, người có quyền Quản lí tin ở nhóm nhận */
const canUnsharePost=(p,team=ui.team)=>p.team!==team&&(p.shared||[]).includes(team)&&canManageNews(team);
/* tin của một nhóm (cả tin được chia sẻ cho), mới nhất ở trên */
const teamPosts=team=>(db.posts||[]).filter(p=>postIn(p,team)).sort((a,b)=>b.at.localeCompare(a.at));
/* Tin của tôi: các nhóm mình đang ở có Tin tức (bỏ nhóm cá nhân) */
const newsTeams=()=>realTeams().filter(T=>hasNews(T.id));
/* Tin của tôi: tin của mọi nhóm đó (cả tin được chia sẻ cho) và tin cá nhân của mình, mới nhất ở trên */
const myPosts=()=>{const ids=new Set([...newsTeams().map(T=>T.id),personalId()]);return (db.posts||[]).filter(p=>[p.team,...(p.shared||[])].some(id=>ids.has(id))).sort((a,b)=>b.at.localeCompare(a.at))};
/* Tin của tôi: các nhóm mình đăng tin được (chọn nhóm trong hộp Đăng tin) */
const postTeams=()=>newsTeams().filter(T=>canPostNews(T.id));
/* tìm tin theo mã */
const postOf=id=>(db.posts||[]).find(p=>p.id===id);
