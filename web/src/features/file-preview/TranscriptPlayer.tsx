/* Thanh phát tự vẽ và lời thoại (bản mẫu: bindAudioPreview), dùng chung cho ghi âm có transcript và video của Trình Preview.
   Thanh phát: phát / dừng, lùi / tới 5 giây, bấm hoặc kéo thanh để tua, phím ← →; video thêm tắt tiếng, toàn màn hình.
   Lời thoại theo mốc giờ: câu đang nói sáng lên và tự cuộn tới khi đang phát, bấm mốc giờ để nghe từ câu đó.
   Đoạn trích (Trình Preview): mốc nằm cố định trên thanh tua (trích tiếng: một đoạn, trích hình: một vạch), các câu trong đoạn tô như PDF;
   chọn đoạn thì tua tới đầu đoạn. Video: trích hình thì dừng và hiện khung, trích tiếng thì phát đoạn đó.
   Chế độ Thêm: bôi đen lời thoại, lấy trọn các câu bị bôi (giờ bắt đầu của câu đầu → giờ kết thúc của câu cuối); video: kéo khung trên hình (VideoPicture).
   Đang có khung chưa thêm thì khóa phát, tua để không trôi khỏi khung hình. */
import { useEffect, useRef, useState, type PointerEvent, type ReactNode, type RefObject, type SyntheticEvent } from 'react';
import { CITE_MESSAGES, formatClock, parseClock, type TranscriptLine } from '@qlcv/shared';
import { hitStyle, type CiteHit, type CiteHits } from './citeHits';
import { useSelectionPick, type CitePick, type PickProps } from './citePick';
import { MEDIA_ICONS } from './mediaIcons';
import { VideoPicture } from './VideoPicture';
import styles from './FilePreview.module.css';

/** Mỗi lần lùi / tới (giây). */
const SKIP_SECONDS = 5;

/** Khung trích hình hiện bao lâu khi video phát ngang qua (giây). */
const FRAME_SHOW_SECONDS = 2;

/** Sai số khi so giây đang xem với giây của khung hình (trình duyệt làm tròn khi tua). */
const FRAME_TOLERANCE_SECONDS = 0.05;

/** iPhone: toàn màn hình bằng trình phát của máy. */
type IosVideo = HTMLVideoElement & { webkitEnterFullscreen?: () => void };

interface TranscriptPlayerProps {
  /** đường dẫn tạm của ghi âm, video */
  mediaUrl: string;
  fileName: string;
  /** các câu của transcript; video chưa có transcript: [] */
  lines: TranscriptLine[];
  /** đoạn trích tô; không có: không tô */
  citeHits?: CiteHits;
  /** chế độ Thêm; không có: không chọn */
  pick?: PickProps;
  /** video: hiện hình trên thanh phát */
  video?: {
    /** mở ra là phát */
    autoPlay: boolean;
    /** máy không phát được video */
    onFailed: () => void;
    /** chỗ của lời thoại khi chưa có transcript (Dán transcript…); không có: null */
    ask: ReactNode;
  };
}

/** Một đoạn trích trên thanh tua: giây bắt đầu, kết thúc; trích hình của video: hai giây bằng nhau. */
interface ClockHit {
  hit: CiteHit;
  start: number;
  end: number;
  /** trích hình của video */
  frame: boolean;
}

/**
 * Đoạn trích có mốc giờ, theo giây; đoạn đang chọn sau cùng.
 * @param citeHits  đoạn trích
 * @returns         các đoạn
 */
function clockHitsOf(citeHits: CiteHits | undefined): ClockHit[] {
  return (citeHits?.hits ?? [])
    .flatMap((hit): ClockHit[] => {
      if ('start' in hit.place)
        return [
          {
            hit,
            start: parseClock(hit.place.start) ?? 0,
            end: parseClock(hit.place.end) ?? 0,
            frame: false,
          },
        ];
      if ('at' in hit.place) return [{ hit, start: hit.place.at, end: hit.place.at, frame: true }];
      return [];
    })
    .sort((first, second) => Number(first.hit.id === citeHits?.currentId) - Number(second.hit.id === citeHits?.currentId));
}

/**
 * Chỗ chọn trên lời thoại: trọn các câu chạm vùng bôi đen.
 * @param range     vùng bôi đen
 * @param lineBoxes khung của từng câu (cùng thứ tự với lines)
 * @param lines     các câu
 * @param total     thời lượng (giây), làm giờ kết thúc của câu cuối
 * @returns         chỗ chọn; không chạm câu nào: null
 */
function linePickOf(range: Range, lineBoxes: readonly Element[], lines: readonly TranscriptLine[], total: number): CitePick | null {
  const picked = lines.filter((line, index) => lineBoxes[index] && range.intersectsNode(lineBoxes[index]) && line.text.trim());
  if (!picked.length) return null;
  // Câu không có mốc giờ: lấy mốc của câu có mốc gần nhất phía trước
  const firstIndex = lines.indexOf(picked[0]!);
  const start =
    lines
      .slice(0, firstIndex + 1)
      .filter((line) => line.start !== null)
      .at(-1)?.start ?? 0;
  const last = picked.at(-1)!;
  const end = Math.max(start, last.end ?? total);
  return {
    place: { start: formatClock(start), end: formatClock(end) },
    text: picked.map((line) => line.text.trim()).join('\n'),
  };
}

/**
 * Cuộn khung lời thoại cho một câu nằm giữa khung (không cuộn trang).
 * @param box    khung lời thoại
 * @param index  câu thứ mấy; không có câu đó thì thôi
 */
function scrollToLine(box: HTMLElement | null, index: number) {
  const line = box?.children[index] as HTMLElement | undefined;
  if (!box || !line) return;
  box.scrollTo({
    top: box.scrollTop + line.getBoundingClientRect().top - box.getBoundingClientRect().top - (box.clientHeight - line.offsetHeight) / 2,
    behavior: 'smooth',
  });
}

/**
 * Thanh phát tự vẽ và lời thoại; video thì có hình ở trên.
 * @param props  xem TranscriptPlayerProps
 * @returns      khung ghi âm / video
 */
export function TranscriptPlayer({ mediaUrl, fileName, lines, citeHits, pick, video }: TranscriptPlayerProps) {
  const mediaRef = useRef<HTMLMediaElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const linesRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const resumeAfterDragRef = useRef(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [muted, setMuted] = useState(false);
  // Mở ra là phát, trừ khi mở để xem một đoạn trích hay để trích; chốt lúc mở, đổi chế độ không tự phát lại
  const [autoPlays] = useState(() => !!video?.autoPlay && !citeHits?.currentId && !pick);
  // Đang phát riêng một đoạn trích tiếng của video: tới giây này thì dừng; người dùng tự phát, tua: null
  const stopAtRef = useRef<number | null>(null);

  // Thời lượng: theo tệp; chưa đọc được thì tạm theo mốc cuối của transcript
  const total = duration || Math.max(1, ...lines.map((line) => (line.start ?? 0) + 1));
  const nowIndex = lines.findIndex((line) => line.start !== null && position >= line.start && position < (line.end ?? total));
  const clockHits = clockHitsOf(citeHits);
  const current = clockHits.find(({ hit }) => hit.id === citeHits?.currentId);
  // Trích hình: khung hiện lúc video ở khung hình đó và một lúc sau; chế độ Thêm: khung chưa thêm thì khóa phát, tua
  const frameHits = clockHits
    .filter(({ frame, start }) => frame && position >= start - FRAME_TOLERANCE_SECONDS && position < start + FRAME_SHOW_SECONDS)
    .map(({ hit }) => hit);
  const pickedFrame = pick?.picked && 'at' in pick.picked ? pick.picked : null;
  const locked = !!pickedFrame;
  useSelectionPick(linesRef, pick && ((range) => linePickOf(range, [...(linesRef.current?.children ?? [])], lines, total)), pick?.onPick);
  /** Đoạn trích chứa một câu (câu bắt đầu từ mốc đầu tới trước mốc cuối của đoạn); đoạn đang chọn thắng. */
  const lineHitOf = (line: TranscriptLine) =>
    line.start === null
      ? undefined
      : clockHits.filter(({ start, end, frame }) => !frame && line.start! >= start && (line.start! < end || line.start === start)).at(-1);

  /**
   * Tua tới một giây.
   * @param seconds  giây cần tới (ngoài khoảng thì kẹp lại)
   * @param play     phát luôn (bấm mốc giờ)
   */
  const seek = (seconds: number, play = false) => {
    if (locked) return;
    stopAtRef.current = null;
    const media = mediaRef.current!;
    media.currentTime = Math.max(0, Math.min(seconds, total));
    setPosition(media.currentTime);
    if (play) void media.play();
  };

  /**
   * Tới một đoạn trích: tua tới đầu đoạn, cuộn câu đầu của đoạn vào giữa khung. Ghi âm: không phát.
   * Video: trích hình thì dừng ở khung hình đó, trích tiếng thì phát tới hết đoạn.
   * @param clockHit  đoạn trích
   */
  const goToHit = ({ start, end, frame }: ClockHit) => {
    const media = mediaRef.current;
    if (!media) return;
    media.currentTime = start;
    setPosition(start);
    if (video && frame) media.pause();
    if (video && !frame) {
      stopAtRef.current = Math.max(end, start + 1);
      void media.play().catch(() => undefined);
    }
    if (!frame)
      scrollToLine(
        linesRef.current,
        lines.findIndex((line) => line.start !== null && line.start >= start),
      );
  };

  // Chọn đoạn khác (bấm mốc, bấm ở bảng): tới đoạn đó
  const goToCurrentRef = useRef(() => undefined as void);
  goToCurrentRef.current = () => current && goToHit(current);
  useEffect(() => goToCurrentRef.current(), [current?.hit.id, lines.length]);

  /** Phát / dừng; đã tới cuối thì phát lại từ đầu. */
  const togglePlay = () => {
    if (locked) return;
    stopAtRef.current = null;
    const media = mediaRef.current!;
    if (!media.paused) return media.pause();
    if (media.ended) media.currentTime = 0;
    void media.play();
  };

  // Phím ← →: lùi / tới 5 giây (trừ khi đang gõ)
  const skipRef = useRef((_seconds: number) => undefined as void);
  skipRef.current = (seconds) => seek(mediaRef.current!.currentTime + seconds);
  useEffect(() => {
    const skipByKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLElement && event.target.closest('input, textarea, [contenteditable="true"]')) return;
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      skipRef.current(event.key === 'ArrowLeft' ? -SKIP_SECONDS : SKIP_SECONDS);
    };
    document.addEventListener('keydown', skipByKey);
    return () => document.removeEventListener('keydown', skipByKey);
  }, []);

  // Đang phát mà sang câu mới: cuộn khung lời thoại cho câu nằm giữa khung (không cuộn trang)
  useEffect(() => {
    if (playing) scrollToLine(linesRef.current, nowIndex);
  }, [nowIndex, playing]);

  /**
   * Giây ở chỗ con trỏ trên thanh tua.
   * @param event  sự kiện con trỏ
   * @returns      giây
   */
  const secondsAt = (event: PointerEvent<HTMLDivElement>) => {
    const rect = trackRef.current!.getBoundingClientRect();
    return Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)) * total;
  };

  /**
   * Bấm hoặc bắt đầu kéo trên thanh: tua tới chỗ con trỏ; đang phát thì tạm dừng khi kéo, thả ra phát tiếp.
   * @param event  sự kiện con trỏ
   */
  const startDrag = (event: PointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    if (locked) return;
    const media = mediaRef.current!;
    resumeAfterDragRef.current = !media.paused;
    media.pause();
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
    seek(secondsAt(event));
  };

  /** Thả thanh tua: đang phát trước khi kéo thì phát tiếp. */
  const endDrag = () => {
    if (!dragging) return;
    setDragging(false);
    if (resumeAfterDragRef.current) void mediaRef.current!.play();
  };

  /** Giây đang phát đổi: cập nhật thanh tua, lời thoại, khung; đang phát riêng một đoạn thì tới cuối đoạn là dừng. */
  const followTime = (event: SyntheticEvent<HTMLMediaElement>) => {
    const media = event.currentTarget;
    setPosition(media.currentTime);
    if (stopAtRef.current === null || media.currentTime < stopAtRef.current) return;
    stopAtRef.current = null;
    media.pause();
  };

  /** Toàn màn hình: hình kèm thanh phát; iPhone chỉ cho riêng video. */
  const toggleFullscreen = () => {
    if (document.fullscreenElement) return void document.exitFullscreen();
    if (document.fullscreenEnabled) return void stageRef.current?.requestFullscreen();
    (mediaRef.current as IosVideo | null)?.webkitEnterFullscreen?.();
  };

  const mediaProps = {
    src: mediaUrl,
    preload: 'metadata',
    onLoadedMetadata: (event: SyntheticEvent<HTMLMediaElement>) => {
      const media = event.currentTarget;
      if (Number.isFinite(media.duration)) setDuration(media.duration);
      // Có máy chỉ giải mã được tiếng của video: không có hình thì coi như không phát được
      if (video && !(media as HTMLVideoElement).videoWidth) video.onFailed();
      // Mở kèm đoạn chọn sẵn: có máy bỏ qua lần tua trước khi đọc được thông tin tệp
      if (current) goToHit(current);
    },
    onTimeUpdate: followTime,
    onPlay: () => setPlaying(true),
    onPause: () => setPlaying(false),
  };
  const lockedTitle = locked ? CITE_MESSAGES.frameLocked : undefined;

  return (
    <div className={video ? styles.videoView : styles.transcriptView}>
      <div ref={stageRef} className={video ? styles.videoStage : undefined}>
        {video ? (
          <VideoPicture
            videoRef={mediaRef as RefObject<HTMLVideoElement | null>}
            video={{
              ...mediaProps,
              autoPlay: autoPlays,
              muted,
              onError: video.onFailed,
              'aria-label': `Xem ${fileName}`,
            }}
            hits={frameHits}
            currentId={citeHits?.currentId ?? null}
            pickedBox={pickedFrame?.box ?? null}
            onBox={
              pick &&
              ((box) =>
                pick.onPick(
                  box && {
                    place: {
                      at: Math.round(mediaRef.current!.currentTime * 1000) / 1000,
                      box,
                    },
                    text: '',
                  },
                ))
            }
            onTogglePlay={togglePlay}
          />
        ) : (
          <audio {...mediaProps} ref={mediaRef as RefObject<HTMLAudioElement | null>} hidden />
        )}
        <div className={styles.player}>
          <button
            type="button"
            className={styles.skip}
            aria-label="Lùi 5 giây"
            disabled={locked}
            title={lockedTitle ?? 'Lùi 5 giây (←)'}
            onClick={() => seek(position - SKIP_SECONDS)}
          >
            −5
          </button>
          <button type="button" className={styles.play} aria-label={playing ? 'Dừng' : 'Phát'} disabled={locked} title={lockedTitle} onClick={togglePlay}>
            {playing ? '❚❚' : '▶'}
          </button>
          <button
            type="button"
            className={styles.skip}
            aria-label="Tới 5 giây"
            disabled={locked}
            title={lockedTitle ?? 'Tới 5 giây (→)'}
            onClick={() => seek(position + SKIP_SECONDS)}
          >
            +5
          </button>
          <div
            ref={trackRef}
            className={`${styles.track} ${dragging ? styles.dragging : ''}`}
            title={lockedTitle ?? 'Bấm hoặc kéo để tua'}
            onPointerDown={startDrag}
            onPointerMove={(event) => dragging && seek(secondsAt(event))}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            // Kéo tua trên điện thoại không phải vuốt sang tệp khác
            onTouchStart={(event) => event.stopPropagation()}
          >
            {clockHits.map((clockHit) => {
              const { hit, start, end, frame } = clockHit;
              return (
                <div
                  key={hit.id}
                  data-cite-id={hit.id}
                  className={`${styles.hit} ${frame ? styles.framePin : styles.segment} ${hit.id === citeHits?.currentId ? styles.hitCurrent : ''}`}
                  style={{
                    ...hitStyle(hit),
                    left: `${(start / total) * 100}%`,
                    width: frame ? undefined : `${(Math.max(end - start, 0) / total) * 100}%`,
                  }}
                  title={frame ? `Đoạn trích ở khung hình ${formatClock(start)}` : `Đoạn trích ${formatClock(start)} → ${formatClock(end)}`}
                  onPointerDown={(event) => event.stopPropagation()}
                  // Đang chọn đoạn này rồi mà video đã đi qua: bấm lại thì quay về
                  onClick={() => hit.id === citeHits?.currentId && goToHit(clockHit)}
                />
              );
            })}
            {pickedFrame && <div className={styles.pickPin} style={{ left: `${(pickedFrame.at / total) * 100}%` }} />}
            <div className={styles.head} style={{ left: `${(position / total) * 100}%` }} />
          </div>
          <span className={styles.clock}>
            {formatClock(position)} / {formatClock(total)}
          </span>
          {video && (
            <>
              <button
                type="button"
                className={styles.skip}
                aria-label={muted ? 'Bật tiếng' : 'Tắt tiếng'}
                title={muted ? 'Bật tiếng' : 'Tắt tiếng'}
                onClick={() => setMuted(!muted)}
              >
                {muted ? MEDIA_ICONS.soundOff : MEDIA_ICONS.soundOn}
              </button>
              <button type="button" className={styles.skip} aria-label="Toàn màn hình" title="Toàn màn hình" onClick={toggleFullscreen}>
                {MEDIA_ICONS.fullscreen}
              </button>
            </>
          )}
        </div>
      </div>
      {!lines.length && video?.ask}
      {lines.length > 0 && (
        <div ref={linesRef} className={styles.lines} aria-label="Lời thoại">
          {lines.map((line, index) => {
            const lineHit = lineHitOf(line);
            return (
              <div key={index} className={`${styles.line} ${index === nowIndex ? styles.lineNow : ''}`}>
                {line.start !== null ? (
                  <button type="button" className={styles.time} aria-label={`Phát từ ${formatClock(line.start)}`} onClick={() => seek(line.start!, true)}>
                    {formatClock(line.start)}
                  </button>
                ) : (
                  <span />
                )}
                <p>
                  {lineHit ? (
                    <span
                      data-cite-id={lineHit.hit.id}
                      className={`${styles.hit} ${styles.lineHit} ${lineHit.hit.id === citeHits?.currentId ? styles.hitCurrent : ''}`}
                      style={hitStyle(lineHit.hit)}
                    >
                      {line.text}
                    </span>
                  ) : (
                    line.text
                  )}
                </p>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
