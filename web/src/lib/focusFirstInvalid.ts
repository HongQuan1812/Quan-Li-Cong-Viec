/* Bấm gửi form mà còn ô lỗi: cuộn tới ô lỗi đầu tiên (theo thứ tự trên form; nằm trong nhóm thu gọn thì mở nhóm) và đưa con trỏ vào đó,
   như focusFirstError của Cổng xử lí đơn. Form dùng chung (components/Form.tsx) tự gọi. */

/** Ô lỗi: ô nhập có aria-invalid, hoặc khung Field đang báo lỗi (data-invalid, cho ô không tự gắn aria-invalid). */
const INVALID_SELECTOR = '[aria-invalid="true"], [data-invalid]';
/** Chỗ đặt con trỏ được bên trong một khung lỗi. */
const FOCUSABLE_SELECTOR = '[aria-invalid="true"], input:not([type=hidden]):not([disabled]), textarea:not([disabled]), select:not([disabled]), [contenteditable="true"], [tabindex="0"], button:not([disabled])';

/**
 * Cuộn tới ô lỗi đầu tiên trong form, đặt con trỏ vào ô đó (khung lỗi: ô đầu tiên trong khung).
 * @param form  form vừa gửi (đã đóng, không còn ô lỗi thì thôi)
 * @returns     true nếu có ô lỗi
 */
export function focusFirstInvalid(form: HTMLElement): boolean {
  const firstInvalid = form.querySelector<HTMLElement>(INVALID_SELECTOR);
  if (!firstInvalid) return false;

  // Ô lỗi nằm trong nhóm ô đang thu gọn: mở nhóm, chờ vẽ lại rồi tìm lại
  const openGroup = firstInvalid.closest('[data-collapsed]')?.querySelector<HTMLElement>('[data-open-group]');
  if (openGroup) {
    openGroup.click();
    requestAnimationFrame(() => focusFirstInvalid(form));
    return true;
  }

  firstInvalid.scrollIntoView({ block: 'center', behavior: 'smooth' });
  const target = firstInvalid.matches(FOCUSABLE_SELECTOR) ? firstInvalid : firstInvalid.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
  target?.focus({ preventScroll: true });
  return true;
}
