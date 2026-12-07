/* Dòng thu lại trước khi đổi (leaveEl của bản mẫu): vd việc vừa tích ở danh sách, hết 10 giây thì dòng thu lại rồi mới gửi, xong thì hiện ở nhóm mới.
   Thao tác gọi leaveRow(key) rồi chờ ROW_LEAVE_MS mới gửi, gửi xong gọi stayRow(key); dòng dùng useRowLeave(key, ref). */
import { useLayoutEffect, type RefObject } from 'react';
import { createKeyStore } from './keyStore';

/** Thời gian thu dòng (ms), khớp chuyển động của lớp thu dòng. */
export const ROW_LEAVE_MS = 380;

/** Các khóa đang thu dòng. */
const leaving = createKeyStore();

/** Thu dòng của khóa. */
export const leaveRow = (key: string) => leaving.add([key]);

/** Thôi thu dòng của khóa (đã gửi xong, hoặc lỗi thì dòng hiện lại). */
export const stayRow = (key: string) => leaving.remove([key]);

/**
 * Dòng của khóa đang thu lại không; đang thu thì thêm lớp thu dòng vào khối (giữ chiều cao hiện tại làm điểm đầu để thu mượt).
 * @param key         khóa, vd 'viec:5'
 * @param rowRef      khối dòng
 * @param leaveClass  lớp CSS thu dòng (max-height 0, mờ dần)
 * @returns           true khi đang thu
 */
export function useRowLeave(key: string, rowRef: RefObject<HTMLElement | null>, leaveClass: string | undefined): boolean {
  const isLeaving = leaving.useHas(key);

  // Đặt chiều cao hiện tại rồi mới thêm lớp, để max-height chạy từ chiều cao thật về 0
  useLayoutEffect(() => {
    const row = rowRef.current;
    if (!isLeaving || !row || !leaveClass) return;
    row.style.maxHeight = `${row.offsetHeight}px`;
    void row.offsetHeight;
    row.classList.add(leaveClass);
    return () => {
      row.classList.remove(leaveClass);
      row.style.maxHeight = '';
    };
  }, [isLeaving, rowRef, leaveClass]);
  return isLeaving;
}
