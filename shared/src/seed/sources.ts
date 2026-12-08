/* Dữ liệu mẫu: nguồn (theo seed-sources.js của bản mẫu, cùng mã nguồn, mã tệp). Loại nguồn tính theo tệp gốc.
   Tệp gốc chưa có nội dung thật: seed dev ghi một tệp mẫu lên ổ đĩa máy chủ (trình xem tệp ở 6d thay bằng nội dung mẫu).
   s10: tệp đã mất trên máy chủ (Mất tệp) · s11: tệp trên máy chủ đã sửa sau khi thêm (Tệp đã sửa).
   s4 chia sẻ cho Cộng tác viên (như bản mẫu).
   Chưa có ở đây: nguồn AI tạo (s4, s10: bước 9; tạm ghi người yêu cầu là người thêm),
   nguồn có tệp trên Google Drive (sd1, sd2: bước 7). */

export interface SeedSource {
  id: string;
  /** nhóm sở hữu, mặc định Phòng Đào tạo */
  teamId: string;
  /** các nhóm được chia sẻ */
  sharedWith?: string[];
  title: string;
  issuer: string;
  /** ngày ban hành, giờ Việt Nam */
  date: string;
  file: {
    id: string;
    name: string;
    size: number;
    /** tệp đã mất trên máy chủ */
    missing?: true;
    /** tệp trên máy chủ đã sửa sau khi thêm */
    changed?: true;
  };
  /** nội dung tóm tắt, chữ thường (mỗi dòng một đoạn) */
  summary: string;
  createdBy: string;
  createdAt: string;
}

/**
 * Một nguồn của Phòng Đào tạo.
 * @param source  các trường, trừ nhóm
 * @returns       nguồn mẫu
 */
const ofTraining = (source: Omit<SeedSource, 'teamId'>): SeedSource => ({ teamId: 't1', ...source });

export const SEED_SOURCES: SeedSource[] = [
  ofTraining({
    id: 's1',
    issuer: 'Trưởng phòng Đào tạo',
    createdBy: 'u2',
    createdAt: '2026-11-23T11:05',
    title: 'Kết luận họp giao ban phòng tuần 48',
    date: '2026-11-23T08:30',
    file: { id: 'df1', name: 'ket-luan-giao-ban-tuan-48.pdf', size: 248000 },
    summary:
      'Kết luận của Trưởng phòng tại buổi giao ban:\n1. Cập nhật thời khóa biểu học kỳ II lên cổng thông tin sau khi các khoa chốt lịch.\n2. Gửi thông báo đăng ký học phần học kỳ II cho toàn bộ sinh viên.\n3. Hoàn thành báo cáo tình hình học vụ tháng 11 gửi Ban giám hiệu.',
  }),
  ofTraining({
    id: 's11',
    issuer: 'Trưởng phòng Đào tạo',
    createdBy: 'u2',
    createdAt: '2026-11-23T11:10',
    title: 'Bảng phân công tuần 48',
    date: '2026-11-23T08:30',
    file: { id: 'df2', name: 'phan-cong-tuan-48.xlsx', size: 31000, changed: true },
    summary: 'Bảng phân công kèm kết luận giao ban tuần 48: người làm, hạn của từng việc (thông báo đăng ký học phần, báo cáo học vụ tháng 11…).',
  }),
  ofTraining({
    id: 's2',
    issuer: 'Phòng Đào tạo',
    createdBy: 'u3',
    createdAt: '2026-11-27T16:40',
    title: 'Ghi âm họp phòng ngày 27/11/2026',
    date: '2026-11-27T14:00',
    file: { id: 'df3', name: 'hop-phong-27-11.m4a', size: 1680000 },
    summary:
      'Cuộc họp phòng bàn hai việc chính. Trưởng phòng yêu cầu làm sớm đợt xét tốt nghiệp tháng 12: tổng hợp danh sách sinh viên đủ điều kiện để trình hội đồng. Đơn xin miễn học phần đang tồn nhiều, cần xử lý dứt điểm trong tuần tới.',
  }),
  ofTraining({
    id: 's3',
    issuer: 'Trưởng phòng Đào tạo',
    createdBy: 'u2',
    createdAt: '2026-11-18T14:20',
    title: 'Kết luận của Trưởng phòng về công tác học vụ',
    date: '2026-11-18T10:15',
    file: { id: 'df4', name: 'ket-luan-cong-tac-hoc-vu.docx', size: 52000 },
    summary:
      'Trưởng phòng giao nhiệm vụ:\n- Rà soát các đề cương học phần còn thiếu, đề nghị các khoa bổ sung.\n- Lập kế hoạch tổ chức thi kết thúc học phần học kỳ I.\n- Chuẩn bị hồ sơ phục vụ kiểm định chương trình đào tạo.\nHạn nộp đề cương học phần bổ sung về Phòng: trước ngày 15/12/2026.',
  }),
  ofTraining({
    id: 's4',
    sharedWith: ['t2'],
    issuer: 'Phòng Đào tạo',
    createdBy: 'u1',
    createdAt: '2026-11-29T10:15',
    title: 'Thông báo kế hoạch tuyển sinh văn bằng 2 đợt 1 năm 2027',
    date: '2026-11-29T09:40',
    file: { id: 'df8', name: 'thong-bao-tuyen-sinh-vb2-dot-1-2027.pdf', size: 186000 },
    summary:
      'Phòng Đào tạo thông báo:\n1. Xây dựng và đăng thông báo tuyển sinh văn bằng 2 đợt 1 năm 2027 trên cổng thông tin.\n2. Chuẩn bị biểu mẫu hồ sơ đăng ký xét tuyển và hướng dẫn nộp hồ sơ trực tuyến.\n3. Tổng hợp số liệu tuyển sinh văn bằng 2 năm 2026 để làm căn cứ xác định chỉ tiêu.',
  }),
  ofTraining({
    id: 's5',
    issuer: 'Phòng Đào tạo',
    createdBy: 'u3',
    createdAt: '2026-11-16T09:30',
    title: 'Ghi âm giao ban phòng tuần 47',
    date: '2026-11-16T08:00',
    file: { id: 'df9', name: 'giao-ban-tuan-47.m4a', size: 980000 },
    summary:
      'Giao ban tuần 47 tập trung cho kỳ thi kết thúc học phần học kỳ I. Tổ khảo thí rà soát danh sách phòng thi và gửi các khoa trước thứ Sáu. Bộ phận văn bằng hoàn thành in phôi bằng tốt nghiệp đợt tháng 10.',
  }),
  ofTraining({
    id: 's6',
    issuer: 'Ban giám hiệu',
    createdBy: 'u2',
    createdAt: '2026-11-11T08:10',
    title: 'Công văn của Ban giám hiệu về kế hoạch năm học 2026–2027',
    date: '2026-11-10T16:20',
    file: { id: 'df10', name: 'cong-van-bgh-ke-hoach-nam-hoc-2026-2027.pdf', size: 142000 },
    summary:
      'Ban giám hiệu đề nghị Phòng Đào tạo:\n1. Xây dựng kế hoạch đào tạo năm học 2026–2027, trình trước ngày 15/12/2026.\n2. Tổng hợp nhu cầu mở lớp học phần học kỳ hè từ các khoa.',
  }),
  ofTraining({
    id: 's8',
    issuer: 'Trưởng phòng Đào tạo',
    createdBy: 'u2',
    createdAt: '2026-11-28T08:20',
    title: 'Tin nhắn Zalo của Trưởng phòng về danh sách thi lại',
    date: '2026-11-28T08:02',
    file: { id: 'df5', name: 'tin-nhan-zalo-truong-phong.jpg', size: 214000 },
    summary:
      'Trưởng phòng nhắn nhóm Zalo của phòng: Tổ khảo thí lập danh sách sinh viên thi lại học kỳ I, gửi các khoa trước ngày 10/12. Mọi người cập nhật tiến độ trên hệ thống.',
  }),
  ofTraining({
    id: 's9',
    issuer: 'Văn phòng Ban giám hiệu',
    createdBy: 'u3',
    createdAt: '2026-12-01T08:05',
    title: 'Ảnh chụp email của Ban giám hiệu về lịch bảo vệ khóa luận',
    date: '2026-11-30T16:45',
    file: { id: 'df6', name: 'email-bgh-lich-bao-ve-khoa-luan.png', size: 162000 },
    summary:
      'Ban giám hiệu gửi email đề nghị Phòng Đào tạo:\n1. Lập lịch bảo vệ khóa luận tốt nghiệp đợt tháng 1/2027, gửi Ban giám hiệu trước ngày 20/12/2026.\n2. Thông báo lịch cho sinh viên và giảng viên hướng dẫn chậm nhất 2 tuần trước ngày bảo vệ.',
  }),
  ofTraining({
    id: 's10',
    issuer: 'Tổ khảo thí',
    createdBy: 'u1',
    createdAt: '2026-11-29T15:20',
    title: 'Ảnh chụp bảng trắng họp tổ khảo thí tuần 49',
    date: '2026-11-29T15:00',
    file: { id: 'df7', name: 'bang-trang-hop-to-khao-thi.jpg', size: 1320000, missing: true },
    summary: 'Bảng trắng họp tổ khảo thí, việc tuần 49:\n1. In đề thi học kỳ I, xong trước 08/12.\n2. Phân công cán bộ coi thi theo lịch thi.\n3. Kiểm tra phòng máy thi trực tuyến.',
  }),
  ofTraining({
    id: 's7',
    issuer: 'Phòng Đào tạo và các khoa',
    createdBy: 'u1',
    createdAt: '2026-11-05T15:45',
    title: 'Ghi âm họp với các khoa về thời khóa biểu',
    date: '2026-11-05T13:30',
    file: { id: 'df11', name: 'hop-cac-khoa-thoi-khoa-bieu.m4a', size: 770000 },
    summary:
      'Phòng Đào tạo họp với các khoa về thời khóa biểu học kỳ II. Các khoa thống nhất chốt lịch giảng dạy trước ngày 05/12. Phòng sẽ gửi bản dự thảo thời khóa biểu để các khoa góp ý.',
  }),
  ofTraining({
    id: 's12',
    issuer: 'Tổ khảo thí',
    createdBy: 'u3',
    createdAt: '2026-11-30T17:10',
    title: 'Ghi âm họp tổ khảo thí về lịch thi học kỳ I',
    date: '2026-11-30T15:30',
    file: { id: 'df12', name: 'hop-to-khao-thi-lich-thi-hk1.m4a', size: 1180000 },
    summary: 'Tổ khảo thí họp rà soát lịch thi kết thúc học phần học kỳ I. Chưa có transcript, cần tạo để AI trích việc.',
  }),
  ofTraining({
    id: 's13',
    issuer: 'Phòng Công tác sinh viên',
    createdBy: 'u3',
    createdAt: '2026-12-01T09:20',
    title: 'Ghi âm trao đổi với Phòng Công tác sinh viên về học bổng',
    date: '2026-12-01T08:45',
    file: { id: 'df13', name: 'trao-doi-ctsv-hoc-bong.mp3', size: 640000 },
    summary: '',
  }),
  {
    id: 's20',
    teamId: 't2',
    issuer: 'Phòng Đào tạo',
    createdBy: 'u1',
    createdAt: '2026-12-01T16:30',
    title: 'Phân công trực tư vấn tuyển sinh tháng 12',
    date: '2026-12-01T16:00',
    file: { id: 'df14', name: 'phan-cong-truc-tu-van-tuyen-sinh-thang-12.docx', size: 38000 },
    summary:
      'Nhóm cộng tác viên trực tư vấn tuyển sinh văn bằng 2:\n1. Trực fanpage, trả lời tin nhắn trong ngày.\n2. Trực bàn tư vấn tại sảnh A các buổi sáng thứ Bảy.\n3. Tổng hợp câu hỏi thường gặp gửi Phòng Đào tạo cuối mỗi tuần.',
  },
];
