/* Biểu tượng loại nguồn (SRC_TYPE_ICON của bản mẫu; một bộ dùng chung mọi chỗ hiện loại nguồn): văn bản là trang giấy có dòng chữ, ghi âm là micro, video là máy quay, hình ảnh là khung ảnh. */
import type { ReactElement } from 'react';
import type { SourceType } from '@qlcv/shared';

/** Nét vẽ theo loại. */
const TYPE_PATHS: Record<SourceType, ReactElement> = {
  text: (
    <>
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <path d="M14 2v6h6" />
      <path d="M8 13h8M8 17h6" />
    </>
  ),
  image: (
    <>
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <circle cx="9" cy="9" r="2" />
      <path d="m21 15-5-5L5 21" />
    </>
  ),
  audio: (
    <>
      <rect x="9" y="2" width="6" height="12" rx="3" />
      <path d="M19 10v1a7 7 0 0 1-14 0v-1" />
      <path d="M12 18v4" />
    </>
  ),
  video: (
    <>
      <rect x="2" y="5" width="14" height="14" rx="2" />
      <path d="m16 13 5.2 3.5a.5.5 0 0 0 .8-.4V7.9a.5.5 0 0 0-.8-.4L16 11" />
    </>
  ),
};

/**
 * Biểu tượng loại nguồn.
 * @param type  loại nguồn
 * @param size  cỡ (px)
 * @returns     <svg> trang trí (aria-hidden)
 */
export function SourceTypeIcon({ type, size }: { type: SourceType; size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {TYPE_PATHS[type]}
    </svg>
  );
}
