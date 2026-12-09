/* Thông báo mẫu ngay trong trang, trông như thông báo của hệ điều hành (Xem mẫu; Gửi thử khi trình duyệt không cho hiện thông báo thật).
   Trượt vào góc trên bên phải, 6 giây sau trượt ra. */
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { PAGE_ICON } from '../../app/pageIcons';
import { SAMPLE_NOTICE } from './browserPush';
import styles from './Notify.module.css';

/** Hiện bao lâu. */
const SHOW_MS = 6000;

/**
 * Thông báo mẫu.
 * @param onDone  gọi khi đã trượt ra hết (trang bỏ thông báo)
 * @returns       khung thông báo gắn vào <body>
 */
export function NoticePreview({ onDone }: { onDone: () => void }) {
  const [shown, setShown] = useState(false);

  // Trượt vào ngay sau khi vẽ, 6 giây sau trượt ra rồi báo xong
  useEffect(() => {
    const showFrame = requestAnimationFrame(() => setShown(true));
    const hideTimer = setTimeout(() => setShown(false), SHOW_MS);
    const doneTimer = setTimeout(onDone, SHOW_MS + 300);
    return () => {
      cancelAnimationFrame(showFrame);
      clearTimeout(hideTimer);
      clearTimeout(doneTimer);
    };
  }, [onDone]);

  return createPortal(
    <div className={`${styles.preview} ${shown ? styles.previewShown : ''}`} role="status">
      <span className={styles.previewIcon}>{PAGE_ICON.myTasks}</span>
      <div>
        <b>{SAMPLE_NOTICE.title}</b>
        <p>{SAMPLE_NOTICE.body}</p>
        <small>Quản lí công việc · bấm để mở việc</small>
      </div>
    </div>,
    document.body,
  );
}
