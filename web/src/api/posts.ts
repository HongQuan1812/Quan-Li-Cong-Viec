/* Hook gọi API Tin tức (docs 11): bảng tin của thẻ Tin tức, Tin của tôi (tìm, lọc ở máy chủ), thả cảm xúc (lưu ngay, đổi luôn trên mọi bảng tin đang lưu tạm),
   đăng / sửa tin (multipart: tệp tải lên ở 'files', tệp chọn trên Drive ở post.driveFiles), xóa tin, gỡ tin khỏi nhóm nhận (xong thì tải lại mọi bảng tin);
   tin chưa đọc: số theo nhóm / tổng, đánh dấu đã đọc (docs 11, mục Tin chưa đọc); ghim tin (lưu ngay), ngăn Tin đã ghim (docs 11, mục Ghim tin);
   lựa chọn của ô Gắn việc, nguồn. */
import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import {
  ENDPOINTS,
  POST_FORM_PARTS,
  postPath,
  postPinPath,
  postReactionPath,
  postSharePath,
  reactionsByKind,
  teamPinnedPostsPath,
  teamPostsPath,
  type CreatePostRequest,
  type EditPostRequest,
  type Person,
  type Post,
  type PostLinkOptionsResponse,
  type PostPageResponse,
  type PostPinRequest,
  type PostReactionKind,
  type PostReactions,
  type PostUnreadResponse,
} from '@qlcv/shared';
import { driveChoicesOf, uploadsOf, type NewSourceFile } from '../features/sources/newSourceFile';
import { apiFetch, multipartBody } from './client';
import { listPath, toListPage, type ListPage, type ListSource } from './lists';

/** Khóa lưu tạm gốc của tin. */
export const POSTS_KEY = ['posts'] as const;

/** Khóa lưu tạm số tin chưa đọc (ngoài POSTS_KEY: các trang bảng tin được sửa chung theo POSTS_KEY). */
const POSTS_UNREAD_KEY = ['postsUnread'] as const;

/** Số tin chưa đọc tự tải lại sau mỗi khoảng này (tin người khác vừa đăng). */
const UNREAD_REFRESH_MS = 60_000;

/**
 * Số tin chưa đọc theo nhóm (thẻ Tin tức) và tổng (Tin của tôi); tự tải lại mỗi phút và khi quay lại trang.
 * @returns  kết quả useQuery; data: PostUnreadResponse
 */
export const useUnreadPosts = () =>
  useQuery({ queryKey: POSTS_UNREAD_KEY, queryFn: () => apiFetch<PostUnreadResponse>(ENDPOINTS.posts.unread), refetchInterval: UNREAD_REFRESH_MS });

/**
 * Lựa chọn của ô Gắn việc, nguồn ở hộp Đăng tin / Sửa tin: việc, nguồn mình xem được.
 * @returns  kết quả useQuery; data: PostLinkOptionsResponse
 */
export const usePostLinkOptions = () => useQuery({ queryKey: [...POSTS_KEY, 'link-options'], queryFn: () => apiFetch<PostLinkOptionsResponse>(ENDPOINTS.posts.linkOptions) });

/**
 * Đổi các tin trên mọi bảng tin đang lưu tạm.
 * @param queryClient  bộ nhớ tạm
 * @param postIds      các tin cần đổi
 * @param change       tin hiện có → các trường mới
 */
const patchPosts = (queryClient: QueryClient, postIds: readonly string[], change: (post: Post) => Partial<Post>) =>
  queryClient.setQueriesData<ListPage<Post>>({ queryKey: POSTS_KEY }, (page) =>
    // Cùng khóa còn có dữ liệu không phải bảng tin (lựa chọn của ô Gắn việc, nguồn): để nguyên
    page?.rows ? { ...page, rows: page.rows.map((post) => (postIds.includes(post.id) ? { ...post, ...change(post) } : post)) } : page,
  );

/**
 * Tin sau khi mình xem: thêm mình vào cuối người đã xem (đã có thì thôi).
 * @param post  tin
 * @param me    mình
 * @returns     các trường đổi
 */
const viewedBy = (post: Post, me: Person): Pick<Post, 'viewed' | 'readers'> => ({
  viewed: true,
  readers: post.readers.some((person) => person.id === me.id) ? post.readers : [...post.readers, me],
});

/**
 * Đánh dấu đã đọc, ghi lượt xem các tin vừa hiện trên màn hình (lưu ngay, không chờ 10 giây); xong thì số đã xem tăng ngay, tải lại số tin chưa đọc.
 * Nhãn Mới trên tin giữ tới khi tải lại bảng tin.
 * @param me  người đang đăng nhập (thêm vào người đã xem)
 * @returns   kết quả useMutation; mutate(postIds)
 */
export function useMarkPostsRead(me: Person) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (postIds: string[]) => apiFetch<void>(ENDPOINTS.posts.read, { method: 'POST', body: JSON.stringify({ postIds }) }),
    onSuccess: (_result, postIds) => {
      patchPosts(queryClient, postIds, (post) => viewedBy(post, me));
      return queryClient.invalidateQueries({ queryKey: POSTS_UNREAD_KEY });
    },
  });
}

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
  return {
    reactions: reactionsByKind((one) => [...post.reactions[one].filter((person) => person.id !== me.id), ...(one === kind ? [me] : [])]),
    myReaction: kind,
  };
}

/**
 * Thả, đổi, bỏ cảm xúc (lưu ngay, không chờ 10 giây; thả là đã xem): đổi ngay trên mọi bảng tin đang lưu tạm, máy chủ trả thì lấy theo máy chủ; lỗi thì trả lại như cũ.
 * @param me  người đang đăng nhập (tên hiện ngay ở danh sách người đã thả)
 * @returns   kết quả useMutation; mutate({ post, kind })
 */
export function useReactToPost(me: Person) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ post, kind }: { post: Post; kind: PostReactionKind | null }) =>
      apiFetch<PostReactions>(postReactionPath(post.id), { method: 'PUT', body: JSON.stringify({ kind }) }),
    onMutate: ({ post, kind }) => patchPosts(queryClient, [post.id], (current) => ({ ...reactionsAfter(current, me, kind), ...(kind && viewedBy(current, me)) })),
    onSuccess: (reactions, { post }) => patchPosts(queryClient, [post.id], () => reactions),
    onError: (_error, { post }) => patchPosts(queryClient, [post.id], () => ({ reactions: post.reactions, myReaction: post.myReaction, viewed: post.viewed, readers: post.readers })),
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
 * Một thao tác ghi tin; xong thì tải lại mọi bảng tin và số tin chưa đọc (xóa, gỡ tin chưa đọc thì bớt số).
 * @param mutationFn  gọi API
 * @returns           kết quả useMutation
 */
function usePostMutation<Variables, Result>(mutationFn: (variables: Variables) => Promise<Result>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => Promise.all([queryClient.invalidateQueries({ queryKey: POSTS_KEY }), queryClient.invalidateQueries({ queryKey: POSTS_UNREAD_KEY })]),
  });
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

/**
 * Ngăn Tin đã ghim: thẻ Tin tức của nhóm (tin ghim vào nhóm) hoặc Tin của tôi (tin mình ghim riêng); ghim sau ở trên, tìm, lọc như bảng tin.
 * @param viewTeamId  nhóm đang xem; Tin của tôi: null
 * @returns           nguồn cho useScrollList
 */
export const pinnedPostsSource = (viewTeamId: string | null) =>
  postListSource(viewTeamId ? teamPinnedPostsPath(viewTeamId) : ENDPOINTS.posts.minePinned, [...POSTS_KEY, 'pinned', viewTeamId ?? 'mine']);

/** Ghim / bỏ ghim (lưu ngay): mutate({ postId, pinInput }); xong thì tải lại bảng tin, ngăn Tin đã ghim. */
export const usePinPost = () =>
  usePostMutation(({ postId, pinInput }: { postId: string; pinInput: PostPinRequest }) =>
    apiFetch<void>(postPinPath(postId), { method: 'PUT', body: JSON.stringify(pinInput) }),
  );
