/* HỢP ĐỒNG nhóm API Tin tức (docs 11): thẻ Tin tức của nhóm, Tin của tôi, thả cảm xúc.
   Đọc tin, thả cảm xúc: mọi thành viên của nhóm sở hữu hoặc một nhóm được chia sẻ, không cần quyền. Tin Cá nhân (nhóm cá nhân): người đăng và các nhóm được chia sẻ.
   Viết tin, sửa / xóa tin của mình: Đăng tin ở nhóm sở hữu; xóa tin của người khác: Quản lí tin; gỡ tin nhóm khác chia sẻ vào: Quản lí tin ở nhóm nhận.
   Tìm, lọc ở máy chủ, luôn mới nhất ở trên (không có Sắp xếp). Chưa có phân trang (docs 11, mục Thứ tự): giao diện lấy một trang lớn nhất. */
import { z } from 'zod';
import type { TableField } from '../business-rules/lists--query';
import { previewKindOf } from '../business-rules/sources--transcript';
import { LIST_PAGE_SIZE_MAX, ListPageMetaSchema, PersonSchema } from './common';
import { SourceFileSchema } from './files';
import { TaskTeamSchema } from './tasks';

/* ---------- Đường dẫn (phần sau /api) ---------- */

export const POST_ENDPOINTS = {
  /** GET ?<một trang> → PostPageResponse: Tin của tôi: tin của mọi nhóm mình ở (cả tin chia sẻ cho các nhóm đó) và tin Cá nhân của mình, cột theo postListFields(null) */
  mine: '/posts/mine',
  /** GET ?<một trang> → PostPageResponse: thẻ Tin tức của nhóm: tin của nhóm và tin nhóm khác / cá nhân chia sẻ cho; nhóm cá nhân: 404 (không có thẻ Tin tức) */
  team: '/teams/:teamId/posts',
  /** PUT PostReactionRequest → PostReactions: thả, đổi, bỏ cảm xúc của mình (lưu ngay, không chờ 10 giây); không xem được tin: 404 */
  reaction: '/posts/:postId/reaction',
} as const;

/**
 * Đường dẫn API thẻ Tin tức của một nhóm.
 * @param teamId  id nhóm
 * @returns       vd '/teams/t1/posts'
 */
export const teamPostsPath = (teamId: string) => POST_ENDPOINTS.team.replace(':teamId', encodeURIComponent(teamId));

/**
 * Đường dẫn API cảm xúc của mình ở một tin.
 * @param postId  id tin
 * @returns       vd '/posts/p1/reaction'
 */
export const postReactionPath = (postId: string) => POST_ENDPOINTS.reaction.replace(':postId', encodeURIComponent(postId));

/* ---------- Cảm xúc ---------- */

/** Ba cảm xúc, theo thứ tự ở hàng nút (REACTIONS của bản mẫu). */
export const POST_REACTIONS = ['like', 'love', 'haha'] as const;
export type PostReactionKind = (typeof POST_REACTIONS)[number];

export const POST_REACTION_LABEL: Record<PostReactionKind, string> = { like: 'Thích', love: 'Yêu thích', haha: 'Haha' };

/**
 * Cảm xúc của mình sau khi bấm một nút: bấm cảm xúc khác là đổi, bấm lại cảm xúc đang chọn là bỏ (docs 11, mục Cảm xúc).
 * @param current  cảm xúc đang chọn; chưa thả: null
 * @param pressed  cảm xúc vừa bấm
 * @returns        cảm xúc mới; bỏ: null
 */
export const nextPostReaction = (current: PostReactionKind | null, pressed: PostReactionKind): PostReactionKind | null => (current === pressed ? null : pressed);

/** Body của PUT /posts/:postId/reaction: cảm xúc mới; null là bỏ. */
export const PostReactionRequestSchema = z.object({ kind: z.enum(POST_REACTIONS).nullable() });
export type PostReactionRequest = z.infer<typeof PostReactionRequestSchema>;

/** Cảm xúc của một tin: người đã thả theo từng cảm xúc (theo lúc thả), cảm xúc của mình. */
export const PostReactionsSchema = z.object({
  reactions: z.object({ like: z.array(PersonSchema), love: z.array(PersonSchema), haha: z.array(PersonSchema) }),
  /** cảm xúc mình đang chọn; chưa thả: null */
  myReaction: z.enum(POST_REACTIONS).nullable(),
});
export type PostReactions = z.infer<typeof PostReactionsSchema>;

/* ---------- Tin ---------- */

/** Một tin ở bảng tin. Thời điểm là giờ Việt Nam 'YYYY-MM-DDTHH:mm'. */
export const PostSchema = PostReactionsSchema.extend({
  id: z.string(),
  /** nhóm sở hữu (Thuộc nhóm); tin Cá nhân: personal = true, tên "Cá nhân" (của người khác: "Cá nhân của <tên>") */
  team: TaskTeamSchema,
  /** các nhóm được chia sẻ mà mình thấy được, theo tên */
  shared: z.array(TaskTeamSchema),
  /** người đăng; tài khoản đã xóa: null */
  by: PersonSchema.nullable(),
  at: z.string(),
  /** lúc sửa gần nhất; chưa sửa: null */
  editedAt: z.string().nullable(),
  /** chữ thường, giữ xuống dòng; không có: '' */
  text: z.string(),
  /** tệp đính kèm theo thứ tự chọn (ảnh hiện thành lưới ảnh, tệp khác hiện khung xem trước) */
  files: z.array(SourceFileSchema),
  /** mình sửa được: người đăng, còn Đăng tin ở nhóm sở hữu */
  canEdit: z.boolean(),
  /** mình xóa được: sửa được, hoặc có Quản lí tin ở nhóm sở hữu */
  canDelete: z.boolean(),
  /** thẻ Tin tức của nhóm nhận: tin nhóm khác / cá nhân chia sẻ vào, mình có Quản lí tin ở nhóm này (Gỡ khỏi nhóm này); Tin của tôi: false */
  canUnshare: z.boolean(),
});
export type Post = z.infer<typeof PostSchema>;

/** Trả về từ GET danh sách tin: một trang, kèm tổng số và lựa chọn lọc. */
export const PostPageResponseSchema = ListPageMetaSchema.extend({ posts: z.array(PostSchema) });
export type PostPageResponse = z.infer<typeof PostPageResponseSchema>;

/** Số tin mỗi lần lấy: chưa có phân trang (docs 11), lấy một trang lớn nhất máy chủ chịu trả. */
export const POST_PAGE_SIZE = LIST_PAGE_SIZE_MAX;

/* ---------- Tìm, lọc ---------- */

/** Cột lọc của bảng tin (máy chủ khai báo cùng key). Nhóm: chỉ Tin của tôi. */
export const POST_LIST_QUERY_FIELDS = [
  { key: 'by', type: 'select' },
  { key: 'at', type: 'date' },
  { key: 'attach', type: 'select' },
  { key: 'reaction', type: 'select' },
  { key: 'team', type: 'select' },
] as const;

/** Lựa chọn lọc Đính kèm: một tin vừa có ảnh vừa có tệp khác thì khớp cả hai. */
export const POST_ATTACH_OPTIONS = [
  { value: 'image', label: 'Có ảnh' },
  { value: 'file', label: 'Có tệp' },
  { value: 'none', label: 'Không đính kèm' },
] as const;

/** Lựa chọn lọc Cảm xúc của bạn: ba cảm xúc, Chưa thả. */
export const POST_NO_REACTION = 'none';
export const POST_REACTION_OPTIONS = [...POST_REACTIONS.map((kind) => ({ value: kind, label: POST_REACTION_LABEL[kind] })), { value: POST_NO_REACTION, label: 'Chưa thả' }];

/**
 * Tệp hiện thành ảnh trong lưới ảnh của tin: ảnh còn tệp (mất tệp thì hiện khung báo như tệp khác).
 * @param file  tệp đính kèm
 * @returns     true = ảnh
 */
export const isPostImage = (file: Pick<z.infer<typeof SourceFileSchema>, 'name' | 'missing'>) => previewKindOf(file.name) === 'image' && !file.missing;

/**
 * Giá trị Đính kèm đầu tiên của một tin (để hiện, lọc ở trình duyệt): có ảnh, rồi có tệp, rồi không đính kèm.
 * @param post  tin
 * @returns     một giá trị của POST_ATTACH_OPTIONS
 */
function postAttachValue(post: Pick<Post, 'files'>): (typeof POST_ATTACH_OPTIONS)[number]['value'] {
  if (post.files.some((file) => previewKindOf(file.name) === 'image')) return 'image';
  return post.files.length ? 'file' : 'none';
}

/**
 * Các cột lọc của bảng tin (docs 11, mục Tìm, lọc): Người đăng, Ngày đăng, Đính kèm, Cảm xúc của bạn; Tin của tôi thêm Nhóm.
 * Người đăng: lựa chọn là thành viên nhóm (Tin của tôi: người đã đăng), máy chủ gửi kèm trang. Nhóm: các nhóm mình ở và Cá nhân, khớp cả nhóm sở hữu lẫn nhóm được chia sẻ.
 * @param viewTeamId  thẻ Tin tức của nhóm đang xem · Tin của tôi: null
 * @returns           cột theo thứ tự ở bảng Lọc
 */
export function postListFields(viewTeamId: string | null): TableField<Post>[] {
  const attachOption = (post: Post) => POST_ATTACH_OPTIONS.find((option) => option.value === postAttachValue(post))!;
  const fields: TableField<Post>[] = [
    { key: 'by', label: 'Người đăng', type: 'select', getValue: (post) => post.by?.id ?? null, getLabel: (post) => post.by?.name ?? '' },
    { key: 'at', label: 'Ngày đăng', type: 'date', getValue: (post) => post.at },
    { key: 'attach', label: 'Đính kèm', type: 'select', getValue: (post) => attachOption(post).value, getLabel: (post) => attachOption(post).label, options: POST_ATTACH_OPTIONS },
    {
      key: 'reaction',
      label: 'Cảm xúc của bạn',
      type: 'select',
      getValue: (post) => post.myReaction ?? POST_NO_REACTION,
      getLabel: (post) => (post.myReaction ? POST_REACTION_LABEL[post.myReaction] : 'Chưa thả'),
      options: POST_REACTION_OPTIONS,
    },
  ];
  if (viewTeamId !== null) return fields;
  return [{ key: 'team', label: 'Nhóm', type: 'select', getValue: (post) => post.team.id, getLabel: (post) => post.team.name }, ...fields];
}

/* ---------- Câu thông báo ---------- */

export const POST_MESSAGES = {
  /** Không tin nào khớp tìm, lọc */
  noMatch: 'Không có tin nào khớp tìm kiếm hoặc bộ lọc.',
  /** Nhóm chưa có tin */
  empty: 'Chưa có tin nào.',
  /** Tin của tôi khi chưa ở nhóm nào */
  noTeams: 'Bạn chưa ở nhóm nào.',
  /** Ô tìm của thẻ Tin tức, Tin của tôi */
  searchPlaceholder: 'Tìm theo nội dung, người đăng, nhóm, tên tệp',
  /** Đầu trang Tin của tôi */
  myNewsIntro: 'Tin của các nhóm bạn đang ở và tin cá nhân.',
  /** Thả cảm xúc lỗi (lỗi mạng, máy chủ) */
  reactFailed: 'Chưa lưu được cảm xúc. Kiểm tra kết nối mạng rồi thử lại.',
  /** Không có tin, hoặc không xem được (404) */
  404: 'Không có tin này, hoặc bạn không xem được.',
  /** Body sai định dạng (422) */
  422: 'Thông tin tin chưa hợp lệ.',
} as const;
