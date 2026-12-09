/* Mục Nhóm của khung bên phải (shareSec của bản mẫu): trang nguồn, trang tổ hợp. Thuộc nhóm, Chia sẻ cho (tên nhóm bấm được), nút Chia sẻ khi có Chia sẻ nguồn
   ở nhóm sở hữu; thấy qua nhóm được chia sẻ thì ghi chú chỉ xem, trích. */
import type { ReactNode } from 'react';
import type { TaskTeam } from '@qlcv/shared';
import { InfoRowList, PanelSection } from '../../components/InfoPanel';
import { TeamLink, TeamLinkList } from '../teams/TeamLink';
import styles from './OwnerShareSection.module.css';

/** Nguồn / tổ hợp: nhóm sở hữu, nhóm được chia sẻ, quyền chia sẻ, thấy qua nhóm được chia sẻ. */
export interface SharedItem {
  team: TaskTeam;
  shared: TaskTeam[];
  canShare: boolean;
  viaShare: boolean;
}

/**
 * Mục Nhóm.
 * @param item        nguồn / tổ hợp
 * @param noun        'nguồn' / 'tổ hợp', cho dòng ghi chú
 * @param storageKey  khóa nhớ thu gọn mục
 * @param onShare     mở hộp Chia sẻ cho nhóm khác
 * @returns           mục thu gọn được
 */
export function OwnerShareSection({ item, noun, storageKey, onShare }: { item: SharedItem; noun: string; storageKey: string; onShare: () => void }) {
  const shareButton = item.canShare && (
    <button type="button" className={styles.shareButton} onClick={onShare}>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="18" cy="5" r="3" />
        <circle cx="6" cy="12" r="3" />
        <circle cx="18" cy="19" r="3" />
        <path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" />
      </svg>
      Chia sẻ
    </button>
  );
  const rows: [string, ReactNode][] = [
    ['Thuộc nhóm', <TeamLink key="team" team={item.team} />],
    ['Chia sẻ cho', item.shared.length ? <TeamLinkList key="shared" teams={item.shared} /> : <span className={styles.need}>Chưa chia sẻ</span>],
  ];
  return (
    <PanelSection title="Nhóm" action={shareButton} storageKey={storageKey}>
      <InfoRowList rows={rows} />
      {item.viaShare && (
        <p className={styles.note}>
          Nhóm {item.team.name} chia sẻ {noun} này cho nhóm bạn: xem và trích việc được, không sửa, không xóa được.
        </p>
      )}
    </PanelSection>
  );
}
