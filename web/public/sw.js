/* Service worker của app: chỉ nhận thông báo đẩy (Web Push, docs 12), không lưu tạm trang.
   Máy chủ gửi PushMessage (shared/src/business-rules/notify.ts) dạng JSON: { title, body, url, tag }.
   Bấm thông báo: đã có tab app thì chuyển tab đó sang trang của thông báo, chưa có thì mở tab mới. */

/** Đường dẫn (phần sau /api) để báo máy chủ đăng kí mới khi trình duyệt tự đổi (NOTIFY_ENDPOINTS.pushDevices). */
const PUSH_DEVICES_API = '/api/notify/push/devices';

// Bản mới của tệp này dùng ngay, không chờ đóng hết tab
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

// Nhận thông báo: hiện lên thiết bị
self.addEventListener('push', (event) => {
  let message = { title: 'Quản lí công việc', body: '', url: '/', tag: 'qlcv' };
  try {
    message = { ...message, ...event.data.json() };
  } catch {
    // Nội dung không phải JSON: hiện tiêu đề mặc định
  }
  event.waitUntil(
    self.registration.showNotification(message.title, { body: message.body, tag: message.tag, icon: '/icon-192.png', data: { url: message.url } }),
  );
});

// Bấm thông báo: mở đúng trang (app dùng hash router: /#<đường dẫn>)
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = new URL(`/#${event.notification.data?.url ?? '/'}`, self.location.origin).href;
  event.waitUntil(
    (async () => {
      const tabs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const tab = tabs.find((client) => new URL(client.url).origin === self.location.origin);
      if (!tab) return self.clients.openWindow(target);
      await tab.focus();
      return tab.navigate(target);
    })(),
  );
});

// Trình duyệt tự đổi đăng kí (hết hạn, đổi khóa): đăng kí lại với cùng khóa, báo máy chủ (cookie đăng nhập đi kèm)
self.addEventListener('pushsubscriptionchange', (event) => {
  const applicationServerKey = event.oldSubscription?.options.applicationServerKey;
  if (!applicationServerKey) return;
  event.waitUntil(
    self.registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey }).then((subscription) =>
      fetch(PUSH_DEVICES_API, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify(subscription.toJSON()) }),
    ),
  );
});
