/* Xem Word (.docx): dựng trang bằng docx-preview (tải khi cần). File .doc cũ không xem được.
   Bản xem là gần đúng: font thay thế nếu máy không có, ngắt trang chỉ theo ngắt trang đặt sẵn trong file.
   Khung hẹp hơn trang (điện thoại): thu nhỏ trang cho vừa bề ngang, như PDF. Đoạn trích tô theo chữ trên trang, bôi đen để trích (Trình Preview). */
import { useEffect, useRef, useState } from 'react';
import { drawTextHits, type CiteHits } from './citeHits';
import { pagePickOf, useSelectionPick, type PickProps } from './citePick';
import { PreviewMessage } from './PreviewMessage';
import styles from './FilePreview.module.css';

/**
 * @param blob      nội dung tệp .docx
 * @param citeHits  đoạn trích tô trên trang (Trình Preview); không có: không tô
 * @param pick      chế độ Thêm: bôi đen để chọn (trang đầu, trang cuối); không có: không chọn
 * @returns         các trang Word; đang mở thì có chữ chờ; hỏng thì có câu báo
 */
export function WordView({ blob, citeHits, pick }: { blob: Blob; citeHits?: CiteHits; pick?: PickProps }) {
  const pagesRef = useRef<HTMLDivElement>(null);
  const hitLayerRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  useSelectionPick(pagesRef, pick && ((range) => pagePickOf(range, [...(pagesRef.current?.querySelectorAll<HTMLElement>('section.docx') ?? [])])), pick?.onPick);

  useEffect(() => {
    let cancelled = false;
    const pagesBox = pagesRef.current;
    let resizeObserver: ResizeObserver | null = null;

    /** Thu nhỏ các trang cho vừa bề ngang khung (không phóng to quá cỡ thật). */
    function fitWidth() {
      const wrapper = pagesBox?.querySelector<HTMLElement>('.docx-wrapper');
      const page = wrapper?.querySelector<HTMLElement>('section.docx');
      if (!pagesBox || !wrapper || !page) return;
      wrapper.style.zoom = '1';
      wrapper.style.zoom = String(Math.min(1, pagesBox.clientWidth / page.offsetWidth));
    }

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
        resizeObserver = new ResizeObserver(fitWidth);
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
