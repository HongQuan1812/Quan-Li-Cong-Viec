/* Xem ghi âm (bản mẫu: bindAudioPreview, audioPreview, khung fvAudio).
   Có transcript: thanh phát tự vẽ và lời thoại (TranscriptPlayer, dùng chung với video).
   Chưa có transcript: thanh phát của trình duyệt, bên dưới là khung transcript (ask) của trình xem. */
import type { ReactNode } from 'react';
import type { TranscriptLine } from '@qlcv/shared';
import type { CiteHits } from './citeHits';
import type { PickProps } from './citePick';
import { TranscriptPlayer } from './TranscriptPlayer';
import { useObjectUrl } from './useObjectUrl';
import styles from './FilePreview.module.css';

interface AudioViewProps {
  blob: Blob;
  fileName: string;
  /** các câu của transcript; chưa có transcript: [] */
  lines: TranscriptLine[];
  /** khung dưới thanh phát khi chưa có transcript (Chưa có transcript, Dán transcript…); không có: null */
  ask: ReactNode;
  /** đoạn trích tô trên ghi âm (Trình Preview); không có: không tô */
  citeHits?: CiteHits;
  /** chế độ Thêm: bôi đen lời thoại để chọn; không có: không chọn */
  pick?: PickProps;
}

/**
 * Ghi âm trong trình xem.
 * @param props  xem AudioViewProps
 * @returns      thanh phát kèm lời thoại, hoặc thanh phát của trình duyệt kèm khung transcript
 */
export function AudioView({ blob, fileName, lines, ask, citeHits, pick }: AudioViewProps) {
  const audioUrl = useObjectUrl(blob);
  if (!audioUrl) return null;
  if (lines.length) return <TranscriptPlayer mediaUrl={audioUrl} fileName={fileName} lines={lines} citeHits={citeHits} pick={pick} />;
  return (
    <div className={styles.audio}>
      <svg
        width="44"
        height="44"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M9 18V5l12-2v13" />
        <circle cx="6" cy="18" r="3" />
        <circle cx="18" cy="16" r="3" />
      </svg>
      <strong>{fileName}</strong>
      <audio controls autoPlay src={audioUrl} aria-label={`Nghe ${fileName}`} />
      {ask}
    </div>
  );
}
