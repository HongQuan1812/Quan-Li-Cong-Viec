/* Chọn trên tệp ở chế độ Thêm của Trình Preview (docs 06, bước 1): mỗi trình xem báo chỗ vừa chọn (vị trí + chữ trong vùng chọn).
   PDF, Word, ghi âm: bôi đen chữ (dùng chung useSelectionPick) · Excel: kéo vùng ô · ảnh: kéo khung (trong trình xem của chúng). */
import { useEffect, useRef, type RefObject } from 'react';
import type { CitePlace } from '@qlcv/shared';

/** Chỗ vừa chọn trên tệp. */
export interface CitePick {
  place: CitePlace;
  /** chữ trong vùng chọn; không đọc được chữ: '' */
  text: string;
}

/** Trình xem đang ở chế độ chọn: chỗ đang chọn (để vẽ lại), báo chỗ mới. */
export interface PickProps {
  /** chỗ đang chọn; chưa chọn: null */
  picked: CitePlace | null;
  /**
   * Báo chỗ vừa chọn.
   * @param pick   chỗ chọn; bỏ chọn: null
   * @param error  lí do chọn không được (vd vùng không có chữ)
   */
  onPick: (pick: CitePick | null, error?: string) => void;
}

/** Khối chữ: sang khối khác thì xuống dòng (đoạn văn của Word). */
const BLOCK_SELECTOR = 'p, li, td, th, h1, h2, h3, h4, h5, h6';

/**
 * Chữ trong vùng bôi đen, đọc từng nút chữ (range.toString() làm dính chữ ở chỗ xuống dòng của PDF, giữa các đoạn Word):
 * sang khối khác thì xuống dòng; sang dòng khác hoặc cách xa trên cùng dòng thì thêm dấu cách.
 * @param range  vùng bôi đen
 * @returns      chữ gọn (bỏ khoảng trắng thừa, dòng trống)
 */
export function selectedTextOf(range: Range): string {
  const root = range.commonAncestorContainer;
  const walker = document.createTreeWalker(root.nodeType === Node.TEXT_NODE ? root.parentNode! : root, NodeFilter.SHOW_TEXT);
  let text = '';
  let previous: { block: Element | null; rect: DOMRect } | null = null;
  for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
    if (!range.intersectsNode(node)) continue;
    const piece = node.data.slice(node === range.startContainer ? range.startOffset : 0, node === range.endContainer ? range.endOffset : undefined);
    const element = node.parentElement;
    if (!piece.trim() || !element) continue;

    // Chỗ nối với mẩu trước: khối khác → xuống dòng; dòng khác / cách xa → dấu cách
    const block = element.closest(BLOCK_SELECTOR);
    const rect = element.getBoundingClientRect();
    if (previous) {
      const newLine = Math.abs(rect.top - previous.rect.top) > Math.min(rect.height, previous.rect.height) / 2;
      const gap = rect.left - previous.rect.right > rect.height / 4;
      text += block !== previous.block ? '\n' : newLine || gap ? ' ' : '';
    }
    text += piece;
    previous = { block, rect };
  }
  return text
    .split('\n')
    .map((line) => line.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n');
}

/**
 * Chỗ chọn của PDF, Word: trang đầu, trang cuối (nếu khác) của vùng bôi đen.
 * @param range     vùng bôi đen
 * @param pages     các trang (trang 1 trước)
 * @returns         chỗ chọn; không chạm trang nào, không có chữ: null
 */
export function pagePickOf(range: Range, pages: readonly HTMLElement[]): CitePick | null {
  const text = selectedTextOf(range);
  const touched = pages.flatMap((page, index) => (range.intersectsNode(page) ? [index + 1] : []));
  if (!text || !touched.length) return null;
  const page = touched[0]!;
  const pageEnd = touched.at(-1)!;
  return { place: pageEnd > page ? { page, pageEnd } : { page }, text };
}

/**
 * Bôi đen chữ trong một khung thì báo chỗ chọn: chờ thả chuột (máy tính) hoặc ngừng kéo tay cầm (điện thoại).
 * Bôi đen ngoài khung, bỏ bôi đen (bấm chỗ khác): giữ chỗ đã chọn.
 * @param boxRef     khung chứa chữ
 * @param pickOf     đọc chỗ chọn từ vùng bôi đen; không ở chế độ chọn: undefined
 * @param onPick     báo chỗ chọn
 */
export function useSelectionPick(
  boxRef: RefObject<HTMLElement | null>,
  pickOf: ((range: Range) => CitePick | null) | undefined,
  onPick: PickProps['onPick'] | undefined,
) {
  const pickOfRef = useRef(pickOf);
  const onPickRef = useRef(onPick);
  pickOfRef.current = pickOf;
  onPickRef.current = onPick;
  const enabled = !!pickOf && !!onPick;

  useEffect(() => {
    if (!enabled) return;
    let timer = 0;
    let pressing = false;

    /** Đọc vùng bôi đen hiện tại; nằm trong khung, có chữ thì báo. */
    const report = () => {
      const selection = window.getSelection();
      const box = boxRef.current;
      if (!selection || selection.isCollapsed || !selection.rangeCount || !box) return;
      const range = selection.getRangeAt(0);
      if (!box.contains(range.commonAncestorContainer)) return;
      const pick = pickOfRef.current?.(range);
      if (pick) onPickRef.current?.(pick);
    };

    // Đang nhấn chuột (kéo bôi đen): chờ thả; điện thoại: chờ ngừng kéo tay cầm một lúc
    const schedule = () => {
      window.clearTimeout(timer);
      if (!pressing) timer = window.setTimeout(report, 300);
    };
    const press = (event: PointerEvent) => {
      if (event.pointerType === 'mouse') pressing = true;
    };
    const release = () => {
      if (!pressing) return;
      pressing = false;
      schedule();
    };
    document.addEventListener('selectionchange', schedule);
    document.addEventListener('pointerdown', press, true);
    document.addEventListener('pointerup', release, true);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('selectionchange', schedule);
      document.removeEventListener('pointerdown', press, true);
      document.removeEventListener('pointerup', release, true);
    };
  }, [enabled, boxRef]);
}
