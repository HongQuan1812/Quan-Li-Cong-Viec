/* Tệp hiện ngay trên tin (postImages, postFile của bản mẫu; docs 11, mục Tệp hiện ngay trên tin).
   Ảnh, video không có thanh tên. Tin chỉ có một video: trình phát ngay trên tin; nhiều ảnh, video thì chung một lưới, ô video có dấu ▶.
   Ảnh: một ảnh to giữ tỉ lệ, hai ảnh hai cột, ba ảnh trở lên ảnh đầu trọn hàng; quá 3 ảnh chỉ hiện 3, ảnh thứ ba phủ "+N" (số ảnh còn lại);
   bấm để xem toàn màn hình.
   Tệp khác: thanh tên (nhãn đuôi, tên, cỡ, nhãn Drive / Mất tệp, Phóng to, Tải về) tô màu theo loại tệp, dưới là khung cao cố định:
   PDF, Word hiện các trang cuộn được; Excel sheet đầu; ghi âm trình phát; .doc, .xls cũ, mất tệp: câu báo.
   Nội dung tệp chỉ tải khi khung sắp lọt vào màn hình. */
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { fileContentPath, fileExtLabel, fileExtension, formatFileSize, PREVIEW_EXTENSIONS, previewKindOf, type SourceFile } from '@qlcv/shared';
import { fetchFile } from '../../api/client';
import { useFileContent } from '../../api/files';
import { Highlight } from '../../components/table/Highlight';
import { useToast } from '../../components/Toast';
import { saveToDevice } from '../../lib/saveToDevice';
import { DriveFileTag, DriveOpenButton } from '../drive/DriveFileTag';
import { ExcelView } from '../file-preview/ExcelView';
import { PdfView } from '../file-preview/PdfView';
import { PreviewMessage } from '../file-preview/PreviewMessage';
import { useObjectUrl } from '../file-preview/useObjectUrl';
import { FIRST_FRAME, VideoView } from '../file-preview/VideoView';
import { WordView } from '../file-preview/WordView';
import { FileStateBadge, fileStateReason } from '../files/FileRow';
import previewStyles from '../file-preview/FilePreview.module.css';
import styles from './PostCard.module.css';

/** Màu thanh tên theo đuôi tệp: Word xanh dương, Excel xanh lá, PDF đỏ, ghi âm tím; loại khác giữ màu thường. */
const FILE_TONE: Record<string, string | undefined> = {
  doc: styles.toneWord,
  docx: styles.toneWord,
  xls: styles.toneExcel,
  xlsx: styles.toneExcel,
  pdf: styles.tonePdf,
  ...Object.fromEntries(PREVIEW_EXTENSIONS.audio.map((extension) => [extension, styles.toneAudio])),
};

/** Số ảnh và video, số tệp khác hiện tối đa trên tin; còn lại gộp vào "+N". */
export const POST_ATTACHMENTS_SHOWN = 3;

/** Khoảng trước màn hình bắt đầu tải nội dung tệp. */
const PRELOAD_MARGIN = '400px';

/**
 * Tải nội dung một tệp khi khung của nó sắp lọt vào màn hình (đã tải thì giữ).
 * @param fileId  id tệp
 * @returns       ref gắn vào khung, nội dung (chưa tải: undefined), lỗi tải
 */
function useLazyFileContent(fileId: string) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const box = boxRef.current;
    if (!box || visible) return;
    const observer = new IntersectionObserver((entries) => entries.some((entry) => entry.isIntersecting) && setVisible(true), { rootMargin: PRELOAD_MARGIN });
    observer.observe(box);
    return () => observer.disconnect();
  }, [visible]);
  const contentQuery = useFileContent(fileContentPath(fileId), visible);
  return { boxRef, blob: contentQuery.data, failed: contentQuery.isError };
}

/**
 * Ảnh, video của tin, không có thanh tên: một cái thì to (video: trình phát ngay trên tin), nhiều cái xếp lưới hai cột, tối đa POST_ATTACHMENTS_SHOWN ô (ô cuối phủ "+N");
 * tệp Drive có nhãn ở góc.
 * @param files   các ảnh, video (còn tệp)
 * @param onOpen  bấm một ô, nút ⤢ của trình phát: mở trình xem
 * @returns       lưới ảnh, video
 */
export function PostMedia({ files, onOpen }: { files: SourceFile[]; onOpen: (file: SourceFile) => void }) {
  const shownFiles = files.slice(0, POST_ATTACHMENTS_SHOWN);
  const hiddenCount = files.length - shownFiles.length;
  const driveTag = (file: SourceFile) =>
    file.drive && (
      <span className={styles.imageTag}>
        <DriveFileTag drive={file.drive} />
      </span>
    );

  // Chỉ một video: phát ngay trên tin
  const onlyFile = files.length === 1 ? files[0]! : null;
  if (onlyFile && isVideo(onlyFile)) {
    return (
      <div className={styles.images}>
        <PostPlayer file={onlyFile} onOpen={() => onOpen(onlyFile)}>
          {driveTag(onlyFile)}
        </PostPlayer>
      </div>
    );
  }

  return (
    <div className={`${styles.images} ${styles[`images${shownFiles.length}`]}`}>
      {shownFiles.map((file, index) => {
        const showMore = hiddenCount > 0 && index === shownFiles.length - 1;
        return (
          <button
            key={file.id}
            type="button"
            className={styles.image}
            aria-label={`Xem ${isVideo(file) ? 'video' : 'ảnh'} ${file.name}${showMore ? `, còn ${hiddenCount} ảnh, video khác` : ''}`}
            onClick={() => onOpen(file)}
          >
            <MediaContent file={file} />
            {showMore ? (
              <span className={styles.imageMore} aria-hidden="true">
                +{hiddenCount}
              </span>
            ) : (
              isVideo(file) && (
                <span className={styles.playMark} aria-hidden="true">
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                </span>
              )
            )}
            {driveTag(file)}
          </button>
        );
      })}
    </div>
  );
}

/** Video đang chạy: nút ⤢ ẩn sau chừng này ms không rê chuột, không chạm, như thanh điều khiển của trình duyệt. */
const PLAYER_BUTTON_IDLE_MS = 3000;

/** Cú chạm làm hiện nút không tính là bấm nút: bỏ lượt bấm đến trong chừng này ms sau khi nút hiện. */
const PLAYER_BUTTON_GUARD_MS = 350;

/**
 * Trình phát video ngay trên tin. Nút ⤢ hiện, ẩn cùng thanh điều khiển của trình duyệt: video đang dừng thì giữ;
 * đang chạy thì rê chuột hoặc chạm mới hiện, để yên hoặc đưa chuột ra thì ẩn.
 * @param file      video
 * @param onOpen    bấm ⤢: mở trình xem
 * @param children  nhãn ở góc (tệp Drive)
 * @returns         khung trình phát
 */
function PostPlayer({ file, onOpen, children }: { file: SourceFile; onOpen: () => void; children: ReactNode }) {
  const [playing, setPlaying] = useState(false);
  const [active, setActive] = useState(false);
  const shown = !playing || active;
  const idleTimer = useRef(0);
  const shownAt = useRef(0);
  useEffect(() => () => window.clearTimeout(idleTimer.current), []);

  /** Rê chuột, chạm: hiện nút, đếm lại giờ ẩn. */
  const wake = () => {
    window.clearTimeout(idleTimer.current);
    if (!shown) shownAt.current = performance.now();
    setActive(true);
    idleTimer.current = window.setTimeout(() => setActive(false), PLAYER_BUTTON_IDLE_MS);
  };

  /** Bấm ⤢; chạm trúng góc lúc nút còn ẩn thì chỉ hiện nút. */
  const open = () => {
    if (performance.now() - shownAt.current > PLAYER_BUTTON_GUARD_MS) onOpen();
  };

  /** Đưa chuột ra thì ẩn ngay (nhấc ngón tay cũng báo rời khung: bỏ qua, chờ hết giờ). */
  const leave = (event: PointerEvent) => {
    if (event.pointerType === 'mouse') setActive(false);
  };

  return (
    <div
      className={`${styles.player} ${shown ? styles.playerShown : ''}`}
      onPointerMove={wake}
      onPointerUp={wake}
      onPointerLeave={leave}
      onPlayCapture={() => setPlaying(true)}
      onPauseCapture={() => setPlaying(false)}
    >
      <MediaContent file={file} playable />
      {children}
      <button type="button" className={styles.playerOpen} aria-label={`Phóng to ${file.name}`} title="Phóng to" onClick={open}>
        <ExpandIcon />
      </button>
    </div>
  );
}

/** Tệp là video (theo đuôi tệp). */
const isVideo = (file: SourceFile) => previewKindOf(file.name) === 'video';

/**
 * Nội dung một ảnh, video, tải khi sắp lọt vào màn hình; chưa tải xong: khung giữ chỗ ghi tên tệp.
 * @param file      ảnh, video
 * @param playable  video: hiện trình phát; không thì chỉ hiện khung hình đầu
 * @returns         khung ảnh, video
 */
function MediaContent({ file, playable = false }: { file: SourceFile; playable?: boolean }) {
  const { boxRef, blob } = useLazyFileContent(file.id);
  let body: ReactNode = <span className={styles.imageWait}>{file.name}</span>;
  if (blob && playable) body = <VideoView blob={blob} fileName={file.name} />;
  else if (blob) body = isVideo(file) ? <BlobVideoFrame blob={blob} /> : <BlobImage blob={blob} alt={file.name} />;
  return (
    <div ref={boxRef} className={styles.imageBox}>
      {body}
    </div>
  );
}

/**
 * Ảnh từ nội dung đã tải.
 * @param blob  nội dung ảnh
 * @param alt   tên ảnh
 * @returns     <img>
 */
function BlobImage({ blob, alt }: { blob: Blob; alt: string }) {
  const url = useObjectUrl(blob);
  return url ? <img src={url} alt={alt} /> : null;
}

/**
 * Khung hình đầu của video, ở ô trong lưới (bấm ô thì mở trình xem).
 * @param blob  nội dung video
 * @returns     <video> không có nút, không tiếng
 */
function BlobVideoFrame({ blob }: { blob: Blob }) {
  const url = useObjectUrl(blob);
  return url ? <video src={`${url}${FIRST_FRAME}`} muted playsInline preload="metadata" tabIndex={-1} aria-hidden="true" /> : null;
}

/** Biểu tượng ⤢ của nút Phóng to. */
function ExpandIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
    </svg>
  );
}

interface PostFileBoxProps {
  file: SourceFile;
  /** chữ đang tìm: tô vàng phần khớp ở tên tệp */
  query: string;
  /** Phóng to: mở trình xem tệp toàn màn hình */
  onOpen: () => void;
  /** chỉ thanh tên, không khung xem trước (tin có từ 2 tệp không phải ảnh) */
  compact?: boolean;
}

/**
 * Một tệp đính kèm (không phải ảnh, video): thanh tên và khung xem trước (compact: chỉ thanh tên).
 * Nội dung chỉ tải khi khung xem trước sắp lọt vào màn hình; compact thì chỉ tải khi bấm Tải về.
 * @param props  xem PostFileBoxProps
 * @returns      khung tệp
 */
export function PostFileBox({ file, query, onOpen, compact = false }: PostFileBoxProps) {
  const kind = file.missing ? null : previewKindOf(file.name);
  const { boxRef, blob, failed } = useLazyFileContent(file.id);
  const toast = useToast();

  /** Tải về: dùng nội dung đã tải nếu có, chưa có thì tải từ máy chủ. */
  async function download() {
    try {
      saveToDevice(blob ?? (await fetchFile(fileContentPath(file.id))).content, file.name);
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Chưa tải được tệp.', 'error');
    }
  }

  // Khung xem trước: mất tệp, loại chưa xem được thì báo; còn lại dựng bằng trình xem tệp khi đã tải
  let body: ReactNode;
  if (file.missing) body = <PreviewMessage title="Mất tệp">{fileStateReason(file)}</PreviewMessage>;
  else if (!kind) body = <PreviewMessage title="Chưa xem trước được loại tệp này">Tải về để mở.</PreviewMessage>;
  else if (failed) body = <PreviewMessage title="Chưa mở được tệp">Bấm Phóng to để thử lại.</PreviewMessage>;
  else if (!blob) body = <PreviewMessage>Đang mở tệp…</PreviewMessage>;
  else if (kind === 'audio') body = <BlobAudio blob={blob} fileName={file.name} />;
  else if (kind === 'pdf') body = <PdfView blob={blob} onMeta={() => undefined} />;
  else if (kind === 'word') body = <WordView blob={blob} />;
  else if (kind === 'excel') body = <ExcelView blob={blob} firstSheetOnly />;
  else body = <PreviewMessage title="Chưa xem trước được loại tệp này">Tải về để mở.</PreviewMessage>;
  const bodyKind = !kind || file.missing || failed ? styles.fileMessage : kind === 'audio' ? styles.fileAudio : kind === 'excel' ? styles.fileSheet : '';

  return (
    <div className={`${styles.file} ${compact ? styles.fileCompact : ''} ${FILE_TONE[fileExtension(file.name)] ?? ''}`}>
      <div className={styles.fileHead}>
        <span className={styles.fileType}>{fileExtLabel(file.name)}</span>
        <span className={styles.fileName} title={file.name}>
          <Highlight text={file.name} query={query} />
        </span>
        <span className={styles.fileSize}>{formatFileSize(file.size)}</span>
        {file.drive && <DriveFileTag drive={file.drive} />}
        <FileStateBadge file={file} />
        {file.drive && <DriveOpenButton drive={file.drive} fileName={file.name} />}
        <button type="button" className={styles.iconButton} aria-label={`Phóng to ${file.name}`} title="Phóng to" onClick={onOpen}>
          <ExpandIcon />
        </button>
        {!file.missing && (
          <button type="button" className={styles.iconButton} aria-label={`Tải về ${file.name}`} title="Tải về" onClick={() => void download()}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 3v12M7 10l5 5 5-5M5 21h14" />
            </svg>
          </button>
        )}
      </div>
      {!compact && (
        <div ref={boxRef} className={`${previewStyles.body} ${styles.fileBody} ${bodyKind}`}>
          {body}
        </div>
      )}
    </div>
  );
}

/**
 * Trình phát ghi âm từ nội dung đã tải.
 * @param blob      nội dung ghi âm
 * @param fileName  tên tệp
 * @returns         <audio>
 */
function BlobAudio({ blob, fileName }: { blob: Blob; fileName: string }) {
  const url = useObjectUrl(blob);
  return url ? <audio controls preload="metadata" src={url} aria-label={`Nghe ${fileName}`} /> : null;
}
