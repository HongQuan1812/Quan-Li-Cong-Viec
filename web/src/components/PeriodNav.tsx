/* Thanh chọn kì (periodNav của bản mẫu): nút kiểu xem Năm / Tháng / Tuần, ‹ Hôm nay ›, chữ kì đang xem; bên phải có thể thêm ô (vd Xem theo ngày).
   Dùng ở khung Công việc theo thành viên; bước 5 (Lịch) dùng lại. Nút Hôm nay khóa khi kì đang xem đã chứa hôm nay. */
import type { ReactNode } from 'react';
import { PERIOD_VIEW_LABEL, PERIOD_VIEWS, periodHas, periodLabel, stepPeriod, vietnamNow, type PeriodView } from '@qlcv/shared';
import { Button } from './Button';
import { Segmented } from './Segmented';
import styles from './PeriodNav.module.css';

/** Kì đang xem: kiểu xem, ngày mốc 'YYYY-MM-DD'. */
export interface Period {
  view: PeriodView;
  date: string;
}

interface PeriodNavProps {
  /** tên riêng của nhóm nút kiểu xem */
  name: string;
  period: Period;
  onChange: (period: Period) => void;
  /** chữ phụ sau chữ của kì, vd âm lịch */
  note?: string;
  /** ô thêm ở cuối thanh, đẩy sang phải */
  extra?: ReactNode;
}

/**
 * Thanh chọn kì.
 * @param props  xem PeriodNavProps
 * @returns      thanh
 */
export function PeriodNav({ name, period, onChange, note, extra }: PeriodNavProps) {
  const today = vietnamNow().slice(0, 10);
  const unit = PERIOD_VIEW_LABEL[period.view];
  const step = (count: number) => onChange({ ...period, date: stepPeriod(period.view, period.date, count) });

  return (
    <div className={styles.nav}>
      <Segmented
        name={name}
        label="Kiểu xem"
        options={PERIOD_VIEWS.map((view) => [view, PERIOD_VIEW_LABEL[view]] as const)}
        value={period.view}
        onChange={(view) => onChange({ ...period, view })}
      />
      <span className={styles.steps}>
        <Button aria-label={`${unit} trước`} onClick={() => step(-1)}>
          ‹
        </Button>
        <Button disabled={periodHas(period.view, period.date, today)} onClick={() => onChange({ ...period, date: today })}>
          Hôm nay
        </Button>
        <Button aria-label={`${unit} sau`} onClick={() => step(1)}>
          ›
        </Button>
      </span>
      <span className={styles.range}>
        <strong>{periodLabel(period.view, period.date)}</strong>
        {note && <span className={styles.note}>{note}</span>}
      </span>
      {extra && <span className={styles.extra}>{extra}</span>}
    </div>
  );
}
