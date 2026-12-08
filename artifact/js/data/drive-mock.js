/* Dữ liệu mẫu: tệp trên Google Drive của người dùng (giả lập Google Picker) */

/*
 * Các tệp hiện trong khung chọn tệp trên Drive. Mọi tài khoản thấy cùng danh sách này.
 * at: lần sửa cuối trên Drive (modifiedTime). mock: nội dung mô phỏng mượn của tệp mẫu (FILE_MOCK) để xem trước, chọn đoạn trích; không có thì trình xem dựng bản chung.
 * gone: tệp đã bị xóa khỏi Drive (không hiện khi chọn tệp; nguồn đang dùng thì thành Mất tệp).
 * Bản thật: Google Picker của Google liệt kê tệp thật; ứng dụng chỉ nhận id tệp người dùng chọn (quyền drive.file).
 */
const DRIVE_FILES=[
 {id:'gd1',name:'Kết luận giao ban tuần 48.pdf',size:251000,folder:'My Drive › Phòng Đào tạo › Giao ban',at:'2026-11-23T11:02',mock:'df1'},
 {id:'gd2',name:'Phân công tuần 48.xlsx',size:33000,folder:'My Drive › Phòng Đào tạo › Giao ban',at:'2026-11-23T11:05',mock:'df2'},
 {id:'gd3',name:'Ghi âm họp phòng 27-11.m4a',size:1690000,folder:'My Drive › Ghi âm',at:'2026-11-27T10:40',mock:'df3'},
 {id:'gd4',name:'Kết luận công tác học vụ.docx',size:54000,folder:'My Drive › Phòng Đào tạo',at:'2026-11-18T15:20',mock:'df4'},
 {id:'gd5',name:'Ảnh tin nhắn Trưởng phòng.jpg',size:216000,folder:'My Drive › Ảnh chụp',at:'2026-11-29T20:11',mock:'df5'},
 {id:'gd6',name:'Kế hoạch đào tạo năm học 2027.docx',size:87000,folder:'My Drive › Phòng Đào tạo',at:'2026-12-04T16:10'},
 {id:'gd7',name:'Danh sách sinh viên xét tốt nghiệp.xlsx',size:126000,folder:'Được chia sẻ với tôi',at:'2026-12-03T14:45'},
 {id:'gd8',name:'Biên bản họp khoa Luật Dân sự 20-11.pdf',size:164000,folder:'My Drive › Biên bản',at:'2026-11-20T17:30',gone:true},
];
/* các tài khoản Google Drive mẫu đã kết nối (dữ liệu mẫu ban đầu): người thêm hai nguồn Drive mẫu ở seed-sources.js */
const SEED_DRIVE={u1:['leminhanh@gmail.com'],u3:['nguyenvankhoa@gmail.com']};
