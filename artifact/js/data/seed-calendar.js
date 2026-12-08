/* Dữ liệu mẫu: việc trên lịch (họp, ca trực, ca đăng kí, việc nhiều ngày, việc lặp) */

/* thời điểm ở tuần cách tuần này w tuần, thứ dow (0 = Thứ Hai), lúc hm */
const WK=(w,dow,hm)=>{const x=new Date(today);x.setDate(x.getDate()-((x.getDay()+6)%7)+w*7+dow);return iso(x)+'T'+hm};
/* Date → 'YYYY-MM-DDTHH:MM' */
const stamp=x=>iso(x)+'T'+String(x.getHours()).padStart(2,'0')+':'+String(x.getMinutes()).padStart(2,'0');
/*
 * Hạn đăng kí mẫu tính theo lúc mở trang (không theo thứ trong tuần), để mở lúc nào cũng có nửa việc đã hết hạn chờ chốt, nửa còn hạn đăng kí được.
 * closedAgo(k): mốc 17:00 thứ k đã qua (1 = 17:00 gần nhất đã qua) · closesIn(k): mốc 17:00 thứ k sắp tới (1 = 17:00 gần nhất sắp tới)
 */
const at17=x=>{const y=new Date(x);y.setHours(17,0,0,0);return y};
const closedAgo=k=>{const d=at17(new Date());if(d>new Date())d.setDate(d.getDate()-1);d.setDate(d.getDate()-(k-1));return stamp(d)};
const closesIn=k=>{const d=at17(new Date());if(d<=new Date())d.setDate(d.getDate()+1);d.setDate(d.getDate()+(k-1));return stamp(d)};
/* lượt đăng kí mẫu: [[người, số giờ trước mốc]], mốc là hạn đăng kí nếu đã qua, không thì lúc mở trang; sớm nhất trước */
const regsBefore=(closeAt,list)=>{const base=new Date(closeAt<now()?closeAt:now());return list.map(([user,h])=>({user,at:stamp(new Date(base-h*36e5))}))};
/* lúc tạo việc mẫu cho đăng kí: 7 ngày trước mốc, trước mọi lượt đăng kí */
const signupCreatedAt=closeAt=>regsBefore(closeAt,[['',7*24]])[0].at;
function calendarSeed(){
  const out=[],todayDow=(today.getDay()+6)%7;let id=40;
  // một việc có giờ: đã qua thì đã hoàn thành, chưa qua thì đang làm (mọi người đã tiếp nhận)
  const timed=(w,dow,from,to,fields)=>{const start=WK(w,dow,from),end=WK(w,dow,to),past=new Date(end)<new Date(),created=WK(w-1,3,'10:00');
    const doers=fields.doers,acc=Object.fromEntries(doers.map(u=>[u,WK(w-1,4,'09:00')]));
    return{id:id++,team:'t1',start,end,due:end,createdAt:created,assignedAt:created,approvedBy:fields.series?fields.fol:undefined,approvedAt:fields.series?WK(w-1,5,'09:00'):undefined,acc,folOk:WK(w-1,4,'08:30'),fin:past?Object.fromEntries(doers.map(u=>[u,end])):{},
      status:past?'done':'doing',doneAt:past?end:undefined,ai:false,by:fields.fol,srcs:[],cites:[],...fields}};
  const duty='Trực phòng tiếp sinh viên',toeic='Xét TOEIC';
  const dutyDesc='<p>Trực bàn tiếp sinh viên ở phòng A.101: nhận hồ sơ, trả lời câu hỏi về đăng kí học phần, ghi sổ tiếp dân.</p>';
  const toeicDesc='<p>Đối chiếu chứng chỉ TOEIC sinh viên nộp với danh sách của đơn vị tổ chức thi, ghi kết quả xét chuẩn đầu ra.</p>';
  // ca trực đã xếp tuần này: Thứ Hai (đã qua), Thứ Năm (mỗi ca 2 người)
  [[0,['u4','u5']],[3,['u9','u13']]].forEach(([dow,doers])=>out.push(timed(0,dow,'07:30','11:30',{title:duty,series:duty,need:2,desc:dutyDesc,doers,fol:'u3',regs:doers.map((u,k)=>({user:u,at:WK(-1,1+k,'08:'+String(10+dow*7).padStart(2,'0'))}))})));
  [['-1',['u11','u12','u4']]].forEach(([w,doers])=>out.push(timed(+w,5,'08:00','11:30',{title:toeic,series:toeic,need:3,desc:toeicDesc,doers,fol:'u2',regs:doers.map((u,i)=>({user:u,at:WK(+w-1,2,'14:0'+i)}))})));
  // họp: giao thẳng cho người tham gia, không đăng kí (Họp giao ban phòng lặp hằng tuần: ở timeVarietySeed)
  out.push(timed(0,4,'14:00','16:00',{title:'Họp với các khoa về lịch thi học kỳ I',doers:['u1','u3','u6'],fol:'u2',desc:'<p>Chốt lịch thi kết thúc học phần học kỳ I với đại diện các khoa.</p>'}));
  // việc kéo dài nhiều ngày (liên tục, cả ngày, lặp lại), trùng nhau: đã qua thì đã hoàn thành, chưa qua thì đang làm
  const long=(start,end,fields)=>{const past=new Date(end)<new Date(),created=WK(-1,3,'10:00'),doers=fields.doers;
    return{id:id++,team:'t1',start,end,due:end,createdAt:created,assignedAt:created,acc:Object.fromEntries(doers.map(u=>[u,WK(-1,4,'09:00')])),folOk:WK(-1,4,'08:30'),
      fin:past?Object.fromEntries(doers.map(u=>[u,end])):{},status:past?'done':'doing',doneAt:past?end:undefined,ai:false,by:fields.fol,srcs:[],cites:[],...fields}};
  out.push(long(WK(0,3,'13:30'),WK(0,5,'11:30'),{title:'Coi thi kết thúc học phần đợt 1',doers:['u4','u6','u9','u10'],fol:'u3',desc:'<p>Coi thi các phòng ở cơ sở Thủ Đức theo lịch thi đợt 1.</p>'}));
  out.push(long(WK(0,4,'08:00'),WK(1,1,'17:00'),{title:'Kiểm tra hồ sơ xét tốt nghiệp',doers:['u9','u10'],fol:'u2',desc:'<p>Đối chiếu bảng điểm, chứng chỉ của sinh viên trong danh sách xét tốt nghiệp đợt tháng 12.</p>'}));
  out.push(long(WK(1,2,'00:00'),WK(1,4,'23:59'),{allDay:true,title:'Đi công tác Hà Nội',doers:['u1','u3'],fol:'u2',desc:'<p>Dự hội nghị đào tạo của Bộ Giáo dục và Đào tạo.</p>'}));
  out.push(long(WK(1,3,'08:00'),WK(1,5,'11:30'),{repeat:{days:[0,1,2,3,4,5,6]},title:'Tập huấn phần mềm quản lí đào tạo',doers:['u4','u5','u6'],fol:'u3',desc:'<p>Tập huấn phân hệ đăng kí học phần, xét tốt nghiệp của phần mềm mới.</p>'}));
  out.push(long(WK(0,1,'13:30'),WK(3,3,'16:30'),{repeat:{days:[1,3]},title:'Tiếp nhận hồ sơ phúc khảo',doers:['u13','u14'],fol:'u3',desc:'<p>Nhận hồ sơ phúc khảo bài thi học kỳ I ở phòng A.102, chiều Thứ Ba và Thứ Năm.</p>'}));
  // vắt qua cuối tháng: từ hôm kia của ngày cuối tháng tới ngày 2 tháng sau
  const monthEnd=new Date(today.getFullYear(),today.getMonth()+1,0),shift=n=>{const x=new Date(monthEnd);x.setDate(x.getDate()+n);return iso(x)};
  out.push(long(shift(-1)+'T08:00',shift(2)+'T17:00',{title:'Tổng hợp điểm học kỳ I',doers:['u11','u12'],fol:'u3',desc:'<p>Tổng hợp điểm học kỳ I các khóa, gửi các khoa rà soát.</p>'}));
  // tuần sau, cho tự đăng kí (reads: người đã đọc mà chưa đăng kí, như regs): hạn đăng kí tính theo lúc mở trang (closedAgo / closesIn); đã hết hạn thì chờ người có quyền Duyệt và giao việc bấm Chốt người
  const open=(dow,from,to,closeAt,regs,f)=>({id:id++,team:'t1',start:WK(1,dow,from),end:WK(1,dow,to),due:WK(1,dow,to),closeAt,regs:regsBefore(closeAt,regs),doers:[],status:'signup',ai:false,createdAt:signupCreatedAt(closeAt),srcs:[],cites:[],...f,reads:regsBefore(closeAt,f.reads||[])});
  // đã hết hạn: Thứ Ba thừa 1 người · Thứ Năm thiếu 1 người
  const dutyRegs={1:[['u4',50],['u9',49],['u12',30]],3:[['u10',40]]};
  Object.entries(dutyRegs).forEach(([dow,regs])=>out.push(open(+dow,'07:30','11:30',closedAgo(1),regs,{title:duty,series:duty,need:2,desc:dutyDesc,fol:'u3',by:'u3'})));
  // đã hết hạn: 5 người đăng kí, cần 3
  out.push(open(5,'08:00','11:30',closedAgo(1),[['u4',72],['u5',71.9],['u9',70],['u11',50],['u15',26]],{title:toeic,series:toeic,need:3,desc:toeicDesc,fol:'u2',by:'u2'}));
  // đã hết hạn từ hôm kia; Lê Minh Anh (u1) có đăng kí
  out.push(open(5,'07:30','11:00',closedAgo(2),[['u5',80],['u1',78],['u12',60]],{reads:[['u4',70],['u6',40]],title:'Trực tư vấn tuyển sinh',series:'Trực tư vấn tuyển sinh',srcs:['s4'],need:2,fol:'u2',by:'u2',desc:'<p>Tư vấn tuyển sinh văn bằng 2 tại sảnh nhà B, sáng Thứ Bảy.</p>'}));
  // còn hạn, Lê Minh Anh (u1) đã đăng kí; gắn tổ hợp nguồn (việc mở đăng kí cũng hiện khung Nguồn)
  out.push(open(6,'08:00','11:30',closesIn(2),[['u1',20]],{reads:[['u4',30],['u5',26],['u9',10]],title:'Hỗ trợ lễ tốt nghiệp',series:'Hỗ trợ lễ tốt nghiệp',grp:'g1',srcs:['s1','s11'],need:3,fol:'u2',by:'u2',desc:'<p>Đón tân cử nhân, phát lễ phục, hướng dẫn chỗ ngồi tại hội trường lớn, sáng Chủ nhật.</p>'}));
  out.push(...timeVarietySeed());
  return out;
}
/**
 * Mẫu đủ các kiểu thời gian × kiểu giao việc, để xem giao diện (mã từ 900, không đụng việc người dùng tạo).
 * Thời gian: trong ngày · nhiều ngày · cả ngày · lặp hằng ngày · lặp theo thứ (kể cả cả ngày) · lặp hằng tháng.
 * Giao việc: giao cho người (chưa tiếp nhận / đang làm / quá hạn / xong đúng hạn / xong trễ) · chờ duyệt · cho tự đăng kí.
 * @returns  [việc]
 */
function timeVarietySeed(){
  let id=900;const out=[];
  const base=f=>({id:id++,team:'t1',ai:false,srcs:[],cites:[],createdAt:WK(-1,0,'09:00'),by:f.fol||'u2',due:f.end,...f});
  const p=html=>`<p>${html}</p>`;

  // giao cho người: 'assigned' chưa ai tiếp nhận · 'doing' đã tiếp nhận (quá hạn nếu hết giờ mà chưa xong) · 'done' đã xong lúc doneAt
  const give=(kind,f)=>{const at=WK(-1,0,'09:30'),t=base({assignedAt:at,approvedBy:'u2',approvedAt:at,...f});
    if(kind==='assigned')return{...t,acc:{},fin:{},folOk:false,status:'assigned'};
    const acc=Object.fromEntries(f.doers.map(u=>[u,WK(-1,0,'10:00')]));
    return{...t,acc,folOk:WK(-1,0,'10:00'),fin:kind==='done'?Object.fromEntries(f.doers.map(u=>[u,f.doneAt])):{},status:kind==='done'?'done':'doing'}};
  const propose=f=>base({doers:[],fol:'',status:'proposed',by:'u4',...f});
  // regs: [[người, số giờ trước mốc]] (xem regsBefore); hạn đăng kí tính theo lúc mở trang
  const signup=({regs:list=[],reads=[],...f})=>base({series:f.title,doers:[],status:'signup',by:f.fol,...f,regs:regsBefore(f.closeAt,list),reads:regsBefore(f.closeAt,reads),createdAt:signupCreatedAt(f.closeAt)});
  const allDay=(w,dow,w2=w,dow2=dow)=>({allDay:true,start:WK(w,dow,'00:00'),end:WK(w2,dow2,'23:59')});

  // ---- giao cho người ----
  out.push(give('assigned',{title:'Họp hội đồng xét học bổng',start:WK(1,2,'14:00'),end:WK(1,2,'16:00'),doers:['u1','u2','u6'],fol:'u2',desc:p('Xét học bổng khuyến khích học tập học kỳ I. Chưa ai tiếp nhận.')}));
  out.push(give('doing',{title:'Kiểm kê hồ sơ lưu trữ',start:WK(0,1,'08:00'),end:WK(0,1,'11:00'),doers:['u14','u16'],fol:'u3',desc:p('Kiểm kê hồ sơ sinh viên khóa 46 trong kho lưu trữ. Đã qua giờ mà chưa báo xong nên Quá hạn.')}));
  out.push(give('doing',{title:'Ngày hội việc làm sinh viên',...allDay(1,3),doers:['u5','u15'],fol:'u2',desc:p('Hỗ trợ ban tổ chức cả ngày tại hội trường A.')}));
  out.push(give('done',{title:'Kiểm tra phòng thi cơ sở Nguyễn Tất Thành',...allDay(-1,2),doneAt:WK(-1,2,'16:30'),doers:['u9'],fol:'u3',desc:p('Kiểm tra bàn ghế, máy chiếu các phòng thi. Xong đúng hạn.')}));
  out.push(give('done',{title:'Nhập điểm thi lại',start:WK(-1,0,'08:00'),end:WK(-1,2,'17:00'),doneAt:WK(-1,3,'10:00'),doers:['u11'],fol:'u3',desc:p('Nhập điểm thi lại học kỳ hè vào phần mềm. Xong trễ một buổi.')}));
  out.push(give('doing',{title:'Trực tổng đài hỗ trợ đăng kí học phần',...allDay(1,0,1,4),repeat:{days:[0,1,2,3,4,5,6]},doers:['u13','u14'],fol:'u3',desc:p('Lặp hằng ngày, cả ngày, từ Thứ Hai đến Thứ Sáu tuần sau.')}));
  out.push(give('doing',{title:'Họp giao ban phòng',start:WK(-2,0,'08:00'),end:WK(6,0,'09:00'),repeat:{days:[0]},doers:['u1','u3','u4','u5','u6'],fol:'u3',desc:p('Giao ban đầu tuần: rà việc tồn, phân công việc mới. Lặp sáng Thứ Hai hằng tuần, trong 2 tháng.')}));
  out.push(give('done',{title:'Lớp bồi dưỡng nghiệp vụ',start:WK(-3,1,'18:00'),end:WK(-1,3,'20:00'),repeat:{days:[1,3]},doneAt:WK(-1,3,'20:00'),doers:['u10','u12'],fol:'u2',desc:p('Lặp tối Thứ Ba, Thứ Năm, đã học xong.')}));
  out.push(give('doing',{title:'Cập nhật sổ theo dõi văn bằng',start:WK(-4,4,'14:00'),end:WK(-1,4,'16:00'),repeat:{days:[4]},doers:['u16'],fol:'u3',desc:p('Lặp chiều Thứ Sáu hằng tuần. Đã hết khoảng lặp mà chưa báo xong nên Quá hạn.')}));
  out.push(give('assigned',{title:'Hướng dẫn tân sinh viên dùng cổng thông tin',start:WK(1,2,'08:00'),end:WK(2,4,'10:00'),repeat:{days:[2,4]},doers:['u6','u15'],fol:'u2',desc:p('Lặp sáng Thứ Tư, Thứ Sáu trong 2 tuần. Chưa ai tiếp nhận.')}));

  // ---- chờ duyệt (thành viên đề xuất, người duyệt chọn người rồi giao) ----
  out.push(propose({title:'Họp rà soát quy chế đào tạo',start:WK(1,1,'09:00'),end:WK(1,1,'11:00'),desc:p('Đề xuất họp, chưa có người làm.')}));
  out.push(propose({title:'Trực hỗ trợ phúc khảo buổi tối',start:WK(1,1,'17:30'),end:WK(4,3,'19:30'),repeat:{days:[1,3]},desc:p('Đề xuất lặp tối Thứ Ba, Thứ Năm trong 4 tuần.')}));
  out.push(propose({title:'Ngày làm việc tại cơ sở Thủ Đức',...allDay(2,2),desc:p('Đề xuất cả ngày, chưa có người làm.')}));

  // ---- cho thành viên tự đăng kí: đã hết hạn (chờ chốt) Coi thi, Trợ giảng · còn hạn các việc khác ----
  // lặp hằng tuần: mỗi tuần một ca, cùng đầu việc, cùng hạn đăng kí; còn hạn
  [[['u4',30],['u9',26]],[['u1',20]]].forEach((list,i)=>
    out.push(signup({title:'Trực thư viện tối Thứ Tư',start:WK(i+1,2,'17:30'),end:WK(i+1,2,'20:30'),need:1,closeAt:closesIn(1),fol:'u3',regs:list,desc:p('Lặp tối Thứ Tư hằng tuần, mỗi tuần một buổi, mỗi buổi 1 người.')})));
  out.push(signup({title:'Hỗ trợ ngày hội tuyển sinh',...allDay(2,5),need:4,closeAt:closesIn(3),fol:'u2',regs:[['u5',45],['u15',22]],reads:[['u4',30],['u11',20]],desc:p('Cả ngày Thứ Bảy, cần 4 người.')}));
  out.push(signup({title:'Coi thi tại phân hiệu Bình Dương',srcs:['s12'],start:WK(2,1,'07:00'),end:WK(2,2,'17:00'),need:2,closeAt:closedAgo(1),fol:'u3',regs:[['u4',75],['u6',52],['u11',28]],reads:[['u5',60],['u12',40]],desc:p('Đi 2 ngày liền, ở lại qua đêm, cần 2 người.')}));
  // lặp chiều Thứ Sáu trong 4 tuần, mỗi ca 2 người (đặt cuối để không xô mã các việc mẫu đã có): ca 1 đủ người · ca 2 có Lê Minh Anh (u1) · ca 3 thiếu 1 · ca 4 chưa ai
  const fridayDesc=p('Lặp chiều Thứ Sáu hằng tuần trong 4 tuần. Tạo thành mỗi buổi một việc riêng: đăng kí buổi nào thì bấm vào buổi đó, mỗi buổi cần 2 người.');
  [[['u4',50],['u9',48],['u12',24]],[['u1',46],['u12',23.9]],[['u5',30]],[]].forEach((list,i)=>
    out.push(signup({title:'Trực hỗ trợ sinh viên chiều Thứ Sáu',start:WK(i+1,4,'13:30'),end:WK(i+1,4,'16:30'),need:2,closeAt:closesIn(2),fol:'u3',regs:list,desc:fridayDesc})));
  // lặp hằng tuần, Tạo thành Một việc cho cả đợt: 1 việc, đăng kí 1 lần là nhận cả 4 buổi
  out.push(signup({title:'Trợ giảng lớp bồi dưỡng tối Thứ Ba',start:WK(1,1,'18:00'),end:WK(4,1,'20:30'),repeat:{days:[1]},need:2,closeAt:closedAgo(2),fol:'u2',regs:[['u10',54],['u15',30]],
    desc:p('Lặp tối Thứ Ba hằng tuần trong 4 tuần, tạo thành một việc cho cả đợt: đăng kí 1 lần là nhận đủ 4 buổi, cần 2 người.')}));
  // lặp hằng tháng (đặt cuối để không xô mã): cùng ngày trong tháng, trong 6 tháng
  out.push(give('doing',{title:'Báo cáo số liệu đào tạo hằng tháng',start:WK(-2,3,'14:00'),end:WK(24,3,'16:00'),repeat:{month:'date'},doers:['u4'],fol:'u3',desc:p('Tổng hợp số liệu đào tạo gửi Ban Giám hiệu, lặp cùng ngày mỗi tháng trong 6 tháng.')}));
  return out;
}
SEED_TASKS.push(...calendarSeed());
