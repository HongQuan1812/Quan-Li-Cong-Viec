/* Dữ liệu mẫu: tin tức. p1–p5 theo seed-news.js của bản mẫu (cùng mã tin, mã tệp); p6–p10, p14 không có ở bản mẫu, thêm cho đủ các cách hiện tệp trên tin
   (PDF nhiều trang, ghi âm, video, ba ảnh, một ảnh, .doc / .xls cũ, Mất tệp). Lúc đăng tính theo ngày seed như việc.
   Tệp đính kèm chép từ api/prisma/seed-files/<mã tệp>.<đuôi>: pf1 biên bản họp (Word, 2 trang), pf2–pf3, pf7–pf10 ảnh, pf4 mẫu báo cáo (Excel, 2 sheet),
   pf5 lịch thi (PDF, 3 trang), pf6 ghi âm, pf26 video, pf11 .doc, pf12 .xls; pf13 đã mất trên máy chủ (không chép, ghi cỡ).
   p13: tệp từ Google Drive mẫu của Lê Minh Anh (pf24 ảnh gd5, pf25 Word gd6 đã sửa trên Drive sau khi chọn: Tệp đã sửa). */
import type { PostReactionKind } from '../api-contract/posts';
import type { SeedDriveFileRef } from './sources';
import type { SeedMoment } from './tasks';

export interface SeedPost {
  id: string;
  /** nhóm sở hữu */
  teamId: string;
  /** nhóm được chia sẻ; không có: [] */
  shared: string[];
  by: string;
  at: SeedMoment;
  text: string;
  /** tệp đính kèm theo thứ tự; missing: tệp đã mất trên máy chủ (không có tệp để đo, ghi cỡ); drive: tệp trên Google Drive mẫu */
  files: { id: string; name: string; size?: number; missing?: true; drive?: SeedDriveFileRef }[];
  /** cảm xúc theo người, theo thứ tự thả */
  reactions: [string, PostReactionKind][];
}

export const SEED_POSTS: readonly SeedPost[] = [
  {
    id: 'p1',
    teamId: 't1',
    shared: [],
    by: 'u2',
    at: { day: 0, time: '08:05' },
    text: 'Biên bản họp sáng 01/12 về kiểm soát thời hạn xử lí công việc, nhập điểm theo phách và xử lí đơn xin rút học phần.\nMọi người đọc kĩ phần phân công, có gì vướng thì báo lại chị trước thứ Sáu nhé.',
    files: [{ id: 'pf1', name: 'Biên bản họp 01-12-2026 (Trụ sở 13).docx' }],
    reactions: [
      ['u1', 'like'],
      ['u3', 'like'],
      ['u4', 'love'],
      ['u5', 'like'],
    ],
  },
  {
    id: 'p2',
    teamId: 't1',
    shared: [],
    by: 'u4',
    at: { day: -1, time: '16:40' },
    text: 'Ảnh buổi tập huấn Cổng xử lí đơn chiều nay. Cảm ơn mọi người đã tham gia đầy đủ!',
    files: [
      { id: 'pf2', name: 'tap-huan-1.jpg' },
      { id: 'pf3', name: 'tap-huan-2.jpg' },
    ],
    reactions: [
      ['u2', 'love'],
      ['u5', 'love'],
      ['u6', 'haha'],
      ['u1', 'like'],
    ],
  },
  {
    id: 'p3',
    teamId: 't1',
    shared: [],
    by: 'u3',
    at: { day: -2, time: '10:15' },
    text: 'Nhắc mọi người: hạn nộp báo cáo học vụ tháng 11 là 17:00 thứ Sáu. Mẫu báo cáo ở dưới, điền đúng sheet của tổ mình.',
    files: [{ id: 'pf4', name: 'Mau-bao-cao-hoc-vu-T11.xlsx' }],
    reactions: [
      ['u1', 'like'],
      ['u2', 'like'],
    ],
  },
  {
    id: 'p4',
    teamId: 't1',
    shared: [],
    by: 'u1',
    at: { day: -3, time: '09:00' },
    text: 'Từ tuần sau phòng họp giao ban chuyển lên tầng 3, Trụ sở 13 (phòng 3.07). Máy chiếu cũ đã thay, ai mang laptop nhớ mang dây HDMI 😄',
    files: [],
    reactions: [
      ['u2', 'haha'],
      ['u4', 'haha'],
      ['u3', 'like'],
    ],
  },
  {
    id: 'p5',
    teamId: 't2',
    shared: [],
    by: 'u1',
    at: { day: -1, time: '09:30' },
    text: 'Lịch trực fanpage tuần này đã cập nhật ở thẻ Lịch. Bạn nào đổi ca thì nhắn mình trước tối thứ Năm.',
    files: [],
    reactions: [
      ['u3', 'like'],
      ['u7', 'like'],
    ],
  },
  {
    id: 'p6',
    teamId: 't1',
    shared: [],
    by: 'u2',
    at: { day: -4, time: '14:20' },
    text: 'Gửi mọi người lịch thi kết thúc học phần học kỳ I năm học 2026–2027 (bản chính thức).\nCác tổ lưu ý:\n- Tổ Khảo thí in đề, niêm phong trước 2 ngày.\n- Tổ Học vụ rà danh sách sinh viên đủ điều kiện dự thi.\n- Tổ Đào tạo bố trí phòng dự phòng cho ca đông.\n- Cán bộ coi thi có mặt trước giờ thi 30 phút.\n- Có gì thay đổi phòng sẽ cập nhật trên cổng thông tin.\nLịch cũng đăng ở https://daotao.example.edu.vn/lich-thi để sinh viên xem.',
    files: [{ id: 'pf5', name: 'Lich-thi-HK1-2026-2027.pdf' }],
    reactions: [
      ['u3', 'like'],
      ['u4', 'like'],
    ],
  },
  {
    id: 'p7',
    teamId: 't1',
    shared: [],
    by: 'u5',
    at: { day: -4, time: '10:05' },
    text: 'Ghi âm buổi họp tổ sáng nay, ai vắng thì nghe lại nhé.',
    files: [{ id: 'pf6', name: 'ghi-am-hop-to-hoc-vu.m4a' }],
    reactions: [['u2', 'like']],
  },
  {
    id: 'p8',
    teamId: 't1',
    shared: [],
    by: 'u4',
    at: { day: -5, time: '16:30' },
    text: 'Một vài hình ảnh hội nghị tư vấn tuyển sinh 2027.',
    files: [
      { id: 'pf7', name: 'hoi-nghi-tuyen-sinh.jpg' },
      { id: 'pf8', name: 'tu-van-ho-so.jpg' },
      { id: 'pf9', name: 'anh-luu-niem.jpg' },
      { id: 'pf20', name: 'gian-trung-bay.jpg' },
      { id: 'pf21', name: 'hoi-dap-thi-sinh.jpg' },
    ],
    reactions: [
      ['u1', 'love'],
      ['u2', 'love'],
      ['u3', 'haha'],
    ],
  },
  {
    id: 'p9',
    teamId: 't1',
    shared: [],
    by: 'u1',
    at: { day: -5, time: '08:15' },
    text: 'Ảnh phòng họp mới ở tầng 3 cho mọi người dễ tìm.',
    files: [{ id: 'pf10', name: 'phong-hop-3-07.jpg' }],
    reactions: [],
  },
  {
    id: 'p10',
    teamId: 't1',
    shared: [],
    by: 'u3',
    at: { day: -6, time: '11:00' },
    text: 'Tìm lại được quy chế cũ, bảng điểm, biên bản họp và lịch thi năm trước. Bản sơ đồ quy trình đã bị xóa trên máy chủ, ai còn giữ thì gửi lại giúp mình.',
    files: [
      { id: 'pf11', name: 'Quy-che-dao-tao-2019.doc' },
      { id: 'pf12', name: 'Bang-diem-K46-cu.xls' },
      { id: 'pf13', name: 'so-do-quy-trinh-cu.pdf', size: 245000, missing: true },
      { id: 'pf22', name: 'Bien-ban-hop-hoc-vu-2025.docx' },
      { id: 'pf23', name: 'Lich-thi-HK2-2025-2026.pdf' },
    ],
    reactions: [],
  },
  {
    id: 'p11',
    teamId: 't1',
    shared: [],
    by: 'u2',
    at: { day: -7, time: '09:30' },
    text: 'Bản in lịch thi để dán ở phòng 3.07, kèm ảnh phòng cho các bạn coi thi.',
    files: [
      { id: 'pf14', name: 'phong-thi-3-07.jpg' },
      { id: 'pf15', name: 'Lich-thi-HK1-ban-in.pdf' },
    ],
    reactions: [],
  },
  {
    id: 'p12',
    teamId: 't1',
    shared: [],
    by: 'u5',
    at: { day: -8, time: '14:00' },
    text: 'Tổng kết hội nghị tuyển sinh: ảnh, biên bản và bảng thống kê hồ sơ.',
    files: [
      { id: 'pf16', name: 'hoi-nghi-tuyen-sinh-2.jpg' },
      { id: 'pf17', name: 'tu-van-ho-so-2.jpg' },
      { id: 'pf18', name: 'Bien-ban-hoi-nghi-tuyen-sinh.docx' },
      { id: 'pf19', name: 'Thong-ke-ho-so-tuyen-sinh.xlsx' },
    ],
    reactions: [],
  },
  {
    id: 'p13',
    teamId: 't1',
    shared: [],
    by: 'u1',
    at: { day: -9, time: '16:30' },
    text: 'Gửi mọi người dự thảo kế hoạch đào tạo năm học 2027 và ảnh tin nhắn của Trưởng phòng, tệp để trên Drive của tôi.',
    files: [
      { id: 'pf24', name: 'Ảnh tin nhắn Trưởng phòng.jpg', drive: { userId: 'u1', email: 'leminhanh@gmail.com', fileId: 'gd5', modifiedAt: '2026-11-29T20:11' } },
      { id: 'pf25', name: 'Kế hoạch đào tạo năm học 2027.docx', drive: { userId: 'u1', email: 'leminhanh@gmail.com', fileId: 'gd6', modifiedAt: '2026-12-01T10:00' } },
    ],
    reactions: [['u2', 'like']],
  },
  {
    id: 'p14',
    teamId: 't1',
    shared: [],
    by: 'u4',
    at: { day: -5, time: '17:00' },
    text: 'Video ngắn hội nghị tư vấn tuyển sinh 2027, mọi người xem lại nhé.',
    files: [{ id: 'pf26', name: 'hoi-nghi-tu-van-tuyen-sinh-2027.mp4' }],
    reactions: [['u2', 'love']],
  },
];
