/* Thả cảm xúc ở một tin: lưu ngay (useReactToPost), lỗi thì báo và trả lại như cũ. */
import type { Post, PostReactionKind } from '@qlcv/shared';
import { useReactToPost } from '../../api/posts';
import { useToast } from '../../components/Toast';
import { useAuth } from '../auth/useAuth';

/**
 * Hàm thả cảm xúc và người đang đăng nhập.
 * @returns  me: mình (tên "Bạn" ở danh sách người đã thả) · react(tin, cảm xúc mới hoặc null, câu báo lỗi)
 */
export function usePostReact() {
  const { user } = useAuth();
  const me = { id: user.id, name: user.name };
  const reactToPost = useReactToPost(me);
  const toast = useToast();

  /**
   * Lưu cảm xúc mới của mình.
   * @param post          tin
   * @param kind          cảm xúc mới; bỏ: null
   * @param errorMessage  câu báo khi lưu lỗi
   */
  const react = (post: Post, kind: PostReactionKind | null, errorMessage: string) =>
    reactToPost.mutate({ post, kind }, { onError: () => toast(errorMessage, 'error') });

  return { me, react };
}
