/* Mục Google Drive ở khung Tóm tắt của trang Tôi (docs 06, mục Trang Tôi; docs 08): luôn có, cùng kiểu với mục Nhóm
   (không viền khung, các tài khoản cách nhau bằng đường kẻ ngang). + Thêm tài khoản ở đầu mục; mỗi tài khoản một mục: email (dài thì cắt "…",
   di chuột thấy đủ), số nguồn, tổ hợp, tin · số nhóm đang đọc tệp (bấm để mở danh sách nhóm, mỗi nhóm có Ngừng chia sẻ, nhóm cá nhân không có),
   🔌 Ngắt kết nối. Kết nối, ngắt kết nối, Ngừng chia sẻ lưu ngay. Đếm tin: bước 8. */
import { useState } from 'react';
import { driveUsesText, sumDriveUses, type DriveAccountUses } from '@qlcv/shared';
import { useDriveAccounts } from '../../api/drive';
import { IconButton } from '../../components/FieldList';
import { PanelSection } from '../../components/InfoPanel';
import { LoadError, loadErrorMessage } from '../../components/LoadError';
import { ChevronDownIcon } from '../../components/table/icons';
import { AddDriveAccountButton } from '../../features/drive/AddDriveAccountButton';
import { DisconnectDriveDialog } from '../../features/drive/DisconnectDriveDialog';
import { GoogleDriveIcon, UnplugIcon } from '../../features/drive/driveIcons';
import { StopDriveShareDialog, type StopDriveShareTarget } from '../../features/drive/StopDriveShareDialog';
import teamStyles from './MyTeamsSection.module.css';
import styles from './MyDriveSection.module.css';

/** Khóa nhớ thu gọn mục. */
const STORAGE_KEY = 'mePanel.drive.collapsed';

/**
 * Mục Google Drive.
 * @returns  mục thu gọn được, có số tài khoản trên hàng tiêu đề; hộp ngắt kết nối, Ngừng chia sẻ
 */
export function MyDriveSection() {
  const accountsQuery = useDriveAccounts();
  const loadError = loadErrorMessage(accountsQuery);
  const accounts = accountsQuery.data?.accounts ?? [];
  const [openAccountIds, setOpenAccountIds] = useState<ReadonlySet<string>>(new Set());
  const [disconnecting, setDisconnecting] = useState<DriveAccountUses | null>(null);
  const [stopping, setStopping] = useState<StopDriveShareTarget | null>(null);

  /** Mở / thu danh sách nhóm của một tài khoản. */
  const toggle = (accountId: string) =>
    setOpenAccountIds((openIds) => {
      const next = new Set(openIds);
      if (!next.delete(accountId)) next.add(accountId);
      return next;
    });

  return (
    <PanelSection
      title="Google Drive"
      count={accountsQuery.data ? accounts.length : undefined}
      action={<AddDriveAccountButton>+ Thêm tài khoản</AddDriveAccountButton>}
      storageKey={STORAGE_KEY}
    >
      {loadError ? (
        <LoadError message={loadError} compact />
      ) : !accountsQuery.data ? (
        <p className={teamStyles.muted}>Đang tải…</p>
      ) : accounts.length === 0 ? (
        <p className={teamStyles.muted}>Chưa kết nối tài khoản nào.</p>
      ) : (
        <ul className={teamStyles.list}>
          {accounts.map((account) => {
            const open = account.teams.length > 0 && openAccountIds.has(account.id);
            return (
              <li key={account.id} className={teamStyles.item}>
                <strong className={styles.email} title={account.email}>
                  <GoogleDriveIcon />
                  <span>{account.email}</span>
                </strong>
                <div className={styles.foot}>
                  {account.teams.length ? (
                    <button type="button" className={`${teamStyles.role} ${styles.toggle}`} aria-expanded={open} onClick={() => toggle(account.id)}>
                      <span>{driveUsesText(sumDriveUses(account.teams))}</span> ·{' '}
                      <span>
                        {account.teams.length} nhóm
                        <ChevronDownIcon />
                      </span>
                    </button>
                  ) : (
                    <span className={teamStyles.role}>Chưa dùng ở nguồn, tin nào</span>
                  )}
                  <IconButton label="Ngắt kết nối" danger onClick={() => setDisconnecting(account)}>
                    <UnplugIcon />
                  </IconButton>
                </div>
                {open && (
                  <ul className={styles.teams} aria-label={`Nhóm đang đọc Drive ${account.email}`}>
                    {account.teams.map((use) => {
                      const name = use.personal ? 'Cá nhân' : use.name;
                      return (
                        <li key={use.teamId}>
                          <div className={styles.teamName}>
                            <span title={name}>{name}</span>
                            <small>{driveUsesText(use)}</small>
                          </div>
                          {!use.personal && (
                            <button type="button" className={`${teamStyles.linkButton} ${styles.danger}`} onClick={() => setStopping({ account, use })}>
                              Ngừng chia sẻ
                            </button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <DisconnectDriveDialog account={disconnecting} onClose={() => setDisconnecting(null)} />
      <StopDriveShareDialog target={stopping} onClose={() => setStopping(null)} />
    </PanelSection>
  );
}
