/* Xem đủ khi bị cắt trên màn hình cảm ứng (peek.js của bản mẫu, đổi nhấn giữ thành chạm một lần; docs 09).
   Khối có thuộc tính data-peek (thẻ Theo nhóm; bước Lịch: khối việc của Lịch tuần). Máy tính di chuột thì CSS tự mở rộng, module này chỉ lo cảm ứng.
   - chạm một khối chưa mở rộng: mở rộng (lớp isPeek), cú chạm đó không bấm vào khối
   - chạm lại khối đang mở rộng: bấm như thường (lọc, mở việc)
   - đang mở rộng một khối mà chạm ra ngoài: chỉ thu lại, cú chạm đó không tác động gì lên trang (không bấm, không chọn, không di chuột giả)
   - đang mở rộng mà chạm khối khác: thu khối cũ, mở rộng khối mới
   - kéo để cuộn: không mở rộng
   - khối có data-peek-group (một việc bị cắt thành nhiều đoạn, vd thanh qua nhiều tuần của Lịch tháng): các đoạn cùng nhóm mở / thu cùng nhau, kể cả khi di chuột (linkPeekGroup)
   CSS của khối dùng :global(.isPeek) để hiện phần mở rộng, :global(.isLinked) cho đoạn cùng nhóm khi di chuột. */

const PEEK_SELECTOR = '[data-peek]';
const PEEK_CLASS = 'isPeek';
/** Thời gian bỏ qua cú bấm trình duyệt phát ra sau một cú chạm đã dùng để mở rộng / thu lại */
const SWALLOW_CLICK_MS = 1500;

let pendingTarget: HTMLElement | null = null;
let consumeTouch = false;
let swallowClick = false;
let swallowTimer: ReturnType<typeof setTimeout> | undefined;

/**
 * Khối đang mở rộng.
 * @returns  phần tử có lớp isPeek, không có thì null
 */
const openedPeek = () => document.querySelector<HTMLElement>(`.${PEEK_CLASS}`);

/**
 * Các khối cùng nhóm với một khối (cả chính nó).
 * @param element  khối
 * @returns        các khối có cùng data-peek-group; khối không có nhóm: chỉ nó
 */
function peekGroupOf(element: HTMLElement): HTMLElement[] {
  const group = element.dataset.peekGroup;
  return group ? [...document.querySelectorAll<HTMLElement>(`[data-peek-group="${CSS.escape(group)}"]`)] : [element];
}

/**
 * Di chuột vào / ra một khối có nhóm: bật / tắt lớp isLinked cho các đoạn khác cùng nhóm (đoạn đang trỏ đã mở bằng :hover).
 * @param element  khối đang trỏ
 * @param linked   true: vào, false: ra
 */
export function linkPeekGroup(element: HTMLElement, linked: boolean) {
  peekGroupOf(element).forEach((member) => member !== element && member.classList.toggle('isLinked', linked));
}

/**
 * Thu mọi khối đang mở rộng; bỏ luôn ô đang được chọn (focus) bên trong khối, kẻo khối vẫn mở theo :focus-visible.
 */
function closePeeks() {
  document.querySelectorAll(`.${PEEK_CLASS}`).forEach((element) => {
    element.classList.remove(PEEK_CLASS);
    if (element.contains(document.activeElement) && document.activeElement instanceof HTMLElement) document.activeElement.blur();
  });
}

/**
 * Bỏ qua cú bấm của chính lần chạm này nếu trình duyệt vẫn phát ra; lần chạm mới thì xóa.
 */
function swallowNextClick() {
  swallowClick = true;
  clearTimeout(swallowTimer);
  swallowTimer = setTimeout(() => {
    swallowClick = false;
  }, SWALLOW_CLICK_MS);
}

/**
 * Gắn các bộ nghe sự kiện chạm lên document; gọi một lần khi mở ứng dụng (main.tsx).
 */
export function installTapPeek() {
  // Chạm xuống: chạm ra ngoài khối đang mở thì thu lại; chạm vào khối chưa mở thì chờ nhả tay để mở rộng
  document.addEventListener(
    'touchstart',
    (event) => {
      const touched = event.target instanceof Element ? event.target : null;
      const target = touched?.closest<HTMLElement>(PEEK_SELECTOR) ?? null;
      const opened = openedPeek();
      consumeTouch = false;
      swallowClick = false;

      if (opened && !touched?.closest(`.${PEEK_CLASS}`)) {
        closePeeks();
        consumeTouch = true;
        swallowNextClick();
      }

      pendingTarget = target && !target.classList.contains(PEEK_CLASS) ? target : null;
    },
    { passive: true },
  );

  // Kéo (cuộn trang): không phải chạm để mở rộng
  document.addEventListener(
    'touchmove',
    () => {
      pendingTarget = null;
    },
    { passive: true },
  );

  // Nhả tay: mở rộng khối vừa chạm; cú chạm dùng để mở rộng / thu lại thì chặn chuột giả, chọn (focus) và bấm trình duyệt phát ra sau đó
  document.addEventListener(
    'touchend',
    (event) => {
      if (pendingTarget) {
        closePeeks();
        peekGroupOf(pendingTarget).forEach((member) => member.classList.add(PEEK_CLASS));
        consumeTouch = true;
        swallowNextClick();
      }
      pendingTarget = null;
      if (consumeTouch && event.cancelable) event.preventDefault();
      consumeTouch = false;
    },
    { passive: false },
  );
  document.addEventListener(
    'touchcancel',
    () => {
      pendingTarget = null;
      consumeTouch = false;
    },
    { passive: true },
  );

  // Lưới an toàn: chặn cú bấm của lần chạm đã dùng để mở rộng / thu lại
  window.addEventListener(
    'click',
    (event) => {
      if (!swallowClick) return;
      swallowClick = false;
      event.preventDefault();
      event.stopPropagation();
    },
    true,
  );
}
