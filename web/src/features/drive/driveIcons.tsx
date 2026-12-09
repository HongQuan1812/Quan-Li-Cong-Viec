/* Biểu tượng của Google Drive (theo bản mẫu, js/features/files/google-drive.js, js/components/icons.js): logo Drive màu của Google
   (nhãn tệp, nút Chọn tệp, trang Tôi), phích cắm rút ra (Ngắt kết nối). */
import { Icon } from '../../app/pageIcons';

/**
 * Logo Google Drive.
 * @param size  chiều rộng, mặc định 15px (cao theo tỉ lệ)
 * @returns     <svg> trình đọc màn hình bỏ qua
 */
export function GoogleDriveIcon({ size = 15 }: { size?: number }) {
  return (
    <svg width={size} height={Math.round((size * 78) / 87.3)} viewBox="0 0 87.3 78" aria-hidden="true" style={{ flex: 'none' }}>
      <path d="m6.6 66.85 3.85 6.65c.8 1.4 1.95 2.5 3.3 3.3l13.75-23.8h-27.5c0 1.55.4 3.1 1.2 4.5z" fill="#0066da" />
      <path d="m43.65 25-13.75-23.8c-1.35.8-2.5 1.9-3.3 3.3l-25.4 44a9.06 9.06 0 0 0-1.2 4.5h27.5z" fill="#00ac47" />
      <path d="m73.55 76.8c1.35-.8 2.5-1.9 3.3-3.3l1.6-2.75 7.65-13.25c.8-1.4 1.2-2.95 1.2-4.5h-27.502l5.852 11.5z" fill="#ea4335" />
      <path d="m43.65 25 13.75-23.8c-1.35-.8-2.9-1.2-4.5-1.2h-18.5c-1.6 0-3.15.45-4.5 1.2z" fill="#00832d" />
      <path d="m59.8 53h-32.3l-13.75 23.8c1.35.8 2.9 1.2 4.5 1.2h50.8c1.6 0 3.15-.45 4.5-1.2z" fill="#2684fc" />
      <path d="m73.4 26.5-12.7-22c-.8-1.4-1.95-2.5-3.3-3.3l-13.75 23.8 16.15 28h27.45c0-1.55-.4-3.1-1.2-4.5z" fill="#ffba00" />
    </svg>
  );
}

/**
 * Biểu tượng phích cắm rút ra (Ngắt kết nối).
 * @param size  cỡ, mặc định 16px
 * @returns     <svg>
 */
export function UnplugIcon({ size = 16 }: { size?: number }) {
  return (
    <Icon size={size} strokeWidth={2}>
      <path d="m19 5 3-3" />
      <path d="m2 22 3-3" />
      <path d="M6.3 20.3a2.4 2.4 0 0 0 3.4 0L12 18l-6-6-2.3 2.3a2.4 2.4 0 0 0 0 3.4Z" />
      <path d="M7.5 13.5 10 11" />
      <path d="M10.5 16.5 13 14" />
      <path d="m12 6 6 6 2.3-2.3a2.4 2.4 0 0 0 0-3.4l-2.6-2.6a2.4 2.4 0 0 0-3.4 0Z" />
    </Icon>
  );
}
