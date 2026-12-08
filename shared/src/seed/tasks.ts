/* Dữ liệu mẫu: công việc (theo seed-tasks.js của bản mẫu). Seed dev nạp lại mỗi lần bật / restart api.
   Thời điểm tính theo ngày seed (như hàm D của bản mẫu) để Sắp tới hạn, Quá hạn luôn có việc: { day: số ngày so với hôm nay, time: 'HH:mm' }.
   Nhóm công việc của Phòng Đào tạo như bản mẫu; việc 21–25 xếp theo mảng của việc.
   Chưa có ở đây: nguồn, đoạn trích (bước Nguồn), tệp đính kèm của báo cáo tiến độ (bước 7; báo cáo chỉ có tệp của việc 7 cũng chưa có).
   Việc 19, 20 đang chờ giao lại: Hồ Thanh Tâm (u8) đã rời Phòng Đào tạo.
   Việc 21–25 không có ở bản mẫu: việc Chờ duyệt do thành viên thêm, đã chọn trước phân công (chưa ai tiếp nhận): giao cho người, khung thời gian (#23), cho tự đăng kí (#24),
   lặp Thứ Ba, Thứ Năm hằng tuần (#25).
   Việc 26 không có ở bản mẫu: việc Đang mở đăng kí đã duyệt (chưa ai đăng kí).
   Việc 50–54, 913–921: việc cho tự đăng kí của bản mẫu (seed-calendar.js), cùng mã, kèm lượt đăng kí, người đã đọc; thời điểm tính theo tuần của ngày seed (wk),
   nửa đã hết hạn đăng kí (chờ Chốt người), nửa còn hạn. Các việc khác trên lịch của bản mẫu thêm ở bước Lịch.
   Việc AI đề xuất không có nội dung riêng: nội dung là nguyên văn các đoạn trích nối lại (taskContent của bản mẫu). */
import type { TaskRepeat } from '../api-contract/tasks';
import type { RichTextDoc, RichTextNode } from '../aux-schema/rich-text';
import type { TaskAcceptRole, TaskStoredStatus } from '../aux-schema/tasks--status';

/** Thời điểm so với ngày seed. */
export interface SeedMoment {
  /** số ngày so với hôm nay (âm là đã qua); fromMonday: so với Thứ Hai của tuần seed */
  day: number;
  /** giờ 'HH:mm' */
  time: string;
  /** đếm day từ Thứ Hai của tuần chứa ngày seed (WK của bản mẫu) */
  fromMonday?: true;
}

export interface SeedTask {
  id: number;
  /** nhóm của việc, mặc định Phòng Đào tạo */
  teamId: string;
  /** nhóm công việc (key trong workGroups của nhóm, vd 'wg1'); không thuộc nhóm nào: bỏ trống */
  workGroup?: string;
  title: string;
  /** nội dung, chữ thường (mỗi dòng một đoạn) */
  content: string;
  status: TaskStoredStatus;
  ai: boolean;
  /** người thêm; việc AI đề xuất: null */
  createdBy: string | null;
  createdAt: SeedMoment;
  /** hạn chót; khung thời gian thì là lúc kết thúc; lặp lại thì seed tự tính (lúc kết thúc của lần lặp cuối) */
  due: SeedMoment | null;
  /** khung thời gian: lúc bắt đầu, lúc kết thúc, Cả ngày */
  start?: SeedMoment;
  end?: SeedMoment;
  allDay?: boolean;
  /** khung thời gian lặp lại */
  repeat?: TaskRepeat;
  /** đầu việc (tên chung của các buổi; việc cho tự đăng kí) */
  series?: string;
  /** cho tự đăng kí: số người cần, hạn đăng kí */
  need?: number;
  closeAt?: SeedMoment;
  approvedBy?: string;
  approvedAt?: SeedMoment;
  assignedAt?: SeedMoment;
  follower?: string;
  followerAcceptedAt?: SeedMoment;
  /** [người thực hiện, lúc tiếp nhận, lúc báo xong] */
  doers?: readonly (readonly [string, SeedMoment | null, SeedMoment | null])[];
  doneAt?: SeedMoment;
  /** báo cáo tiến độ, cũ nhất trước */
  reports?: readonly SeedTaskReport[];
  /** lần giao lại đang chờ (việc về Chờ duyệt vì có người rời nhóm): lúc về Chờ duyệt, [người đã rời, phần người đó giữ] */
  regive?: { at: SeedMoment; gone: readonly (readonly [string, TaskAcceptRole])[] };
  /** cho tự đăng kí: [người đăng kí, lúc đăng kí], sớm nhất trước */
  registrations?: readonly (readonly [string, SeedMoment])[];
  /** cho tự đăng kí: [người đã đọc mà không đăng kí, lúc bấm Đã đọc] */
  reads?: readonly (readonly [string, SeedMoment])[];
}

/** Một báo cáo tiến độ mẫu. */
export interface SeedTaskReport {
  by: string;
  at: SeedMoment;
  content: RichTextDoc;
}

/**
 * Thời điểm so với ngày seed (D của bản mẫu).
 * @param day   số ngày so với hôm nay
 * @param time  giờ, mặc định 17:00 (giờ hết hạn chót)
 * @returns     SeedMoment
 */
const at = (day: number, time = '17:00'): SeedMoment => ({ day, time });

/**
 * Thời điểm ở tuần cách tuần seed w tuần (WK của bản mẫu).
 * @param week     số tuần so với tuần seed
 * @param weekday  thứ, 0 = Thứ Hai
 * @param time     giờ 'HH:mm'
 * @returns        SeedMoment
 */
const wk = (week: number, weekday: number, time: string): SeedMoment => ({ day: week * 7 + weekday, time, fromMonday: true });

/**
 * Lùi một thời điểm mẫu một số giờ (regsBefore của bản mẫu).
 * @param moment  thời điểm
 * @param hours   số giờ lùi (có thể lẻ, vd 71.9)
 * @returns       SeedMoment cùng kiểu đếm ngày
 */
function hoursBefore(moment: SeedMoment, hours: number): SeedMoment {
  const [hour, minute] = moment.time.split(':').map(Number) as [number, number];
  const minutes = moment.day * 1440 + hour * 60 + minute - Math.round(hours * 60);
  const day = Math.floor(minutes / 1440);
  const rest = minutes - day * 1440;
  const time = `${String(Math.floor(rest / 60)).padStart(2, '0')}:${String(rest % 60).padStart(2, '0')}`;
  return moment.fromMonday ? { day, time, fromMonday: true } : { day, time };
}

/**
 * Một đoạn văn có định dạng.
 * @param parts  các khúc chữ; [chữ, 'bold'] là chữ in đậm
 * @returns      nút đoạn văn
 */
const paragraph = (...parts: (string | readonly [string, 'bold'])[]): RichTextNode => ({
  type: 'paragraph',
  content: parts.map((part): RichTextNode => (typeof part === 'string' ? { type: 'text', text: part } : { type: 'text', text: part[0], marks: [{ type: part[1] }] })),
});

/**
 * Văn bản có định dạng từ các nút.
 * @param blocks  các đoạn, danh sách
 * @returns       RichTextDoc
 */
const doc = (...blocks: RichTextNode[]): RichTextDoc => ({ type: 'doc', content: blocks });

/**
 * Đổi thời điểm so với ngày seed sang giờ Việt Nam.
 * @param moment  thời điểm so với ngày seed
 * @param today   ngày seed 'YYYY-MM-DD' (giờ Việt Nam)
 * @returns       'YYYY-MM-DDTHH:mm'
 */
export function seedMomentToVietnamTime(moment: SeedMoment, today: string): string {
  const todayMs = Date.parse(`${today}T00:00:00Z`);
  // Thứ Hai của tuần seed: lùi về theo thứ của hôm nay (getUTCDay: 0 = Chủ nhật)
  const mondayShift = moment.fromMonday ? -((new Date(todayMs).getUTCDay() + 6) % 7) : 0;
  const day = new Date(todayMs + (moment.day + mondayShift) * 86_400_000).toISOString().slice(0, 10);
  return `${day}T${moment.time}`;
}

export const SEED_TASKS: readonly SeedTask[] = [
  {
    id: 1,
    teamId: 't1',
    workGroup: 'wg3',
    title: 'Cập nhật thời khóa biểu học kỳ II lên cổng thông tin',
    content: 'Cập nhật thời khóa biểu học kỳ II lên cổng thông tin sau khi các khoa chốt lịch.',
    status: 'proposed',
    ai: true,
    createdBy: null,
    createdAt: at(-7, '10:05'),
    due: at(12),
  },
  {
    id: 2,
    teamId: 't1',
    workGroup: 'wg2',
    title: 'Tổng hợp danh sách sinh viên đủ điều kiện xét tốt nghiệp đợt tháng 12',
    content: 'Tổng hợp danh sách sinh viên đủ điều kiện xét tốt nghiệp đợt tháng 12 để trình hội đồng.',
    status: 'proposed',
    ai: true,
    createdBy: null,
    createdAt: at(-3, '15:20'),
    due: at(7),
  },
  {
    id: 3,
    teamId: 't1',
    title: 'Rà soát đề cương học phần còn thiếu',
    content: 'Rà soát các đề cương học phần còn thiếu, đề nghị các khoa bổ sung. … Hạn nộp đề cương học phần bổ sung về Phòng: trước ngày 15/12/2026.',
    status: 'proposed',
    ai: true,
    createdBy: null,
    createdAt: at(-12, '14:40'),
    due: null,
  },
  {
    id: 4,
    teamId: 't1',
    workGroup: 'wg3',
    title: 'Gửi thông báo đăng ký học phần học kỳ II cho sinh viên',
    content: 'Gửi thông báo đăng ký học phần học kỳ II cho toàn bộ sinh viên. … Gửi thông báo đăng ký học phần học kỳ II · Tổ học vụ · 02/12/2026',
    status: 'assigned',
    ai: true,
    createdBy: null,
    createdAt: at(-7, '10:05'),
    due: at(6),
    approvedBy: 'u2',
    approvedAt: at(-6, '08:45'),
    assignedAt: at(-6, '08:45'),
    follower: 'u3',
    followerAcceptedAt: at(-6, '09:10'),
    doers: [
      ['u4', at(-6, '09:30'), null],
      ['u5', at(-5, '13:15'), null],
      ['u6', null, null],
    ],
  },
  {
    id: 5,
    teamId: 't1',
    title: 'Xử lý dứt điểm đơn xin miễn học phần tồn đọng',
    content: 'Đơn xin miễn học phần đang tồn khá nhiều, cần xử lý dứt điểm trong tuần tới. … Phần đơn miễn học phần, thứ Sáu này báo lại cho chị số đơn còn tồn.',
    status: 'doing',
    ai: true,
    createdBy: null,
    createdAt: at(-3, '15:20'),
    due: at(2),
    approvedBy: 'u3',
    approvedAt: at(-3, '16:02'),
    assignedAt: at(-3, '16:02'),
    follower: 'u3',
    followerAcceptedAt: at(-3, '16:30'),
    doers: [
      ['u5', at(-2, '08:10'), null],
      ['u4', at(-2, '09:05'), at(-1, '16:40')],
    ],
    reports: [
      { by: 'u5', at: at(-1, '10:20'), content: doc(paragraph('Đã rà soát ', ['42/65', 'bold'], ' đơn tồn. Còn 23 đơn chờ khoa xác nhận bảng điểm.')) },
      { by: 'u4', at: at(-1, '16:35'), content: doc(paragraph('Phần của tôi xong: đã ra quyết định 18 đơn, gửi kèm danh sách.')) },
    ],
  },
  {
    id: 6,
    teamId: 't1',
    workGroup: 'wg1',
    title: 'Lập kế hoạch tổ chức thi kết thúc học phần học kỳ I',
    content: 'Lập kế hoạch tổ chức thi kết thúc học phần học kỳ I.',
    status: 'doing',
    ai: true,
    createdBy: null,
    createdAt: at(-12, '14:40'),
    due: at(-2),
    approvedBy: 'u2',
    approvedAt: at(-11, '09:00'),
    assignedAt: at(-11, '09:00'),
    follower: 'u2',
    followerAcceptedAt: at(-11, '09:20'),
    doers: [['u6', at(-11, '10:15'), null]],
    reports: [
      {
        by: 'u6',
        at: at(-6, '15:00'),
        content: doc(paragraph('Đã có dự thảo kế hoạch, đang chờ các khoa gửi số lượng sinh viên dự thi.'), {
          type: 'bulletList',
          content: [{ type: 'listItem', content: [paragraph('Còn thiếu: Khoa Luật Dân sự, Khoa Luật Quốc tế')] }],
        }),
      },
    ],
  },
  {
    id: 7,
    teamId: 't1',
    title: 'Cập nhật quy trình xử lý đơn sự vụ trên cổng xử lí đơn',
    content: 'Rà soát các bước tiếp nhận, chuyển giao, ra quyết định đơn sự vụ; cập nhật hướng dẫn trên cổng xử lí đơn cho đúng quy trình mới.',
    status: 'doing',
    ai: false,
    createdBy: 'u2',
    createdAt: at(-4, '11:30'),
    due: at(10),
    assignedAt: at(-4, '11:30'),
    follower: 'u2',
    followerAcceptedAt: at(-4, '11:30'),
    doers: [
      ['u1', at(-4, '14:00'), null],
      ['u4', at(-3, '08:20'), null],
    ],
  },
  {
    id: 8,
    teamId: 't1',
    title: 'Báo cáo tình hình học vụ tháng 11',
    content: 'Hoàn thành báo cáo tình hình học vụ tháng 11 gửi Ban giám hiệu.',
    status: 'done',
    ai: true,
    createdBy: null,
    createdAt: at(-7, '10:05'),
    due: at(-3),
    approvedBy: 'u2',
    approvedAt: at(-7, '14:00'),
    assignedAt: at(-7, '14:00'),
    follower: 'u2',
    followerAcceptedAt: at(-7, '14:10'),
    doers: [['u4', at(-7, '15:00'), at(-5, '16:20')]],
    doneAt: at(-4, '09:15'),
  },
  {
    id: 9,
    teamId: 't1',
    title: 'Chuẩn bị hồ sơ kiểm định chương trình đào tạo',
    content: 'Chuẩn bị hồ sơ phục vụ kiểm định chương trình đào tạo.',
    status: 'done',
    ai: true,
    createdBy: null,
    createdAt: at(-12, '14:40'),
    due: at(-6),
    approvedBy: 'u3',
    approvedAt: at(-12, '16:00'),
    assignedAt: at(-12, '16:00'),
    follower: 'u3',
    followerAcceptedAt: at(-11, '08:30'),
    doers: [
      ['u5', at(-11, '09:00'), at(-2, '15:10')],
      ['u6', at(-11, '10:40'), at(-1, '10:30')],
    ],
    doneAt: at(-1, '14:25'),
    reports: [
      { by: 'u5', at: at(-5, '14:00'), content: doc(paragraph('Đã tổng hợp minh chứng tiêu chuẩn 1–4.')) },
      { by: 'u6', at: at(-2, '11:15'), content: doc(paragraph('Đã hoàn thiện báo cáo tự đánh giá, gửi kèm bản cuối.')) },
    ],
  },
  {
    id: 10,
    teamId: 't1',
    title: 'Kiểm tra dữ liệu điểm học kỳ I trước khi công bố',
    content: 'Đối chiếu điểm học kỳ I trên hệ thống với bảng điểm các khoa gửi, báo lại chỗ sai trước khi công bố cho sinh viên.',
    status: 'assigned',
    ai: false,
    createdBy: 'u2',
    createdAt: at(-1, '15:45'),
    due: at(15),
    assignedAt: at(-1, '15:45'),
    follower: 'u2',
    doers: [['u3', null, null]],
  },
  {
    id: 11,
    teamId: 't1',
    workGroup: 'wg1',
    title: 'Lập danh sách sinh viên thi lại học kỳ I',
    content: 'Tổ khảo thí lập danh sách sinh viên thi lại học kỳ I, gửi các khoa trước ngày 10/12.',
    status: 'proposed',
    ai: true,
    createdBy: null,
    createdAt: at(-2, '08:30'),
    due: at(10),
  },
  {
    id: 12,
    teamId: 't1',
    workGroup: 'wg2',
    title: 'Lập lịch bảo vệ khóa luận tốt nghiệp đợt tháng 1/2027',
    content: 'Đề nghị Phòng lập lịch bảo vệ khóa luận tốt nghiệp đợt tháng 1/2027, gửi Ban giám hiệu trước ngày 20/12/2026.',
    status: 'assigned',
    ai: true,
    createdBy: null,
    createdAt: at(0, '08:10'),
    due: at(19),
    approvedBy: 'u2',
    approvedAt: at(0, '09:00'),
    assignedAt: at(0, '09:00'),
    follower: 'u2',
    followerAcceptedAt: at(0, '09:05'),
    doers: [['u4', null, null]],
  },
  {
    id: 13,
    teamId: 't1',
    workGroup: 'wg2',
    title: 'Thông báo lịch bảo vệ khóa luận cho sinh viên và giảng viên hướng dẫn',
    content: 'Đồng thời thông báo lịch cho sinh viên và giảng viên hướng dẫn chậm nhất 2 tuần trước ngày bảo vệ.',
    status: 'proposed',
    ai: true,
    createdBy: null,
    createdAt: at(0, '08:10'),
    due: null,
  },
  {
    id: 14,
    teamId: 't1',
    workGroup: 'wg1',
    title: 'In đề thi kết thúc học phần học kỳ I',
    content: 'In đề thi HK I – xong trước 8/12',
    status: 'proposed',
    ai: true,
    createdBy: null,
    createdAt: at(-2, '15:25'),
    due: at(7),
  },
  {
    id: 15,
    teamId: 't1',
    workGroup: 'wg1',
    title: 'Phân công cán bộ coi thi học kỳ I',
    content: 'Phân công cán bộ coi thi học kỳ I',
    status: 'proposed',
    ai: true,
    createdBy: null,
    createdAt: at(-2, '15:25'),
    due: null,
  },
  {
    id: 16,
    teamId: 't2',
    title: 'Trực fanpage tư vấn tuyển sinh văn bằng 2',
    content: 'Trả lời tin nhắn trên fanpage trong ngày, câu khó thì chuyển cho Phòng Đào tạo.',
    status: 'doing',
    ai: false,
    createdBy: 'u1',
    createdAt: at(-2, '16:40'),
    due: at(20),
    assignedAt: at(-2, '16:40'),
    follower: 'u1',
    followerAcceptedAt: at(-2, '16:40'),
    doers: [
      ['u7', at(-2, '17:00'), null],
      ['u8', at(-1, '08:10'), null],
    ],
  },
  {
    id: 17,
    teamId: 't2',
    title: 'Trực bàn tư vấn tại sảnh A sáng thứ Bảy',
    content: 'Chuẩn bị tờ rơi, danh sách câu hỏi thường gặp; ghi lại số người đến hỏi.',
    status: 'assigned',
    ai: false,
    createdBy: 'u1',
    createdAt: at(-2, '16:45'),
    due: at(4),
    assignedAt: at(-2, '16:45'),
    follower: 'u1',
    followerAcceptedAt: at(-2, '16:45'),
    doers: [
      ['u3', null, null],
      ['u7', at(-1, '09:00'), null],
    ],
  },
  {
    id: 18,
    teamId: 't2',
    title: 'Tổng hợp câu hỏi thường gặp về tuyển sinh văn bằng 2',
    content: 'Gom câu hỏi từ fanpage và bàn tư vấn, gửi Phòng Đào tạo cuối tuần.',
    status: 'doing',
    ai: false,
    createdBy: 'u1',
    createdAt: at(-1, '10:00'),
    due: at(2),
    assignedAt: at(-1, '10:00'),
    follower: 'u1',
    followerAcceptedAt: at(-1, '10:00'),
    doers: [['u8', at(-1, '10:30'), null]],
  },
  {
    id: 19,
    teamId: 't1',
    workGroup: 'wg3',
    title: 'Cập nhật danh sách lớp học phần lên hệ thống đăng ký học phần',
    content: 'Nhập danh sách lớp học phần học kỳ II, kiểm tra trùng lịch phòng học trước khi mở đăng ký.',
    status: 'proposed',
    ai: false,
    createdBy: 'u3',
    createdAt: at(-5, '09:00'),
    due: at(4),
    assignedAt: at(-5, '09:00'),
    follower: 'u3',
    followerAcceptedAt: at(-5, '09:00'),
    doers: [['u5', at(-5, '10:20'), null]],
    regive: { at: at(-1, '17:10'), gone: [['u8', 'do']] },
  },
  {
    id: 20,
    teamId: 't1',
    workGroup: 'wg1',
    title: 'Tổng hợp ý kiến phản hồi của sinh viên về lịch thi',
    content: 'Gom phản hồi qua email và cổng xử lí đơn, phân loại theo học phần, đề xuất điều chỉnh.',
    status: 'proposed',
    ai: false,
    createdBy: 'u2',
    createdAt: at(-3, '14:00'),
    due: at(5),
    assignedAt: at(-3, '14:00'),
    doers: [
      ['u4', at(-3, '15:00'), null],
      ['u9', null, null],
    ],
    regive: { at: at(0, '08:30'), gone: [['u8', 'follow']] },
  },
  {
    id: 21,
    teamId: 't1',
    workGroup: 'wg1',
    title: 'Chuẩn bị phòng thi và niêm yết danh sách thi học kỳ I',
    content: 'Mượn phòng thi theo lịch thi học kỳ I.\nNiêm yết danh sách sinh viên dự thi trước cửa từng phòng.',
    status: 'proposed',
    ai: false,
    createdBy: 'u4',
    createdAt: at(-1, '09:15'),
    due: at(9),
    follower: 'u3',
    doers: [
      ['u4', null, null],
      ['u5', null, null],
    ],
  },
  {
    id: 22,
    teamId: 't1',
    workGroup: 'wg3',
    title: 'Cập nhật danh mục học phần tự chọn học kỳ II',
    content: 'Đối chiếu danh mục học phần tự chọn với đăng ký của các khoa, cập nhật lên hệ thống.',
    status: 'proposed',
    ai: false,
    createdBy: 'u4',
    createdAt: at(0, '08:40'),
    due: at(14),
    doers: [['u6', null, null]],
  },
  {
    id: 23,
    teamId: 't1',
    workGroup: 'wg3',
    title: 'Soạn hướng dẫn đăng ký học phần cho sinh viên khóa mới',
    content: 'Soạn hướng dẫn từng bước đăng ký học phần, kèm hình chụp màn hình, gửi cho cố vấn học tập.',
    status: 'proposed',
    ai: false,
    createdBy: 'u5',
    createdAt: at(-2, '14:00'),
    due: at(5, '11:30'),
    start: at(5, '08:00'),
    end: at(5, '11:30'),
    follower: 'u2',
    doers: [
      ['u5', null, null],
      ['u9', null, null],
    ],
  },
  {
    id: 24,
    teamId: 't1',
    workGroup: 'wg1',
    title: 'Trực bàn hỗ trợ sinh viên tra cứu phòng thi',
    content: 'Trực tại sảnh tòa A, hỗ trợ sinh viên tra cứu phòng thi, số báo danh trong hai ngày đầu đợt thi học kỳ I.',
    status: 'proposed',
    ai: false,
    createdBy: 'u5',
    createdAt: at(-1, '16:30'),
    due: at(9, '23:59'),
    start: at(8, '00:00'),
    end: at(9, '23:59'),
    allDay: true,
    follower: 'u3',
    need: 2,
    closeAt: at(6),
    series: 'Trực bàn hỗ trợ sinh viên tra cứu phòng thi',
  },
  {
    id: 25,
    teamId: 't1',
    workGroup: 'wg1',
    title: 'Tập huấn sử dụng phần mềm xếp lịch thi cho chuyên viên',
    content: 'Hướng dẫn chuyên viên các khoa dùng phần mềm xếp lịch thi: nhập ca thi, xếp phòng, xuất danh sách.',
    status: 'proposed',
    ai: false,
    createdBy: 'u4',
    createdAt: at(0, '10:20'),
    due: null,
    start: at(4, '14:00'),
    end: at(18, '16:30'),
    repeat: { days: [1, 3] },
    follower: 'u3',
    doers: [['u4', null, null]],
  },
  {
    id: 26,
    teamId: 't1',
    workGroup: 'wg1',
    title: 'Coi thi bổ sung đợt thi học kỳ I',
    content: 'Cần thêm cán bộ coi thi cho các phòng thi bổ sung ở tòa B. Ai rảnh thì đăng kí, trước hạn đăng kí sẽ chốt người.',
    status: 'signup',
    ai: false,
    createdBy: 'u4',
    createdAt: at(-2, '10:00'),
    approvedBy: 'u2',
    approvedAt: at(-1, '08:15'),
    due: at(10, '11:00'),
    start: at(10, '07:30'),
    end: at(10, '11:00'),
    follower: 'u3',
    need: 3,
    closeAt: at(7),
    series: 'Coi thi bổ sung đợt thi học kỳ I',
  },
  ...signupSeedTasks(),
];

/**
 * Việc cho tự đăng kí của bản mẫu (open, signup trong seed-calendar.js): hạn đăng kí tính theo ngày seed (bản mẫu: theo lúc mở trang),
 * lượt đăng kí, đã đọc tính lùi từ hạn đăng kí nếu đã qua, không thì từ đầu ngày seed; việc tạo 7 ngày trước mốc đó.
 * @returns  các việc
 */
function signupSeedTasks(): SeedTask[] {
  // closedAgo(k): 17:00 của k ngày trước · closesIn(k): 17:00 của k ngày sau
  const closedAgo = (days: number) => at(-days);
  const closesIn = (days: number) => at(days);
  const baseOf = (closeAt: SeedMoment) => (closeAt.day < 0 ? closeAt : at(0, '00:00'));
  const marks = (closeAt: SeedMoment, list: readonly (readonly [string, number])[]) => list.map(([userId, hours]) => [userId, hoursBefore(baseOf(closeAt), hours)] as const);
  const dutyContent = 'Trực bàn tiếp sinh viên ở phòng A.101: nhận hồ sơ, trả lời câu hỏi về đăng kí học phần, ghi sổ tiếp dân.';
  const toeicContent = 'Đối chiếu chứng chỉ TOEIC sinh viên nộp với danh sách của đơn vị tổ chức thi, ghi kết quả xét chuẩn đầu ra.';

  // một việc: đầu việc là tên việc, Đang mở đăng kí, người mở đăng kí là người theo dõi
  const signup = (
    id: number,
    fields: Pick<SeedTask, 'title' | 'content' | 'need' | 'follower' | 'start' | 'end' | 'allDay' | 'repeat'> & {
      closeAt: SeedMoment;
      regs?: readonly (readonly [string, number])[];
      readers?: readonly (readonly [string, number])[];
    },
  ): SeedTask => ({
    id,
    teamId: 't1',
    title: fields.title,
    content: fields.content,
    status: 'signup',
    ai: false,
    createdBy: fields.follower!,
    createdAt: hoursBefore(baseOf(fields.closeAt), 7 * 24),
    due: fields.end!,
    start: fields.start,
    end: fields.end,
    allDay: fields.allDay,
    repeat: fields.repeat,
    series: fields.title,
    need: fields.need,
    closeAt: fields.closeAt,
    follower: fields.follower,
    registrations: marks(fields.closeAt, fields.regs ?? []),
    reads: marks(fields.closeAt, fields.readers ?? []),
  });
  const duty = (id: number, weekday: number, regs: readonly (readonly [string, number])[]) =>
    signup(id, { title: 'Trực phòng tiếp sinh viên', content: dutyContent, need: 2, follower: 'u3', start: wk(1, weekday, '07:30'), end: wk(1, weekday, '11:30'), closeAt: closedAgo(1), regs });
  const allDay = (week: number, weekday: number) => ({ start: wk(week, weekday, '00:00'), end: wk(week, weekday, '23:59'), allDay: true });
  const fridayContent = 'Lặp chiều Thứ Sáu hằng tuần trong 4 tuần. Tạo thành mỗi buổi một việc riêng: đăng kí buổi nào thì bấm vào buổi đó, mỗi buổi cần 2 người.';
  const fridayRegs: (readonly (readonly [string, number])[])[] = [[['u4', 50], ['u9', 48], ['u12', 24]], [['u1', 46], ['u12', 23.9]], [['u5', 30]], []];
  const libraryRegs: (readonly (readonly [string, number])[])[] = [[['u4', 30], ['u9', 26]], [['u1', 20]]];

  return [
    // Tuần sau, đã hết hạn: Thứ Ba thừa 1 người · Thứ Năm thiếu 1 người · Xét TOEIC 5 người, cần 3 · Trực tư vấn tuyển sinh hết hạn từ hôm kia, Lê Minh Anh (u1) có đăng kí
    duty(50, 1, [['u4', 50], ['u9', 49], ['u12', 30]]),
    duty(51, 3, [['u10', 40]]),
    signup(52, { title: 'Xét TOEIC', content: toeicContent, need: 3, follower: 'u2', start: wk(1, 5, '08:00'), end: wk(1, 5, '11:30'), closeAt: closedAgo(1),
      regs: [['u4', 72], ['u5', 71.9], ['u9', 70], ['u11', 50], ['u15', 26]] }),
    signup(53, { title: 'Trực tư vấn tuyển sinh', content: 'Tư vấn tuyển sinh văn bằng 2 tại sảnh nhà B, sáng Thứ Bảy.', need: 2, follower: 'u2',
      start: wk(1, 5, '07:30'), end: wk(1, 5, '11:00'), closeAt: closedAgo(2), regs: [['u5', 80], ['u1', 78], ['u12', 60]], readers: [['u4', 70], ['u6', 40]] }),
    // còn hạn, Lê Minh Anh (u1) đã đăng kí
    signup(54, { title: 'Hỗ trợ lễ tốt nghiệp', content: 'Đón tân cử nhân, phát lễ phục, hướng dẫn chỗ ngồi tại hội trường lớn, sáng Chủ nhật.', need: 3, follower: 'u2',
      start: wk(1, 6, '08:00'), end: wk(1, 6, '11:30'), closeAt: closesIn(2), regs: [['u1', 20]], readers: [['u4', 30], ['u5', 26], ['u9', 10]] }),
    // lặp tối Thứ Tư hằng tuần, mỗi tuần một ca; còn hạn
    ...libraryRegs.map((regs, index) =>
      signup(913 + index, { title: 'Trực thư viện tối Thứ Tư', content: 'Lặp tối Thứ Tư hằng tuần, mỗi tuần một buổi, mỗi buổi 1 người.', need: 1, follower: 'u3',
        start: wk(index + 1, 2, '17:30'), end: wk(index + 1, 2, '20:30'), closeAt: closesIn(1), regs }),
    ),
    signup(915, { title: 'Hỗ trợ ngày hội tuyển sinh', content: 'Cả ngày Thứ Bảy, cần 4 người.', need: 4, follower: 'u2', ...allDay(2, 5), closeAt: closesIn(3),
      regs: [['u5', 45], ['u15', 22]], readers: [['u4', 30], ['u11', 20]] }),
    // đã hết hạn
    signup(916, { title: 'Coi thi tại phân hiệu Bình Dương', content: 'Đi 2 ngày liền, ở lại qua đêm, cần 2 người.', need: 2, follower: 'u3',
      start: wk(2, 1, '07:00'), end: wk(2, 2, '17:00'), closeAt: closedAgo(1), regs: [['u4', 75], ['u6', 52], ['u11', 28]], readers: [['u5', 60], ['u12', 40]] }),
    // lặp chiều Thứ Sáu trong 4 tuần, mỗi buổi một việc: ca 1 đủ người · ca 2 có Lê Minh Anh (u1) · ca 3 thiếu 1 · ca 4 chưa ai
    ...fridayRegs.map((regs, index) =>
      signup(917 + index, { title: 'Trực hỗ trợ sinh viên chiều Thứ Sáu', content: fridayContent, need: 2, follower: 'u3',
        start: wk(index + 1, 4, '13:30'), end: wk(index + 1, 4, '16:30'), closeAt: closesIn(2), regs }),
    ),
    // lặp tối Thứ Ba trong 4 tuần, một việc cho cả đợt; đã hết hạn
    signup(921, { title: 'Trợ giảng lớp bồi dưỡng tối Thứ Ba', need: 2, follower: 'u2', start: wk(1, 1, '18:00'), end: wk(4, 1, '20:30'), repeat: { days: [1] },
      content: 'Lặp tối Thứ Ba hằng tuần trong 4 tuần, tạo thành một việc cho cả đợt: đăng kí 1 lần là nhận đủ 4 buổi, cần 2 người.',
      closeAt: closedAgo(2), regs: [['u10', 54], ['u15', 30]] }),
  ];
}
