/* Nút thêm tài khoản Google Drive (trang Tôi; form nguồn, tổ hợp ở 7b, 7c). Lưu ngay, không chờ hoàn tác (docs 09).
   Máy chủ quyết định cách kết nối (GET /drive/accounts trả connectMode): bản thật mở cửa sổ đăng nhập Google (popup);
   bản giả dev-google-drive mở hộp gõ email (như bản mẫu); chưa bật Google thì báo lỗi. */
import { useState, type ReactNode } from 'react';
import { DRIVE_MESSAGES, type DriveAccount } from '@qlcv/shared';
import { useConnectDrive, useDriveAccounts } from '../../api/drive';
import { Modal } from '../../components/Modal';
import { useToast } from '../../components/Toast';
import { GoogleDemoEmailForm } from '../google/GoogleDemoEmailForm';

/**
 * Nút thêm tài khoản kèm hộp gõ email của bản giả.
 * @param className    class của nút (theo chỗ đặt)
 * @param children     chữ / biểu tượng trên nút
 * @param onConnected  gọi khi kết nối xong (vd chọn tệp ngay bằng tài khoản đó)
 * @returns            <button> và hộp thoại
 */
export function AddDriveAccountButton({ className, children, onConnected }: { className?: string; children: ReactNode; onConnected?: (account: DriveAccount) => void }) {
  const toast = useToast();
  const accountsQuery = useDriveAccounts();
  const connectDrive = useConnectDrive();
  const [askingEmail, setAskingEmail] = useState(false);

  /**
   * Kết nối xong: báo, gọi onConnected.
   * @param account  tài khoản vừa kết nối
   */
  const finish = (account: DriveAccount) => {
    toast(DRIVE_MESSAGES.connected(account.email), 'success');
    onConnected?.(account);
  };

  /** Bấm nút: bản giả hỏi email; bản thật mở popup Google; chưa bật Google thì báo. */
  const start = async () => {
    const connectMode = accountsQuery.data?.connectMode;
    if (connectMode === 'demo') return setAskingEmail(true);
    if (connectMode === 'unavailable') return toast(DRIVE_MESSAGES.notConfigured, 'error');
    try {
      finish(await connectDrive.mutateAsync({}));
    } catch (connectError) {
      toast(connectError instanceof Error ? connectError.message : DRIVE_MESSAGES.connectError.failed, 'error');
    }
  };

  return (
    <>
      <button type="button" className={className} onClick={() => void start()} disabled={connectDrive.isPending || !accountsQuery.data}>
        {connectDrive.isPending && !askingEmail ? 'Đang kết nối…' : children}
      </button>
      {/* JUST FOR DEMO: START · hộp gõ email thay cho cửa sổ đăng nhập Google, chỉ khi máy chủ dùng bản giả dev-google-drive */}
      <Modal open={askingEmail} onClose={() => setAskingEmail(false)} title="Thêm tài khoản Google Drive">
        {askingEmail && (
          <GoogleDemoEmailForm
            defaultEmail={accountsQuery.data?.accounts.length ? '' : undefined}
            pending={connectDrive.isPending}
            onClose={() => setAskingEmail(false)}
            connect={async (email) => {
              const account = await connectDrive.mutateAsync({ email });
              setAskingEmail(false);
              finish(account);
            }}
          />
        )}
      </Modal>
      {/* JUST FOR DEMO: END */}
    </>
  );
}
