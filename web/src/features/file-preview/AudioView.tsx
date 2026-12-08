/* Xem ghi âm (bản mẫu: bindAudioPreview, audioPreview, khung fvAudio).
   Có transcript: thanh phát tự vẽ (phát / dừng, lùi / tới 5 giây, bấm hoặc kéo thanh để tua, phím ← →), lời thoại theo mốc giờ,
   câu đang nói sáng lên và tự cuộn tới khi đang phát, bấm mốc giờ để nghe từ câu đó.
   Chưa có transcript: thanh phát của trình duyệt, bên dưới là khung transcript (ask) của trình xem.
   Đoạn trích (Trình Preview, có transcript): đoạn tô trên thanh tua, các câu trong đoạn tô như PDF; chọn đoạn thì tua tới đầu đoạn.
   Chế độ Thêm: bôi đen lời thoại, lấy trọn các câu bị bôi (giờ bắt đầu của câu đầu → giờ kết thúc của câu cuối). */
import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react';
import { formatClock, parseClock, type TranscriptLine } from '@qlcv/shared';
import { hitStyle, type CiteHit, type CiteHits } from './citeHits';
import { useSelectionPick, type CitePick, type PickProps } from './citePick';
import { useObjectUrl } from './useObjectUrl';
import styles from './FilePreview.module.css';

/** Mỗi lần lùi / tới (giây). */
const SKIP_SECONDS = 5;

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

/** Một đoạn trích trên ghi âm: giây bắt đầu, kết thúc. */
interface ClockHit {
  hit: CiteHit;
  start: number;
  end: number;
}

/**
 * Đoạn trích có mốc giờ, theo giây; đoạn đang chọn sau cùng.
 * @param citeHits  đoạn trích
 * @returns         các đoạn
 */
function clockHitsOf(citeHits: CiteHits | undefined): ClockHit[] {
  return (citeHits?.hits ?? [])
    .flatMap((hit) =>
      'start' in hit.place
        ? [
            {
              hit,
              start: parseClock(hit.place.start) ?? 0,
              end: parseClock(hit.place.end) ?? 0,
            },
          ]
        : [],
    )
    .sort((first, second) => Number(first.hit.id === citeHits?.currentId) - Number(second.hit.id === citeHits?.currentId));
}

/**
 * Ghi âm trong trình xem.
 * @param props  xem AudioViewProps
 * @returns      thanh phát kèm lời thoại, hoặc thanh phát của trình duyệt kèm khung transcript
 */
export function AudioView({ blob, fileName, lines, ask, citeHits, pick }: AudioViewProps) {
  const audioUrl = useObjectUrl(blob);
  if (!audioUrl) return null;
  if (lines.length) return <TranscriptPlayer audioUrl={audioUrl} lines={lines} citeHits={citeHits} pick={pick} />;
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
  const start = lines.slice(0, firstIndex + 1).filter((line) => line.start !== null).at(-1)?.start ?? 0;
  const last = picked.at(-1)!;
  const end = Math.max(start, last.end ?? total);
  return { place: { start: formatClock(start), end: formatClock(end) }, text: picked.map((line) => line.text.trim()).join('\n') };
}

/**
 * Thanh phát tự vẽ và lời thoại.
 * @param audioUrl  đường dẫn tạm của ghi âm
 * @param lines     các câu của transcript
 * @param citeHits  đoạn trích tô; không có: không tô
 * @param pick      chế độ Thêm: bôi đen lời thoại để chọn
 * @returns         khung ghi âm có transcript
 */
function TranscriptPlayer({ audioUrl, lines, citeHits, pick }: { audioUrl: string; lines: TranscriptLine[]; citeHits?: CiteHits; pick?: PickProps }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const linesRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const resumeAfterDragRef = useRef(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [dragging, setDragging] = useState(false);

  // Thời lượng: theo tệp; chưa đọc được thì tạm theo mốc cuối của transcript
  const total = duration || Math.max(1, ...lines.map((line) => (line.start ?? 0) + 1));
  const nowIndex = lines.findIndex((line) => line.start !== null && position >= line.start && position < (line.end ?? total));
  const clockHits = clockHitsOf(citeHits);
  useSelectionPick(linesRef, pick && ((range) => linePickOf(range, [...(linesRef.current?.children ?? [])], lines, total)), pick?.onPick);
  /** Đoạn trích chứa một câu (câu bắt đầu từ mốc đầu tới trước mốc cuối của đoạn); đoạn đang chọn thắng. */
  const lineHitOf = (line: TranscriptLine) =>
    line.start === null ? undefined : clockHits.filter(({ start, end }) => line.start! >= start && (line.start! < end || line.start === start)).at(-1);

  /**
   * Tua tới một giây.
   * @param seconds  giây cần tới (ngoài khoảng thì kẹp lại)
   * @param play     phát luôn (bấm mốc giờ)
   */
  const seek = (seconds: number, play = false) => {
    const audio = audioRef.current!;
    audio.currentTime = Math.max(0, Math.min(seconds, total));
    setPosition(audio.currentTime);
    if (play) void audio.play();
  };

  // Chọn một đoạn trích: tua tới đầu đoạn (không phát), cuộn câu đầu của đoạn vào giữa khung
  const currentStart = clockHits.find(({ hit }) => hit.id === citeHits?.currentId)?.start;
  useEffect(() => {
    const audio = audioRef.current;
    if (currentStart === undefined || !audio) return;
    audio.currentTime = currentStart;
    setPosition(currentStart);
    const box = linesRef.current;
    const line = box?.children[lines.findIndex((transcriptLine) => transcriptLine.start !== null && transcriptLine.start >= currentStart)] as
      HTMLElement | undefined;
    if (box && line)
      box.scrollTo({
        top: box.scrollTop + line.getBoundingClientRect().top - box.getBoundingClientRect().top - (box.clientHeight - line.offsetHeight) / 2,
        behavior: 'smooth',
      });
  }, [currentStart, citeHits?.currentId, lines]);

  /** Phát / dừng; đã tới cuối thì phát lại từ đầu. */
  const togglePlay = () => {
    const audio = audioRef.current!;
    if (!audio.paused) return audio.pause();
    if (audio.ended) audio.currentTime = 0;
    void audio.play();
  };

  // Phím ← →: lùi / tới 5 giây (trừ khi đang gõ)
  useEffect(() => {
    const skipByKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLElement && event.target.closest('input, textarea, [contenteditable="true"]')) return;
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
      event.preventDefault();
      const audio = audioRef.current!;
      audio.currentTime = Math.max(0, audio.currentTime + (event.key === 'ArrowLeft' ? -SKIP_SECONDS : SKIP_SECONDS));
      setPosition(audio.currentTime);
    };
    document.addEventListener('keydown', skipByKey);
    return () => document.removeEventListener('keydown', skipByKey);
  }, []);

  // Đang phát mà sang câu mới: cuộn khung lời thoại cho câu nằm giữa khung (không cuộn trang)
  useEffect(() => {
    const box = linesRef.current;
    const line = box?.children[nowIndex] as HTMLElement | undefined;
    if (!playing || !box || !line) return;
    box.scrollTo({
      top: box.scrollTop + line.getBoundingClientRect().top - box.getBoundingClientRect().top - (box.clientHeight - line.offsetHeight) / 2,
      behavior: 'smooth',
    });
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
    const audio = audioRef.current!;
    resumeAfterDragRef.current = !audio.paused;
    audio.pause();
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
    seek(secondsAt(event));
  };

  /** Thả thanh tua: đang phát trước khi kéo thì phát tiếp. */
  const endDrag = () => {
    setDragging(false);
    if (resumeAfterDragRef.current) void audioRef.current!.play();
  };

  return (
    <div className={styles.transcriptView}>
      <audio
        ref={audioRef}
        src={audioUrl}
        preload="metadata"
        hidden
        onLoadedMetadata={(event) => Number.isFinite(event.currentTarget.duration) && setDuration(event.currentTarget.duration)}
        onTimeUpdate={(event) => setPosition(event.currentTarget.currentTime)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
      />
      <div className={styles.player}>
        <button type="button" className={styles.skip} aria-label="Lùi 5 giây" title="Lùi 5 giây (←)" onClick={() => seek(position - SKIP_SECONDS)}>
          −5
        </button>
        <button type="button" className={styles.play} aria-label={playing ? 'Dừng' : 'Phát'} onClick={togglePlay}>
          {playing ? '❚❚' : '▶'}
        </button>
        <button type="button" className={styles.skip} aria-label="Tới 5 giây" title="Tới 5 giây (→)" onClick={() => seek(position + SKIP_SECONDS)}>
          +5
        </button>
        <div
          ref={trackRef}
          className={`${styles.track} ${dragging ? styles.dragging : ''}`}
          title="Bấm hoặc kéo để tua"
          onPointerDown={startDrag}
          onPointerMove={(event) => dragging && seek(secondsAt(event))}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
        >
          {clockHits.map(({ hit, start, end }) => (
            <div
              key={hit.id}
              data-cite-id={hit.id}
              className={`${styles.hit} ${styles.segment} ${hit.id === citeHits?.currentId ? styles.hitCurrent : ''}`}
              style={{
                ...hitStyle(hit),
                left: `${(start / total) * 100}%`,
                width: `${(Math.max(end - start, 0) / total) * 100}%`,
              }}
              title={`Đoạn trích ${formatClock(start)} → ${formatClock(end)}`}
              onPointerDown={(event) => event.stopPropagation()}
            />
          ))}
          <div className={styles.head} style={{ left: `${(position / total) * 100}%` }} />
        </div>
        <span className={styles.clock}>
          {formatClock(position)} / {formatClock(total)}
        </span>
      </div>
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
    </div>
  );
}
