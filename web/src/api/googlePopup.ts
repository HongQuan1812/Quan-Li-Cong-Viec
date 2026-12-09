/* Kết nối một dịch vụ Google trong cửa sổ popup (Google Drive, Google Calendar; chép từ Sao lưu của Cổng xử lí đơn):
   mở đường dẫn sang Google máy chủ trả, chờ trang callback gửi kết quả (postMessage cho cửa sổ này và BroadcastChannel cùng tên với loại tin). */
import { GOOGLE_CONNECT_MESSAGES, type GoogleConnectError } from '@qlcv/shared';
import type { z } from 'zod';

/** Popup đã đóng thì còn chờ tin muộn bao lâu (trang callback gửi tin rồi mới tự đóng), mili giây. */
const POPUP_CLOSED_GRACE_MS = 1000;

/** Một dịch vụ kết nối bằng popup. */
export interface GooglePopupTarget<Account> {
  /** tên cửa sổ popup, vd 'qlcv-google-drive' */
  windowName: string;
  /** loại tin trang callback gửi, cũng là tên BroadcastChannel */
  messageType: string;
  /** schema của tin */
  messageSchema: z.ZodType<{ ok: true; account: Account } | { ok: false; error: GoogleConnectError }>;
  /** câu báo khi lỗi */
  connectError: Record<GoogleConnectError, string>;
}

/**
 * Mở popup sang Google rồi chờ trang callback báo kết quả.
 * @param url     đường dẫn sang Google
 * @param target  dịch vụ
 * @returns       tài khoản đã kết nối
 * @throws        trình duyệt chặn popup, bấm Hủy ở Google, kết nối lỗi, hoặc đóng popup trước khi xong
 */
export function connectInPopup<Account>(url: string, target: GooglePopupTarget<Account>): Promise<Account> {
  return new Promise((resolve, reject) => {
    const popup = window.open(url, target.windowName, 'width=520,height=680');
    if (!popup) {
      reject(new Error(GOOGLE_CONNECT_MESSAGES.popupBlocked));
      return;
    }
    const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(target.messageType);
    let closedTimer: ReturnType<typeof setInterval> | undefined;
    let graceTimer: ReturnType<typeof setTimeout> | undefined;

    // Dọn dẹp khi đã có kết quả
    const finish = () => {
      window.removeEventListener('message', onWindowMessage);
      channel?.close();
      clearInterval(closedTimer);
      clearTimeout(graceTimer);
    };

    // Nhận tin (chỉ tin đúng dạng); lỗi thì báo câu theo loại lỗi
    const receive = (received: unknown) => {
      const parsed = target.messageSchema.safeParse(received);
      if (!parsed.success) return;
      finish();
      if (parsed.data.ok) resolve(parsed.data.account);
      else reject(new Error(target.connectError[parsed.data.error]));
    };
    const onWindowMessage = (event: MessageEvent) => {
      if (event.origin === window.location.origin) receive(event.data);
    };
    window.addEventListener('message', onWindowMessage);
    if (channel) channel.onmessage = (event: MessageEvent) => receive(event.data);

    // Popup đóng mà chưa có tin (chờ thêm một chút cho tin muộn) thì coi như bỏ
    closedTimer = setInterval(() => {
      if (!popup.closed) return;
      clearInterval(closedTimer);
      graceTimer = setTimeout(() => {
        finish();
        reject(new Error(GOOGLE_CONNECT_MESSAGES.popupClosed));
      }, POPUP_CLOSED_GRACE_MS);
    }, 500);
  });
}
