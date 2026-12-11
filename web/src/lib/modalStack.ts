/* Chồng hộp thoại đang mở (như bản mẫu): hộp mở sau cùng ở giữa; các hộp mở trước lùi sang trái, nhỏ lại, tối đi, không bấm được.
   Trình Preview (FilePreview) cũng vào chồng này: mở sau thì nằm trên, z-index theo layer (hộp thoại 60 + 2·layer, Trình Preview 61 + 2·layer).
   Mỗi hộp thoại đăng kí khi mở, bỏ khi đóng; độ sâu = số hộp mở sau nó. Đổi trang thì trang cũ (và hộp của nó) bị gỡ nên chồng tự trống. */
import { useEffect, useSyncExternalStore } from 'react';

/** Mã các hộp đang mở, mở trước ở đầu. */
let openModalIds: readonly string[] = [];
const listeners = new Set<() => void>();

/**
 * Đổi chồng rồi báo cho các hộp đang nghe.
 * @param nextIds  chồng mới
 */
function setOpenModalIds(nextIds: readonly string[]): void {
  openModalIds = nextIds;
  listeners.forEach((listener) => listener());
}

/**
 * Nghe thay đổi của chồng.
 * @param listener  gọi mỗi khi chồng đổi
 * @returns         hàm ngừng nghe
 */
function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** @returns true = đang có hộp thoại (hoặc Trình Preview) mở */
export const hasOpenModal = () => openModalIds.length > 0;

/**
 * Vị trí của một hộp thoại trong chồng.
 * @param modalId  mã riêng của hộp (useId)
 * @param open     hộp đang mở
 * @returns        layer: thứ tự từ dưới lên (0 = hộp mở đầu tiên) · depth: số hộp đang đè lên nó (0 = hộp trên cùng)
 */
export function useModalStackPosition(modalId: string, open: boolean): { layer: number; depth: number } {
  // Mở: thêm vào đỉnh chồng; đóng: bỏ ra
  useEffect(() => {
    if (!open) return;
    setOpenModalIds([...openModalIds, modalId]);
    return () => setOpenModalIds(openModalIds.filter((id) => id !== modalId));
  }, [modalId, open]);

  const ids = useSyncExternalStore(subscribe, () => openModalIds);
  const layer = Math.max(0, ids.indexOf(modalId));
  return { layer, depth: ids.includes(modalId) ? ids.length - 1 - layer : 0 };
}
