/* Dữ liệu mẫu: nội dung mô phỏng của tệp gốc */

/*
 * Nội dung mô phỏng của tệp gốc mẫu, để trình xem chỉ đúng chỗ trích việc.
 * Bản thật: PDF / Word / Excel đọc chữ từ tệp, ảnh đọc chữ bằng AI (kèm toạ độ), ghi âm chép lời kèm mốc giờ.
 * pdf, word: các trang, mỗi trang các đoạn (đoạn đầu tệp là tiêu đề) · excel: các sheet, mỗi sheet các dòng
 * audio: thời lượng + các câu [bắt đầu, kết thúc, lời] (chép lời chỉ có mốc giờ, không biết ai nói) · image: các tin nhắn, vị trí top theo % chiều cao ảnh
 */
const FILE_MOCK={
 df1:{kind:'pdf',pages:[
  ['KẾT LUẬN GIAO BAN PHÒNG ĐÀO TẠO TUẦN 48','Thời gian: 08:30 ngày 23/11/2026. Chủ trì: Trưởng phòng Trần Thị Hạnh.','I. Tình hình chung','Trong tuần, Phòng đã tiếp nhận và xử lí 214 đơn học vụ, hỗ trợ các khoa xếp lịch giảng dạy học kỳ II.','II. Kết luận của Trưởng phòng','1. Cập nhật thời khóa biểu học kỳ II lên cổng thông tin sau khi các khoa chốt lịch.'],
  ['2. Gửi thông báo đăng ký học phần học kỳ II cho toàn bộ sinh viên.','3. Hoàn thành báo cáo tình hình học vụ tháng 11 gửi Ban giám hiệu.','III. Phân công','Chi tiết phân công theo bảng tính kèm theo (phan-cong-tuan-48.xlsx).','Nơi nhận: Ban giám hiệu (để báo cáo); các tổ thuộc Phòng; lưu VT.']]},
 df14:{kind:'word',pages:[
  ['PHÂN CÔNG TRỰC TƯ VẤN TUYỂN SINH THÁNG 12','Ngày 01 tháng 12 năm 2026','Nhóm cộng tác viên trực tư vấn tuyển sinh văn bằng 2:','1. Trực fanpage, trả lời tin nhắn trong ngày.','2. Trực bàn tư vấn tại sảnh A các buổi sáng thứ Bảy.','3. Tổng hợp câu hỏi thường gặp gửi Phòng Đào tạo cuối mỗi tuần.','Điều phối: Lê Minh Anh.']]},
 df4:{kind:'word',pages:[
  ['KẾT LUẬN CỦA TRƯỞNG PHÒNG VỀ CÔNG TÁC HỌC VỤ','Ngày 18 tháng 11 năm 2026','Trưởng phòng giao nhiệm vụ:','- Rà soát các đề cương học phần còn thiếu, đề nghị các khoa bổ sung.','- Lập kế hoạch tổ chức thi kết thúc học phần học kỳ I.','- Chuẩn bị hồ sơ phục vụ kiểm định chương trình đào tạo.','Các tổ, bộ phận liên quan chủ động phối hợp thực hiện.','Hạn nộp đề cương học phần bổ sung về Phòng: trước ngày 15/12/2026.']]},
 df2:{kind:'excel',sheets:{
  'Phân công':[['STT','Nội dung','Người làm','Hạn'],['1','Cập nhật thời khóa biểu học kỳ II lên cổng thông tin','Chờ phân công',''],['2','Gửi thông báo đăng ký học phần học kỳ II','Tổ học vụ','02/12/2026'],['3','Hoàn thành báo cáo tình hình học vụ tháng 11 gửi Ban giám hiệu.','Phạm Thu Trang','26/11/2026']],
  'Ghi chú':[['Ghi chú'],['Bảng kèm kết luận giao ban tuần 48.']]}},
 df3:{kind:'audio',duration:'00:01:45',lines:[
  ['00:00:00','00:00:06','Rồi, mình bắt đầu họp nhé, hôm nay có mấy việc cần chốt.'],
  ['00:00:06','00:00:14','Thứ nhất là đợt xét tốt nghiệp tháng 12 cần làm sớm, hội đồng họp ngày 15.'],
  ['00:00:14','00:00:23','Tổng hợp danh sách sinh viên đủ điều kiện xét tốt nghiệp đợt tháng 12 để trình hội đồng.'],
  ['00:00:23','00:00:31','Dạ, em lấy dữ liệu trên hệ thống rồi đối chiếu với các khoa.'],
  ['00:00:31','00:00:38','Danh sách năm ngoái có mấy trường hợp sai tín chỉ, lần này rà kỹ giúp chị.'],
  ['00:00:38','00:00:42','Dạ vâng.'],
  ['00:00:42','00:00:51','Việc thứ hai. Đơn xin miễn học phần đang tồn khá nhiều, cần xử lý dứt điểm trong tuần tới.'],
  ['00:00:51','00:00:59','Hiện còn khoảng 65 đơn, phần lớn chờ khoa xác nhận bảng điểm.'],
  ['00:00:59','00:01:07','Khoa nào chậm thì gửi thư nhắc, mình không chờ mãi được.'],
  ['00:01:07','00:01:15','Việc thứ ba là lịch thi học kỳ I, em đã gửi các khoa góp ý.'],
  ['00:01:15','00:01:22','Thứ Tư tuần sau các khoa phản hồi, em tổng hợp rồi trình chị.'],
  ['00:01:22','00:01:27','Được, có gì vướng thì báo sớm.'],
  ['00:01:27','00:01:35','Phần đơn miễn học phần, thứ Sáu này báo lại cho chị số đơn còn tồn.'],
  ['00:01:35','00:01:39','Dạ em nhớ rồi ạ.'],
  ['00:01:39','00:01:45','Vậy thôi, cảm ơn mọi người.']]},
 df8:{kind:'pdf',pages:[
  ['THÔNG BÁO KẾ HOẠCH TUYỂN SINH VĂN BẰNG 2 ĐỢT 1 NĂM 2027','Ngày 29 tháng 11 năm 2026','Căn cứ kế hoạch tuyển sinh năm 2027 đã được Hiệu trưởng phê duyệt, Phòng Đào tạo thông báo các việc cần chuẩn bị như sau:','1. Xây dựng và đăng thông báo tuyển sinh văn bằng 2 đợt 1 năm 2027 trên cổng thông tin.','2. Chuẩn bị biểu mẫu hồ sơ đăng ký xét tuyển và hướng dẫn nộp hồ sơ trực tuyến.'],
  ['3. Tổng hợp số liệu tuyển sinh văn bằng 2 năm 2026 để làm căn cứ xác định chỉ tiêu.','Thời gian nhận hồ sơ dự kiến: từ 05/01/2027 đến 28/02/2027.','Các tổ, bộ phận liên quan chủ động phối hợp, báo cáo tiến độ về Phòng trước ngày 20/12/2026.','Nơi nhận: Ban giám hiệu (để báo cáo); các tổ thuộc Phòng; lưu VT.']]},
 df9:{kind:'audio',duration:'00:01:01',lines:[
  ['00:00:00','00:00:05','Mọi người ổn định chỗ ngồi, mình bắt đầu nhé.'],
  ['00:00:05','00:00:10','Tuần này tập trung cho kỳ thi.'],
  ['00:00:10','00:00:20','Tổ khảo thí rà soát danh sách phòng thi kết thúc học phần học kỳ I, gửi các khoa trước thứ Sáu.'],
  ['00:00:20','00:00:25','Dạ, em rà xong sẽ gửi chị xem trước.'],
  ['00:00:25','00:00:33','Phòng thi năm nay thiếu, nhớ hỏi Phòng Quản trị mượn thêm hội trường.'],
  ['00:00:33','00:00:41','Bộ phận văn bằng hoàn thành in phôi bằng tốt nghiệp đợt tháng 10.'],
  ['00:00:41','00:00:46','Phôi bằng đã về, em in trong tuần này.'],
  ['00:00:46','00:00:52','In xong thì đối chiếu lại tên với quyết định công nhận tốt nghiệp.'],
  ['00:00:52','00:00:56','Dạ vâng.'],
  ['00:00:56','00:01:01','Còn gì nữa không? Không thì mình kết thúc.']]},
 df10:{kind:'pdf',pages:[
  ['CÔNG VĂN V/V KẾ HOẠCH NĂM HỌC 2026–2027','Kính gửi: Phòng Đào tạo','Ban giám hiệu đề nghị Phòng Đào tạo:','1. Xây dựng kế hoạch đào tạo năm học 2026–2027, trình Ban giám hiệu trước ngày 15/12/2026.','2. Tổng hợp nhu cầu mở lớp học phần học kỳ hè từ các khoa.','Nơi nhận: như trên; lưu VT.']]},
 df11:{kind:'audio',duration:'00:00:48',lines:[
  ['00:00:00','00:00:07','Hôm nay mình chốt lịch giảng dạy học kỳ II với các khoa.'],
  ['00:00:07','00:00:15','Các khoa thống nhất chốt lịch giảng dạy học kỳ II trước ngày 05/12.'],
  ['00:00:15','00:00:22','Còn hai khoa cần thêm thời gian xếp giảng viên thỉnh giảng.'],
  ['00:00:22','00:00:29','Hai khoa đó gửi danh sách giảng viên dự kiến trước, lịch cụ thể bổ sung sau.'],
  ['00:00:29','00:00:36','Phòng Đào tạo gửi bản dự thảo thời khóa biểu cho các khoa góp ý.'],
  ['00:00:36','00:00:43','Góp ý gửi lại qua email, hạn trong một tuần kể từ ngày nhận.'],
  ['00:00:43','00:00:48','Thống nhất vậy nhé, cảm ơn các thầy cô.']]},
 df5:{kind:'image',chat:'Phòng Đào tạo ĐH (12)',msgs:[
  {who:'Trần Thị Hạnh',time:'08:02',top:13,text:'Chào cả phòng, chị nhắc vài việc tuần này nhé.'},
  {who:'Trần Thị Hạnh',time:'08:02',top:25,text:'Tổ khảo thí lập danh sách sinh viên thi lại học kỳ I, gửi các khoa trước ngày 10/12.'},
  {who:'Trần Thị Hạnh',time:'08:03',top:43,text:'Mọi người nhớ cập nhật tiến độ trên hệ thống.'},
  {who:'',time:'08:15',top:56,text:'Dạ em nhận ạ.',me:true}]},
 tf1:{kind:'image',chat:'Trần Thị Hạnh',msgs:[
  {who:'Trần Thị Hạnh',time:'15:30',top:14,text:'Khoa ơi, trước khi công bố điểm học kỳ I em kiểm tra giúp chị dữ liệu trên hệ thống nhé.'},
  {who:'Trần Thị Hạnh',time:'15:31',top:32,text:'Đối chiếu với bảng điểm các khoa gửi, chỗ nào sai báo lại chị trước ngày 15/12.'},
  {who:'',time:'15:40',top:50,text:'Dạ em nhận ạ.',me:true}]},
 df6:{kind:'image',frame:'fvMail',label:'Ảnh chụp email',head:'Hộp thư đến',els:[
  {top:13,text:'Lịch bảo vệ khóa luận tốt nghiệp đợt tháng 1/2027',cls:'subj'},
  {top:21,text:'Văn phòng Ban giám hiệu · 16:45, 30/11/2026',cls:'from'},
  {top:31,text:'Kính gửi Phòng Đào tạo,'},
  {top:39,text:'Đề nghị Phòng lập lịch bảo vệ khóa luận tốt nghiệp đợt tháng 1/2027, gửi Ban giám hiệu trước ngày 20/12/2026.'},
  {top:53,text:'Đồng thời thông báo lịch cho sinh viên và giảng viên hướng dẫn chậm nhất 2 tuần trước ngày bảo vệ.'},
  {top:68,text:'Trân trọng.'},
  {top:76,text:'Văn phòng Ban giám hiệu',cls:'sign'}]},
 df7:{kind:'image',frame:'fvBoard',label:'Ảnh chụp bảng trắng',els:[
  {top:6,left:6,text:'VIỆC TUẦN 49 – TỔ KHẢO THÍ',cls:'title'},
  {top:22,left:6,text:'1. In đề thi HK I – xong trước 8/12'},
  {top:36,left:6,text:'2. Phân công CB coi thi (theo lịch thi)'},
  {top:50,left:6,text:'3. Kiểm tra phòng máy thi trực tuyến'},
  {top:64,left:6,text:'→ Mai gửi lịch thi chốt cho cả tổ'}]}};
