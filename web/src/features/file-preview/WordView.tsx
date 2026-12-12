/* Xem Word (.docx): dựng trang bằng docx-preview (tải khi cần). File .doc cũ không xem được.
   Bản xem là gần đúng: font thay thế nếu máy không có, ngắt trang chỉ theo ngắt trang đặt sẵn trong file.
   Khung hẹp hơn trang (điện thoại): thu nhỏ trang cho vừa bề ngang, như PDF; nhân thêm cỡ xem (nút − 100% +). Đoạn trích tô theo chữ trên trang, bôi đen để trích (Trình Preview). */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { drawTextHits, type CiteHits } from './citeHits';
import { pagePickOf, useSelectionPick, type PickProps } from './citePick';
import { PreviewMessage } from './PreviewMessage';
import styles from './FilePreview.module.css';

/**
 * Thu nhỏ các trang cho vừa bề ngang khung (không phóng to quá cỡ thật), rồi nhân với cỡ xem.
 * @param pagesBox  khung chứa các trang
 * @param zoom      cỡ xem (1 = vừa khung; mặc định)
 */
function fitPages(pagesBox: HTMLElement | null, zoom: number) {
  const wrapper = pagesBox?.querySelector<HTMLElement>('.docx-wrapper');
  const page = wrapper?.querySelector<HTMLElement>('section.docx');
  if (!pagesBox || !wrapper || !page) return;
  wrapper.style.zoom = '1';
  wrapper.style.zoom = String(Math.min(1, pagesBox.clientWidth / page.offsetWidth) * zoom);
}

/**
 * @param blob      nội dung tệp .docx
 * @param zoom      cỡ xem (1 = vừa khung; mặc định)
 * @param citeHits  đoạn trích tô trên trang (Trình Preview); không có: không tô
 * @param pick      chế độ Thêm: bôi đen để chọn (trang đầu, trang cuối); không có: không chọn
 * @returns         các trang Word; đang mở thì có chữ chờ; hỏng thì có câu báo
 */
export function WordView({ blob, zoom = 1, citeHits, pick }: { blob: Blob; zoom?: number; citeHits?: CiteHits; pick?: PickProps }) {
  const pagesRef = useRef<HTMLDivElement>(null);
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const hitLayerRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  useSelectionPick(pagesRef, pick && ((range) => pagePickOf(range, [...(pagesRef.current?.querySelectorAll<HTMLElement>('section.docx') ?? [])])), pick?.onPick);

  useEffect(() => {
    let cancelled = false;
    const pagesBox = pagesRef.current;
    let resizeObserver: ResizeObserver | null = null;

    /** Dựng các trang vào khung; hỏng thì báo lỗi. */
    async function render() {
      try {
        const { renderAsync } = await import('docx-preview');
        if (cancelled || !pagesBox) return;
        await renderAsync(await blob.arrayBuffer(), pagesBox, undefined, {
          inWrapper: true,
          breakPages: true,
          renderHeaders: true,
          renderFooters: true,
          useBase64URL: true,
        });
        if (cancelled) return;
        setStatus('ready');
        resizeObserver = new ResizeObserver(() => fitPages(pagesBox, zoomRef.current));
        resizeObserver.observe(pagesBox);
      } catch {
        if (!cancelled) setStatus('error');
      }
    }
    void render();

    return () => {
      cancelled = true;
      resizeObserver?.disconnect();
      pagesBox?.replaceChildren();
    };
  }, [blob]);

  // Đổi cỡ xem: đổi cỡ trang ngay, trước khi khung cuộn về chỗ đang xem
  useLayoutEffect(() => fitPages(pagesRef.current, zoom), [zoom]);

  // Tô đoạn trích (trang: các section.docx); đổi cỡ khung (thu nhỏ trang) thì vẽ lại
  useEffect(() => {
    const pagesBox = pagesRef.current;
    const layer = hitLayerRef.current;
    if (!citeHits || status !== 'ready' || !pagesBox || !layer) return;
    const draw = () => drawTextHits(layer, [...pagesBox.querySelectorAll<HTMLElement>('section.docx')], citeHits, { hit: styles.hit!, current: styles.hitCurrent!, shape: styles.hitShape!, shapeFill: styles.hitShapeFill!, shapeEdge: styles.hitShapeEdge! });
    draw();
    const resizeObserver = new ResizeObserver(draw);
    resizeObserver.observe(pagesBox);
    return () => resizeObserver.disconnect();
  }, [citeHits, status]);

  return (
    <>
      {status === 'loading' && <PreviewMessage>Đang mở file Word…</PreviewMessage>}
      {status === 'error' && (
        <PreviewMessage title="Không xem trước được file này">Tải file về máy để mở bằng Word.</PreviewMessage>
      )}
      <div className={styles.hitFrame} hidden={status !== 'ready'}>
        <div ref={pagesRef} className={styles.word} />
        <div ref={hitLayerRef} className={styles.hitLayer} />
      </div>
    </>
  );
}
