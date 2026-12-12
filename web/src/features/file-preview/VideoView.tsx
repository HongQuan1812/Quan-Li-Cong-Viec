/* Xem video (.mp4, .mov, .webm): trình phát của trình duyệt (phát, tua, âm lượng, toàn màn hình), dùng trên tin và ở trình xem tệp.
   Trình Preview (có đoạn trích): thanh phát tự vẽ có mốc đoạn trích, lời thoại (TranscriptPlayer).
   Máy không phát được (vd MOV của iPhone quay bằng HEVC trên máy không có bộ giải mã) thì báo, mời tải về. */
import { useState, type ReactNode, type SyntheticEvent, type TouchEvent } from 'react';
import type { TranscriptLine } from '@qlcv/shared';
import type { CiteHits } from './citeHits';
import type { PickProps } from './citePick';
import { PreviewMessage } from './PreviewMessage';
import { TranscriptPlayer } from './TranscriptPlayer';
import { useObjectUrl } from './useObjectUrl';
import styles from './FilePreview.module.css';

/** Chiều cao hàng nút, thanh tua ở đáy trình phát (px): kéo ở đây là tua, không phải vuốt chuyển tệp. */
const CONTROLS_HEIGHT_PX = 80;

/** Đuôi đường dẫn để máy vẽ sẵn khung hình đầu khi chưa phát (iPhone không có thì để đen). */
export const FIRST_FRAME = '#t=0.001';

/** Phần của Trình Preview trên video. */
export interface VideoCiting {
  /** các câu của transcript; chưa có transcript: [] */
  lines: TranscriptLine[];
  /** chỗ của lời thoại khi chưa có transcript; không có: null */
  ask: ReactNode;
  citeHits: CiteHits;
  /** chế độ Thêm; không có: không chọn */
  pick?: PickProps;
}

/**
 * Trình phát video từ nội dung đã tải.
 * @param blob      nội dung video
 * @param fileName  tên tệp
 * @param autoPlay  mở ra là phát (trình xem); trên tin: bấm mới phát
 * @param citing    Trình Preview: lời thoại, đoạn trích; không có: trình phát của trình duyệt
 * @returns         trình phát, hoặc câu báo khi máy không phát được
 */
export function VideoView({ blob, fileName, autoPlay = false, citing }: { blob: Blob; fileName: string; autoPlay?: boolean; citing?: VideoCiting }) {
  const videoUrl = useObjectUrl(blob);
  const [failed, setFailed] = useState(false);

  /** Có máy chỉ giải mã được tiếng của video: không có hình thì coi như không phát được. */
  const checkPicture = (event: SyntheticEvent<HTMLVideoElement>) => {
    if (!event.currentTarget.videoWidth) setFailed(true);
  };

  /** Chạm vào thanh tua: không báo lên khung tệp, để kéo tua không thành vuốt sang tệp khác. */
  const keepSeekTouch = (event: TouchEvent<HTMLVideoElement>) => {
    const touch = event.touches[0];
    if (touch && touch.clientY > event.currentTarget.getBoundingClientRect().bottom - CONTROLS_HEIGHT_PX) event.stopPropagation();
  };

  if (failed) return <PreviewMessage title="Máy này không phát được video">Tải về để mở bằng ứng dụng khác.</PreviewMessage>;
  if (!videoUrl) return null;
  if (citing) {
    const { lines, ask, citeHits, pick } = citing;
    return <TranscriptPlayer mediaUrl={videoUrl} fileName={fileName} lines={lines} citeHits={citeHits} pick={pick} video={{ autoPlay, ask, onFailed: () => setFailed(true) }} />;
  }
  return (
    <video
      className={styles.video}
      controls
      playsInline
      autoPlay={autoPlay}
      preload="metadata"
      src={autoPlay ? videoUrl : `${videoUrl}${FIRST_FRAME}`}
      aria-label={`Xem ${fileName}`}
      onLoadedMetadata={checkPicture}
      onError={() => setFailed(true)}
      onTouchStart={keepSeekTouch}
    />
  );
}
