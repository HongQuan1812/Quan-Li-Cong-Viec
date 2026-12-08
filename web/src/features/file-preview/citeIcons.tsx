/* Biểu tượng nét của Trình Preview (PV_SVG của bản mẫu): bảng Đoạn trích, nút Đoạn trích ở thanh trên. */
import type { ReactNode } from 'react';

/**
 * Biểu tượng nét của Trình Preview (PV_SVG của bản mẫu).
 * @param size      cỡ (px)
 * @param children  các nét
 * @returns         <svg>
 */
function Icon({ size = 16, children }: { size?: number; children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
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
}

/** Các biểu tượng dùng trong bảng và nút Đoạn trích. */
export const CITE_ICONS = {
  list: (
    <Icon>
      <path d="M4 6h16M4 12h10M4 18h7" />
    </Icon>
  ),
  close: (
    <Icon>
      <path d="M6 6l12 12M18 6 6 18" />
    </Icon>
  ),
  search: (
    <Icon size={15}>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-3.5-3.5" />
    </Icon>
  ),
  up: (
    <Icon>
      <path d="m6 15 6-6 6 6" />
    </Icon>
  ),
  down: (
    <Icon>
      <path d="m6 9 6 6 6-6" />
    </Icon>
  ),
  edit: (
    <Icon size={14}>
      <path d="M4 20h4L19 9l-4-4L4 16v4z" />
    </Icon>
  ),
  trash: (
    <Icon size={14}>
      <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13" />
    </Icon>
  ),
  filter: (
    <Icon size={15}>
      <path d="M4 5h16l-6 8v5l-4 2v-7z" />
    </Icon>
  ),
  back: (
    <Icon>
      <path d="m15 18-6-6 6-6" />
    </Icon>
  ),
  plus: (
    <Icon>
      <path d="M12 5v14M5 12h14" />
    </Icon>
  ),
  pin: (
    <Icon size={14}>
      <path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12z" />
      <circle cx="12" cy="9" r="2.5" />
    </Icon>
  ),
  quote: (
    <Icon size={28}>
      <path d="M7 7h4v4c0 3-1.5 5-4 6M14 7h4v4c0 3-1.5 5-4 6" />
    </Icon>
  ),
};
