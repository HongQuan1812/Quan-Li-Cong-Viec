/* Dữ liệu mẫu: hồ sơ Tôi của mọi người, trường thông tin của hai nhóm mẫu, giá trị mỗi thành viên đã nối */

/**
 * Thêm hồ sơ, trường của nhóm, ánh xạ vào dữ liệu (chỉ khi chưa có).
 * @param v  dữ liệu đã đọc / dữ liệu mẫu
 */
function seedMemberInfo(v){
  if(v.profiles){seedTeamChoiceFields(v);return}
  v.profiles={};
  // mỗi người: SĐT cá nhân, CCCD (trừ vài người), ngày sinh
  USERS.forEach((u,i)=>{const n=i+1;
    v.profiles[u.id]={fields:[
     {id:'phone',label:'Số điện thoại',kind:'phone',fixed:true,values:[{id:`v-${u.id}-p1`,v:`09${String(10000000+n*1234567).slice(-8)}`,note:'Cá nhân'}]},
     {id:'cccd',label:'CCCD',kind:'number',fixed:true,values:['u5','u8'].includes(u.id)?[]:[{id:`v-${u.id}-c`,v:`0792040${String(10000+n*137).slice(-5)}`,note:''}]},
     {id:'dob',label:'Ngày sinh',kind:'date',values:[{id:`v-${u.id}-d`,v:`${1985+n%15}-${String(1+n%12).padStart(2,'0')}-${String(1+n*3%28).padStart(2,'0')}`,note:''}]}]}});

  // Lê Minh Anh: thêm SĐT cơ quan, địa chỉ thường trú; Nguyễn Văn Khoa: số tài khoản
  const u1=v.profiles.u1.fields;
  u1[0].values.push({id:'v-u1-p2',v:'028 3829 1234',note:'Cơ quan'});
  u1.push({id:'addr',label:'Địa chỉ thường trú',kind:'text',values:[{id:'v-u1-a',v:'12 Nguyễn Văn Bảo, Phường 4, Gò Vấp, TP.HCM',note:''}]});
  v.profiles.u3.fields.push({id:'bank',label:'Số tài khoản ngân hàng',kind:'number',values:[{id:'v-u3-b',v:'0071000123456',note:'Vietcombank'}]});

  // trường của hai nhóm mẫu: cùng ý nhưng mỗi nhóm đặt tên khác (Số điện thoại / SĐT)
  const T1=v.teams.find(T=>T.id==='t1'),T2=v.teams.find(T=>T.id==='t2');
  if(T1)T1.infoFields=[{id:'tf1',label:'Số điện thoại',kind:'phone',req:true},{id:'tf2',label:'Ngày sinh',kind:'date',req:false}];
  if(T2)T2.infoFields=[{id:'tf1',label:'SĐT',kind:'phone',req:true},{id:'tf2',label:'CCCD',kind:'number',req:true},{id:'tf3',label:'Năm sinh',kind:'date',req:true},{id:'tf4',label:'Số tài khoản nhận thù lao',kind:'number',req:true}];

  // giá trị đã nối: nhóm Phòng Đào tạo đủ cả (trừ Võ Quốc Huy, Đặng Ngọc Mai); Lê Minh Anh dùng SĐT cơ quan cho Phòng, SĐT cá nhân cho Cộng tác viên
  T1?.members.forEach(m=>{if(['u5','u6'].includes(m.user))return;m.info={tf1:{f:'phone',v:m.user==='u1'?'v-u1-p2':`v-${m.user}-p1`},tf2:{f:'dob',v:`v-${m.user}-d`}}});
  const full=u=>({tf1:{f:'phone',v:`v-${u}-p1`},tf2:{f:'cccd',v:`v-${u}-c`},tf3:{f:'dob',v:`v-${u}-d`}});
  T2?.members.forEach(m=>{
    if(m.user==='u1')m.info=full('u1');                                   // thiếu số tài khoản
    if(m.user==='u3')m.info={...full('u3'),tf4:{f:'bank',v:'v-u3-b'}};    // đủ
    if(m.user==='u7')m.info={tf1:{f:'phone',v:'v-u7-p1'}}});              // thiếu nhiều; Hồ Thanh Tâm chưa điền gì
  seedTeamChoiceFields(v);
}
/**
 * Thêm vào nhóm Cộng tác viên ba trường không bắt buộc kiểu Chọn một, Chọn nhiều, Tệp (một lần; dữ liệu đã lưu trước đó cũng được thêm).
 * @param v  dữ liệu
 */
function seedTeamChoiceFields(v){
  const T2=v.teams.find(T=>T.id==='t2');if(!T2||v.seededChoiceFields)return;
  v.seededChoiceFields=true;
  (T2.infoFields=T2.infoFields||[]).push(
   {id:'tf5',label:'Cỡ áo đồng phục',kind:'choice',req:false,options:['S','M','L','XL']},
   {id:'tf6',label:'Buổi có thể làm',kind:'multi',req:false,options:['Sáng','Chiều','Tối']},
   {id:'tf7',label:'Ảnh CCCD',kind:'file',req:false});
}
