/* Xem PDF: dựng từng trang bằng pdf.js (tải khi cần), tối đa MAX_PAGES trang đầu.
   Mỗi trang có lớp chữ (TextLayer của pdf.js: chữ trong suốt nằm đúng chỗ) để tô đoạn trích theo chữ và bôi đen để trích (chế độ Thêm).
   Cỡ xem (nút − 100% +): trang, lớp chữ đổi cỡ ngay theo biến CSS --zoom của khung; hình vẽ lại cho nét sau khi thôi bấm. */
import { useEffect, useRef, useState } from 'react';
import type { PDFPageProxy, RenderTask } from 'pdfjs-dist';
import { drawTextHits, type CiteHits } from './citeHits';
import { pagePickOf, useSelectionPick, type PickProps } from './citePick';
import { PreviewMessage } from './PreviewMessage';
import styles from './FilePreview.module.css';

/** Số trang tối đa dựng ra. */
const MAX_PAGES = 30;
/** Bề ngang tối đa của một trang (px trên màn hình). */
const MAX_PAGE_WIDTH = 900;
/** Số điểm ảnh tối đa của hình một trang (phóng to nhiều thì không vẽ nét hơn nữa, đỡ tốn bộ nhớ). */
const MAX_CANVAS_PIXELS = 16_000_000;
/** Thôi bấm đổi cỡ bao lâu thì vẽ lại hình (ms). */
const REDRAW_DELAY = 150;

/** Một trang đã dựng: trang của pdf.js, hình, cỡ lúc vừa khung, lần vẽ đang chạy. */
interface ShownPage {
  page: PDFPageProxy;
  canvas: HTMLCanvasElement;
  scale: number;
  task: RenderTask | null;
}

/**
 * Vẽ hình một trang theo cỡ xem, nét theo màn hình; đang vẽ dở lần trước thì hủy lần đó.
 * @param shown  trang đã dựng
 * @param zoom   cỡ xem
 * @returns      xong (kể cả bị hủy giữa chừng)
 */
async function drawPage(shown: ShownPage, zoom: number): Promise<void> {
  shown.task?.cancel();
  const base = shown.page.getViewport({ scale: 1 });
  const wanted = shown.scale * zoom * (window.devicePixelRatio || 1);
  const viewport = shown.page.getViewport({ scale: Math.min(wanted, Math.sqrt(MAX_CANVAS_PIXELS / (base.width * base.height))) });
  const canvas = document.createElement('canvas');
  canvas.width = viewport.width;
  canvas.height = viewport.height;
  const task = shown.page.render({ canvas, viewport });
  shown.task = task;
  try {
    await task.promise;
  } catch (error) {
    if ((error as Error)?.name === 'RenderingCancelledException') return;
    throw error;
  }
  // Vẽ xong mới thay hình cũ, không chớp trắng
  shown.canvas.replaceWith(canvas);
  shown.canvas = canvas;
  shown.task = null;
}

/**
 * @param blob       nội dung PDF
 * @param zoom       cỡ xem (1 = vừa khung; mặc định)
 * @param onMeta     báo thông tin phụ cho thanh trên, vd "12 trang"
 * @param citeHits   đoạn trích tô trên trang (Trình Preview); không có: không tô
 * @param pick       chế độ Thêm: bôi đen để chọn (trang đầu, trang cuối); không có: không chọn
 * @returns          các trang PDF xếp dọc; đang mở thì có chữ chờ; hỏng thì có câu báo
 */
export function PdfView({ blob, zoom = 1, onMeta, citeHits, pick }: { blob: Blob; zoom?: number; onMeta: (metaText: string) => void; citeHits?: CiteHits; pick?: PickProps }) {
  const pagesRef = useRef<HTMLDivElement>(null);
  const shownPagesRef = useRef<ShownPage[]>([]);
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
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
        const lastPage = Math.min(pdfDocument.numPages, MAX_PAGES);
        for (let pageNumber = 1; pageNumber <= lastPage; pageNumber++) {
          const page = await pdfDocument.getPage(pageNumber);
          const scale = pageWidth / page.getViewport({ scale: 1 }).width;
          const viewport = page.getViewport({ scale });

          // Trang: hình (canvas nét theo màn hình) và lớp chữ cùng cỡ; cỡ nhân với --zoom của khung
          const pageBox = document.createElement('div');
          pageBox.className = styles.pdfPage!;
          pageBox.style.width = `calc(${viewport.width}px * var(--zoom, 1))`;
          pageBox.style.height = `calc(${viewport.height}px * var(--zoom, 1))`;
          pageBox.style.setProperty('--total-scale-factor', `calc(${scale} * var(--zoom, 1))`);
          pageBox.setAttribute('aria-label', `Trang ${pageNumber}`);
          const shown: ShownPage = { page, canvas: document.createElement('canvas'), scale, task: null };
          const textBox = document.createElement('div');
          textBox.className = styles.textLayer!;
          pageBox.append(shown.canvas, textBox);
          pagesBox.appendChild(pageBox);
          shownPagesRef.current.push(shown);
          await drawPage(shown, zoomRef.current);
          if (cancelled) return;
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
      shownPagesRef.current.forEach((shown) => shown.task?.cancel());
      shownPagesRef.current = [];
      pagesBox?.replaceChildren();
    };
  }, [blob, onMeta]);

  // Đổi cỡ xem: thôi bấm một lúc thì vẽ lại hình các trang đã dựng cho nét (trang và chữ đã đổi cỡ ngay theo --zoom)
  useEffect(() => {
    const timer = window.setTimeout(() => {
      shownPagesRef.current.forEach((shown) => void drawPage(shown, zoom).catch(() => undefined));
    }, REDRAW_DELAY);
    return () => window.clearTimeout(timer);
  }, [zoom]);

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
