/* Dựng file Excel Danh sách thành viên (docs 08, Xuất Excel) bằng ExcelJS, nội dung theo bản mẫu:
   đầu sheet (Nhóm, Tìm kiếm, Bộ lọc, Số thành viên x/y, Xuất bởi), rồi bảng STT, Họ tên (+ "(Chủ nhóm)"), Email, Vai trò, Việc chưa xong;
   người xuất có quyền Xem thông tin thành viên thì thêm cột Thông tin (Đủ / Thiếu N) và mỗi trường một cột. */
import ExcelJS from 'exceljs';
import { formatDateTime, normalizeText, type TeamMember } from '@qlcv/shared';

/** Tên sheet. */
const SHEET_NAME = 'Thành viên';

/** Tiêu đề các cột và độ rộng (số kí tự). */
const COLUMNS: readonly { header: string; width: number }[] = [
  { header: 'STT', width: 6 },
  { header: 'Họ tên', width: 28 },
  { header: 'Email', width: 30 },
  { header: 'Vai trò', width: 18 },
  { header: 'Việc chưa xong', width: 15 },
];

/** Nền xám nhạt của hàng tiêu đề cột. */
const HEADER_FILL: ExcelJS.Fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEFF1F4' } };

/** Độ rộng cột Thông tin, cột mỗi trường. */
const INFO_STATE_WIDTH = 12;
const INFO_FIELD_WIDTH = 22;

/** Cột thông tin thành viên: tên các trường, chữ trong ô theo người. */
export interface MembersExportInfo {
  fieldLabels: string[];
  /** chữ trong ô của từng trường, theo id người dùng; người chưa điền gì thì không có */
  cellsByUser: Map<string, string[]>;
}

/** Những gì cần để dựng file. */
export interface MembersExportInput {
  teamName: string;
  /** chữ đang tìm; trống thì không ghi dòng Tìm kiếm */
  search: string;
  /** số điều kiện lọc đang dùng; 0 thì không ghi dòng Bộ lọc */
  filterCount: number;
  /** các dòng đang khớp, theo thứ tự đang sắp */
  members: readonly TeamMember[];
  /** tổng số thành viên của nhóm */
  memberCount: number;
  /** người xuất */
  exportedBy: string;
  /** lúc xuất, giờ Việt Nam 'YYYY-MM-DDTHH:mm' */
  exportedAt: string;
  /** cột thông tin thành viên; người xuất không có quyền Xem thông tin thành viên: null */
  info: MembersExportInfo | null;
}

/**
 * Chữ ở cột Thông tin.
 * @param member  thành viên
 * @returns       'Đủ' / 'Thiếu N'; nhóm không yêu cầu gì: '—'
 */
const infoStateText = (member: TeamMember): string => (member.missingInfo === null ? '—' : member.missingInfo ? `Thiếu ${member.missingInfo}` : 'Đủ');

/**
 * Tên file tải về: thanh-vien-<tên nhóm bỏ dấu, nối bằng gạch ngang>.xlsx.
 * @param teamName  tên nhóm
 * @returns         vd 'thanh-vien-phong-dao-tao.xlsx'
 */
export function membersExportFileName(teamName: string): string {
  const slug = normalizeText(teamName)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `thanh-vien-${slug || 'nhom'}.xlsx`;
}

/**
 * Dựng file Excel Danh sách thành viên.
 * @param exportInput  xem MembersExportInput
 * @returns            nội dung file .xlsx
 */
export async function buildMembersWorkbook(exportInput: MembersExportInput): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet(SHEET_NAME);
  const { info } = exportInput;
  const columns = [
    ...COLUMNS,
    ...(info ? [{ header: 'Thông tin', width: INFO_STATE_WIDTH }, ...info.fieldLabels.map((header) => ({ header, width: INFO_FIELD_WIDTH }))] : []),
  ];
  sheet.columns = columns.map(({ width }) => ({ width }));
  const lastColumn = columns.length;

  // Tiêu đề, gộp hết bề ngang bảng
  sheet.addRow(['DANH SÁCH THÀNH VIÊN']).font = { bold: true, size: 14 };
  sheet.mergeCells(1, 1, 1, lastColumn);

  // Đầu sheet: nhãn in đậm ở cột A, giá trị gộp từ cột B tới hết bảng
  const headRows: [string, string][] = [
    ['Nhóm', exportInput.teamName],
    ...(exportInput.search ? [['Tìm kiếm', exportInput.search] as [string, string]] : []),
    ...(exportInput.filterCount ? [['Bộ lọc', `${exportInput.filterCount} điều kiện`] as [string, string]] : []),
    ['Số thành viên', `${exportInput.members.length}/${exportInput.memberCount}`],
    ['Xuất bởi', `${exportInput.exportedBy} lúc ${formatDateTime(exportInput.exportedAt).replace(' · ', ' ')}`],
  ];
  headRows.forEach(([label, value]) => {
    const row = sheet.addRow([label, value]);
    row.getCell(1).font = { bold: true };
    sheet.mergeCells(row.number, 2, row.number, lastColumn);
  });
  sheet.addRow([]);

  // Hàng tiêu đề cột: in đậm, nền xám; cố định khi cuộn
  const headerRow = sheet.addRow(columns.map(({ header }) => header));
  headerRow.eachCell((cell) => {
    cell.font = { bold: true };
    cell.fill = HEADER_FILL;
  });
  sheet.views = [{ state: 'frozen', ySplit: headerRow.number }];

  // Từng thành viên
  exportInput.members.forEach((member, index) => {
    const infoCells = info ? [infoStateText(member), ...(info.cellsByUser.get(member.id) ?? info.fieldLabels.map(() => ''))] : [];
    sheet.addRow([index + 1, member.isOwner ? `${member.name} (Chủ nhóm)` : member.name, member.email, member.role.name, member.openTasks ?? '', ...infoCells]);
  });

  return Buffer.from(await workbook.xlsx.writeBuffer());
}
