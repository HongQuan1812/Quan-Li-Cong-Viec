/* Trạng thái giao diện: người dùng thử nghiệm, trang đang xem, bảng, nhóm đang chọn, mục thu gọn, các trang đã đi qua */

/* số định danh của điều kiện / nhóm lọc (để sửa, bỏ đúng mục trong cây lọc) */
let nextRuleId=1;
/* một nhóm lọc: các mục (điều kiện hoặc nhóm con) nối bằng Và ('and') / Hoặc ('or') */
const newFilterGroup=(join='and',children=[])=>({id:nextRuleId++,join,children});
/* ô tìm kiếm, sắp xếp, lọc (nhóm gốc), trang đang xem của một bảng */
function newTable(){return{q:'',sorting:[],filters:newFilterGroup(),page:0}}
/* các bảng của ứng dụng; bảng của trang nhóm (đổi nhóm thì về trạng thái ban đầu) */
const TABLE_KEYS=['tasks','mine','linked','sources','members','groups','roles','users','calendar','myCalendar','news','myNews'];
const TEAM_TABLE_KEYS=['tasks','sources','members','groups','roles','calendar','news'];
/* trạng thái ban đầu của các bảng · @param keys  tên bảng */
const freshTables=(keys=TABLE_KEYS)=>Object.fromEntries(keys.map(k=>[k,newTable()]));
let me0='u1';
try{me0=localStorage.getItem(KEY+'-me')||'u1'}catch(e){}
const ui={me:USERS.some(u=>u.id===me0)?me0:'u1',view:'cuatoi',calView:'month',calDate:'',workRole:'doer',workStatus:'all',workTasks:null,workView:'month',workByDay:false,workDate:'',ts:freshTables(),pop:null,acct:false,menuOpen:false,sel:null,src:'s4',drawer:null,openQuotes:new Set(),aiBusy:new Set()};
/* nhóm đang chọn (nhớ trên trình duyệt) */
try{ui.team=localStorage.getItem(KEY+'-team')||''}catch(e){ui.team=''}
/* mục nào của khung Thông tin đang thu gọn (nhớ trên trình duyệt) */
let collapsed={};
try{collapsed=JSON.parse(localStorage.getItem(KEY+'-collapsed'))||{}}catch(e){}
/* các trang đã đi qua trong lần mở này, để nút "‹ Quay lại …" biết trang trước */
const pageStack=[];
