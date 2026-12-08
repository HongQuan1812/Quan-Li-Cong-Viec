/* Dữ liệu mẫu: người dùng, Admin, các nhóm */

/* Admin của ứng dụng: chỉ quản lí người dùng; việc trong nhóm do nhóm tự quyết */
const SEED_ADMINS=['u1'];
const USERS=[
 {id:'u1',name:'Lê Minh Anh'},
 {id:'u2',name:'Trần Thị Hạnh'},
 {id:'u3',name:'Nguyễn Văn Khoa'},
 {id:'u4',name:'Phạm Thu Trang'},
 {id:'u5',name:'Võ Quốc Huy'},
 {id:'u6',name:'Đặng Ngọc Mai'},
 {id:'u7',name:'Bùi Gia Bảo'},
 {id:'u8',name:'Hồ Thanh Tâm'},
 {id:'u9',name:'Ngô Minh Châu'},
 {id:'u10',name:'Lý Quốc Bảo'},
 {id:'u11',name:'Đỗ Thùy Linh'},
 {id:'u12',name:'Huỳnh Gia Khang'},
 {id:'u13',name:'Mai Thanh Hương'},
 {id:'u14',name:'Trịnh Văn Phúc'},
 {id:'u15',name:'Phan Ngọc Ánh'},
 {id:'u16',name:'Vũ Hoàng Nam'}];
/* nhóm: ai cũng tạo được; nhóm tự đặt vai trò, mỗi thành viên một vai trò (người tạo nhóm là Trưởng nhóm)
 * visibility: 'public' (ai cũng thấy, xin vào được) | 'private' (chỉ vào khi được mời) · approveIn / approveOut: vào / rời nhóm phải được duyệt
 * requests: việc chờ xử lí {id, type: 'invite' (chờ người được mời nhận) | 'join' (chờ duyệt vào) | 'leave' (chờ duyệt rời), user, by: người mời, role, info, at} */
const SEED_TEAMS=[
 {id:'t1',tag:'2611',name:'Phòng Đào tạo',by:'u2',createdAt:'2026-11-01T08:00',
  workGroups:[{id:'wg1',name:'Khảo thí'},{id:'wg2',name:'Tốt nghiệp'},{id:'wg3',name:'Đăng ký học phần'}],
  roles:[{id:'r1',name:'Trưởng phòng',perms:[...ALL_PERMS]},{id:'r2',name:'Người phê duyệt',perms:['invite','approveMembers','viewMembers','create','approve','viewSources','editSources','shareSources','postNews','manageNews']},{id:'r3',name:'Chuyên viên',perms:['invite','viewMembers','create','viewSources','postNews']}],
  visibility:'private',approveIn:true,approveOut:true,
  requests:[{id:'q1',type:'leave',user:'u12',at:D(-1,'16:20')}],
  members:[{user:'u1',role:'r1'},{user:'u2',role:'r1'},{user:'u3',role:'r2'},{user:'u4',role:'r3'},{user:'u5',role:'r3'},{user:'u6',role:'r3'},
   {user:'u9',role:'r3'},{user:'u10',role:'r3'},{user:'u11',role:'r3'},{user:'u12',role:'r3'},{user:'u13',role:'r3'},{user:'u14',role:'r3'},{user:'u15',role:'r3'},{user:'u16',role:'r3'}]},
 {id:'t2',tag:'1120',name:'Cộng tác viên',by:'u1',createdAt:'2026-11-20T09:00',
  roles:[{id:'r1',name:'Điều phối',perms:[...ALL_PERMS]},{id:'r2',name:'Cộng tác viên',perms:['invite','viewMembers','postNews']}],
  visibility:'public',approveIn:true,approveOut:false,
  members:[{user:'u1',role:'r1'},{user:'u3',role:'r2'},{user:'u7',role:'r2'},{user:'u8',role:'r2'}],
  requests:[{id:'q2',type:'join',user:'u5',at:D(0,'08:15'),info:{tf1:{f:'phone',v:'v-u5-p1'},tf2:{own:{v:'079204012345'}},tf3:{f:'dob',v:'v-u5-d'},tf4:{own:{v:'0441000765432'}}}},
   {id:'q3',type:'invite',user:'u9',by:'u7',at:D(-2,'10:00')}]},
 {id:'t3',tag:'2511',name:'Tình nguyện viên tuyển sinh',by:'u4',createdAt:'2026-11-25T14:00',
  roles:[{id:'r1',name:'Trưởng nhóm',perms:[...ALL_PERMS]},{id:'r2',name:'Thành viên',perms:['invite','viewMembers','create','postNews']}],
  visibility:'public',approveIn:false,approveOut:false,
  infoFields:[{id:'tf1',label:'Số điện thoại',kind:'phone',req:true},{id:'tf2',label:'Cỡ áo',kind:'choice',req:false,options:['S','M','L','XL']}],
  members:[{user:'u4',role:'r1',info:{tf1:{f:'phone',v:'v-u4-p1'}}},{user:'u6',role:'r2',info:{tf1:{f:'phone',v:'v-u6-p1'}}}],
  requests:[{id:'q4',type:'invite',user:'u1',by:'u4',at:D(-1,'09:00')}]},
 {id:'t4',tag:'CLB',name:'CLB Pháp luật cộng đồng',by:'u13',createdAt:'2026-11-28T10:00',
  roles:[{id:'r1',name:'Chủ nhiệm',perms:[...ALL_PERMS]},{id:'r2',name:'Thành viên',perms:['invite','viewMembers','create','postNews']}],
  visibility:'public',approveIn:true,approveOut:true,
  infoFields:[{id:'tf1',label:'Số điện thoại',kind:'phone',req:true},{id:'tf2',label:'Lí do tham gia',kind:'long',req:true}],
  members:[{user:'u13',role:'r1'},{user:'u14',role:'r2'}],requests:[]}];
