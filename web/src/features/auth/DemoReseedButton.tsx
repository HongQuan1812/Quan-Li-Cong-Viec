/* JUST FOR DEMO: START · cả file: nút "Khôi phục dữ liệu mẫu" trong menu tài khoản (như bản mẫu), chỉ hiện ở bản dev (VITE_APP_ENV = "dev").
   Bấm: chờ 10 giây hoàn tác rồi máy chủ chạy lại seed (như restart api), đăng nhập thử lại đúng người đang dùng. Bản thật: không có (docs 10). */
import { DEMO_SEED_MESSAGES } from '@qlcv/shared';
import { useReseedDemo } from '../../api/auth';
import { Button } from '../../components/Button';
import { useToast } from '../../components/Toast';
import { useUndoable } from '../undo/UndoProvider';
import { useAuth } from './useAuth';

/** Khóa của việc chờ trong hộp Hoàn tác. */
const RESEED_KEY = 'demo-reseed';

/**
 * Nút Khôi phục dữ liệu mẫu.
 * @param onScheduled  gọi khi đã hẹn giờ (vd đóng menu)
 * @returns            nút; đang chờ / đang chạy thì khóa
 */
export function DemoReseedButton({ onScheduled }: { onScheduled?: () => void }) {
  const { user } = useAuth();
  const undoable = useUndoable();
  const reseed = useReseedDemo();
  const toast = useToast();

  /** Hẹn giờ 10 giây rồi gửi; xong thì báo, lỗi thì báo đỏ. */
  function schedule() {
    undoable.run({
      key: RESEED_KEY,
      message: DEMO_SEED_MESSAGES.action,
      perform: async () => {
        try {
          await reseed.mutateAsync(user.id);
          toast(DEMO_SEED_MESSAGES.done, 'success');
        } catch (error) {
          toast(error instanceof Error ? error.message : DEMO_SEED_MESSAGES.failed, 'error');
        }
      },
    });
    onScheduled?.();
  }

  return (
    <Button disabled={undoable.isPending(RESEED_KEY) || reseed.isPending} onClick={schedule}>
      {reseed.isPending ? 'Đang khôi phục…' : DEMO_SEED_MESSAGES.action}
    </Button>
  );
}
/* JUST FOR DEMO: END */
