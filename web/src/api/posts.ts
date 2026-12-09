/* Hook gọi API Tin tức (docs 11): bảng tin của thẻ Tin tức, Tin của tôi (tìm, lọc ở máy chủ), thả cảm xúc (lưu ngay, đổi luôn trên mọi bảng tin đang lưu tạm),
   đăng / sửa tin (multipart: tệp tải lên ở 'files', tệp chọn trên Drive ở post.driveFiles), xóa tin, gỡ tin khỏi nhóm nhận (xong thì tải lại mọi bảng tin). */
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ENDPOINTS,
  POST_FORM_PARTS,
  postPath,
  postReactionPath,
  postSharePath,
  teamPostsPath,
  type CreatePostRequest,
  type EditPostRequest,
  type Person,
  type Post,
  type PostPageResponse,
  type PostReactionKind,
  type PostReactions,
} from '@qlcv/shared';
import { driveChoicesOf, uploadsOf, type NewSourceFile } from '../features/sources/newSourceFile';
import { apiFetch, multipartBody } from './client';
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

/** Các ô gửi khi đăng / sửa tin, trừ tệp Drive mới (lấy từ danh sách tệp mới). */
type PostInput<Request> = Omit<Request, 'driveFiles'>;

/**
 * Body multipart của đăng / sửa tin.
 * @param postInput  trường 'post'
 * @param files      tệp mới: tệp tải lên gửi kèm, tệp Drive ghi vào post.driveFiles
 * @returns          FormData
 */
const postFormBody = (postInput: PostInput<CreatePostRequest | EditPostRequest>, files: readonly NewSourceFile[]) =>
  multipartBody(
    POST_FORM_PARTS.post,
    { ...postInput, driveFiles: driveChoicesOf(files) },
    uploadsOf(files).map((file) => [POST_FORM_PARTS.files, file] as const),
  );

/**
 * Một thao tác ghi tin; xong thì tải lại mọi bảng tin.
 * @param mutationFn  gọi API
 * @returns           kết quả useMutation
 */
function usePostMutation<Variables, Result>(mutationFn: (variables: Variables) => Promise<Result>) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn, onSuccess: () => queryClient.invalidateQueries({ queryKey: POSTS_KEY }) });
}

/** Đăng tin: mutateAsync({ postInput, files }) → tin vừa đăng. */
export const useCreatePost = () =>
  usePostMutation(({ postInput, files }: { postInput: PostInput<CreatePostRequest>; files: readonly NewSourceFile[] }) =>
    apiFetch<Post>(ENDPOINTS.posts.create, { method: 'POST', body: postFormBody(postInput, files) }),
  );

/** Sửa tin: mutateAsync({ postId, postInput, files }) → tin sau khi sửa. */
export const useUpdatePost = () =>
  usePostMutation(({ postId, postInput, files }: { postId: string; postInput: PostInput<EditPostRequest>; files: readonly NewSourceFile[] }) =>
    apiFetch<Post>(postPath(postId), { method: 'PUT', body: postFormBody(postInput, files) }),
  );

/** Xóa tin: mutateAsync(postId). */
export const useDeletePost = () => usePostMutation((postId: string) => apiFetch<void>(postPath(postId), { method: 'DELETE' }));

/** Gỡ tin khỏi nhóm nhận: mutateAsync({ postId, teamId }). */
export const useUnsharePost = () =>
  usePostMutation(({ postId, teamId }: { postId: string; teamId: string }) => apiFetch<void>(postSharePath(postId, teamId), { method: 'DELETE' }));
