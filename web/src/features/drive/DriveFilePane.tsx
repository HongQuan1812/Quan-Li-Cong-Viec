/* Khung Google Drive trong khung chọn tệp của form (drivePane, bindDrivePick của bản mẫu): chưa kết nối thì nút Kết nối Google;
   đã kết nối thì mỗi tài khoản một dòng (✓ email, Chọn tệp) và + Thêm tài khoản. Ngắt kết nối chỉ ở trang Tôi.
   Chọn tệp: bản thật mở Google Picker (máy chủ cấp access token ngắn hạn); tài khoản bản giả: Picker giả lập liệt kê tệp Drive mẫu.
   Kết nối lưu ngay, không chờ hoàn tác (docs 09). */
import { useState } from 'react';
import {
  DRIVE_MESSAGES,
  driveFileNameOf,
  fileExtLabel,
  formatDateTime,
  formatFileSize,
  normalizeText,
  sourceTypeOf,
  type DemoDriveFile,
  type DriveAccount,
  type DriveFileChoice,
} from '@qlcv/shared';
import { fetchDrivePicker, useDriveAccounts } from '../../api/drive';
import { Button } from '../../components/Button';
import buttonStyles from '../../components/Button.module.css';
import { useToast } from '../../components/Toast';
import { pickDriveFile } from '../../lib/googlePicker';
import { AddDriveAccountButton } from './AddDriveAccountButton';
import { GoogleDriveIcon } from './driveIcons';
import styles from './DriveFilePane.module.css';

/** Tệp vừa chọn trên Drive: gửi kèm form (choice); tên, cỡ, tài khoản để hiện, kiểm định dạng (máy chủ kiểm lại bằng Google). */
export interface DriveFilePick {
  choice: DriveFileChoice;
  name: string;
  size: number;
  email: string;
}

/**
 * Khung Google Drive.
 * @param onPick  chọn xong một tệp
 * @returns       khung
 */
export function DriveFilePane({ onPick }: { onPick: (picked: DriveFilePick) => void }) {
  const toast = useToast();
  const accounts = useDriveAccounts().data?.accounts;
  const [opening, setOpening] = useState<string | null>(null);
  /* JUST FOR DEMO: START · Picker giả lập của tài khoản bản giả; bản thật: Google Picker */
  const [demo, setDemo] = useState<{ account: DriveAccount; files: DemoDriveFile[] } | null>(null);
  /* JUST FOR DEMO: END */

  /**
   * Bấm Chọn tệp của một tài khoản: hỏi máy chủ mở Picker, chọn một tệp.
   * @param account  tài khoản
   */
  async function choose(account: DriveAccount) {
    setOpening(account.id);
    try {
      const session = await fetchDrivePicker(account.id);
      /* JUST FOR DEMO: START · tài khoản bản giả: mở Picker giả lập */
      if (session.kind === 'demo') return setDemo({ account, files: session.files });
      /* JUST FOR DEMO: END */
      const picked = await pickDriveFile(session).catch(() => {
        throw new Error(DRIVE_MESSAGES.pickerLoadFailed);
      });
      if (picked) onPick({ choice: { accountId: account.id, fileId: picked.id }, name: driveFileNameOf(picked.name, picked.mimeType), size: picked.size, email: account.email });
    } catch (pickError) {
      toast(pickError instanceof Error ? pickError.message : DRIVE_MESSAGES.pickerLoadFailed, 'error');
    } finally {
      setOpening(null);
    }
  }

  if (!accounts) return <p className={styles.hint}>Đang tải…</p>;

  /* JUST FOR DEMO: START */
  if (demo) {
    return (
      <DemoPicker
        account={demo.account}
        files={demo.files}
        onCancel={() => setDemo(null)}
        onPick={(file) => {
          setDemo(null);
          onPick({ choice: { accountId: demo.account.id, fileId: file.id }, name: file.name, size: file.size, email: demo.account.email });
        }}
      />
    );
  }
  /* JUST FOR DEMO: END */

  return (
    <div className={styles.pane}>
      {accounts.length ? (
        <>
          <div className={styles.accounts}>
            {accounts.map((account) => (
              <div key={account.id} className={styles.account}>
                <span className={styles.mail} title={account.email}>
                  <i aria-hidden="true">✓</i>
                  <span>{account.email}</span>
                </span>
                <Button size="sm" disabled={opening !== null} onClick={() => void choose(account)} aria-label={`Chọn tệp trên Drive ${account.email}`}>
                  <GoogleDriveIcon />
                  {opening === account.id ? 'Đang mở…' : 'Chọn tệp'}
                </Button>
              </div>
            ))}
          </div>
          <AddDriveAccountButton className={styles.link} onConnected={(account) => void choose(account)}>
            + Thêm tài khoản
          </AddDriveAccountButton>
        </>
      ) : (
        <AddDriveAccountButton className={buttonStyles.btn} onConnected={(account) => void choose(account)}>
          <GoogleDriveIcon />
          Kết nối Google
        </AddDriveAccountButton>
      )}
      <span className={styles.hint}>{DRIVE_MESSAGES.paneHint}</span>
    </div>
  );
}

/* JUST FOR DEMO: START · Picker giả lập (khung "Chọn tệp trên Google Drive (giả lập)" của bản mẫu): tìm, bấm một tệp để chọn. Bản thật: Google Picker */
/**
 * Picker giả lập: chỉ các định dạng nguồn nhận.
 * @param account   tài khoản đang chọn
 * @param files     tệp Drive mẫu
 * @param onCancel  bấm Hủy
 * @param onPick    bấm một tệp
 * @returns         khung
 */
function DemoPicker({ account, files, onCancel, onPick }: { account: DriveAccount; files: DemoDriveFile[]; onCancel: () => void; onPick: (file: DemoDriveFile) => void }) {
  const [search, setSearch] = useState('');
  const query = normalizeText(search.trim());
  const shown = files.filter((file) => sourceTypeOf(file.name) && (!query || normalizeText(file.name).includes(query)));
  return (
    <div className={styles.box} role="group" aria-label="Chọn tệp trên Google Drive">
      <strong>
        <GoogleDriveIcon /> Chọn tệp trên Google Drive (giả lập)
      </strong>
      <span className={styles.hint}>{account.email}</span>
      <input
        type="search"
        placeholder="Tìm trong Drive"
        aria-label="Tìm tệp trên Drive"
        value={search}
        autoFocus
        onChange={(event) => setSearch(event.target.value)}
        onKeyDown={(event) => event.key === 'Enter' && event.preventDefault()}
      />
      <ul className={styles.files} aria-label="Tệp trên Drive">
        {shown.length ? (
          shown.map((file) => (
            <li key={file.id}>
              <button type="button" onClick={() => onPick(file)}>
                <span className={styles.type}>{fileExtLabel(file.name)}</span>
                <span className={styles.name}>
                  <b>{file.name}</b>
                  <small>
                    {file.folder} · {formatDateTime(file.modifiedAt)}
                  </small>
                </span>
                <span className={styles.size}>{formatFileSize(file.size)}</span>
              </button>
            </li>
          ))
        ) : (
          <li className={styles.none}>Không có tệp khớp.</li>
        )}
      </ul>
      <div className={styles.buttons}>
        <Button variant="ghost" onClick={onCancel}>
          Hủy
        </Button>
      </div>
    </div>
  );
}
/* JUST FOR DEMO: END */
