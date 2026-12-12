/* Luật của tệp lấy từ Google Drive (docs 06, mục Tệp gốc từ Google Drive, Google Docs, Sheets, Slides; docs 10, mục Bảo mật):
   tên tệp sau khi export, các loại tệp Picker cho chọn, đường dẫn Mở trên Drive hợp lệ. */
import { SOURCE_FILE_EXTENSIONS, SOURCE_TYPES } from '../aux-schema/sources';

/** Google Docs, Sheets, Slides: Drive không có bản tệp thật, máy chủ gọi export ra định dạng này (docs 06). */
export const DRIVE_EXPORT_FORMATS: Readonly<Record<string, { mimeType: string; extension: string }>> = {
  'application/vnd.google-apps.document': { mimeType: 'application/pdf', extension: 'pdf' },
  'application/vnd.google-apps.spreadsheet': { mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', extension: 'xlsx' },
  'application/vnd.google-apps.presentation': { mimeType: 'application/pdf', extension: 'pdf' },
};

/** Google chỉ export tệp tối đa chừng này MB. */
export const DRIVE_EXPORT_MAX_MB = 10;

/** Kiểu MIME của các đuôi tệp nguồn nhận (Picker chỉ hiện các loại này). */
const MIME_TYPES_BY_EXTENSION: Readonly<Record<string, readonly string[]>> = {
  pdf: ['application/pdf'],
  doc: ['application/msword'],
  docx: ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
  xls: ['application/vnd.ms-excel'],
  xlsx: ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
  mp3: ['audio/mpeg', 'audio/mp3'],
  m4a: ['audio/mp4', 'audio/x-m4a', 'audio/m4a'],
  wav: ['audio/wav', 'audio/x-wav', 'audio/wave'],
  mp4: ['video/mp4'],
  mov: ['video/quicktime'],
  webm: ['video/webm'],
  png: ['image/png'],
  jpg: ['image/jpeg'],
  jpeg: ['image/jpeg'],
};

/** Các kiểu MIME Google Picker cho chọn: định dạng của nguồn, và Google Docs, Sheets, Slides. */
export const DRIVE_PICKER_MIME_TYPES: readonly string[] = [
  ...new Set([...SOURCE_TYPES.flatMap((type) => SOURCE_FILE_EXTENSIONS[type].flatMap((extension) => MIME_TYPES_BY_EXTENSION[extension] ?? [])), ...Object.keys(DRIVE_EXPORT_FORMATS)]),
];

/**
 * Tên tệp như khi xem trong app: Google Docs, Sheets, Slides thêm đuôi của bản export (để biết loại nguồn, trình xem).
 * @param name      tên trên Drive, vd 'Kế hoạch đào tạo'
 * @param mimeType  kiểu MIME trên Drive
 * @returns         vd 'Kế hoạch đào tạo.pdf'; tệp thường: giữ nguyên
 */
export function driveFileNameOf(name: string, mimeType: string): string {
  const exported = DRIVE_EXPORT_FORMATS[mimeType];
  if (!exported || name.toLowerCase().endsWith(`.${exported.extension}`)) return name;
  return `${name}.${exported.extension}`;
}

/** Đường dẫn Mở trên Drive được nhận: https, tên miền drive.google.com / docs.google.com (docs 10, Bảo mật điểm 4). */
const DRIVE_LINK_PATTERN = /^https:\/\/(drive|docs)\.google\.com(\/|$)/;

/**
 * Đường dẫn Mở trên Drive có đúng của Google không.
 * @param url  webViewLink
 * @returns    true = mở được
 */
export function isDriveLink(url: string): boolean {
  return DRIVE_LINK_PATTERN.test(url);
}

/** Số nguồn, tổ hợp (có tệp riêng), việc (có tệp riêng), tin (có tệp đính kèm) của một nhóm đang đọc tệp từ một tài khoản Drive (docs 06, mục Trang Tôi, rời nhóm). */
export interface DriveUseCount {
  sources: number;
  groups: number;
  tasks: number;
  posts: number;
}

/** Thứ tự, đơn vị của câu đếm. */
const DRIVE_USE_UNITS = [
  ['sources', 'nguồn'],
  ['groups', 'tổ hợp'],
  ['tasks', 'việc'],
  ['posts', 'tin'],
] as const satisfies readonly (readonly [keyof DriveUseCount, string])[];

/**
 * Câu đếm nguồn, tổ hợp, việc, tin đang đọc tệp Drive.
 * @param count  số nguồn, tổ hợp, việc, tin
 * @returns      vd '2 nguồn, 1 tổ hợp, 1 việc, 3 tin'; bỏ phần bằng 0; không có gì: ''
 */
export function driveUsesText(count: DriveUseCount): string {
  return DRIVE_USE_UNITS.filter(([key]) => count[key])
    .map(([key, unit]) => `${count[key]} ${unit}`)
    .join(', ');
}

/**
 * Cộng số nguồn, tổ hợp, việc, tin của nhiều nhóm.
 * @param counts  số của từng nhóm
 * @returns       tổng
 */
export function sumDriveUses(counts: readonly DriveUseCount[]): DriveUseCount {
  const total: DriveUseCount = { sources: 0, groups: 0, tasks: 0, posts: 0 };
  for (const count of counts) for (const [key] of DRIVE_USE_UNITS) total[key] += count[key];
  return total;
}

/**
 * Có nguồn, tổ hợp, việc, tin nào đang đọc tệp Drive không.
 * @param count  số nguồn, tổ hợp, việc, tin
 * @returns      true = có
 */
export const hasDriveUses = (count: DriveUseCount): boolean => DRIVE_USE_UNITS.some(([key]) => count[key] > 0);

/**
 * Dòng chỗ dùng của một tài khoản ở trang Tôi: đang đọc ở mấy nhóm, đã ngừng chia sẻ với mấy nhóm.
 * @param teams         nhóm đang đọc
 * @param stoppedTeams  nhóm đã ngừng chia sẻ
 * @returns             các phần nối bằng " · ", vd ['2 nguồn, 1 tin', '1 nhóm', 'Ngừng chia sẻ 1 nhóm']; không có gì: []
 */
export function driveAccountUseParts(teams: readonly DriveUseCount[], stoppedTeams: readonly unknown[]): string[] {
  const parts = teams.length ? [driveUsesText(sumDriveUses(teams)), `${teams.length} nhóm`] : [];
  if (stoppedTeams.length) parts.push(`Ngừng chia sẻ ${stoppedTeams.length} nhóm`);
  return parts;
}

/**
 * Câu đếm nguồn, tổ hợp, việc, tin kèm số nhóm (trang Tôi, hộp Ngắt kết nối).
 * @param counts  số của từng nhóm (mỗi nhóm một phần tử, chỉ nhóm có dùng)
 * @returns       vd '3 nguồn, 1 tổ hợp, 2 tin · 2 nhóm'; không nhóm nào: ''
 */
export function driveUsesSummary(counts: readonly DriveUseCount[]): string {
  return counts.length ? `${driveUsesText(sumDriveUses(counts))} · ${counts.length} nhóm` : '';
}
