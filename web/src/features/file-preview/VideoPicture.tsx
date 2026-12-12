/* Hình của video trong Trình Preview (docs 06): video phóng tới khi chạm cạnh khung, giữ tỉ lệ; các khung đoạn trích vẽ đè lên hình.
   Chế độ Xem: bấm vào hình để phát / dừng. Chế độ Thêm: kéo khung như ảnh (nhấn xuống là video dừng); khung đã chọn có nút × để bỏ. */
import { useRef, useState, type CSSProperties, type PointerEvent, type RefObject, type VideoHTMLAttributes } from 'react';
import { CloseIcon } from '../../components/CloseIcon';
import { BoxMarks, useBoxDrag, type Box } from './boxPick';
import type { CiteHit } from './citeHits';
import styles from './FilePreview.module.css';

interface VideoPictureProps {
  videoRef: RefObject<HTMLVideoElement | null>;
  /** thuộc tính của <video> (đường dẫn, sự kiện phát) */
  video: VideoHTMLAttributes<HTMLVideoElement>;
  /** đoạn trích hiện ở giây đang xem */
  hits: readonly CiteHit[];
  currentId: string | null;
  /** khung đã chọn ở chế độ Thêm; không có: null */
  pickedBox: Box | null;
  /** chế độ Thêm: nhận khung vừa kéo, bỏ khung (null); không có: không chọn */
  onBox?: (box: Box | null) => void;
  /** bấm vào hình mà không kéo khung */
  onTogglePlay: () => void;
}

/**
 * @param props  xem VideoPictureProps
 * @returns      video kèm các khung
 */
export function VideoPicture({ videoRef, video, hits, currentId, pickedBox, onBox, onTogglePlay }: VideoPictureProps) {
  // Tỉ lệ rộng / cao của video (đọc được thông tin mới biết)
  const [ratio, setRatio] = useState(16 / 9);
  const pausedByPressRef = useRef(false);
  const { draggingBox, startBox } = useBoxDrag((box) => {
    if (box || pickedBox) onBox?.(box);
    else if (!pausedByPressRef.current) onTogglePlay();
  });

  /** Chế độ Thêm, nhấn xuống hình: dừng ở khung hình này rồi kéo khung (đang phát mà chỉ bấm thì chỉ dừng). */
  const startPick = (event: PointerEvent<HTMLElement>) => {
    const element = videoRef.current!;
    pausedByPressRef.current = !element.paused;
    element.pause();
    startBox(event);
  };

  return (
    <div className={styles.videoArea}>
      <div
        className={styles.videoFrame}
        style={{ '--ratio': ratio } as CSSProperties}
        onPointerDown={onBox && startPick}
        onClick={(event) => {
          if (!onBox && !(event.target as Element).closest('[data-cite-id]')) onTogglePlay();
        }}
      >
        <video
          {...video}
          ref={videoRef}
          playsInline
          onLoadedMetadata={(event) => {
            const { videoWidth, videoHeight } = event.currentTarget;
            if (videoWidth && videoHeight) setRatio(videoWidth / videoHeight);
            video.onLoadedMetadata?.(event);
          }}
        />
        <BoxMarks hits={hits} currentId={currentId} pickedBox={draggingBox ?? pickedBox} />
        {pickedBox && !draggingBox && (
          <button
            type="button"
            className={styles.pickClear}
            style={{
              left: `${pickedBox[0] + pickedBox[2]}%`,
              top: `${pickedBox[1]}%`,
            }}
            aria-label="Bỏ khung"
            title="Bỏ khung"
            onPointerDown={(event) => event.stopPropagation()}
            onClick={() => onBox?.(null)}
          >
            <CloseIcon size={14} strokeWidth={2.6} />
          </button>
        )}
      </div>
    </div>
  );
}
