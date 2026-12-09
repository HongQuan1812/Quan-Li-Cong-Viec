/* Mục Google Drive ở khung Tóm tắt của trang Tôi (docs 06, mục Trang Tôi; docs 08): luôn có, cùng kiểu với mục Nhóm
   (không viền khung, các tài khoản cách nhau bằng đường kẻ ngang). + Thêm tài khoản ở đầu mục; mỗi tài khoản một mục: email (dài thì cắt "…",
   di chuột thấy đủ), 🔌 Ngắt kết nối. Kết nối, ngắt kết nối lưu ngay. Bước 7d thêm: số nguồn, tổ hợp, tin theo nhóm, Ngừng chia sẻ. */
import { useState } from 'react';
import type { DriveAccount } from '@qlcv/shared';
import { useDriveAccounts } from '../../api/drive';
import { IconButton } from '../../components/FieldList';
import { PanelSection } from '../../components/InfoPanel';
import { LoadError, loadErrorMessage } from '../../components/LoadError';
import { AddDriveAccountButton } from '../../features/drive/AddDriveAccountButton';
import { DisconnectDriveDialog } from '../../features/drive/DisconnectDriveDialog';
import { GoogleDriveIcon, UnplugIcon } from '../../features/drive/driveIcons';
import teamStyles from './MyTeamsSection.module.css';
import styles from './MyDriveSection.module.css';

/** Khóa nhớ thu gọn mục. */
const STORAGE_KEY = 'mePanel.drive.collapsed';

/**
 * Mục Google Drive.
 * @returns  mục thu gọn được, có số tài khoản trên hàng tiêu đề; hộp ngắt kết nối
 */
export function MyDriveSection() {
  const accountsQuery = useDriveAccounts();
  const loadError = loadErrorMessage(accountsQuery);
  const accounts = accountsQuery.data?.accounts ?? [];
  const [disconnecting, setDisconnecting] = useState<DriveAccount | null>(null);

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
          {accounts.map((account) => (
            <li key={account.id} className={teamStyles.item}>
              <strong className={styles.email} title={account.email}>
                <GoogleDriveIcon />
                <span>{account.email}</span>
              </strong>
              <div className={styles.foot}>
                <span className={teamStyles.role}>Chưa dùng ở nguồn, tin nào</span>
                <IconButton label="Ngắt kết nối" danger onClick={() => setDisconnecting(account)}>
                  <UnplugIcon />
                </IconButton>
              </div>
            </li>
          ))}
        </ul>
      )}
      <DisconnectDriveDialog account={disconnecting} onClose={() => setDisconnecting(null)} />
    </PanelSection>
  );
}
