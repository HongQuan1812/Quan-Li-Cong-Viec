/* Dữ liệu mẫu: nguồn (theo seed-sources.js của bản mẫu, cùng mã nguồn, mã tệp). Loại nguồn tính theo tệp gốc.
   Tệp gốc: tệp thật dựng theo nội dung mô phỏng của bản mẫu (FILE_MOCK), để ở api/prisma/seed-files/<mã tệp>.<đuôi>; seed dev chép lên ổ đĩa máy chủ, cỡ tệp đo từ tệp.
   Ghi âm s2, s5, s7 có transcript (lời thoại của bản mẫu); s12, s13 chưa có. Video s14 có transcript.
   s10: tệp đã mất trên máy chủ (Mất tệp) · s11: tệp trên máy chủ đã sửa sau khi thêm (Tệp đã sửa).
   s4 chia sẻ cho Cộng tác viên (như bản mẫu).
   sd1, sd2: tệp gốc trên Google Drive mẫu (bản giả dev-google-drive): sd1 tệp đã sửa trên Drive sau khi thêm, sd2 tệp đã bị xóa khỏi Drive (Mất tệp).
   Chưa có ở đây: nguồn AI tạo (s4, s10: bước 11; tạm ghi người yêu cầu là người thêm). */

/** Tệp trên Google Drive mẫu (DEMO_DRIVE_FILES) của tệp gốc / tệp riêng mẫu: người chọn tệp, tài khoản (SEED_DRIVE_ACCOUNTS), id tệp trên Drive, lần sửa lúc chọn. */
export interface SeedDriveFileRef {
  userId: string;
  email: string;
  fileId: string;
  modifiedAt: string;
}

export interface SeedSource {
  id: string;
  /** nhóm sở hữu, mặc định Phòng Đào tạo */
  teamId: string;
  /** các nhóm được chia sẻ */
  sharedWith?: string[];
  /** tag nguồn theo nhóm (nhóm sở hữu, nhóm được chia sẻ): key trong sourceTags của nhóm đó */
  tags?: Record<string, string[]>;
  title: string;
  issuer: string;
  /** ngày ban hành, giờ Việt Nam */
  date: string;
  file: {
    id: string;
    name: string;
    /** cỡ tệp (byte), chỉ ở tệp đã mất (không có tệp để đo) */
    size?: number;
    /** tệp đã mất trên máy chủ */
    missing?: true;
    /** tệp trên máy chủ đã sửa sau khi thêm */
    changed?: true;
    /** tệp trên Google Drive mẫu */
    drive?: SeedDriveFileRef;
  };
  /** transcript của ghi âm, mỗi dòng một câu có mốc giờ [HH:mm:ss] */
  transcript?: string;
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
    tags: { t1: ['stag1'] },
    issuer: 'Trưởng phòng Đào tạo',
    createdBy: 'u2',
    createdAt: '2026-11-23T11:05',
    title: 'Kết luận họp giao ban phòng tuần 48',
    date: '2026-11-23T08:30',
    file: { id: 'df1', name: 'ket-luan-giao-ban-tuan-48.pdf' },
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
    file: { id: 'df2', name: 'phan-cong-tuan-48.xlsx', changed: true },
    summary: 'Bảng phân công kèm kết luận giao ban tuần 48: người làm, hạn của từng việc (thông báo đăng ký học phần, báo cáo học vụ tháng 11…).',
  }),
  ofTraining({
    id: 's2',
    issuer: 'Phòng Đào tạo',
    createdBy: 'u3',
    createdAt: '2026-11-27T16:40',
    title: 'Ghi âm họp phòng ngày 27/11/2026',
    date: '2026-11-27T14:00',
    file: { id: 'df3', name: 'hop-phong-27-11.m4a' },
    transcript:
      '[00:00:00] Rồi, mình bắt đầu họp nhé, hôm nay có mấy việc cần chốt.\n[00:00:06] Thứ nhất là đợt xét tốt nghiệp tháng 12 cần làm sớm, hội đồng họp ngày 15.\n[00:00:14] Tổng hợp danh sách sinh viên đủ điều kiện xét tốt nghiệp đợt tháng 12 để trình hội đồng.\n[00:00:23] Dạ, em lấy dữ liệu trên hệ thống rồi đối chiếu với các khoa.\n[00:00:31] Danh sách năm ngoái có mấy trường hợp sai tín chỉ, lần này rà kỹ giúp chị.\n[00:00:38] Dạ vâng.\n[00:00:42] Việc thứ hai. Đơn xin miễn học phần đang tồn khá nhiều, cần xử lý dứt điểm trong tuần tới.\n[00:00:51] Hiện còn khoảng 65 đơn, phần lớn chờ khoa xác nhận bảng điểm.\n[00:00:59] Khoa nào chậm thì gửi thư nhắc, mình không chờ mãi được.\n[00:01:07] Việc thứ ba là lịch thi học kỳ I, em đã gửi các khoa góp ý.\n[00:01:15] Thứ Tư tuần sau các khoa phản hồi, em tổng hợp rồi trình chị.\n[00:01:22] Được, có gì vướng thì báo sớm.\n[00:01:27] Phần đơn miễn học phần, thứ Sáu này báo lại cho chị số đơn còn tồn.\n[00:01:35] Dạ em nhớ rồi ạ.\n[00:01:39] Vậy thôi, cảm ơn mọi người.',
    summary:
      'Cuộc họp phòng bàn hai việc chính. Trưởng phòng yêu cầu làm sớm đợt xét tốt nghiệp tháng 12: tổng hợp danh sách sinh viên đủ điều kiện để trình hội đồng. Đơn xin miễn học phần đang tồn nhiều, cần xử lý dứt điểm trong tuần tới.',
  }),
  ofTraining({
    id: 's3',
    tags: { t1: ['stag1'] },
    issuer: 'Trưởng phòng Đào tạo',
    createdBy: 'u2',
    createdAt: '2026-11-18T14:20',
    title: 'Kết luận của Trưởng phòng về công tác học vụ',
    date: '2026-11-18T10:15',
    file: { id: 'df4', name: 'ket-luan-cong-tac-hoc-vu.docx' },
    summary:
      'Trưởng phòng giao nhiệm vụ:\n- Rà soát các đề cương học phần còn thiếu, đề nghị các khoa bổ sung.\n- Lập kế hoạch tổ chức thi kết thúc học phần học kỳ I.\n- Chuẩn bị hồ sơ phục vụ kiểm định chương trình đào tạo.\nHạn nộp đề cương học phần bổ sung về Phòng: trước ngày 15/12/2026.',
  }),
  ofTraining({
    id: 's4',
    sharedWith: ['t2'],
    tags: { t1: ['stag3'], t2: ['stag1'] },
    issuer: 'Phòng Đào tạo',
    createdBy: 'u1',
    createdAt: '2026-11-29T10:15',
    title: 'Thông báo kế hoạch tuyển sinh văn bằng 2 đợt 1 năm 2027',
    date: '2026-11-29T09:40',
    file: { id: 'df8', name: 'thong-bao-tuyen-sinh-vb2-dot-1-2027.pdf' },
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
    file: { id: 'df9', name: 'giao-ban-tuan-47.m4a' },
    transcript:
      '[00:00:00] Mọi người ổn định chỗ ngồi, mình bắt đầu nhé.\n[00:00:05] Tuần này tập trung cho kỳ thi.\n[00:00:10] Tổ khảo thí rà soát danh sách phòng thi kết thúc học phần học kỳ I, gửi các khoa trước thứ Sáu.\n[00:00:20] Dạ, em rà xong sẽ gửi chị xem trước.\n[00:00:25] Phòng thi năm nay thiếu, nhớ hỏi Phòng Quản trị mượn thêm hội trường.\n[00:00:33] Bộ phận văn bằng hoàn thành in phôi bằng tốt nghiệp đợt tháng 10.\n[00:00:41] Phôi bằng đã về, em in trong tuần này.\n[00:00:46] In xong thì đối chiếu lại tên với quyết định công nhận tốt nghiệp.\n[00:00:52] Dạ vâng.\n[00:00:56] Còn gì nữa không? Không thì mình kết thúc.',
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
    file: { id: 'df10', name: 'cong-van-bgh-ke-hoach-nam-hoc-2026-2027.pdf' },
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
    file: { id: 'df5', name: 'tin-nhan-zalo-truong-phong.jpg' },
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
    file: { id: 'df6', name: 'email-bgh-lich-bao-ve-khoa-luan.png' },
    summary:
      'Ban giám hiệu gửi email đề nghị Phòng Đào tạo:\n1. Lập lịch bảo vệ khóa luận tốt nghiệp đợt tháng 1/2027, gửi Ban giám hiệu trước ngày 20/12/2026.\n2. Thông báo lịch cho sinh viên và giảng viên hướng dẫn chậm nhất 2 tuần trước ngày bảo vệ.',
  }),
  ofTraining({
    id: 's10',
    tags: { t1: ['stag2'] },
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
    file: { id: 'df11', name: 'hop-cac-khoa-thoi-khoa-bieu.m4a' },
    transcript:
      '[00:00:00] Hôm nay mình chốt lịch giảng dạy học kỳ II với các khoa.\n[00:00:07] Các khoa thống nhất chốt lịch giảng dạy học kỳ II trước ngày 05/12.\n[00:00:15] Còn hai khoa cần thêm thời gian xếp giảng viên thỉnh giảng.\n[00:00:22] Hai khoa đó gửi danh sách giảng viên dự kiến trước, lịch cụ thể bổ sung sau.\n[00:00:29] Phòng Đào tạo gửi bản dự thảo thời khóa biểu cho các khoa góp ý.\n[00:00:36] Góp ý gửi lại qua email, hạn trong một tuần kể từ ngày nhận.\n[00:00:43] Thống nhất vậy nhé, cảm ơn các thầy cô.',
    summary:
      'Phòng Đào tạo họp với các khoa về thời khóa biểu học kỳ II. Các khoa thống nhất chốt lịch giảng dạy trước ngày 05/12. Phòng sẽ gửi bản dự thảo thời khóa biểu để các khoa góp ý.',
  }),
  ofTraining({
    id: 's12',
    tags: { t1: ['stag2'] },
    issuer: 'Tổ khảo thí',
    createdBy: 'u3',
    createdAt: '2026-11-30T17:10',
    title: 'Ghi âm họp tổ khảo thí về lịch thi học kỳ I',
    date: '2026-11-30T15:30',
    file: { id: 'df12', name: 'hop-to-khao-thi-lich-thi-hk1.m4a' },
    summary: 'Tổ khảo thí họp rà soát lịch thi kết thúc học phần học kỳ I. Chưa có transcript, cần tạo để AI trích việc.',
  }),
  ofTraining({
    id: 's13',
    issuer: 'Phòng Công tác sinh viên',
    createdBy: 'u3',
    createdAt: '2026-12-01T09:20',
    title: 'Ghi âm trao đổi với Phòng Công tác sinh viên về học bổng',
    date: '2026-12-01T08:45',
    file: { id: 'df13', name: 'trao-doi-ctsv-hoc-bong.mp3' },
    summary: '',
  }),
  ofTraining({
    id: 's14',
    issuer: 'Phòng Đào tạo',
    createdBy: 'u3',
    createdAt: '2026-11-25T16:20',
    title: 'Video hội nghị tư vấn tuyển sinh 2027',
    date: '2026-11-25T14:00',
    file: { id: 'df15', name: 'hoi-nghi-tu-van-tuyen-sinh-2027.mp4' },
    transcript:
      '[00:00:00] Hội nghị tư vấn tuyển sinh năm 2027 xin được bắt đầu.\n[00:00:03] Tổ tuyển sinh hoàn thành tài liệu tư vấn trước ngày 20/12.\n[00:00:07] Các khoa cử người tham gia trả lời câu hỏi của thí sinh.\n[00:00:10] Cảm ơn mọi người.',
    summary: 'Video ngắn tổng hợp hội nghị tư vấn tuyển sinh năm 2027.',
  }),
  {
    id: 's20',
    teamId: 't2',
    issuer: 'Phòng Đào tạo',
    createdBy: 'u1',
    createdAt: '2026-12-01T16:30',
    title: 'Phân công trực tư vấn tuyển sinh tháng 12',
    date: '2026-12-01T16:00',
    file: { id: 'df14', name: 'phan-cong-truc-tu-van-tuyen-sinh-thang-12.docx' },
    summary:
      'Nhóm cộng tác viên trực tư vấn tuyển sinh văn bằng 2:\n1. Trực fanpage, trả lời tin nhắn trong ngày.\n2. Trực bàn tư vấn tại sảnh A các buổi sáng thứ Bảy.\n3. Tổng hợp câu hỏi thường gặp gửi Phòng Đào tạo cuối mỗi tuần.',
  },  ofTraining({
    id: 'sd1',
    issuer: 'Phòng Đào tạo',
    createdBy: 'u1',
    createdAt: '2026-12-02T10:00',
    title: 'Kế hoạch đào tạo năm học 2027',
    date: '2026-12-02T09:00',
    file: { id: 'dg6', name: 'Kế hoạch đào tạo năm học 2027.docx', drive: { userId: 'u1', email: 'leminhanh@gmail.com', fileId: 'gd6', modifiedAt: '2026-12-02T09:30' } },
    summary: 'Dự thảo kế hoạch đào tạo năm học 2027: lịch học kỳ, đợt thi, mốc xét tốt nghiệp.',
  }),
  ofTraining({
    id: 'sd2',
    issuer: 'Khoa Luật Dân sự',
    createdBy: 'u3',
    createdAt: '2026-11-21T08:15',
    title: 'Biên bản họp khoa Luật Dân sự ngày 20/11',
    date: '2026-11-20T14:00',
    file: {
      id: 'dg8',
      name: 'Biên bản họp khoa Luật Dân sự 20-11.pdf',
      size: 164000,
      missing: true,
      drive: { userId: 'u3', email: 'nguyenvankhoa@gmail.com', fileId: 'gd8', modifiedAt: '2026-11-20T17:30' },
    },
    summary: 'Khoa đề nghị Phòng Đào tạo điều chỉnh lịch thi học phần Luật Dân sự 2 và bổ sung giảng viên hướng dẫn khóa luận.',
  }),
];
