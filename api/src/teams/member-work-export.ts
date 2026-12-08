/* Dựng file Excel khung Công việc theo thành viên (docs 08; memberWorkSheet, exportMemberWork của bản mẫu) bằng ExcelJS:
   sheet đầu "Tổng" đúng bảng trên trang (cộng chung các việc đang chọn), sau đó mỗi việc đang chọn một sheet, kể cả việc không có số trong kì.
   Mỗi sheet: tên khung, mỗi lựa chọn một dòng, rồi bảng người × thời gian, Tổng việc, Lượt đăng kí (khi đếm Thực hiện / Cả hai); ô tô màu theo mức như lưới nhiệt, ô 0 để trống. */
import ExcelJS from 'exceljs';
import {
  MEMBER_WORK_ROLE_LABEL,
  MEMBER_WORK_STATUS_LABEL,
  formatDateTime,
  heatLevel,
  normalizeText,
  type MemberWorkQuery,
  type MemberWorkResponse,
} from '@qlcv/shared';

/** Nền xám nhạt của hàng tiêu đề cột (như file Danh sách thành viên). */
const HEADER_FILL: ExcelJS.Fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEFF1F4' } };

/** Màu ô theo mức 0–4: --s-reg-fg (#A1306F) pha với nền trắng 18% · 38% · 62% · 100% như .heatCell của giao diện; mức 3, 4 chữ trắng. */
const HEAT_FILLS = ['FFF0F3F8', 'FFEEDAE5', 'FFDBB0C8', 'FFC57FA6', 'FFA1306F'] as const;

/** Độ rộng cột: tên người, cột thời gian (tuần dài hơn ngày), cột tổng. */
const NAME_WIDTH = 26;
const TOTAL_WIDTH = 13;

/** Những gì cần để dựng file. */
export interface MemberWorkExportInput {
  teamName: string;
  query: MemberWorkQuery;
  /** sheet Tổng */
  total: MemberWorkResponse;
  /** mỗi việc đang chọn một bảng, theo thứ tự ở ô Việc */
  perTask: { name: string; table: MemberWorkResponse }[];
  exportedBy: string;
  /** lúc xuất, giờ Việt Nam 'YYYY-MM-DDTHH:mm' */
  exportedAt: string;
}

/**
 * Tên sheet hợp lệ, không trùng (uniqueSheetName của bản mẫu): bỏ / \ ? * [ ] :, tối đa 31 kí tự; trùng thì thêm " (2)", " (3)"…
 * @param name  tên muốn đặt
 * @param used  các tên đã dùng (chữ thường; hàm thêm tên mới vào)
 * @returns     tên sheet
 */
function uniqueSheetName(name: string, used: Set<string>): string {
  const base = name.replace(/[\\/?*[\]:]/g, ' ').replace(/^'+|'+$/g, '').trim() || 'Việc';
  let sheetName = base.slice(0, 31).trimEnd();
  for (let index = 2; used.has(sheetName.toLowerCase()); index++) {
    const tail = ` (${index})`;
    sheetName = base.slice(0, 31 - tail.length).trimEnd() + tail;
  }
  used.add(sheetName.toLowerCase());
  return sheetName;
}

/**
 * Tên file: cong-viec-theo-thanh-vien-<tên nhóm>-<kì>.xlsx, vd ...-thang-12-2026.xlsx, ...-tuan-07-12-2026.xlsx, ...-2026.xlsx.
 * @param teamName  tên nhóm
 * @param query     các lựa chọn
 * @param firstDay  ngày đầu của cột đầu (tên file kì Tuần)
 * @returns         tên file
 */
export function memberWorkExportFileName(teamName: string, query: MemberWorkQuery, firstDay: string): string {
  const slug = normalizeText(teamName)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  const [year, month] = [query.date.slice(0, 4), Number(query.date.slice(5, 7))];
  const period =
    query.view === 'year' ? year : query.view === 'week' ? `tuan-${firstDay.split('-').reverse().join('-')}` : `thang-${month}-${year}${query.byDay ? '-theo-ngay' : ''}`;
  return `cong-viec-theo-thanh-vien-${slug || 'nhom'}-${period}.xlsx`;
}

/**
 * Thêm một sheet: tên khung, các lựa chọn, bảng.
 * @param workbook   file
 * @param sheetName  tên sheet
 * @param table      số liệu
 * @param heads      các dòng lựa chọn [nhãn, giá trị]
 * @param query      các lựa chọn (độ rộng cột)
 */
function addSheet(workbook: ExcelJS.Workbook, sheetName: string, table: MemberWorkResponse, heads: [string, string][], query: MemberWorkQuery) {
  const sheet = workbook.addWorksheet(sheetName);
  const columnWidth = query.view === 'month' && !query.byDay ? 15 : query.byDay ? 9 : 10;
  const totalHeads = ['Tổng việc', ...(table.showRegs ? ['Lượt đăng kí'] : [])];
  sheet.columns = [{ width: NAME_WIDTH }, ...table.cols.map(() => ({ width: columnWidth })), ...totalHeads.map(() => ({ width: TOTAL_WIDTH }))];
  const totalColumn = table.cols.length + 2;
  const lastColumn = table.cols.length + 1 + totalHeads.length;

  // Tên khung, các lựa chọn (nhãn đậm ở cột A, giá trị gộp từ cột B)
  sheet.addRow(['CÔNG VIỆC THEO THÀNH VIÊN']).font = { bold: true, size: 14 };
  sheet.mergeCells(1, 1, 1, lastColumn);
  heads.forEach(([label, value]) => {
    const row = sheet.addRow([label, value]);
    row.getCell(1).font = { bold: true };
    sheet.mergeCells(row.number, 2, row.number, lastColumn);
  });
  sheet.addRow([]);

  // Tiêu đề cột: in đậm, nền xám, cố định khi cuộn
  const headerRow = sheet.addRow(['Thành viên', ...table.cols.map((col) => col.text), ...totalHeads]);
  headerRow.eachCell((cell) => {
    cell.font = { bold: true };
    cell.fill = HEADER_FILL;
    cell.alignment = { horizontal: 'center' };
  });
  headerRow.getCell(1).alignment = { horizontal: 'left' };
  sheet.views = [{ state: 'frozen', ySplit: headerRow.number, xSplit: 1 }];

  // Từng người: ô tô màu theo mức, ô 0 để trống; cột tổng in đậm, lượt đăng kí giữa ô
  const max = Math.max(1, ...table.rows.flatMap((row) => row.cells));
  table.rows.forEach((member) => {
    const row = sheet.addRow([member.user.name, ...member.cells.map((count) => count || ''), member.total, ...(table.showRegs ? [member.regs] : [])]);
    member.cells.forEach((count, index) => {
      const level = heatLevel(count, max);
      const cell = row.getCell(index + 2);
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: HEAT_FILLS[level] } };
      cell.alignment = { horizontal: 'center' };
      cell.font = { bold: true, color: { argb: level >= 3 ? 'FFFFFFFF' : 'FF1F2937' } };
    });
    const totalCell = row.getCell(totalColumn);
    totalCell.font = { bold: true };
    totalCell.alignment = { horizontal: 'center' };
    if (table.showRegs) row.getCell(lastColumn).alignment = { horizontal: 'center' };
  });
}

/**
 * Dựng file Excel.
 * @param exportInput  xem MemberWorkExportInput
 * @returns            nội dung file .xlsx
 */
export async function buildMemberWorkWorkbook(exportInput: MemberWorkExportInput): Promise<Buffer> {
  const { query, total } = exportInput;
  const workbook = new ExcelJS.Workbook();
  const used = new Set<string>();

  // Mỗi lựa chọn một dòng, ghi đúng chữ trên trang
  const heads = (picks: readonly string[], allPicked: boolean): [string, string][] => [
    ['Nhóm', exportInput.teamName],
    ['Kì', total.period[0]!.toUpperCase() + total.period.slice(1)],
    ['Vai trò', MEMBER_WORK_ROLE_LABEL[query.role]],
    ['Trạng thái', MEMBER_WORK_STATUS_LABEL[query.status]],
    ['Việc', allPicked ? 'Tất cả việc' : picks.join(', ')],
    ['Xếp việc theo', 'Ngày kết thúc'],
    ['Xuất bởi', `${exportInput.exportedBy} lúc ${formatDateTime(exportInput.exportedAt).replace(' · ', ' ')}`],
  ];

  // Sheet Tổng, rồi từng việc
  addSheet(workbook, uniqueSheetName('Tổng', used), total, heads(total.picks, total.picks.length === total.names.length), query);
  exportInput.perTask.forEach(({ name, table }) => addSheet(workbook, uniqueSheetName(name, used), table, heads([name], false), query));
  return Buffer.from(await workbook.xlsx.writeBuffer());
}
