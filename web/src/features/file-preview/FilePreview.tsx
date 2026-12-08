/* Trình xem tệp toàn màn hình (FilePreview của Cổng xử lí đơn, openFilePreview của bản mẫu): PDF, Word, Excel, ảnh, ghi âm.
   Thanh trên: tên tệp, cỡ (PDF: số trang), Sửa / Xóa transcript (ghi âm có transcript, người sửa được nguồn), Tải về
   (ghi âm có transcript: menu chọn tệp ghi âm hay transcript .txt), nút ×. Esc hoặc × để đóng.
   Có sẵn nội dung (content: tệp vừa chọn ở form, file Excel vừa xuất) thì xem thẳng; còn lại tải từ máy chủ. Mất tệp: báo, không có Tải về.
   Transcript: lưu ngay, không chờ 10 giây (docs 09); xóa xong có dòng báo kèm Hoàn tác (như bản mẫu). */
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { FILE_MESSAGES, SOURCE_MESSAGES, fileExtLabel, formatFileSize, parseTranscript, previewKindOf, transcriptFileName } from '@qlcv/shared';
import { useFileContent } from '../../api/files';
import { CloseIcon } from '../../components/CloseIcon';
import { LoadError } from '../../components/LoadError';
import { useToast } from '../../components/Toast';
import { saveToDevice } from '../../lib/saveToDevice';
import { useCloseOnEscape } from '../../lib/useCloseOnEscape';
import { AudioView } from './AudioView';
import { ExcelView } from './ExcelView';
import { ImageView } from './ImageView';
import { PdfView } from './PdfView';
import { PreviewMessage } from './PreviewMessage';
import { TranscriptEditor } from './TranscriptEditor';
import { WordView } from './WordView';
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
  /** mất tệp trên máy chủ */
  missing?: boolean;
}

/** Transcript của ghi âm đang xem (tệp gốc của nguồn). */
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
  /** chỉ tệp gốc ghi âm của nguồn */
  transcript?: PreviewTranscript;
  onClose: () => void;
}

/**
 * Trình xem tệp; không có tệp thì không vẽ gì. Vẽ thẳng ra document.body (portal) để phủ toàn màn hình.
 * @param props  xem FilePreviewProps
 * @returns      lớp phủ toàn màn hình, hoặc không gì cả
 */
export function FilePreview({ file, transcript, onClose }: FilePreviewProps) {
  return file ? createPortal(<OpenFilePreview key={file.id ?? file.name} file={file} transcript={transcript} onClose={onClose} />, document.body) : null;
}

/**
 * Trình xem đang mở một tệp.
 * @param props  xem FilePreviewProps (tệp đang mở)
 * @returns      lớp phủ có thanh trên và phần xem tệp
 */
function OpenFilePreview({ file, transcript, onClose }: FilePreviewProps & { file: PreviewFile }) {
  const toast = useToast();
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const [extraMeta, setExtraMeta] = useState('');
  const showExtraMeta = useCallback((metaText: string) => setExtraMeta(metaText), []);
  // Transcript: đang sửa (chữ ban đầu; không sửa: null), vừa xóa (chữ đã xóa, để Hoàn tác)
  const [editingText, setEditingText] = useState<string | null>(null);
  const [removedText, setRemovedText] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Nội dung có sẵn, hoặc tải từ máy chủ
  const contentQuery = useFileContent(file.id ?? '', !file.content && !file.missing && !!file.id);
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

  const kind = previewKindOf(file.name);
  const transcriptText = kind === 'audio' ? (transcript?.text ?? null) : null;
  const canEditTranscript = kind === 'audio' && !!transcript?.canEdit && !file.missing;
  const metaText = [formatFileSize(file.size), extraMeta, file.note].filter(Boolean).join(' · ');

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

  /** Khung dưới thanh phát khi ghi âm chưa có transcript: dòng báo vừa xóa, Chưa có transcript, Dán transcript (người sửa được nguồn). */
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
      <p className={styles.askHint}>Chuyển ghi âm thành chữ để đọc lại, chọn đoạn trích và để AI trích việc.</p>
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
    if (file.missing) return <PreviewMessage title="Mất tệp">{FILE_MESSAGES.missing}</PreviewMessage>;
    if (editingText !== null) {
      return <TranscriptEditor fileName={file.name} initialText={editingText} busy={busy} onCancel={() => setEditingText(null)} onSave={(text) => void saveTranscript(text)} />;
    }
    if (!content) return contentQuery.isError ? <LoadError message={contentQuery.error.message} /> : <PreviewMessage>Đang tải tệp…</PreviewMessage>;
    if (kind === 'image') return <ImageView blob={content} fileName={file.name} />;
    if (kind === 'pdf') return <PdfView blob={content} onMeta={showExtraMeta} />;
    if (kind === 'word') return <WordView blob={content} />;
    if (kind === 'excel') return <ExcelView blob={content} />;
    if (kind === 'audio') return <AudioView blob={content} fileName={file.name} lines={transcriptText ? parseTranscript(transcriptText) : []} ask={transcriptAsk} />;
    return <PreviewMessage title="Chưa xem trước được loại tệp này">Tải tệp về máy để mở.</PreviewMessage>;
  };

  return (
    <div className={styles.overlay} role="dialog" aria-modal="true" aria-labelledby="file-preview-name">
      <div className={styles.bar}>
        <span id="file-preview-name" className={styles.name}>
          {file.name}
        </span>
        <span className={styles.meta}>{metaText}</span>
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
        {content && !file.missing && <DownloadButton fileName={file.name} size={file.size} content={content} transcriptText={transcriptText} />}
        <button ref={closeButtonRef} type="button" className={styles.close} aria-label="Đóng" title="Đóng (Esc)" onClick={onClose}>
          <CloseIcon strokeWidth={1.8} />
        </button>
      </div>
      <div className={styles.body}>{renderBody()}</div>
    </div>
  );
}

/**
 * Nút Tải về: ghi âm có transcript thì mở menu chọn tải tệp ghi âm hay transcript (.txt); tệp khác tải luôn.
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
              <b>Tệp ghi âm</b>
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
