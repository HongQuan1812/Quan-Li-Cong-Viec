/* Trang tạm của bước Nền móng: cho thấy giao diện gọi được backend. Bước Khung trang thay bằng Việc của tôi. */
import { useHealth } from '../../api/health';
import styles from './HomePage.module.css';

/**
 * Trang chủ tạm.
 * @returns  tên app, tình trạng máy chủ (đang hỏi / đã trả lời / lỗi)
 */
export function HomePage() {
  const health = useHealth();
  const status = health.isPending
    ? 'Đang hỏi máy chủ…'
    : health.isError
      ? `Không gọi được máy chủ: ${health.error.message}`
      : 'Máy chủ đang trả lời, nối được database.';
  return (
    <main className={styles.page}>
      <h1 className={styles.title}>Quản lý công việc</h1>
      <p className={styles.status} role="status">
        {status}
      </p>
    </main>
  );
}
