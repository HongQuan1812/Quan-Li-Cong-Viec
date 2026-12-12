/* Luật của trình xem tệp và transcript (docs 06, 07): cách xem theo đuôi tệp, mốc giờ, đọc transcript thành các câu. */
import type { SourceType } from '../aux-schema/sources';
import { fileExtension, sourceTypeOf } from './sources';

/** Cách xem một tệp trong trình xem. */
export type PreviewKind = 'pdf' | 'word' | 'excel' | 'image' | 'audio' | 'video';

/** Đuôi tệp xem được, theo cách xem (.doc, .xls cũ không xem được: tải về để mở). */
export const PREVIEW_EXTENSIONS: Record<PreviewKind, readonly string[]> = {
  pdf: ['pdf'],
  word: ['docx'],
  excel: ['xlsx'],
  image: ['png', 'jpg', 'jpeg'],
  audio: ['mp3', 'm4a', 'wav'],
  video: ['mp4', 'mov', 'webm'],
};

/**
 * Cách xem một tệp theo đuôi tệp.
 * @param fileName  tên tệp
 * @returns         vd 'pdf', 'audio'; chưa xem trước được (vd .doc): null
 */
export function previewKindOf(fileName: string): PreviewKind | null {
  const extension = fileExtension(fileName);
  return (Object.keys(PREVIEW_EXTENSIONS) as PreviewKind[]).find((kind) => PREVIEW_EXTENSIONS[kind].includes(extension)) ?? null;
}

/** Transcript dài nhất (số kí tự): ghi âm cuộc họp vài giờ. */
export const TRANSCRIPT_MAX_LENGTH = 200_000;

/**
 * Mốc giờ thành số giây.
 * @param clock  'HH:mm:ss' hoặc 'mm:ss', vd '00:12:40'
 * @returns      vd 760; sai dạng: null
 */
export function parseClock(clock: string): number | null {
  const match = /^(?:(\d{1,2}):)?(\d{1,2}):(\d{2})$/.exec(clock.trim());
  if (!match || Number(match[3]) > 59 || (match[1] !== undefined && Number(match[2]) > 59)) return null;
  return Number(match[1] ?? 0) * 3600 + Number(match[2]) * 60 + Number(match[3]);
}

/**
 * Số giây thành mốc giờ.
 * @param seconds  số giây (lẻ thì bỏ phần lẻ)
 * @returns        'HH:mm:ss', vd 760 → '00:12:40'
 */
export function formatClock(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  return [whole / 3600, (whole % 3600) / 60, whole % 60].map((part) => String(Math.floor(part)).padStart(2, '0')).join(':');
}

/** Một câu của transcript. */
export interface TranscriptLine {
  /** giây bắt đầu; dòng không có mốc giờ: null */
  start: number | null;
  /** giây kết thúc: mốc của câu có mốc giờ kế tiếp; câu cuối hoặc không có mốc: null (tới hết ghi âm) */
  end: number | null;
  text: string;
}

/**
 * Đọc transcript thành các câu: mỗi dòng không trống một câu, mốc giờ đầu dòng dạng [HH:mm:ss] hoặc [mm:ss].
 * @param transcript  chữ của transcript
 * @returns           các câu theo thứ tự
 */
export function parseTranscript(transcript: string): TranscriptLine[] {
  // Tách dòng, mốc giờ đầu dòng
  const lines = transcript
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const match = /^\[([\d:]+)\]\s*(.*)$/.exec(line);
      const start = match ? parseClock(match[1]!) : null;
      return { start, end: null as number | null, text: start === null ? line : match![2]! };
    });

  // Câu kết thúc ở mốc của câu có mốc giờ kế tiếp
  let nextStart: number | null = null;
  for (let index = lines.length - 1; index >= 0; index--) {
    const line = lines[index]!;
    if (line.start !== null) {
      line.end = nextStart !== null && nextStart > line.start ? nextStart : null;
      nextStart = line.start;
    }
  }
  return lines;
}

/**
 * Tên tệp khi tải transcript về.
 * @param fileName  tên tệp ghi âm
 * @returns         vd 'hop-phong.m4a' → 'hop-phong-transcript.txt'
 */
export function transcriptFileName(fileName: string): string {
  return `${fileName.replace(/\.[^.]+$/, '')}-transcript.txt`;
}

/**
 * Loại nguồn có transcript được không: có lời nói (ghi âm, video).
 * @param type  loại nguồn; chưa có tệp: null
 * @returns     true nếu có ô Transcript
 */
export const hasTranscript = (type: SourceType | null): boolean => type === 'audio' || type === 'video';

/**
 * Transcript lưu cho nguồn: chỉ ghi âm, video mới có (ô Transcript chỉ hiện khi tệp gốc là hai loại đó).
 * @param fileName    tên tệp gốc
 * @param transcript  chữ ở ô Transcript
 * @returns           transcript đã bỏ khoảng trắng hai đầu; loại khác hoặc trống: null
 */
export function transcriptFor(fileName: string, transcript: string): string | null {
  return hasTranscript(sourceTypeOf(fileName)) && transcript.trim() ? transcript.trim() : null;
}
