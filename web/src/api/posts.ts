/* Hook gọi API Tin tức (docs 11): bảng tin của thẻ Tin tức, Tin của tôi (tìm, lọc ở máy chủ), thả cảm xúc (lưu ngay, đổi luôn trên mọi bảng tin đang lưu tạm). */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ENDPOINTS,
  postReactionPath,
  teamPostsPath,
  type Person,
  type Post,
  type PostPageResponse,
  type PostReactionKind,
  type PostReactions,
} from '@qlcv/shared';
import { apiFetch } from './client';
import { listPath, toListPage, type ListPage, type ListSource } from './lists';

/** Khóa lưu tạm gốc của tin. */
export const POSTS_KEY = ['posts'] as const;

/**
 * Nguồn một bảng tin.
 * @param path      đường dẫn API bảng tin
 * @param queryKey  khóa lưu tạm
 * @returns         nguồn cho useServerTable
 */
const postListSource = (path: string, queryKey: readonly unknown[]): ListSource<Post> => ({
  queryKey,
  fetchPage: async (listQuery) => {
    const { posts, ...pageMeta } = await apiFetch<PostPageResponse>(listPath(path, listQuery));
    return toListPage(posts, pageMeta);
  },
});

/** Bảng tin của Tin của tôi. */
export const MY_POSTS_SOURCE = postListSource(ENDPOINTS.posts.mine, [...POSTS_KEY, 'mine']);

/**
 * Bảng tin của thẻ Tin tức một nhóm.
 * @param teamId  id nhóm
 * @returns       nguồn cho useServerTable
 */
export const teamPostsSource = (teamId: string) => postListSource(teamPostsPath(teamId), [...POSTS_KEY, 'team', teamId]);

/**
 * Cảm xúc của tin sau khi mình đổi (đoán trước, chờ máy chủ trả): bỏ mình khỏi cảm xúc cũ, thêm vào cuối cảm xúc mới.
 * @param post  cảm xúc hiện có
 * @param me    mình
 * @param kind  cảm xúc mới; bỏ: null
 * @returns     cảm xúc mới
 */
function reactionsAfter(post: PostReactions, me: Person, kind: PostReactionKind | null): PostReactions {
  const people = (one: PostReactionKind) => [...post.reactions[one].filter((person) => person.id !== me.id), ...(one === kind ? [me] : [])];
  return { reactions: { like: people('like'), love: people('love'), haha: people('haha') }, myReaction: kind };
}

/**
 * Thả, đổi, bỏ cảm xúc (lưu ngay, không chờ 10 giây): đổi ngay trên mọi bảng tin đang lưu tạm, máy chủ trả thì lấy theo máy chủ; lỗi thì trả lại như cũ.
 * @param me  người đang đăng nhập (tên hiện ngay ở danh sách người đã thả)
 * @returns   kết quả useMutation; mutate({ post, kind })
 */
export function useReactToPost(me: Person) {
  const queryClient = useQueryClient();

  /** Ghi cảm xúc của một tin vào mọi trang bảng tin đang lưu tạm. */
  const patchPost = (postId: string, reactions: PostReactions) =>
    queryClient.setQueriesData<ListPage<Post>>({ queryKey: POSTS_KEY }, (page) =>
      page && { ...page, rows: page.rows.map((post) => (post.id === postId ? { ...post, ...reactions } : post)) },
    );

  return useMutation({
    mutationFn: ({ post, kind }: { post: Post; kind: PostReactionKind | null }) =>
      apiFetch<PostReactions>(postReactionPath(post.id), { method: 'PUT', body: JSON.stringify({ kind }) }),
    onMutate: ({ post, kind }) => patchPost(post.id, reactionsAfter(post, me, kind)),
    onSuccess: (reactions, { post }) => patchPost(post.id, reactions),
    onError: (_error, { post }) => patchPost(post.id, { reactions: post.reactions, myReaction: post.myReaction }),
  });
}
