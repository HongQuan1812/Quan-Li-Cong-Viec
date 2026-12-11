/* Ghim tin (docs 11, mục Ghim tin): nút 📌 ở đầu tin mở danh sách chọn Ghim vào nhóm <tên> (thẻ Tin tức, có Quản lí tin ở nhóm) / Ghim riêng,
   đã ghim thì chữ đổi thành Bỏ ghim; lưu ngay, lỗi thì báo. Biểu tượng ghim dùng chung cho nút, nhãn Đã ghim, nút Tin đã ghim. */
import { POST_MESSAGES, type Post } from '@qlcv/shared';
import { usePinPost } from '../../api/posts';
import { Icon } from '../../app/pageIcons';
import { RowMenu, type RowMenuItem } from '../../components/RowMenu';
import { useToast } from '../../components/Toast';

/**
 * Biểu tượng ghim (pin của lucide).
 * @param size  cỡ (px)
 * @returns     <svg>
 */
export function PinIcon({ size = 16 }: { size?: number }) {
  return (
    <Icon size={size} strokeWidth={2}>
      <path d="M12 17v5M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" />
    </Icon>
  );
}

/**
 * Tin đã ghim ở chỗ đang xem không: thẻ Tin tức theo ghim vào nhóm, Tin của tôi theo ghim riêng.
 * @param post        tin
 * @param viewTeamId  nhóm đang xem; Tin của tôi: null
 * @returns           true / false
 */
export const isPinnedHere = (post: Post, viewTeamId: string | null) => (viewTeamId === null ? post.pinnedMine : post.pinnedTeam);

/**
 * Nút ghim và danh sách chọn của một tin.
 * @param post          tin
 * @param viewTeamId    nhóm đang xem; Tin của tôi: null (chỉ Ghim riêng)
 * @param viewTeamName  tên nhóm đang xem
 * @returns             nút ghim
 */
export function PostPinMenu({ post, viewTeamId, viewTeamName }: { post: Post; viewTeamId: string | null; viewTeamName: string }) {
  const pinPost = usePinPost();
  const toast = useToast();

  /**
   * Ghim / bỏ ghim, lưu ngay.
   * @param teamId  nhóm; ghim riêng: null
   * @param pinned  ghim hay bỏ ghim
   */
  const pin = (teamId: string | null, pinned: boolean) =>
    pinPost.mutate({ postId: post.id, pinInput: { teamId, pinned } }, { onError: (error) => toast(error instanceof Error ? error.message : POST_MESSAGES.pinFailed, 'error') });

  const items: RowMenuItem[] = [];
  if (viewTeamId !== null && post.canPinTeam) {
    items.push({ label: post.pinnedTeam ? POST_MESSAGES.unpinTeam : POST_MESSAGES.pinTeam(viewTeamName), onSelect: () => pin(viewTeamId, !post.pinnedTeam) });
  }
  items.push({ label: post.pinnedMine ? POST_MESSAGES.unpinMine : POST_MESSAGES.pinMine, onSelect: () => pin(null, !post.pinnedMine) });
  return <RowMenu label={`Ghim tin của ${post.by?.name ?? 'Tài khoản đã xóa'}`} title="Ghim tin" icon={<PinIcon />} items={items} />;
}
