/* Logo Google Calendar (ô lịch số 31, bốn màu của Google) cho khung kênh Google Calendar. */

/**
 * Logo Google Calendar.
 * @param size  cỡ, mặc định 24px
 * @returns     thẻ <svg> trình đọc màn hình bỏ qua (tên kênh đã có ở tiêu đề khung)
 */
export function GoogleCalendarLogo({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#fff" d="M18 6H6v12h12z" />
      <path fill="#EA4335" d="M18 24l6-6h-6z" />
      <path fill="#FBBC04" d="M24 6h-6v12h6z" />
      <path fill="#34A853" d="M18 18H6v6h12z" />
      <path fill="#188038" d="M0 18v4a2 2 0 0 0 2 2h4v-6z" />
      <path fill="#1967D2" d="M24 6V2a2 2 0 0 0-2-2h-4v6z" />
      <path fill="#4285F4" d="M18 0H2a2 2 0 0 0-2 2v16h6V6h12z" />
      <text x="12" y="15.6" textAnchor="middle" fontSize="8.4" fontWeight="700" fill="#4285F4" fontFamily="Arial, sans-serif">
        31
      </text>
    </svg>
  );
}
