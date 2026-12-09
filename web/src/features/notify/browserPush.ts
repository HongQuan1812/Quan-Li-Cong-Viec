/* Thông báo trên thiết bị, phía trình duyệt (docs 12): quyền thông báo của trình duyệt đang dùng, trình duyệt / thiết bị để hướng dẫn đúng chỗ bấm,
   gửi thử ngay trên trình duyệt khi trình duyệt không có Web Push (đăng kí Web Push: pushDevice.ts). */
import { useCallback, useEffect, useState } from 'react';

/** Tình trạng thông báo của trình duyệt này: unsupported · ios (iPhone chưa thêm vào màn hình chính) · default (chưa bật) · denied (đang chặn) · granted (đang bật). */
export type PushPermissionState = 'unsupported' | 'ios' | NotificationPermission;

/** Trình duyệt đang dùng, để hướng dẫn đúng chỗ bấm. */
export type BrowserName = 'Edge' | 'Firefox' | 'Chrome' | 'Safari' | 'trình duyệt';

/** Loại thiết bị đang dùng (máy này xếp đầu trong bảng hướng dẫn). */
export type DeviceKind = 'ios' | 'android' | 'mac' | 'win' | 'other';

/** Câu báo của khung Thông báo trên thiết bị. */
export const PUSH_TEXT = {
  granted: 'Đã bật thông báo trên thiết bị này',
  denied: (browser: BrowserName) => `${browser} đã chặn. Làm theo các bước để mở lại.`,
  askBlocked: 'Trình duyệt không cho hỏi quyền ở đây. Mở app ở tab riêng để bật.',
  stillDenied: 'Vẫn đang chặn. Nhớ tải lại trang sau khi đổi cài đặt.',
  testSent: 'Đã gửi thông báo thử. Không thấy? Xem mục "Vẫn không được?"',
  testPreview: 'Trình duyệt không cho hiện thông báo thật ở đây, đây là bản xem trước trong trang.',
  copied: 'Đã sao chép. Dán vào thanh địa chỉ rồi bấm Enter',
  copyManual: 'Đã bôi đen địa chỉ, bấm Ctrl+C (⌘C trên Mac) để sao chép',
} as const;

/** Thông báo mẫu (Xem mẫu, Gửi thử). */
export const SAMPLE_NOTICE = { title: 'Bạn được giao việc mới', body: 'Rà soát danh sách sinh viên dự thi · hạn 10/12 17:00' } as const;

/** @returns true = iPhone, iPad (iPad đời mới báo là Mac có màn cảm ứng) */
const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/** @returns true = đang mở app từ màn hình chính (PWA) */
const isStandalone = () => matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

/** @returns tình trạng thông báo của trình duyệt này */
export function pushPermissionState(): PushPermissionState {
  if (isIOS() && !isStandalone()) return 'ios';
  if (!('Notification' in window)) return 'unsupported';
  return Notification.permission;
}

/** @returns trình duyệt đang dùng */
export function browserName(): BrowserName {
  const agent = navigator.userAgent;
  if (/Edg\//.test(agent)) return 'Edge';
  if (/Firefox\//.test(agent)) return 'Firefox';
  if (/Chrome\//.test(agent)) return 'Chrome';
  if (/Safari\//.test(agent)) return 'Safari';
  return 'trình duyệt';
}

/** @returns loại thiết bị đang dùng */
export function deviceKind(): DeviceKind {
  const agent = navigator.userAgent;
  if (isIOS()) return 'ios';
  if (/Android/.test(agent)) return 'android';
  if (/Mac/.test(agent)) return 'mac';
  if (/Win/.test(agent)) return 'win';
  return 'other';
}

/** @returns địa chỉ trang cài đặt thông báo của trình duyệt (web không mở thẳng được, người dùng dán vào thanh địa chỉ); Safari, trình duyệt lạ: '' */
export function siteSettingsUrl(): string {
  const urls: Partial<Record<BrowserName, string>> = {
    Chrome: 'chrome://settings/content/notifications',
    Edge: 'edge://settings/content/notifications',
    Firefox: 'about:preferences#privacy',
  };
  return urls[browserName()] ?? '';
}

/**
 * Tình trạng thông báo của trình duyệt này, tự đổi khi người dùng đổi quyền trong cài đặt trình duyệt (trình duyệt có báo).
 * @returns  [tình trạng, hàm kiểm lại]
 */
export function usePushPermission(): [PushPermissionState, () => PushPermissionState] {
  const [state, setState] = useState(pushPermissionState);
  const recheck = useCallback(() => {
    const next = pushPermissionState();
    setState(next);
    return next;
  }, []);

  // Trình duyệt báo quyền đổi (Chrome, Edge, Firefox): kiểm lại
  useEffect(() => {
    let status: PermissionStatus | undefined;
    navigator.permissions
      ?.query({ name: 'notifications' })
      .then((permission) => {
        status = permission;
        permission.onchange = recheck;
      })
      .catch(() => undefined);
    return () => {
      if (status) status.onchange = null;
    };
  }, [recheck]);

  return [state, recheck];
}

/**
 * Gửi một thông báo thử ngay trên trình duyệt này (trình duyệt không có Web Push).
 * @returns  true = đã hiện thông báo thật; false = trình duyệt không cho (vd Chrome trên Android chỉ cho qua service worker)
 */
export function showTestNotice(): boolean {
  try {
    const notice = new Notification(SAMPLE_NOTICE.title, { body: SAMPLE_NOTICE.body, tag: 'qlcv-test' });
    notice.onclick = () => {
      window.focus();
      notice.close();
    };
    return true;
  } catch {
    return false;
  }
}
