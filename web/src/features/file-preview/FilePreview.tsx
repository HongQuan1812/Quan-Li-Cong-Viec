/* Trình xem tệp toàn màn hình (FilePreview của Cổng xử lí đơn, openFilePreview của bản mẫu): PDF, Word, Excel, ảnh, ghi âm, video.
   Thanh trên: tên tệp, cỡ (PDF: số trang), ngay cạnh tên là nút − 100% + (PDF, Word, ảnh, Excel; đổi cỡ thì giữ chỗ đang xem ở giữa), Sửa / Xóa transcript (ghi âm, video có transcript, người sửa được nguồn), Tải về
   (ghi âm, video có transcript: menu chọn tệp gốc hay transcript .txt), nút ×. Esc hoặc × để đóng.
   Có sẵn nội dung (content: tệp vừa chọn ở form, file Excel vừa xuất) thì xem thẳng; còn lại tải từ máy chủ. Mất tệp: báo (tệp Drive: lí do), không có Tải về.
   Tệp đã sửa sau khi thêm: dải vàng đầu phần xem, nút Đã kiểm tra (EditedFileNote).
   Tệp trên Google Drive: thanh trên ghi "Google Drive <email>", nút Mở trên Drive cạnh Tải về (tệp đã xóa trên Drive: không có).
   Transcript: lưu ngay, không chờ 10 giây (docs 09); xóa xong có dòng báo kèm Hoàn tác (như bản mẫu).
   Tệp của nguồn (cites): thành Trình Preview (docs 06): bảng Đoạn trích bên trái tệp (≤ 720px: tấm dưới), nút Đoạn trích ở thanh trên,
   đoạn trích tô trên tệp theo màu của việc; di chuột lên khung tô hiện việc, bấm thì chọn.
   Nhiều tệp cùng chỗ không kèm đoạn trích (tabs, vd tệp của tin): dải tab tệp như tổ hợp, không có số đoạn trích.
   Nhiều tệp: chuyển tệp bằng tab, mũi tên ‹ › ở giữa hai cạnh tệp (máy tính), vuốt ngang trên tệp (điện thoại, trừ chế độ Thêm); dải tab tự cuộn tới tệp đang mở; tải sẵn theo trang 3 tệp (trang đang xem, trang sau, trang trước) để chuyển sang là hiện ngay.
   Chế độ Thêm: bôi đen / kéo vùng / kéo khung trên tệp (trình xem nhận pick), bảng thành 3 bước. */
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  CITE_MESSAGES,
  DRIVE_MESSAGES,
  FILE_MESSAGES,
  fileContentPath,
  SOURCE_MESSAGES,
  citePickHint,
  citePlaceText,
  fileExtLabel,
  formatFileSize,
  parseTranscript,
  previewKindOf,
  transcriptFileName,
  type SourceFileDrive,
} from '@qlcv/shared';
import { useFileContent, usePrefetchFileContents } from '../../api/files';
import { CloseIcon } from '../../components/CloseIcon';
import { LoadError } from '../../components/LoadError';
import { useToast } from '../../components/Toast';
import { useModalStackPosition } from '../../lib/modalStack';
import { saveToDevice } from '../../lib/saveToDevice';
import { useCloseOnEscape } from '../../lib/useCloseOnEscape';
import { openOnDrive } from '../drive/DriveFileTag';
import { AudioView } from './AudioView';
import { CitePanel } from './CitePanel';
import { EditedFileNote } from './EditedFileNote';
import { CITE_ICONS } from './citeIcons';
import type { CitePickState } from './CiteCompose';
import { hitStyle, type CiteHits } from './citeHits';
import type { PickProps } from './citePick';
import { ExcelView } from './ExcelView';
import { ImageView } from './ImageView';
import { PdfView } from './PdfView';
import { PreviewMessage } from './PreviewMessage';
import { TranscriptEditor } from './TranscriptEditor';
import { useCitePreview, type CiteEntry, type CitePreviewOptions } from './useCitePreview';
import { useSwipeFiles, type FileStep } from './useSwipeFiles';
import { VideoView } from './VideoView';
import { WordView } from './WordView';
import { ZoomButtons } from './ZoomButtons';
import styles from './FilePreview.module.css';

/** Tệp cần xem. */
export interface PreviewFile {
  /** id tệp ở máy chủ; có content thì không cần */
  id?: string;
  name: string;
  size: number;
  /** nội dung có sẵn trong trình duyệt (tệp vừa chọn, file vừa xuất): xem thẳng, không gọi máy chủ */
  content?: Blob;
  /** ghi chú sau cỡ tệp, vd "Xem trước gần đúng, chỉ hiện chữ trong ô" */
  note?: string;
  /** mất tệp trên máy chủ (tệp Drive: không đọc được) */
  missing?: boolean;
  /** tệp trên Google Drive: tài khoản, Mở trên Drive, lí do mất tệp */
  drive?: SourceFileDrive | null;
  /** tệp đã sửa sau khi thêm (tệp đã lưu): lúc thấy khác; dải vàng Tệp đã sửa, nút Đã kiểm tra */
  changedAt?: string | null;
  /** đường dẫn API nội dung khi không phải tệp đã lưu (tệp vừa chọn trên Drive ở form: driveFilePath); mặc định theo id */
  contentPath?: string;
}

/**
 * Tệp vừa chọn trên máy (chưa gửi lên máy chủ) để mở trình xem: xem thẳng trong trình duyệt.
 * @param file  tệp vừa chọn
 * @returns     PreviewFile
 */
export const localFilePreview = (file: File): PreviewFile => ({ name: file.name, size: file.size, content: file });

/** Transcript của ghi âm, video đang xem (tệp gốc của nguồn). */
export interface PreviewTranscript {
  /** chưa có: null */
  text: string | null;
  /** sửa, xóa được (Thêm, sửa nguồn ở nhóm sở hữu) */
  canEdit: boolean;
  /** lưu transcript (thêm / sửa / hoàn tác xóa); lỗi thì ném */
  save: (text: string) => Promise<unknown>;
  /** xóa transcript; lỗi thì ném */
  remove: () => Promise<unknown>;
}

interface FilePreviewProps {
  /** tệp đang xem; đóng: null */
  file: PreviewFile | null;
  /** chỉ tệp gốc ghi âm, video của nguồn */
  transcript?: PreviewTranscript;
  /** tệp của nguồn: mở thành Trình Preview (bảng Đoạn trích); giới hạn nhóm, đoạn chọn sẵn */
  cites?: CitePreviewOptions;
  /** tệp cùng một chỗ, không có đoạn trích (vd các tệp của tin): dải tab tệp để chuyển qua lại */
  tabs?: PreviewTabs;
  onClose: () => void;
}

/** Dải tab tệp không kèm đoạn trích. */
export interface PreviewTabs {
  /** tên dải tab cho trình đọc màn hình, vd "Tệp của tin" */
  label: string;
  files: { id: string; name: string }[];
  /** bấm tab tệp khác */
  onSelect: (fileId: string) => void;
}

/**
 * Trình xem tệp; không có tệp thì không vẽ gì. Vẽ thẳng ra document.body (portal) để phủ toàn màn hình.
 * @param props  xem FilePreviewProps
 * @returns      lớp phủ toàn màn hình, hoặc không gì cả
 */
export function FilePreview({ file, transcript, cites, tabs, onClose }: FilePreviewProps) {
  return file ? createPortal(<OpenFilePreview key={file.id ?? file.name} file={file} transcript={transcript} cites={cites} tabs={tabs} onClose={onClose} />, document.body) : null;
}

/** Số tệp một trang của dải tab khi tải sẵn: đang xem trang nào thì tải sẵn cả trang đó, trang sau, trang trước. */
const FILE_PAGE_SIZE = 3;

/** Vị trí cuộn của dải tab lần trước, theo bộ tệp: chuyển tệp thì trình xem dựng lại, dải tab tiếp từ chỗ cũ thay vì về đầu. */
let lastTabsScroll: { filesKey: string; left: number } | null = null;

/** Chú thích khi di chuột lên khung tô: việc, vị trí, chỗ hiện (theo khung Trình Preview). */
interface HitTip {
  entry: CiteEntry;
  left: number;
  top: number;
}

/**
 * Trình xem đang mở một tệp.
 * @param props  xem FilePreviewProps (tệp đang mở)
 * @returns      lớp phủ có thanh trên và phần xem tệp
 */
function OpenFilePreview({ file, transcript, cites, tabs, onClose }: FilePreviewProps & { file: PreviewFile }) {
  const toast = useToast();
  // Cùng chồng với hộp thoại: mở sau thì nằm trên (vd form Thêm việc mở từ Trình Preview nổi lên trên nó); bị đè thì không bấm được
  const { layer, depth } = useModalStackPosition(useId(), true);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const tabsRef = useRef<HTMLDivElement>(null);
  const [hitTip, setHitTip] = useState<HitTip | null>(null);
  // Cỡ xem (1 = vừa khung), chỗ đang xem trước khi đổi cỡ (tỉ lệ theo bề ngang, bề dọc của phần cuộn)
  const [zoom, setZoom] = useState(1);
  const zoomCenterRef = useRef<{ x: number; y: number } | null>(null);

  // Trình Preview: đoạn trích của tệp (tệp của nguồn; nguồn mới chưa lưu ở form việc: chỉ đoạn trích nháp)
  const withCites = !!cites && (!!file.id || !!cites.draft);
  const citePreview = useCitePreview(file.id ?? '', cites ?? {}, withCites);
  const { hits, currentId, shownEntries } = citePreview;

  // Dải tab tệp: tệp của tổ hợp (kèm số đoạn trích) hoặc tệp cùng chỗ truyền vào (tabs)
  const fileTabs: PreviewTabs =
    citePreview.files.length > 0
      ? { label: 'Tệp của tổ hợp', files: citePreview.files, onSelect: (fileId) => cites?.onOpenFile?.(fileId, null) }
      : (tabs ?? { label: '', files: [], onSelect: () => undefined });
  const citeHits: CiteHits | undefined = useMemo(() => (withCites ? { hits, currentId } : undefined), [withCites, hits, currentId]);
  const [extraMeta, setExtraMeta] = useState('');
  const showExtraMeta = useCallback((metaText: string) => setExtraMeta(metaText), []);
  // Transcript: đang sửa (chữ ban đầu; không sửa: null), vừa xóa (chữ đã xóa, để Hoàn tác)
  const [editingText, setEditingText] = useState<string | null>(null);
  const [removedText, setRemovedText] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Tệp đã bấm Đã kiểm tra trong lần mở này (dải tab của tổ hợp: quay lại tệp đó không hiện dải vàng nữa)
  const [checkedIds, setCheckedIds] = useState<ReadonlySet<string>>(new Set());

  // Nội dung có sẵn, hoặc tải từ máy chủ
  const contentPath = file.contentPath ?? (file.id ? fileContentPath(file.id) : '');
  const contentQuery = useFileContent(contentPath, !file.content && !file.missing && !!contentPath);
  const content = file.content ?? contentQuery.data;

  // Mở: khóa cuộn trang, đưa con trỏ vào nút ×; đóng: trả lại. Esc để đóng
  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      previousFocus?.focus({ preventScroll: true });
    };
  }, []);
  useCloseOnEscape(true, onClose);

  // Chọn một đoạn: cuộn tệp tới khung tô (trang PDF, Word dựng dần nên chờ tới khi có, tối đa 3 giây)
  useEffect(() => {
    if (!currentId) return;
    let tries = 0;
    const timer = window.setInterval(() => {
      const mark = bodyRef.current?.querySelector(`[data-cite-id="${CSS.escape(currentId)}"]`);
      if (mark) mark.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'smooth' });
      if (mark || ++tries > 30) window.clearInterval(timer);
    }, 100);
    return () => window.clearInterval(timer);
  }, [currentId]);

  /**
   * Đoạn trích của khung tô dưới con trỏ.
   * @param target  phần tử dưới con trỏ
   * @returns       đoạn trích; không phải khung tô: undefined
   */
  const entryAt = (target: EventTarget) => {
    const citeId = target instanceof Element ? target.closest<HTMLElement>('[data-cite-id]')?.dataset.citeId : undefined;
    return citeId ? shownEntries.find((entry) => entry.cite.id === citeId) : undefined;
  };

  /**
   * Di chuột trên tệp: lên khung tô thì hiện việc và vị trí.
   * @param event  sự kiện con trỏ
   */
  const showHitTip = (event: ReactPointerEvent<HTMLDivElement>) => {
    const entry = event.pointerType === 'mouse' ? entryAt(event.target) : undefined;
    const box = overlayRef.current?.getBoundingClientRect();
    if (!entry || !box) return setHitTip(null);
    setHitTip({ entry, left: Math.min(event.clientX - box.left + 14, box.width - 312), top: event.clientY - box.top + 18 });
  };
  const kind = previewKindOf(file.name);
  const spoken = kind === 'audio' || kind === 'video';
  const transcriptText = spoken ? (transcript?.text ?? null) : null;
  const canEditTranscript = spoken && !!transcript?.canEdit && !file.missing;

  // Chế độ Thêm: tệp chọn được không (Mất tệp, chưa xem trước được, ghi âm chưa có transcript: không); đang chọn thì trình xem nhận pick
  const pickBlocked = file.missing ? CITE_MESSAGES.fileLost : !kind ? citePickHint(kind) : kind === 'audio' && !transcriptText ? CITE_MESSAGES.noTranscript : null;
  const pickState: CitePickState = { canPick: !pickBlocked, hint: pickBlocked ?? (kind === 'video' && !transcriptText ? CITE_MESSAGES.videoNoTranscript : citePickHint(kind)), addBlocked: file.missing ? CITE_MESSAGES.fileLost : null };
  const viewing = withCites && citePreview.mode === 'view';
  const picking = withCites && citePreview.mode === 'add' && citePreview.panelOpen && !pickBlocked && editingText === null;
  const pick: PickProps | undefined = picking ? { picked: citePreview.picked?.place ?? null, onPick: citePreview.pick } : undefined;

  // Tệp trước / sau trong dải tab (đầu, cuối: không có); vuốt ngang trên tệp để chuyển, trừ chế độ Thêm
  const tabIndex = fileTabs.files.findIndex((tabFile) => tabFile.id === file.id);
  const stepFile = (step: FileStep) => (tabIndex < 0 ? undefined : fileTabs.files[tabIndex + step]);
  const goToFile = (step: FileStep) => {
    const target = stepFile(step);
    if (target) fileTabs.onSelect(target.id);
  };
  const swipe = useSwipeFiles(goToFile, fileTabs.files.length > 1 && !(withCites && citePreview.mode === 'add'));
  // Tải sẵn theo trang của dải tab (mỗi trang FILE_PAGE_SIZE tệp): trang đang xem, trang sau, trang trước;
  // chuyển sang là hiện ngay, không qua "Đang tải tệp…" rồi mới nhảy ra
  const filePage = Math.floor(Math.max(tabIndex, 0) / FILE_PAGE_SIZE);
  usePrefetchFileContents(
    tabIndex < 0
      ? []
      : fileTabs.files
          .slice(Math.max(0, (filePage - 1) * FILE_PAGE_SIZE), (filePage + 2) * FILE_PAGE_SIZE)
          .filter((tabFile) => tabFile.id !== file.id)
          .map((tabFile) => fileContentPath(tabFile.id)),
  );

  // Dải tab: tiếp vị trí cuộn cũ (cùng bộ tệp), rồi trượt cho tab đang mở vào giữa; mở lần đầu thì đặt thẳng, không trượt
  const filesKey = fileTabs.files.map((tabFile) => tabFile.id).join('|');
  useLayoutEffect(() => {
    const strip = tabsRef.current;
    const tab = strip?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!strip || !tab) return;
    const continues = lastTabsScroll?.filesKey === filesKey;
    if (continues) strip.scrollLeft = lastTabsScroll!.left;
    strip.scrollTo({ left: tab.offsetLeft - (strip.clientWidth - tab.offsetWidth) / 2, behavior: continues ? 'smooth' : 'auto' });
    if (!continues) lastTabsScroll = { filesKey, left: strip.scrollLeft };
  }, [filesKey]);
  // Đổi cỡ xem: nhớ chỗ đang ở giữa khung, vẽ xong cỡ mới thì cuộn về đúng chỗ đó
  const changeZoom = (nextZoom: number) => {
    const body = bodyRef.current;
    if (body) zoomCenterRef.current = { x: (body.scrollLeft + body.clientWidth / 2) / body.scrollWidth, y: (body.scrollTop + body.clientHeight / 2) / body.scrollHeight };
    setZoom(nextZoom);
  };
  useLayoutEffect(() => {
    const body = bodyRef.current;
    const center = zoomCenterRef.current;
    if (!body || !center) return;
    body.scrollTo({ left: center.x * body.scrollWidth - body.clientWidth / 2, top: center.y * body.scrollHeight - body.clientHeight / 2 });
    zoomCenterRef.current = null;
  }, [zoom]);
  const zoomable = !file.missing && editingText === null && !!content && (kind === 'pdf' || kind === 'word' || kind === 'image' || kind === 'excel');

  const metaText = [formatFileSize(file.size), file.drive && `Google Drive ${file.drive.email}`, extraMeta, file.note].filter(Boolean).join(' · ');
  const driveUrl = file.drive?.url;

  /**
   * Chạy một thao tác transcript: khóa nút khi đang gửi, lỗi thì báo.
   * @param run  thao tác
   * @returns    true nếu xong
   */
  async function runTranscript(run: () => Promise<unknown>): Promise<boolean> {
    setBusy(true);
    try {
      await run();
      return true;
    } catch (error) {
      toast(error instanceof Error ? error.message : SOURCE_MESSAGES[422], 'error');
      return false;
    } finally {
      setBusy(false);
    }
  }

  /**
   * Lưu transcript ở ô sửa.
   * @param text  chữ trong ô (đã kiểm không trống)
   */
  async function saveTranscript(text: string) {
    if (!(await runTranscript(() => transcript!.save(text)))) return;
    toast(transcriptText ? SOURCE_MESSAGES.transcriptSaved : SOURCE_MESSAGES.transcriptAdded);
    setEditingText(null);
    setRemovedText(null);
  }

  /** Xóa transcript ngay, giữ chữ cũ để Hoàn tác. */
  async function removeTranscript() {
    const before = transcriptText!;
    if (await runTranscript(() => transcript!.remove())) setRemovedText(before);
  }

  /** Hoàn tác xóa transcript: lưu lại chữ cũ. */
  async function undoRemove() {
    if (!(await runTranscript(() => transcript!.save(removedText!)))) return;
    setRemovedText(null);
    toast(SOURCE_MESSAGES.transcriptRestored);
  }

  /** Khung dưới thanh phát khi ghi âm, video chưa có transcript: dòng báo vừa xóa, Chưa có transcript, Dán transcript (người sửa được nguồn). */
  const transcriptAsk = canEditTranscript && (
    <div className={styles.ask}>
      {removedText && (
        <p className={styles.done} role="status">
          {SOURCE_MESSAGES.transcriptRemoved}{' '}
          <button type="button" className={styles.undo} disabled={busy} onClick={() => void undoRemove()}>
            Hoàn tác
          </button>
        </p>
      )}
      <p className={styles.askTitle}>Chưa có transcript</p>
      <p className={styles.askHint}>Chuyển lời nói thành chữ để đọc lại, chọn đoạn trích và để AI trích việc.</p>
      <div className={styles.buttons}>
        <button type="button" className={styles.barButton} onClick={() => setEditingText('')}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="8" y="3" width="8" height="4" rx="1" />
            <path d="M16 5h2a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2" />
          </svg>
          Dán transcript
        </button>
      </div>
    </div>
  );

  /** Phần xem tệp theo trạng thái: mất tệp, đang sửa transcript, đang tải, lỗi, hoặc cách xem theo loại tệp. */
  const renderBody = () => {
    if (file.missing) {
      return (
        <div className={styles.lostWrap}>
          <PreviewMessage title="Mất tệp">{file.drive?.lostReason ? DRIVE_MESSAGES.lost[file.drive.lostReason] : FILE_MESSAGES.missing}</PreviewMessage>
          {withCites && shownEntries.length > 0 && (
            <div className={styles.lostCites}>
              {shownEntries.map(({ cite, group }) => (
                <q key={cite.id} data-cite-id={cite.id} className={`${styles.lostCite} ${cite.id === currentId ? styles.hitCurrent : ''}`} style={hitStyle(group)}>
                  {cite.text}
                </q>
              ))}
            </div>
          )}
        </div>
      );
    }
    if (editingText !== null) {
      return <TranscriptEditor fileName={file.name} initialText={editingText} busy={busy} onCancel={() => setEditingText(null)} onSave={(text) => void saveTranscript(text)} />;
    }
    if (!content) return contentQuery.isError ? <LoadError message={contentQuery.error.message} /> : <PreviewMessage>Đang tải tệp…</PreviewMessage>;
    if (kind === 'image') return <ImageView blob={content} fileName={file.name} citeHits={citeHits} pick={pick} />;
    if (kind === 'pdf') return <PdfView blob={content} zoom={zoom} onMeta={showExtraMeta} citeHits={citeHits} pick={pick} />;
    if (kind === 'word') return <WordView blob={content} zoom={zoom} citeHits={citeHits} pick={pick} />;
    if (kind === 'excel') return <ExcelView blob={content} citeHits={citeHits} pick={pick} />;
    if (kind === 'video') {
      return (
        <VideoView
          blob={content}
          fileName={file.name}
          autoPlay
          citing={citeHits && { lines: transcriptText ? parseTranscript(transcriptText) : [], ask: transcriptAsk || null, citeHits, pick }}
        />
      );
    }
    if (kind === 'audio') {
      return (
        <AudioView
          blob={content}
          fileName={file.name}
          lines={transcriptText ? parseTranscript(transcriptText) : []}
          ask={transcriptAsk}
          citeHits={citeHits}
          pick={pick}
        />
      );
    }
    return <PreviewMessage title="Chưa xem trước được loại tệp này">Tải tệp về máy để mở.</PreviewMessage>;
  };

  return (
    <div
      ref={overlayRef}
      className={styles.overlay}
      style={{ '--modal-layer': layer } as CSSProperties}
      inert={depth > 0}
      role="dialog"
      aria-modal="true"
      aria-labelledby="file-preview-name"
    >
      <div className={styles.bar}>
        <span className={styles.kind} data-kind={kind ?? undefined}>
          {fileExtLabel(file.name)}
        </span>
        <span className={styles.headText}>
          <span id="file-preview-name" className={styles.name}>
            {file.name}
          </span>
          <span className={styles.meta}>{metaText}</span>
        </span>
        {zoomable && <ZoomButtons zoom={zoom} onChange={changeZoom} />}
        <span className={styles.barGap} />
        {canEditTranscript && transcriptText && editingText === null && (
          <>
            <button type="button" className={`${styles.barButton} ${styles.danger}`} disabled={busy} onClick={() => void removeTranscript()}>
              Xóa transcript
            </button>
            <button type="button" className={styles.barButton} onClick={() => setEditingText(transcriptText)}>
              Sửa transcript
            </button>
          </>
        )}
        {driveUrl && (
          <button type="button" className={styles.barButton} title={DRIVE_MESSAGES.openOn(file.drive!.email)} onClick={() => openOnDrive(driveUrl)}>
            Mở trên Drive
          </button>
        )}
        {content && !file.missing && <DownloadButton fileName={file.name} size={file.size} content={content} transcriptText={transcriptText} />}
        {withCites && (
          <button
            type="button"
            className={styles.citeToggle}
            aria-pressed={citePreview.panelOpen}
            title="Bảng đoạn trích"
            onClick={() => citePreview.showPanel(!citePreview.panelOpen)}
          >
            {CITE_ICONS.list}
            <span className={styles.citeToggleText}>Đoạn trích</span>
            {citePreview.total > 0 && <b className={styles.citeToggleCount}>{citePreview.total}</b>}
          </button>
        )}
        <button ref={closeButtonRef} type="button" className={styles.close} aria-label="Đóng" title="Đóng (Esc)" onClick={onClose}>
          <CloseIcon strokeWidth={1.8} />
        </button>
      </div>
      <div className={styles.main}>
        {withCites && citePreview.panelOpen && <CitePanel preview={citePreview} onLeave={onClose} pickState={pickState} />}
        <div className={styles.stage}>
          {file.id && file.changedAt && !file.missing && !checkedIds.has(file.id) && (
            <EditedFileNote
              key={file.id}
              file={{ id: file.id, changedAt: file.changedAt, drive: file.drive }}
              onChecked={() => setCheckedIds((ids) => new Set(ids).add(file.id!))}
            />
          )}
          {fileTabs.files.length > 1 && (
            <div
              ref={tabsRef}
              className={styles.fileTabs}
              role="tablist"
              aria-label={fileTabs.label}
              onScroll={(event) => (lastTabsScroll = { filesKey, left: event.currentTarget.scrollLeft })}
            >
              {fileTabs.files.map((tabFile) => (
                <button
                  key={tabFile.id}
                  type="button"
                  role="tab"
                  className={styles.fileTab}
                  aria-selected={tabFile.id === file.id}
                  onClick={() => tabFile.id !== file.id && fileTabs.onSelect(tabFile.id)}
                >
                  <span className={styles.fileTabExt}>{fileExtLabel(tabFile.name)}</span>
                  <span className={styles.fileTabName}>{tabFile.name}</span>
                  {!!citePreview.fileCounts.get(tabFile.id) && <b>{citePreview.fileCounts.get(tabFile.id)}</b>}
                </button>
              ))}
            </div>
          )}
          <div className={styles.bodyWrap}>
            <div
              ref={bodyRef}
              className={`${styles.body} ${viewing ? styles.viewing : ''} ${picking ? styles.picking : ''} ${currentId ? styles.hasCurrent : ''}`}
              style={{ '--zoom': zoom } as CSSProperties}
              onClick={(event) => {
                const entry = viewing ? entryAt(event.target) : undefined;
                if (!entry) return;
                citePreview.setCurrentId(entry.cite.id);
                citePreview.showPanel(true);
              }}
              onPointerMove={viewing ? showHitTip : undefined}
              onPointerLeave={() => setHitTip(null)}
              {...swipe}
            >
              {renderBody()}
            </div>
            {([-1, 1] as const).map((step) => {
              const target = stepFile(step);
              return (
                target && (
                  <button
                    key={step}
                    type="button"
                    className={`${styles.fileNav} ${step < 0 ? styles.fileNavPrev : styles.fileNavNext}`}
                    aria-label={`${step < 0 ? 'Tệp trước' : 'Tệp sau'}: ${target.name}`}
                    title={`${step < 0 ? 'Tệp trước' : 'Tệp sau'}: ${target.name}`}
                    onClick={() => goToFile(step)}
                  >
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d={step < 0 ? 'm15 18-6-6 6-6' : 'm9 18 6-6-6-6'} />
                    </svg>
                  </button>
                )
              );
            })}
          </div>
        </div>
      </div>
      {hitTip && (
        <div className={styles.hitTip} style={{ left: Math.max(12, hitTip.left), top: hitTip.top }}>
          <span className={styles.hitTipDot} style={{ background: hitTip.entry.group.line }} />
          <b>{hitTip.entry.group.task.title}</b>
          <small>{citePlaceText(hitTip.entry.cite.place)}</small>
        </div>
      )}
    </div>
  );
}

/**
 * Nút Tải về: ghi âm, video có transcript thì mở menu chọn tải tệp gốc hay transcript (.txt); tệp khác tải luôn.
 * @param fileName        tên tệp
 * @param size            cỡ tệp
 * @param content         nội dung tệp
 * @param transcriptText  transcript; không có: null
 * @returns               nút (kèm menu)
 */
function DownloadButton({ fileName, size, content, transcriptText }: { fileName: string; size: number; content: Blob; transcriptText: string | null }) {
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // Menu đang mở: con trỏ vào mục đầu; bấm ra ngoài thì đóng
  useEffect(() => {
    if (!open) return;
    menuRef.current?.querySelector('button')?.focus();
    const closeOutside = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node) && event.target !== buttonRef.current) setOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside, true);
    return () => document.removeEventListener('pointerdown', closeOutside, true);
  }, [open]);

  /**
   * Chọn một mục: đóng menu rồi tải.
   * @param download  tải
   */
  const pick = (download: () => void) => {
    setOpen(false);
    download();
  };

  const transcriptName = transcriptFileName(fileName);
  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className={styles.barButton}
        aria-haspopup={transcriptText ? 'menu' : undefined}
        aria-expanded={transcriptText ? open : undefined}
        onClick={() => (transcriptText ? setOpen(!open) : saveToDevice(content, fileName))}
      >
        Tải về
      </button>
      {open && transcriptText && (
        <div
          ref={menuRef}
          className={styles.downloadMenu}
          role="menu"
          aria-label="Chọn tệp tải về"
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.preventDefault();
              setOpen(false);
              buttonRef.current?.focus();
            }
            if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
              event.preventDefault();
              const items = [...event.currentTarget.querySelectorAll('button')];
              const index = items.indexOf(document.activeElement as HTMLButtonElement);
              items[(index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus();
            }
          }}
        >
          <button type="button" role="menuitem" onClick={() => pick(() => saveToDevice(content, fileName))}>
            <span className={styles.downloadTag}>{fileExtLabel(fileName)}</span>
            <span>
              <b>{previewKindOf(fileName) === 'video' ? 'Tệp video' : 'Tệp ghi âm'}</b>
              <small>
                {fileName} · {formatFileSize(size)}
              </small>
            </span>
          </button>
          <button type="button" role="menuitem" onClick={() => pick(() => saveToDevice(new Blob([transcriptText], { type: 'text/plain;charset=utf-8' }), transcriptName))}>
            <span className={styles.downloadTag}>TXT</span>
            <span>
              <b>Transcript</b>
              <small>{transcriptName}</small>
            </span>
          </button>
        </div>
      )}
    </>
  );
}
