/* Xem ảnh (.jpg, .jpeg, .png): hiện trực tiếp. */
import { useObjectUrl } from './useObjectUrl';

/**
 * @param blob      nội dung ảnh
 * @param fileName  tên tệp, làm chữ thay thế cho ảnh
 * @returns         thẻ <img>
 */
export function ImageView({ blob, fileName }: { blob: Blob; fileName: string }) {
  const imageUrl = useObjectUrl(blob);
  return imageUrl ? <img src={imageUrl} alt={fileName} /> : null;
}
