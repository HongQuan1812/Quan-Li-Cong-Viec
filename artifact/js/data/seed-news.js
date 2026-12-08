/* Dữ liệu mẫu: tin tức của các nhóm, nội dung mô phỏng của tệp đính kèm */

/*
 * Ảnh mẫu dựng bằng SVG (bản thật: ảnh người dùng tải lên, lưu ở máy chủ).
 * @param o  {bg: hai màu nền · title: chữ trên màn chiếu · sub: dòng phụ · people: số người ngồi dưới}
 * @returns  data URL của ảnh
 */
function seedPhoto({bg,title,sub,people}){
  const heads=Array.from({length:people},(_,i)=>{const x=60+i*(680/(people-1||1)),y=380+(i%2)*26;
    return `<circle cx="${x}" cy="${y}" r="26" fill="#2b2f33" opacity=".85"/><rect x="${x-38}" y="${y+22}" width="76" height="80" rx="30" fill="#2b2f33" opacity=".85"/>`}).join('');
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${bg[0]}"/><stop offset="1" stop-color="${bg[1]}"/></linearGradient></defs><rect width="800" height="500" fill="url(#g)"/><rect x="170" y="50" width="460" height="250" rx="6" fill="#fdfdfb" stroke="#d7d9d4" stroke-width="4"/><text x="400" y="160" text-anchor="middle" font-family="Arial,sans-serif" font-size="30" font-weight="700" fill="#24433a">${title}</text><text x="400" y="205" text-anchor="middle" font-family="Arial,sans-serif" font-size="20" fill="#56605b">${sub}</text>${heads}</svg>`;
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
}
/* tin mẫu {id, team, by, at, text, files: [{id, name, size, img: ảnh (data URL)}], reacts: {người: mã cảm xúc}, editedAt} */
const SEED_POSTS=[
 {id:'p1',team:'t1',by:'u2',at:D(0,'08:05'),text:'Biên bản họp sáng 01/12 về kiểm soát thời hạn xử lí công việc, nhập điểm theo phách và xử lí đơn xin rút học phần.\nMọi người đọc kĩ phần phân công, có gì vướng thì báo lại chị trước thứ Sáu nhé.',
  files:[{id:'pf1',name:'Biên bản họp 01-12-2026 (Trụ sở 13).docx',size:48200}],reacts:{u1:'like',u3:'like',u4:'love',u5:'like'}},
 {id:'p2',team:'t1',by:'u4',at:D(-1,'16:40'),text:'Ảnh buổi tập huấn Cổng xử lí đơn chiều nay. Cảm ơn mọi người đã tham gia đầy đủ!',
  files:[{id:'pf2',name:'tap-huan-1.jpg',size:412000,img:seedPhoto({bg:['#cfe3d8','#9cc3b0'],title:'Tập huấn Cổng xử lí đơn',sub:'Phòng Đào tạo · 05/12/2026',people:7})},
   {id:'pf3',name:'tap-huan-2.jpg',size:388000,img:seedPhoto({bg:['#e9dcc4','#d4b98c'],title:'Hỏi đáp',sub:'Xử lí đơn rút học phần',people:5})}],
  reacts:{u2:'love',u5:'love',u6:'haha',u1:'like'}},
 {id:'p3',team:'t1',by:'u3',at:D(-2,'10:15'),text:'Nhắc mọi người: hạn nộp báo cáo học vụ tháng 11 là 17:00 thứ Sáu. Mẫu báo cáo ở dưới, điền đúng sheet của tổ mình.',
  files:[{id:'pf4',name:'Mau-bao-cao-hoc-vu-T11.xlsx',size:21500}],reacts:{u1:'like',u2:'like'}},
 {id:'p4',team:'t1',by:'u1',at:D(-3,'09:00'),text:'Từ tuần sau phòng họp giao ban chuyển lên tầng 3, Trụ sở 13 (phòng 3.07). Máy chiếu cũ đã thay, ai mang laptop nhớ mang dây HDMI 😄',
  files:[],reacts:{u2:'haha',u4:'haha',u3:'like'}},
 {id:'p5',team:'t2',by:'u1',at:D(-1,'09:30'),text:'Lịch trực fanpage tuần này đã cập nhật ở thẻ Lịch. Bạn nào đổi ca thì nhắn mình trước tối thứ Năm.',
  files:[],reacts:{u3:'like',u7:'like'}}];
/* nội dung mô phỏng của tệp đính kèm mẫu, như tệp gốc của nguồn (FILE_MOCK) */
Object.assign(FILE_MOCK,{
 pf1:{kind:'word',pages:[
  ['BIÊN BẢN HỌP','Về việc: Kiểm soát thời hạn xử lý công việc trên hệ thống, nhập điểm theo phách và xử lý đơn xin rút học phần','Thời gian: Ngày 01/12/2026, 08:00 – 10:30','Địa điểm: Phòng họp tầng 2, Trụ sở 13','Chủ trì: Trần Thị Hạnh, Trưởng phòng','Thư ký: Phạm Thu Trang','Thành phần: Lãnh đạo phòng, chuyên viên các tổ Học vụ, Khảo thí, Đào tạo'],
  ['I. Nội dung','1. Kiểm soát thời hạn xử lý: mọi đơn trên cổng phải được tiếp nhận trong 1 ngày làm việc; quá hạn thì trưởng tổ nhắc người xử lý.','2. Nhập điểm theo phách: tổ Khảo thí ghép phách xong mới chuyển tổ Học vụ nhập điểm; không nhập điểm trực tiếp theo tên.','3. Đơn xin rút học phần: xử lý trước ngày 10/12/2026; đơn nộp sau hạn chuyển Trưởng phòng xem xét.','II. Phân công','- Nguyễn Văn Khoa: theo dõi đơn quá hạn hằng ngày.','- Phạm Thu Trang: tổng hợp đơn rút học phần, báo cáo thứ Sáu.','Cuộc họp kết thúc lúc 10:30 cùng ngày.']]},
 pf4:{kind:'excel',spanRows:[0],sheets:{
  'Tổ Học vụ':[['BÁO CÁO HỌC VỤ THÁNG 11/2026'],['STT','Nội dung','Số lượng','Ghi chú'],['1','Đơn đã tiếp nhận','',''],['2','Đơn đã xử lí xong','',''],['3','Đơn quá hạn','',''],['4','Đơn chuyển giao','','']],
  'Tổ Khảo thí':[['BÁO CÁO KHẢO THÍ THÁNG 11/2026'],['STT','Nội dung','Số lượng','Ghi chú'],['1','Ca thi đã tổ chức','',''],['2','Bài thi đã ghép phách','',''],['3','Phản ánh điểm','','']]}}});
