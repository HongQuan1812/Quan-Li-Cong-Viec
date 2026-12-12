/* Biểu tượng của thanh phát video ở Trình Preview: tiếng, toàn màn hình. */
import type { ReactNode } from 'react';

/**
 * Khung biểu tượng nét.
 * @param children  các nét vẽ
 * @returns         thẻ <svg> trình đọc màn hình bỏ qua
 */
const icon = (children: ReactNode) => (
  <svg
    width="17"
    height="17"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {children}
  </svg>
);

export const MEDIA_ICONS = {
  soundOn: icon(<path d="M11 5 6 9H3v6h3l5 4zM15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13" />),
  soundOff: icon(<path d="M11 5 6 9H3v6h3l5 4zM16 9.5l5 5M21 9.5l-5 5" />),
  fullscreen: icon(<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />),
};
