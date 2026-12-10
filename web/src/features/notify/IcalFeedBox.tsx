/* Mục thu gọn "Dùng Apple Calendar, Outlook?" trong khung Google Calendar (docs 12, mục Kênh Link iCal): ứng dụng lịch khác đăng kí theo dõi
   lịch Công việc bằng link riêng. Chưa bật: nút Tạo link iCal. Đang bật: link một dòng kèm nút biểu tượng Sao chép, Tạo link mới (hỏi lại);
   lần ứng dụng lịch tải gần nhất; nút Đăng kí theo dõi (webcal://), Tắt link (hỏi lại). Lưu ngay, không chờ hoàn tác (docs 09). */
import { useRef, useState } from 'react';
import { CALENDAR_MESSAGES, formatDateTime } from '@qlcv/shared';
import { useCalendarFeed, useCreateCalendarFeed, useRemoveCalendarFeed } from '../../api/calendar';
import { Button } from '../../components/Button';
import buttonStyles from '../../components/Button.module.css';
import { IconButton, IconButtons } from '../../components/FieldList';
import { Modal } from '../../components/Modal';
import { useToast } from '../../components/Toast';
import { Icon } from '../../app/pageIcons';
import { copyText } from '../../lib/copyText';
import { PUSH_TEXT } from './browserPush';
import { HelpBox } from './HelpBox';
import styles from './Notify.module.css';

/** Hộp hỏi lại đang mở: renew = Tạo link mới · remove = Tắt link. */
type FeedConfirm = 'renew' | 'remove' | null;

/** Câu của hai hộp hỏi lại. */
const CONFIRM_TEXT = {
  renew: { title: 'Tạo link mới?', note: 'Link cũ ngừng dùng được. Ứng dụng lịch đang theo dõi link cũ phải đăng kí lại bằng link mới.', action: 'Tạo link mới', pending: 'Đang tạo…' },
  remove: { title: 'Tắt link iCal?', note: 'Ứng dụng lịch đang theo dõi link này sẽ không cập nhật được nữa.', action: 'Tắt link', pending: 'Đang tắt…' },
} as const;

/** @returns biểu tượng hai tờ giấy chồng nhau (Sao chép) */
function CopyIcon() {
  return (
    <Icon size={16} strokeWidth={2}>
      <rect x="9" y="9" width="13" height="13" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </Icon>
  );
}

/** @returns biểu tượng mũi tên xoay vòng (Tạo link mới) */
function RenewIcon() {
  return (
    <Icon size={16} strokeWidth={2}>
      <path d="M21 12a9 9 0 1 1-2.64-6.36L21 8" />
      <path d="M21 3v5h-5" />
    </Icon>
  );
}

/**
 * Mục Dùng Apple Calendar, Outlook? (link iCal).
 * @returns  mục thu gọn
 */
export function IcalFeedBox() {
  const toast = useToast();
  const feed = useCalendarFeed().data?.feed;
  const createFeed = useCreateCalendarFeed();
  const removeFeed = useRemoveCalendarFeed();
  const [confirming, setConfirming] = useState<FeedConfirm>(null);
  const linkRef = useRef<HTMLElement>(null);

  /** Tạo link (lần đầu) hoặc đổi mã (Tạo link mới), báo, đóng hộp. */
  const create = async () => {
    try {
      await createFeed.mutateAsync();
      toast(feed ? CALENDAR_MESSAGES.feedRenewed : CALENDAR_MESSAGES.feedCreated, 'success');
      setConfirming(null);
    } catch (createError) {
      toast(createError instanceof Error ? createError.message : CALENDAR_MESSAGES.feedNotFound, 'error');
    }
  };

  /** Tắt link, báo, đóng hộp. */
  const remove = async () => {
    try {
      await removeFeed.mutateAsync();
      toast(CALENDAR_MESSAGES.feedRemoved, 'success');
      setConfirming(null);
    } catch (removeError) {
      toast(removeError instanceof Error ? removeError.message : CALENDAR_MESSAGES.feedNotFound, 'error');
    }
  };

  /** Sao chép link; trình duyệt không cho thì bôi đen để tự chép. */
  const copy = async () => {
    if (!feed) return;
    if (await copyText(feed.url, linkRef.current)) toast(CALENDAR_MESSAGES.feedCopied, 'success');
    else toast(PUSH_TEXT.copyManual);
  };

  const confirmText = confirming ? CONFIRM_TEXT[confirming] : null;
  const pending = createFeed.isPending || removeFeed.isPending;
  const title = (
    <span className={styles.moreTitle}>
      Dùng Apple Calendar, Outlook?
      {feed && <span className={`${styles.badge} ${styles.badgeOn}`}>Đang bật link iCal</span>}
    </span>
  );

  return (
    <HelpBox title={title} group="notify-calendar-help">
      <p className={styles.helpNote}>
        Ứng dụng lịch nào cũng đăng kí theo dõi được lịch <b>Công việc</b> bằng link iCal riêng của bạn, không cần tài khoản Google. Đổi việc thì lịch tự cập nhật mỗi lần
        ứng dụng lịch tải lại (thường 15 phút tới vài giờ, tùy ứng dụng).
      </p>
      {feed ? (
        <>
          <dl className={styles.details}>
            <dt>Link</dt>
            <dd className={styles.linkBar}>
              <code ref={linkRef} title={feed.url}>
                {feed.url}
              </code>
              <IconButtons>
                <IconButton label="Sao chép link" onClick={() => void copy()}>
                  <CopyIcon />
                </IconButton>
                <IconButton label="Tạo link mới" onClick={() => setConfirming('renew')}>
                  <RenewIcon />
                </IconButton>
              </IconButtons>
            </dd>
            <dt>Ứng dụng lịch tải</dt>
            <dd>{feed.fetchedAt ? `Lần cuối lúc ${formatDateTime(feed.fetchedAt)}` : 'Chưa ứng dụng lịch nào tải.'}</dd>
          </dl>
          <p className={styles.note}>Ai có link cũng xem được lịch việc của bạn. Lộ link thì bấm Tạo link mới.</p>
          <div className={styles.actions}>
            <a className={`${buttonStyles.btn} ${buttonStyles.primary}`} href={feed.url.replace(/^https?:/, 'webcal:')}>
              Đăng kí theo dõi
            </a>
            <Button variant="ghost" onClick={() => setConfirming('remove')}>
              Tắt link
            </Button>
          </div>
        </>
      ) : (
        <div className={styles.actions}>
          <Button variant="primary" onClick={() => void create()} disabled={createFeed.isPending}>
            {createFeed.isPending ? 'Đang tạo…' : 'Tạo link iCal'}
          </Button>
        </div>
      )}

      <Modal open={confirmText !== null} onClose={() => setConfirming(null)} title={confirmText?.title ?? ''}>
        {confirmText && (
          <>
            <p className={styles.dialogNote}>{confirmText.note}</p>
            <div className={styles.dialogActions}>
              <Button variant="ghost" onClick={() => setConfirming(null)} disabled={pending}>
                Hủy
              </Button>
              <Button variant="danger" onClick={() => void (confirming === 'remove' ? remove() : create())} disabled={pending}>
                {pending ? confirmText.pending : confirmText.action}
              </Button>
            </div>
          </>
        )}
      </Modal>
    </HelpBox>
  );
}
