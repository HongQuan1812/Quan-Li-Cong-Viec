/* Hàng thống kê đầu trang (statsRow, statsSolo, statsButton, statsSheet của bản mẫu; docs 09): thẻ Phân công (Theo trạng thái, Theo nhóm công việc),
   Việc của tôi (thêm Theo nhóm, ba khung). Đủ chỗ thì các khung nằm cùng một hàng. Màn hình hẹp (dưới 1100 px; ba khung: dưới 1300 px) thì hàng ẩn đi:
   khung Theo nhóm công việc vẫn nằm ở trang, nút Thống kê ở đầu Danh sách công việc mở mọi khung trong khung trượt từ phải
   (đang lọc theo một ô thống kê thì nút có chấm xanh). Màn hình rộng ra thì khung trượt tự đóng. */
import { useEffect, useState, type ReactNode } from 'react';
import { Button, ButtonLabel } from '../../components/Button';
import { Sheet } from '../../components/Sheet';
import { useMediaQuery } from '../../lib/useMediaQuery';
import styles from './TaskStats.module.css';

/** Biểu tượng biểu đồ cột của nút Thống kê. */
const CHART_ICON = (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 20h16" />
    <path d="M7 16v-5" />
    <path d="M12 16V6" />
    <path d="M17 16v-8" />
  </svg>
);

/**
 * Hàng thống kê đang hiện hay đã thay bằng nút Thống kê, khung trượt đang mở không.
 * @param three  ba khung (Việc của tôi): cần rộng hơn mới vừa một hàng
 * @returns      three, narrow (hàng ẩn, có nút Thống kê), open, setOpen
 */
export function useTaskStatsLayout(three: boolean) {
  const narrow = useMediaQuery(three ? '(max-width:1300px)' : '(max-width:1100px)');
  const [open, setOpen] = useState(false);

  // Màn hình rộng ra, hàng thống kê hiện lại: đóng khung trượt
  useEffect(() => {
    if (!narrow) setOpen(false);
  }, [narrow]);

  return { three, narrow, open: open && narrow, setOpen };
}

/** Bố cục hàng thống kê (useTaskStatsLayout). */
export type TaskStatsLayout = ReturnType<typeof useTaskStatsLayout>;

interface TaskStatsProps {
  layout: TaskStatsLayout;
  /** các khung của hàng, theo thứ tự */
  cards: ReactNode;
  /** khung vẫn nằm ở trang khi hàng ẩn (Theo nhóm công việc) */
  solo: ReactNode;
}

/**
 * Hàng thống kê; màn hình hẹp: khung nằm riêng ở trang và khung trượt Thống kê.
 * @param props  xem TaskStatsProps
 * @returns      hàng khung, hoặc khung riêng + khung trượt
 */
export function TaskStats({ layout, cards, solo }: TaskStatsProps) {
  if (!layout.narrow) return <div className={`${styles.row} ${layout.three ? styles.three : ''}`}>{cards}</div>;
  return (
    <>
      <div className={styles.solo}>{solo}</div>
      <Sheet open={layout.open} onClose={() => layout.setOpen(false)} title="Thống kê">
        {/* chỉ dựng các khung khi mở, để khung Theo nhóm công việc không có hai bản cùng lúc */}
        <div className={styles.sheet}>{layout.open && cards}</div>
      </Sheet>
    </>
  );
}

/**
 * Nút Thống kê ở đầu Danh sách công việc: chỉ có khi hàng thống kê ẩn.
 * @param layout  bố cục hàng thống kê
 * @param active  đang lọc theo một ô thống kê (chấm xanh)
 * @returns       nút, hoặc null
 */
export function StatsButton({ layout, active }: { layout: TaskStatsLayout; active: boolean }) {
  if (!layout.narrow) return null;
  return (
    <Button className={styles.statsButton} aria-label="Thống kê" title={`${active ? 'Đang lọc theo thống kê. ' : ''}Xem thống kê`} onClick={() => layout.setOpen(true)}>
      {CHART_ICON}
      <ButtonLabel narrowHidden>Thống kê</ButtonLabel>
      {active && <i className={styles.dot} aria-label="đang lọc" />}
    </Button>
  );
}
