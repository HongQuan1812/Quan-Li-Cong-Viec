/* Đăng kí Web Push của trình duyệt này (docs 12): service worker (public/sw.js), đăng kí với dịch vụ thông báo của trình duyệt bằng khóa VAPID của máy chủ. */

/** Đường dẫn của service worker (web/public/sw.js). */
const SERVICE_WORKER_URL = '/sw.js';

/** @returns true = trình duyệt này nhận được thông báo đẩy (có service worker, Push API, trang chạy HTTPS) */
export function webPushSupported(): boolean {
  return window.isSecureContext && 'serviceWorker' in navigator && 'PushManager' in window;
}

/**
 * Khóa base64url → byte (applicationServerKey của Push API).
 * @param key  khóa công khai VAPID của máy chủ
 * @returns    byte của khóa
 */
function keyBytes(key: string): Uint8Array<ArrayBuffer> {
  const base64 = (key + '='.repeat((4 - (key.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
}

/**
 * Hai khóa giống nhau không.
 * @param saved     khóa của đăng kí đang có (null: trình duyệt không cho biết)
 * @param expected  khóa của máy chủ
 * @returns         true = giống
 */
function sameKey(saved: ArrayBuffer | null, expected: Uint8Array): boolean {
  if (!saved) return false;
  const savedBytes = new Uint8Array(saved);
  return savedBytes.length === expected.length && savedBytes.every((byte, index) => byte === expected[index]);
}

/**
 * Đăng kí nhận thông báo đẩy trên trình duyệt này: cài service worker, dùng lại đăng kí đang có
 * (đăng kí bằng khóa khác, vd máy chủ đổi khóa, thì bỏ rồi đăng kí lại). Cần quyền thông báo đã bật.
 * @param publicKey  khóa công khai VAPID của máy chủ
 * @returns          đăng kí để gửi lên máy chủ (endpoint, keys)
 */
export async function subscribeThisDevice(publicKey: string): Promise<PushSubscriptionJSON> {
  await navigator.serviceWorker.register(SERVICE_WORKER_URL);
  const registration = await navigator.serviceWorker.ready;
  const key = keyBytes(publicKey);

  let subscription = await registration.pushManager.getSubscription();
  if (subscription && !sameKey(subscription.options.applicationServerKey, key)) {
    await subscription.unsubscribe();
    subscription = null;
  }
  subscription ??= await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  return subscription.toJSON();
}

/** @returns địa chỉ nhận của trình duyệt này; chưa đăng kí: null */
export async function thisDeviceEndpoint(): Promise<string | null> {
  if (!webPushSupported()) return null;
  const registration = await navigator.serviceWorker.getRegistration();
  return (await registration?.pushManager.getSubscription())?.endpoint ?? null;
}
