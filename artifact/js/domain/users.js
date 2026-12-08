/* Người dùng: tìm theo mã, tên, Admin của ứng dụng */

const user=id=>USERS.find(u=>u.id===id);
const ME=()=>user(ui.me);
/* Admin của ứng dụng (quản lí người dùng); còn lại là Người dùng */
const isAppAdmin=(u=ui.me)=>(db.admins||[]).includes(u);
const nm=id=>id?user(id).name:'Chưa có';
const nmList=a=>(a||[]).map(nm).join(', ');
