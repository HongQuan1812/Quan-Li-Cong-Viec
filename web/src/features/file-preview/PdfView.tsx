/* Xem PDF: dựng từng trang bằng pdf.js (tải khi cần), tối đa MAX_PAGES trang đầu.
   Mỗi trang có lớp chữ (TextLayer của pdf.js: chữ trong suốt nằm đúng chỗ) để tô đoạn trích theo chữ và bôi đen để trích (chế độ Thêm). */
import { useEffect, useRef, useState } from 'react';
import { drawTextHits, type CiteHits } from './citeHits';
import { pagePickOf, useSelectionPick, type PickProps } from './citePick';
import { PreviewMessage } from './PreviewMessage';
import styles from './FilePreview.module.css';

/** Số trang tối đa dựng ra. */
const MAX_PAGES = 30;
/** Bề ngang tối đa của một trang (px trên màn hình). */
const MAX_PAGE_WIDTH = 900;

/**
 * @param blob       nội dung PDF
 * @param onMeta     báo thông tin phụ cho thanh trên, vd "12 trang"
 * @param citeHits   đoạn trích tô trên trang (Trình Preview); không có: không tô
 * @param pick       chế độ Thêm: bôi đen để chọn (trang đầu, trang cuối); không có: không chọn
 * @returns          các trang PDF xếp dọc; đang mở thì có chữ chờ; hỏng thì có câu báo
 */
export function PdfView({ blob, onMeta, citeHits, pick }: { blob: Blob; onMeta: (metaText: string) => void; citeHits?: CiteHits; pick?: PickProps }) {
  const pagesRef = useRef<HTMLDivElement>(null);
  const hitLayerRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [shownNote, setShownNote] = useState('');
  const [renderedPages, setRenderedPages] = useState(0);
  useSelectionPick(pagesRef, pick && ((range) => pagePickOf(range, [...(pagesRef.current?.children ?? [])] as HTMLElement[])), pick?.onPick);

  useEffect(() => {
    let cancelled = false;
    const pagesBox = pagesRef.current;

    /** Mở PDF rồi dựng lần lượt từng trang (hình + lớp chữ); dừng ngay khi đóng. */
    async function render() {
      try {
        const pdfjs = await import('pdfjs-dist');
        pdfjs.GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
        const pdfDocument = await pdfjs.getDocument({ data: new Uint8Array(await blob.arrayBuffer()) }).promise;
        if (cancelled || !pagesBox) return;
        setStatus('ready');
        onMeta(`${pdfDocument.numPages} trang`);

        const pageWidth = Math.min(pagesBox.clientWidth || MAX_PAGE_WIDTH, MAX_PAGE_WIDTH);
        const pixelRatio = window.devicePixelRatio || 1;
        const lastPage = Math.min(pdfDocument.numPages, MAX_PAGES);
        for (let pageNumber = 1; pageNumber <= lastPage; pageNumber++) {
          const page = await pdfDocument.getPage(pageNumber);
          const scale = pageWidth / page.getViewport({ scale: 1 }).width;
          const viewport = page.getViewport({ scale });

          // Trang: hình (canvas nét theo màn hình) và lớp chữ cùng cỡ
          const pageBox = document.createElement('div');
          pageBox.className = styles.pdfPage!;
          pageBox.style.width = `${viewport.width}px`;
          pageBox.style.height = `${viewport.height}px`;
          pageBox.style.setProperty('--total-scale-factor', String(scale));
          pageBox.setAttribute('aria-label', `Trang ${pageNumber}`);
          const canvas = document.createElement('canvas');
          canvas.width = viewport.width * pixelRatio;
          canvas.height = viewport.height * pixelRatio;
          const textBox = document.createElement('div');
          textBox.className = styles.textLayer!;
          pageBox.append(canvas, textBox);
          pagesBox.appendChild(pageBox);
          await page.render({ canvas, viewport: page.getViewport({ scale: scale * pixelRatio }) }).promise;
          await new pdfjs.TextLayer({ textContentSource: page.streamTextContent(), container: textBox, viewport }).render();
          if (cancelled) return;
          setRenderedPages(pageNumber);
        }
        if (pdfDocument.numPages > lastPage) setShownNote(`Đang hiển thị ${lastPage} trang đầu trong ${pdfDocument.numPages} trang.`);
      } catch {
        if (!cancelled) setStatus('error');
      }
    }
    void render();

    return () => {
      cancelled = true;
      pagesBox?.replaceChildren();
    };
  }, [blob, onMeta]);

  // Tô đoạn trích: khi dựng thêm trang, đổi đoạn trích; đổi cỡ khung thì vẽ lại
  useEffect(() => {
    const pagesBox = pagesRef.current;
    const layer = hitLayerRef.current;
    if (!citeHits || !pagesBox || !layer) return;
    const draw = () => drawTextHits(layer, [...pagesBox.children] as HTMLElement[], citeHits, { hit: styles.hit!, current: styles.hitCurrent!, shape: styles.hitShape!, shapeFill: styles.hitShapeFill!, shapeEdge: styles.hitShapeEdge! });
    draw();
    const resizeObserver = new ResizeObserver(draw);
    resizeObserver.observe(pagesBox);
    return () => resizeObserver.disconnect();
  }, [citeHits, renderedPages]);

  return (
    <>
      {status === 'loading' && <PreviewMessage>Đang mở tệp PDF…</PreviewMessage>}
      {status === 'error' && (
        <PreviewMessage title="Không mở được tệp PDF này">
          Tệp có thể bị hỏng hoặc có mật khẩu. Hãy kiểm tra lại tệp trên máy rồi tải lên lại.
        </PreviewMessage>
      )}
      <div className={styles.hitFrame}>
        <div ref={pagesRef} className={styles.pdfPages} />
        <div ref={hitLayerRef} className={styles.hitLayer} />
      </div>
      {shownNote && <PreviewMessage>{shownNote}</PreviewMessage>}
    </>
  );
}
