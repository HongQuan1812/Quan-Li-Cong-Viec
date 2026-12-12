/* Mục Google Drive ở khung Tóm tắt của trang Tôi (docs 06, mục Trang Tôi; docs 08): luôn có, cùng kiểu với mục Nhóm
   (không viền khung, các tài khoản cách nhau bằng đường kẻ ngang). + Thêm tài khoản ở đầu mục; mỗi tài khoản một mục: email (dài thì cắt "…",
   di chuột thấy đủ), số nguồn, tổ hợp, tin · số nhóm đang đọc tệp · số nhóm đã ngừng chia sẻ (bấm để mở danh sách nhóm, mỗi nhóm có Ngừng chia sẻ,
   nhóm cá nhân không có; nhóm đã ngừng chia sẻ ở sau, có Chia sẻ lại), 🔌 Ngắt kết nối. Kết nối, ngắt kết nối, Ngừng chia sẻ, Chia sẻ lại lưu ngay. */
import { Fragment, useState } from 'react';
import { DRIVE_MESSAGES, driveAccountUseParts, driveUsesText, type DriveAccountUses, type DriveTeamUse } from '@qlcv/shared';
import { useDriveAccounts, useReshareDrive } from '../../api/drive';
import { IconButton } from '../../components/FieldList';
import { PanelSection } from '../../components/InfoPanel';
import { LoadError, loadErrorMessage } from '../../components/LoadError';
import { ChevronDownIcon } from '../../components/table/icons';
import { useToast } from '../../components/Toast';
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
  const reshareDrive = useReshareDrive();
  const toast = useToast();

  /** Chia sẻ lại một nhóm: lưu ngay, báo. */
  const reshare = (account: DriveAccountUses, use: DriveTeamUse) =>
    reshareDrive.mutate(
      { accountId: account.id, teamId: use.teamId },
      {
        onSuccess: () => toast(DRIVE_MESSAGES.resharedShare(account.email, use.name), 'success'),
        onError: (error) => toast(error instanceof Error ? error.message : DRIVE_MESSAGES.accountNotFound, 'error'),
      },
    );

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
            const parts = driveAccountUseParts(account.teams, account.stoppedTeams);
            const open = parts.length > 0 && openAccountIds.has(account.id);
            return (
              <li key={account.id} className={teamStyles.item}>
                <strong className={styles.email} title={account.email}>
                  <GoogleDriveIcon />
                  <span>{account.email}</span>
                </strong>
                <div className={styles.foot}>
                  {parts.length ? (
                    <button type="button" className={`${teamStyles.role} ${styles.toggle}`} aria-expanded={open} onClick={() => toggle(account.id)}>
                      {parts.map((part, index) => (
                        <Fragment key={part}>
                          {index > 0 && ' · '}
                          <span>
                            {part}
                            {index === parts.length - 1 && <ChevronDownIcon />}
                          </span>
                        </Fragment>
                      ))}
                    </button>
                  ) : (
                    <span className={teamStyles.role}>Chưa dùng ở nguồn, tin nào</span>
                  )}
                  <IconButton label="Ngắt kết nối" danger onClick={() => setDisconnecting(account)}>
                    <UnplugIcon />
                  </IconButton>
                </div>
                {open && (
                  <ul className={styles.teams} aria-label={`Nhóm dùng Drive ${account.email}`}>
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
                    {account.stoppedTeams.map((use) => (
                      <li key={`stopped-${use.teamId}`}>
                        <div className={styles.teamName}>
                          <span title={use.name}>{use.name}</span>
                          <small>{driveUsesText(use)} · Đã ngừng chia sẻ</small>
                        </div>
                        <button type="button" className={teamStyles.linkButton} disabled={reshareDrive.isPending} onClick={() => reshare(account, use)}>
                          Chia sẻ lại
                        </button>
                      </li>
                    ))}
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
