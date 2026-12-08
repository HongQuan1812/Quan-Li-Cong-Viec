/* Dữ liệu mẫu: tổ hợp nguồn */

/* tổ hợp nguồn: gom các nguồn cùng một việc (vd các tệp của một buổi họp); một nguồn nằm được trong nhiều tổ hợp */
/* tệp riêng của tổ hợp (files): chỉ thuộc tổ hợp đó, không vào Kho nguồn; xóa tổ hợp là xóa luôn. Tải lên hoặc lấy từ Google Drive (drive) như tệp gốc của nguồn */
/* g4: tf1 đã mất trên máy chủ (missing), dg5 lấy từ Drive của u1 */
const SEED_GROUPS=[
 {id:'g1',by:'u2',createdAt:'2026-11-23T11:15',title:'Giao ban phòng tuần 48',desc:'Kết luận và bảng phân công của buổi giao ban sáng 23/11/2026.',srcs:['s1','s11']},
 {id:'g2',by:'u2',createdAt:'2026-11-11T08:30',title:'Kế hoạch năm học 2026–2027',desc:'Công văn của Ban giám hiệu và buổi họp với các khoa về thời khóa biểu.',srcs:['s6','s7']},
 {id:'g3',by:'u3',createdAt:'2026-11-30T09:00',title:'Giao ban phòng tháng 11',desc:'',srcs:['s5','s1','s11']},
 {id:'g4',by:'u2',createdAt:'2026-11-30T15:40',title:'Kiểm tra điểm học kỳ I',desc:'<p>Trưởng phòng nhắn qua Zalo, yêu cầu kiểm tra dữ liệu điểm trước khi công bố cho sinh viên.</p>',srcs:[],files:[{id:'tf1',name:'tin-nhan-yeu-cau-kiem-tra-diem.png',size:186000,missing:true},{id:'dg5',name:'Ảnh tin nhắn Trưởng phòng.jpg',size:216000,drive:{account:'leminhanh@gmail.com',fileId:'gd5',by:'u1',modifiedAt:'2026-11-29T20:11'}}]}];
