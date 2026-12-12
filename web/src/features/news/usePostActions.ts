/* Đăng, sửa, xóa tin, gỡ tin khỏi nhóm nhận (docs 11) chờ 10 giây hoàn tác rồi mới gửi (docs 09). Đặt ngoài hộp Đăng tin vì hộp đóng ngay khi bấm Đăng.
   Nguồn, tổ hợp mới thêm ở khung Gắn việc, nguồn, tổ hợp lưu lúc gửi (trước tin); Hoàn tác thì không lưu.
   Trong lúc chờ: tin mới hiện mờ ở đầu bảng tin các nhóm của nó, ghi "Đang chờ đăng"; tin đang xóa / gỡ mờ đi, ghi "Đang chờ xóa" / "Đang chờ gỡ". */
import { useSyncExternalStore } from 'react';
import { POST_MESSAGES, reactionsByKind, vietnamNow, type Post, type TaskTeam } from '@qlcv/shared';
import { useCreatePost, useDeletePost, useUnsharePost, useUpdatePost } from '../../api/posts';
import { useToast } from '../../components/Toast';
import { createKeyStore } from '../../lib/keyStore';
import { useAuth } from '../auth/useAuth';
import { useCreateGroupFromForm } from '../source-groups/useSourceGroupActions';
import { useCreateSourceFromForm } from '../sources/useCreateSourceFromForm';
import type { NewSourceFile } from '../sources/newSourceFile';
import { useUndoable } from '../undo/UndoProvider';
import { newLinkIndex, type PostLinksValue } from './PostLinkField';

/** Tin mới đang chờ đăng: tin dựng tạm để hiện, tệp vừa chọn (từ máy, Drive). */
export interface WaitingPost {
  post: Post;
  files: readonly NewSourceFile[];
}

/** Các tin đang chờ đăng, mới nhất ở đầu (ngoài React: hộp đóng rồi vẫn còn). */
let waitingPosts: readonly WaitingPost[] = [];
const waitingListeners = new Set<() => void>();

/**
 * Đổi danh sách tin chờ đăng rồi báo cho các bảng tin đang nghe.
 * @param next  danh sách mới
 */
function setWaitingPosts(next: readonly WaitingPost[]) {
  waitingPosts = next;
  waitingListeners.forEach((listener) => listener());
}

/**
 * Tin đang chờ đăng hiện ở một bảng tin: tin của nhóm hoặc chia sẻ cho nhóm (Tin của tôi: mọi tin chờ đăng).
 * @param viewTeamId  thẻ Tin tức của nhóm đang xem; Tin của tôi: null
 * @returns           các tin chờ đăng, mới nhất ở đầu
 */
export function useWaitingPosts(viewTeamId: string | null): readonly WaitingPost[] {
  const all = useSyncExternalStore(
    (listener) => {
      waitingListeners.add(listener);
      return () => waitingListeners.delete(listener);
    },
    () => waitingPosts,
  );
  return viewTeamId === null ? all : all.filter(({ post }) => post.team.id === viewTeamId || post.shared.some((team) => team.id === viewTeamId));
}

/** Tin đang chờ xóa (khóa: id tin), đang chờ gỡ (khóa: id tin@id nhóm). */
const deleting = createKeyStore();
const unsharing = createKeyStore();

/** Khóa ở thanh Hoàn tác của xóa / gỡ một tin. */
const deleteKey = (postId: string) => `xoa-tin:${postId}`;
const unshareKey = (postId: string, teamId: string) => `go-tin:${postId}@${teamId}`;

/**
 * Trạng thái chờ của một tin trên bảng tin.
 * @param postId      id tin
 * @param viewTeamId  thẻ Tin tức của nhóm đang xem; Tin của tôi: null (không có gỡ)
 * @returns           'delete' đang chờ xóa · 'unshare' đang chờ gỡ khỏi nhóm này · null không chờ
 */
export function usePostPending(postId: string, viewTeamId: string | null): 'delete' | 'unshare' | null {
  const isDeleting = deleting.useHas(deleteKey(postId));
  const isUnsharing = unsharing.useHas(unshareKey(postId, viewTeamId ?? ''));
  return isDeleting ? 'delete' : isUnsharing && viewTeamId !== null ? 'unshare' : null;
}

/** Những gì hộp Đăng tin / Sửa tin gửi; việc, nguồn, tổ hợp gắn vào tin theo thứ tự chọn (kèm tên để hiện tin chờ đăng), nguồn / tổ hợp mới chưa lưu. */
export interface PostFormResult extends PostLinksValue {
  /** đăng: nhóm sở hữu (Cá nhân: null) */
  teamId: string | null;
  text: string;
  /** các nhóm tích ở Chia sẻ cho, kèm tên (để hiện tin chờ đăng) */
  sharedTeams: TaskTeam[];
  /** sửa: tệp giữ lại theo thứ tự */
  keepFileIds: string[];
  /** tệp mới (tải lên từ máy hoặc chọn trên Drive), thêm vào cuối */
  files: NewSourceFile[];
}

/**
 * Id của các thứ đang gắn: thứ mới chưa lưu thì lưu (theo thứ tự) rồi lấy id.
 * @param links   nguồn / tổ hợp đang gắn (id tạm: mới)
 * @param drafts  nguồn / tổ hợp mới thêm trong form
 * @param create  lưu một thứ mới
 * @returns       id theo thứ tự
 */
async function savedIdsOf<Draft>(links: readonly { id: string }[], drafts: readonly Draft[], create: (draft: Draft) => Promise<{ id: string }>): Promise<string[]> {
  const ids: string[] = [];
  for (const { id } of links) {
    const index = newLinkIndex(id);
    ids.push(index === null ? id : (await create(drafts[index]!)).id);
  }
  return ids;
}

/**
 * Các thao tác ghi tin.
 * @returns  scheduleCreate, scheduleSave, scheduleDelete, scheduleUnshare
 */
export function usePostActions() {
  const toast = useToast();
  const undoable = useUndoable();
  const { user } = useAuth();
  const createPost = useCreatePost();
  const updatePost = useUpdatePost();
  const deletePost = useDeletePost();
  const unsharePost = useUnsharePost();
  const createSource = useCreateSourceFromForm();
  const createGroup = useCreateGroupFromForm();

  /**
   * Các ô gửi lên máy chủ chung cho đăng và sửa: nội dung, Chia sẻ cho, việc, nguồn, tổ hợp đã gắn (lưu nguồn, tổ hợp mới trước).
   * @param result  những gì hộp gửi
   * @returns       một phần trường 'post'
   */
  const postInputOf = async (result: PostFormResult) => ({
    text: result.text,
    sharedTeamIds: result.sharedTeams.map((team) => team.id),
    taskIds: result.tasks.map((task) => task.id),
    sourceIds: await savedIdsOf(result.sources, result.newSources, createSource.create),
    groupIds: await savedIdsOf(result.groups, result.newGroups, createGroup.create),
  });

  /**
   * Gửi, báo kết quả.
   * @param request  gọi API
   * @param done     câu báo khi xong
   */
  async function send(request: () => Promise<unknown>, done: string) {
    try {
      await request();
      toast(done, 'success');
    } catch (error) {
      toast(error instanceof Error ? error.message : POST_MESSAGES[422], 'error');
    }
  }

  /**
   * Đăng tin: tin hiện mờ ở đầu bảng tin trong lúc chờ.
   * @param owner   nhóm sở hữu (tên, Cá nhân)
   * @param result  những gì hộp gửi
   */
  function scheduleCreate(owner: TaskTeam, result: PostFormResult) {
    const key = `dang-tin:${Date.now()}`;
    const waiting: WaitingPost = {
      post: {
        id: key,
        team: owner,
        shared: result.sharedTeams,
        by: { id: user.id, name: user.name },
        at: vietnamNow(),
        editedAt: null,
        text: result.text.trim(),
        files: [],
        tasks: result.tasks,
        sources: result.sources,
        groups: result.groups,
        reactions: reactionsByKind(() => []),
        myReaction: null,
        canEdit: false,
        canDelete: false,
        canUnshare: false,
        unread: false,
        viewed: true,
        readers: [],
        pinnedTeam: false,
        pinnedMine: false,
        canPinTeam: false,
      },
      files: result.files,
    };
    const leave = () => setWaitingPosts(waitingPosts.filter((one) => one !== waiting));
    setWaitingPosts([waiting, ...waitingPosts]);
    undoable.run({
      key,
      message: owner.personal ? 'Đăng tin cá nhân' : `Đăng tin vào ${owner.name}`,
      perform: async () => {
        await send(async () => createPost.mutateAsync({ postInput: { teamId: result.teamId, ...(await postInputOf(result)) }, files: result.files }), POST_MESSAGES.posted);
        leave();
      },
      onUndo: leave,
    });
  }

  /**
   * Sửa tin.
   * @param post    tin đang sửa
   * @param result  những gì hộp gửi
   */
  function scheduleSave(post: Post, result: PostFormResult) {
    undoable.run({
      key: `sua-tin:${post.id}`,
      message: 'Lưu tin đã sửa',
      perform: () =>
        send(async () => updatePost.mutateAsync({ postId: post.id, postInput: { ...(await postInputOf(result)), keepFileIds: result.keepFileIds }, files: result.files }), POST_MESSAGES.saved),
    });
  }

  /**
   * Xóa tin: tin mờ đi, ghi "Đang chờ xóa".
   * @param post  tin
   */
  function scheduleDelete(post: Post) {
    const key = deleteKey(post.id);
    if (undoable.isPending(key)) return;
    deleting.add([key]);
    undoable.run({
      key,
      message: post.by && post.by.id !== user.id ? `Xóa tin của ${post.by.name}` : 'Xóa tin',
      perform: async () => {
        await send(() => deletePost.mutateAsync(post.id), POST_MESSAGES.deleted);
        deleting.remove([key]);
      },
      onUndo: () => deleting.remove([key]),
    });
  }

  /**
   * Gỡ tin khỏi nhóm nhận: tin mờ đi, ghi "Đang chờ gỡ"; tin vẫn còn ở nhóm sở hữu.
   * @param post  tin
   * @param team  nhóm nhận (nhóm đang xem)
   */
  function scheduleUnshare(post: Post, team: { id: string; name: string }) {
    const key = unshareKey(post.id, team.id);
    if (undoable.isPending(key)) return;
    unsharing.add([key]);
    undoable.run({
      key,
      message: `Gỡ tin khỏi ${team.name}`,
      perform: async () => {
        await send(() => unsharePost.mutateAsync({ postId: post.id, teamId: team.id }), POST_MESSAGES.unshared);
        unsharing.remove([key]);
      },
      onUndo: () => unsharing.remove([key]),
    });
  }

  return { scheduleCreate, scheduleSave, scheduleDelete, scheduleUnshare };
}
