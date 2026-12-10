/* Đánh dấu tin chưa đọc là đã đọc (docs 11, mục Tin chưa đọc), thỏa một trong hai:
   - tin nằm trên màn hình đủ READ_AFTER_MS (ít nhất nửa tin hiện ra; tin cao hơn màn hình: chiếm nửa màn hình); ra khỏi màn hình sớm hơn thì không tính;
   - bấm vào tin (Xem thêm, ảnh, tệp, Phóng to, Tải về, cảm xúc, đường dẫn trong tin): markPostRead;
   - cuộn trong khung xem trước tệp của tin (PDF, Word…) tổng cộng ít nhất một chiều cao khung: useReadOnInnerScroll.
   Gom các tin vừa đọc, chờ một chút rồi gửi một lần; tin đã gửi thì không gửi lại. */
import { useEffect, type RefObject } from 'react';
import { POST_READ_MAX } from '@qlcv/shared';
import { useMarkPostsRead } from '../../api/posts';

/** Tin phải nằm trên màn hình bấy nhiêu mới tính đã đọc (lướt nhanh qua không tính). */
const READ_AFTER_MS = 2000;

/** Chờ bấy nhiêu sau tin vừa đọc cuối cùng rồi mới gửi, để đọc liền nhiều tin chỉ gửi một lần. */
const SEND_DELAY_MS = 800;

/** Cuộn trong khung tệp ít nhất bấy nhiêu (khung thấp hơn: một chiều cao khung) mới tính, để cuộn nhầm vài nấc không tính. */
const INNER_SCROLL_MIN_PX = 200;

/** Các mốc tỉ lệ hiện của một tin để kiểm lại (mỗi 10%). */
const THRESHOLDS = Array.from({ length: 11 }, (_, index) => index / 10);

/** Các tin đã gửi đánh dấu đã đọc trong lần mở app này (nhãn Mới còn tới khi tải lại bảng tin, không gửi lại). */
const sentPostIds = new Set<string>();

/** Các tin đang chờ gửi. */
const waitingPostIds = new Set<string>();
let sendTimer: ReturnType<typeof setTimeout> | undefined;

/** Hàm gửi lên máy chủ của bảng tin đang mở (useMarkReadOnView đặt); không có bảng tin nào: null. */
let sendToServer: ((postIds: string[]) => void) | null = null;

/** Gửi các tin đang chờ (mỗi lần không quá POST_READ_MAX tin; còn thì gửi tiếp lần sau). */
function sendWaiting() {
  clearTimeout(sendTimer);
  if (!sendToServer) return;
  const postIds = [...waitingPostIds].slice(0, POST_READ_MAX);
  for (const postId of postIds) {
    waitingPostIds.delete(postId);
    sentPostIds.add(postId);
  }
  if (postIds.length) sendToServer(postIds);
  if (waitingPostIds.size) sendTimer = setTimeout(sendWaiting, SEND_DELAY_MS);
}

/**
 * Tính một tin là đã đọc: đưa vào hàng chờ gửi. Tin đã gửi, đang chờ thì thôi.
 * @param postId  id tin
 */
export function markPostRead(postId: string) {
  if (sentPostIds.has(postId) || waitingPostIds.has(postId)) return;
  waitingPostIds.add(postId);
  clearTimeout(sendTimer);
  sendTimer = setTimeout(sendWaiting, SEND_DELAY_MS);
}

/**
 * Tin đã hiện đủ để bắt đầu tính giờ.
 * @param entry  kết quả quan sát một tin
 * @returns      true: ít nhất nửa tin hiện ra, hoặc tin chiếm nửa màn hình
 */
function isShownEnough(entry: IntersectionObserverEntry): boolean {
  const neededHeight = Math.min(entry.boundingClientRect.height, window.innerHeight) / 2;
  return entry.isIntersecting && entry.intersectionRect.height >= neededHeight;
}

/**
 * Đánh dấu đã đọc các tin chưa đọc (thẻ có data-unread-post="<id tin>") khi chúng nằm trên màn hình đủ lâu.
 * @param containerRef  khung chứa các tin
 * @param unreadKey     id các tin chưa đọc đang hiện, nối lại: đổi thì quan sát lại
 */
export function useMarkReadOnView(containerRef: RefObject<HTMLElement | null>, unreadKey: string) {
  const markRead = useMarkPostsRead();

  // Bảng tin đang mở là nơi gửi; rời trang thì gửi luôn các tin đang chờ
  useEffect(() => {
    sendToServer = markRead.mutate;
  });
  useEffect(
    () => () => {
      sendWaiting();
      sendToServer = null;
    },
    [],
  );

  // Tin hiện đủ thì bắt đầu tính giờ, ra khỏi màn hình thì thôi; đủ giờ thì tính đã đọc, thôi quan sát tin đó
  useEffect(() => {
    const container = containerRef.current;
    if (!container || !unreadKey) return;
    const timers = new Map<Element, ReturnType<typeof setTimeout>>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const postId = (entry.target as HTMLElement).dataset.unreadPost;
          if (!postId) continue;
          if (!isShownEnough(entry)) {
            clearTimeout(timers.get(entry.target));
            timers.delete(entry.target);
          } else if (!timers.has(entry.target)) {
            const timer = setTimeout(() => {
              observer.unobserve(entry.target);
              markPostRead(postId);
            }, READ_AFTER_MS);
            timers.set(entry.target, timer);
          }
        }
      },
      { threshold: THRESHOLDS },
    );
    for (const element of container.querySelectorAll<HTMLElement>('[data-unread-post]')) observer.observe(element);
    return () => {
      observer.disconnect();
      for (const timer of timers.values()) clearTimeout(timer);
    };
  }, [containerRef, unreadKey]);
}

/**
 * Cuộn trong khung xem trước tệp của một tin chưa đọc (PDF, Word…) tổng cộng ít nhất một chiều cao khung thì tính đã đọc.
 * @param postRef  thẻ của tin
 * @param postId   id tin; tin đã đọc: null (không theo dõi)
 */
export function useReadOnInnerScroll(postRef: RefObject<HTMLElement | null>, postId: string | null) {
  useEffect(() => {
    const postElement = postRef.current;
    if (!postElement || !postId) return;

    // Mỗi khung cuộn: vị trí lần trước, quãng đã cuộn (cộng cả lên lẫn xuống)
    const scrolled = new WeakMap<Element, { lastTop: number; distance: number }>();
    const onScroll = (event: Event) => {
      const frame = event.target;
      if (!(frame instanceof HTMLElement) || frame === postElement) return;
      const state = scrolled.get(frame) ?? { lastTop: frame.scrollTop, distance: 0 };
      state.distance += Math.abs(frame.scrollTop - state.lastTop);
      state.lastTop = frame.scrollTop;
      scrolled.set(frame, state);
      if (state.distance >= Math.max(frame.clientHeight, INNER_SCROLL_MIN_PX)) markPostRead(postId);
    };

    // Sự kiện cuộn không nổi lên: nghe ở pha bắt xuống để thấy mọi khung trong tin
    postElement.addEventListener('scroll', onScroll, { capture: true, passive: true });
    return () => postElement.removeEventListener('scroll', onScroll, { capture: true });
  }, [postRef, postId]);
}
