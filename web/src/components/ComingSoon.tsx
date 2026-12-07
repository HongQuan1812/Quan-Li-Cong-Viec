/* Trang tạm cho các trang chưa làm. Xóa khi mọi trang đã xong. */
import pageStyles from '../styles/page.module.css';
import styles from './ComingSoon.module.css';
import { PageHead } from './PageHead';

/**
 * Khung trang tạm: tên trang và dòng báo sẽ làm ở bước nào.
 * @param title  tên trang, vd "Việc của tôi"
 * @param step   số bước trong plan.md sẽ làm trang này
 * @returns      giao diện trang tạm
 */
export function ComingSoon({ title, step }: { title: string; step: number }) {
  return (
    <div className={pageStyles.page}>
      <PageHead title={title} />
      <section className={styles.card}>
        <p>Trang này sẽ làm ở bước {step}.</p>
      </section>
    </div>
  );
}
