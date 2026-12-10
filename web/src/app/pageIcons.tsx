/* Biểu tượng nét (SVG) của các trang, dùng chung cho menu và trang Cấu hình. */
import type { ReactNode } from 'react';
import type { Page } from './paths';

/**
 * Khung SVG chung cho các biểu tượng nét.
 * @param children  các nét vẽ (path, circle…)
 * @param size      cỡ, mặc định 20px
 * @returns         thẻ <svg> trình đọc màn hình bỏ qua
 */
export function Icon({ children, size = 20, strokeWidth = 1.8 }: { children: ReactNode; size?: number; strokeWidth?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  );
}

/** Nét vẽ biểu tượng nhóm (sơ đồ cây), dùng cho trang Nhóm của tôi và nhãn nhóm nhỏ (vd nhóm đang dùng một giá trị ở trang Tôi). */
const TEAM_ICON_PATHS = (
  <>
    <rect x="9" y="3" width="6" height="5" rx="1" />
    <rect x="3" y="16" width="6" height="5" rx="1" />
    <rect x="15" y="16" width="6" height="5" rx="1" />
    <path d="M12 8v4M6 16v-4h12v4" />
  </>
);

/**
 * Biểu tượng nhóm.
 * @param size         cỡ (px)
 * @param strokeWidth  độ dày nét
 * @returns            thẻ <svg>
 */
export const TeamIcon = ({ size, strokeWidth }: { size?: number; strokeWidth?: number }) => (
  <Icon size={size} strokeWidth={strokeWidth}>
    {TEAM_ICON_PATHS}
  </Icon>
);

/** Biểu tượng của từng trang: menu trượt, dải icon, thẻ trong trang Cấu hình (theo bản mẫu). */
export const PAGE_ICON: Record<Page, ReactNode> = {
  // Tin của tôi: tờ báo
  myNews: (
    <Icon>
      <path d="M4 5a1 1 0 0 1 1-1h11a1 1 0 0 1 1 1v14a2 2 0 0 0 2 2H6a2 2 0 0 1-2-2z" />
      <path d="M17 9h2a1 1 0 0 1 1 1v9a2 2 0 0 1-2 2" />
      <path d="M8 8h5M8 12h5M8 16h3" />
    </Icon>
  ),
  // Việc của tôi: bảng kẹp giấy có dấu ✓
  myTasks: (
    <Icon>
      <rect x="8" y="2" width="8" height="4" rx="1" />
      <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
      <path d="m9 14 2 2 4-4" />
    </Icon>
  ),
  // Nhóm của tôi: sơ đồ tổ chức
  myTeams: <TeamIcon />,
  // Nguồn của tôi: quyển sách mở
  mySources: (
    <Icon>
      <path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z" />
      <path d="M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z" />
    </Icon>
  ),
  // Tôi: hình người
  me: (
    <Icon>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21a8 8 0 0 1 16 0" />
    </Icon>
  ),
  // Cấu hình: bánh răng
  settings: (
    <Icon>
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
    </Icon>
  ),
  // Quản lí tài khoản: hai người
  accounts: (
    <Icon>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M2.5 20c0-3.6 3-5.5 6.5-5.5s6.5 1.9 6.5 5.5" />
      <path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.8c2.2.6 3.5 2.4 3.5 5.2" />
    </Icon>
  ),
  // Sao lưu: đồng hồ có mũi tên quay ngược
  backups: (
    <Icon>
      <path d="M3.5 12a8.5 8.5 0 1 0 2.5-6" />
      <path d="M3.5 4v4h4" />
      <path d="M12 8v4l3 2" />
    </Icon>
  ),
  // Giao diện: hình tròn nửa sáng nửa tối
  appearance: (
    <Icon>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 3.5a8.5 8.5 0 0 1 0 17z" fill="currentColor" />
    </Icon>
  ),
  // Thông báo: cái chuông
  notify: (
    <Icon>
      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
      <path d="M10.3 21a1.9 1.9 0 0 0 3.4 0" />
    </Icon>
  ),
};

