/* Nút tròn "Tin đã ghim" nổi ở góc phải dưới thẻ Tin tức, trang Tin của tôi (như nút Ghi chú nội bộ của Cổng xử lí đơn):
   thanh dính đáy thì đứng lên trên (useFloatingButtonBottom), nút Lên đầu trang đứng bên trái nó (FLOATING_BUTTON_ATTRIBUTE). */
import { useRef, type CSSProperties } from 'react';
import { POST_MESSAGES } from '@qlcv/shared';
import { useFloatingButtonBottom } from '../../lib/useFloatingButtonBottom';
import { FLOATING_BUTTON_ATTRIBUTE } from '../../components/ScrollToTopButton';
import { PinIcon } from './PostPin';
import styles from './PinnedPostsButton.module.css';

/** Khoảng cách mặc định tới đáy màn hình (px): màn hình rộng, màn hình hẹp (như CSS). */
const PINNED_BUTTON_BOTTOM = { wide: 24, narrow: 16 };

/**
 * Nút mở ngăn Tin đã ghim.
 * @param count    số tin đã ghim (0 thì không hiện số)
 * @param onOpen   mở ngăn Tin đã ghim
 * @returns        nút tròn cố định ở góc phải dưới, có số tin ở góc
 */
export function PinnedPostsButton({ count, onOpen }: { count: number; onOpen: () => void }) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const buttonBottom = useFloatingButtonBottom(buttonRef, PINNED_BUTTON_BOTTOM);
  const bottomStyle = buttonBottom === null ? undefined : ({ '--fab-bottom': `${buttonBottom}px` } as CSSProperties);
  const label = `${POST_MESSAGES.pinnedTitle}${count ? ` (${count})` : ''}`;

  return (
    <button
      ref={buttonRef}
      {...{ [FLOATING_BUTTON_ATTRIBUTE]: true }}
      type="button"
      className={styles.fab}
      style={bottomStyle}
      onClick={onOpen}
      aria-label={label}
      title={label}
    >
      <PinIcon size={22} />
      {count > 0 && <span className={styles.badge}>{count}</span>}
    </button>
  );
}
