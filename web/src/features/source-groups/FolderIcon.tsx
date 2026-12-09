/* Biểu tượng tổ hợp nguồn: thư mục (icon('folder') của bản mẫu). */

/**
 * Biểu tượng thư mục.
 * @param size  cạnh (px)
 * @returns     <svg>
 */
export function FolderIcon({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    </svg>
  );
}
