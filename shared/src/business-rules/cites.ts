/* Luật đoạn trích (docs 06, mục Đoạn trích, Trình Preview): ghi vị trí bằng lời, vị trí hợp với loại tệp.
   Ai thêm / sửa / xóa đoạn trích được: canEditTask (canEditCites của bản mẫu, docs 03). */
import type { CitePlace } from '../aux-schema/cites';
import { formatClock, type PreviewKind } from './sources--transcript';

/** Chữ dài nhất của một đoạn trích (số kí tự). */
export const CITE_TEXT_MAX_LENGTH = 5000;

/**
 * Vị trí đoạn trích ghi bằng lời (citeWhere của bản mẫu).
 * @param place  vị trí
 * @returns      vd 'Trang 2', 'Trang 2–3', 'Sheet Phân công, ô B4:D4', '00:14:05 → 00:14:32', 'Vùng khoanh trên ảnh', 'Khung hình 00:00:12'
 */
export function citePlaceText(place: CitePlace): string {
  if ('page' in place) return `Trang ${place.page}${place.pageEnd ? `–${place.pageEnd}` : ''}`;
  if ('sheet' in place) return `Sheet ${place.sheet}, ô ${place.range}`;
  if ('start' in place) return `${place.start} → ${place.end}`;
  if ('at' in place) return `Khung hình ${formatClock(place.at)}`;
  return 'Vùng khoanh trên ảnh';
}

/**
 * Vị trí có đúng dạng của loại tệp không: PDF, Word theo trang · Excel theo vùng ô · ghi âm theo mốc giờ · ảnh theo khung · video theo mốc giờ (tiếng) hoặc khung hình.
 * @param kind   cách xem tệp (previewKindOf); chưa xem trước được: null
 * @param place  vị trí
 * @returns      true nếu hợp; tệp chưa xem trước được: false (không chọn được đoạn trích)
 */
export function citePlaceFits(kind: PreviewKind | null, place: CitePlace): boolean {
  if (kind === 'pdf' || kind === 'word') return 'page' in place;
  if (kind === 'excel') return 'sheet' in place;
  if (kind === 'audio') return 'start' in place;
  if (kind === 'image') return 'box' in place && !('at' in place);
  if (kind === 'video') return 'start' in place || 'at' in place;
  return false;
}

/**
 * Câu hướng dẫn bước 1 (Chọn trên tệp) của chế độ Thêm, theo loại tệp (pickHintOf của bản mẫu).
 * @param kind  cách xem tệp; chưa xem trước được: null
 * @returns     câu hướng dẫn
 */
export function citePickHint(kind: PreviewKind | null): string {
  if (kind === 'pdf' || kind === 'word') return 'Bôi đen câu cần trích trên trang tài liệu.';
  if (kind === 'excel') return 'Nhấn giữ một ô rồi kéo để chọn vùng ô.';
  if (kind === 'audio') return 'Bôi đen lời thoại cần trích.';
  if (kind === 'image') return 'Kéo khung quanh chỗ cần trích trên ảnh.';
  if (kind === 'video') return 'Trích hình: dừng ở khung hình cần trích rồi kéo khung trên video. Trích lời nói: bôi đen lời thoại.';
  return 'Chưa xem trước được loại tệp này, chưa chọn được đoạn trích.';
}
