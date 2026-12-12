/* HỢP ĐỒNG nhóm API Tin tức (docs 11): thẻ Tin tức của nhóm, Tin của tôi, thả cảm xúc, đăng / sửa / xóa tin, gỡ tin khỏi nhóm nhận.
   Đọc tin, thả cảm xúc: mọi thành viên của nhóm sở hữu hoặc một nhóm được chia sẻ, không cần quyền. Tin Cá nhân (nhóm cá nhân): người đăng và các nhóm được chia sẻ.
   Viết tin, sửa / xóa tin của mình: Đăng tin ở nhóm sở hữu; xóa tin của người khác: Quản lí tin; gỡ tin nhóm khác chia sẻ vào: Quản lí tin ở nhóm nhận.
   Tìm, lọc ở máy chủ, luôn mới nhất ở trên (không có Sắp xếp); giao diện cuộn tới đâu tải tới đó (docs 11, mục Thứ tự).
   Tin chưa đọc (docs 11): tin hiện trên màn hình thì đánh dấu đã đọc (lưu ngay); số tin chưa đọc theo nhóm, tổng.
   Ghim tin (docs 11): ghim vào nhóm (Quản lí tin ở nhóm đang xem) hoặc ghim riêng (ai xem được tin); lưu ngay; ngăn Tin đã ghim của thẻ Tin tức, Tin của tôi.
   Đăng / sửa gửi multipart/form-data: trường 'post' là JSON, các trường 'files' là tệp đính kèm mới tải lên từ máy; tệp chọn trên Google Drive ở post.driveFiles
   (tài khoản Drive của chính mình, id tệp), máy chủ kiểm tệp bằng token của người gửi, thêm sau tệp tải lên.
   Gắn việc, nguồn (docs 11): tin nhắc tới việc, nguồn có sẵn; mỗi người chỉ nhận việc / nguồn mình vốn xem được (tin không cho thêm quyền xem). */
import { z } from 'zod';
import type { TableField } from '../business-rules/lists--query';
import { previewKindOf } from '../business-rules/sources--transcript';
import { DriveFileChoiceSchema } from './drive';
import { SOURCE_TYPES } from '../aux-schema/sources';
import { TASK_STORED_STATUSES } from '../aux-schema/tasks--status';
import { sourceFileError, type SourceFileChoice } from './sources';
import { ListPageMetaSchema, PersonSchema } from './common';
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
  /** POST multipart (post: CreatePostRequest, files: tệp đính kèm) → Post (201): đăng tin vào nhóm ở Thuộc nhóm (teamId null: Cá nhân); cần Đăng tin ở nhóm đó */
  create: '/posts',
  /** PUT multipart (post: EditPostRequest, files: tệp mới) → Post: sửa tin (người đăng, còn Đăng tin ở nhóm sở hữu) ·
      DELETE → 204: xóa tin (người đăng còn Đăng tin, hoặc Quản lí tin ở nhóm sở hữu) · không xem được: 404, không có quyền: 403 */
  post: '/posts/:postId',
  /** DELETE → 204: Gỡ khỏi nhóm này: bỏ nhóm nhận khỏi danh sách chia sẻ (Quản lí tin ở nhóm nhận); tin vẫn còn ở nhóm sở hữu, nhóm khác */
  share: '/posts/:postId/shares/:teamId',
  /** POST PostReadRequest → 204: đánh dấu đã đọc các tin vừa hiện trên màn hình (lưu ngay); tin không xem được thì bỏ qua */
  read: '/posts/read',
  /** GET → PostUnreadResponse: số tin chưa đọc theo nhóm (thẻ Tin tức) và tổng (Tin của tôi) */
  unread: '/posts/unread',
  /** GET ?<một trang> → PostPageResponse: ngăn Tin đã ghim của Tin của tôi: tin mình ghim riêng mà còn xem được, ghim sau ở trên; tìm, lọc như mine */
  minePinned: '/posts/pinned',
  /** GET ?<một trang> → PostPageResponse: ngăn Tin đã ghim của thẻ Tin tức: tin ghim vào nhóm, ghim sau ở trên; tìm, lọc như team; nhóm cá nhân: 404 */
  teamPinned: '/teams/:teamId/posts/pinned',
  /** PUT PostPinRequest → 204: ghim / bỏ ghim (lưu ngay): teamId = ghim vào nhóm đó (Quản lí tin ở nhóm, tin hiện ở nhóm), null = ghim riêng; không xem được: 404 */
  pin: '/posts/:postId/pin',
  /** GET → PostLinkOptionsResponse: ô Gắn việc, nguồn, tổ hợp của hộp Đăng tin: việc mình xem được ở mọi nhóm (việc mới trước), nguồn, tổ hợp như Nguồn của tôi (nguồn: ngày ban hành mới trước; tổ hợp: mới thêm trước) */
  linkOptions: '/posts/link-options',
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

/**
 * Đường dẫn API một tin (sửa, xóa).
 * @param postId  id tin
 * @returns       vd '/posts/p1'
 */
export const postPath = (postId: string) => POST_ENDPOINTS.post.replace(':postId', encodeURIComponent(postId));

/**
 * Đường dẫn API ngăn Tin đã ghim của thẻ Tin tức một nhóm.
 * @param teamId  id nhóm
 * @returns       vd '/teams/t1/posts/pinned'
 */
export const teamPinnedPostsPath = (teamId: string) => POST_ENDPOINTS.teamPinned.replace(':teamId', encodeURIComponent(teamId));

/**
 * Đường dẫn API ghim / bỏ ghim một tin.
 * @param postId  id tin
 * @returns       vd '/posts/p1/pin'
 */
export const postPinPath = (postId: string) => POST_ENDPOINTS.pin.replace(':postId', encodeURIComponent(postId));

/**
 * Đường dẫn API gỡ tin khỏi một nhóm nhận.
 * @param postId  id tin
 * @param teamId  nhóm nhận
 * @returns       vd '/posts/p5/shares/t1'
 */
export const postSharePath = (postId: string, teamId: string) =>
  POST_ENDPOINTS.share.replace(':postId', encodeURIComponent(postId)).replace(':teamId', encodeURIComponent(teamId));

/* ---------- Cảm xúc ---------- */

/** Năm cảm xúc, theo thứ tự ở hàng nút (REACTIONS của bản mẫu, thêm Wow, Phẫn nộ). */
export const POST_REACTIONS = ['like', 'love', 'haha', 'wow', 'angry'] as const;
export type PostReactionKind = (typeof POST_REACTIONS)[number];

export const POST_REACTION_LABEL: Record<PostReactionKind, string> = { like: 'Thích', love: 'Yêu thích', haha: 'Haha', wow: 'Wow', angry: 'Phẫn nộ' };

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
  reactions: z.record(z.enum(POST_REACTIONS), z.array(PersonSchema)),
  /** cảm xúc mình đang chọn; chưa thả: null */
  myReaction: z.enum(POST_REACTIONS).nullable(),
});
export type PostReactions = z.infer<typeof PostReactionsSchema>;

/**
 * Gom người đã thả theo từng cảm xúc, đủ mọi cảm xúc của POST_REACTIONS.
 * @param peopleOf  người đã thả một cảm xúc
 * @returns         reactions của PostReactions
 */
export const reactionsByKind = (peopleOf: (kind: PostReactionKind) => PostReactions['reactions'][PostReactionKind]): PostReactions['reactions'] =>
  Object.fromEntries(POST_REACTIONS.map((kind) => [kind, peopleOf(kind)])) as PostReactions['reactions'];

/* ---------- Gắn việc, nguồn, tổ hợp ---------- */

/** Một việc gắn vào tin (thẻ gọn trên tin, lựa chọn ở ô Gắn việc, nguồn). Trạng thái hiện tính bằng taskStatusOf. */
export const PostTaskLinkSchema = z.object({
  id: z.number().int().positive(),
  title: z.string(),
  team: TaskTeamSchema,
  status: z.enum(TASK_STORED_STATUSES),
  /** hạn chót; không có: null */
  due: z.string().nullable(),
  /** lúc hoàn thành; chưa xong: null */
  doneAt: z.string().nullable(),
});
export type PostTaskLink = z.infer<typeof PostTaskLinkSchema>;

/** Một nguồn gắn vào tin. */
export const PostSourceLinkSchema = z.object({
  id: z.string(),
  title: z.string(),
  team: TaskTeamSchema,
  type: z.enum(SOURCE_TYPES),
  /** ngày ban hành */
  date: z.string(),
});
export type PostSourceLink = z.infer<typeof PostSourceLinkSchema>;

/** Một tổ hợp gắn vào tin. */
export const PostGroupLinkSchema = z.object({
  id: z.string(),
  title: z.string(),
  team: TaskTeamSchema,
  sourceCount: z.number().int().min(0),
  /** số tệp riêng */
  fileCount: z.number().int().min(0),
});
export type PostGroupLink = z.infer<typeof PostGroupLinkSchema>;

/** Trả về từ GET /posts/link-options. */
export const PostLinkOptionsResponseSchema = z.object({
  tasks: z.array(PostTaskLinkSchema),
  sources: z.array(PostSourceLinkSchema),
  groups: z.array(PostGroupLinkSchema),
});
export type PostLinkOptionsResponse = z.infer<typeof PostLinkOptionsResponseSchema>;

/** Số việc, số nguồn, số tổ hợp nhiều nhất gắn vào một tin (mỗi loại). */
export const POST_LINKS_MAX = 20;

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
  /** việc, nguồn, tổ hợp gắn vào tin mà mình xem được, theo thứ tự chọn (không xem được thì không có) */
  tasks: z.array(PostTaskLinkSchema),
  sources: z.array(PostSourceLinkSchema),
  groups: z.array(PostGroupLinkSchema),
  /** mình sửa được: người đăng, còn Đăng tin ở nhóm sở hữu */
  canEdit: z.boolean(),
  /** mình xóa được: sửa được, hoặc có Quản lí tin ở nhóm sở hữu */
  canDelete: z.boolean(),
  /** thẻ Tin tức của nhóm nhận: tin nhóm khác / cá nhân chia sẻ vào, mình có Quản lí tin ở nhóm này (Gỡ khỏi nhóm này); Tin của tôi: false */
  canUnshare: z.boolean(),
  /** tin chưa đọc với mình (docs 11, mục Tin chưa đọc): nhãn Mới, hiện trên màn hình thì đánh dấu đã đọc */
  unread: z.boolean(),
  /** mình đã xem (đã ghi lượt xem), hoặc là tin của mình: không cần ghi lượt xem nữa. Khác unread: tin đăng trước khi mình vào nhóm không Mới nhưng vẫn ghi lượt xem */
  viewed: z.boolean(),
  /** người đã xem (tin đã hiện trên màn hình, hoặc đã thả cảm xúc), theo lúc xem; người đăng chỉ có khi tự thả cảm xúc */
  readers: z.array(PersonSchema),
  /** thẻ Tin tức: tin đã ghim vào nhóm đang xem; Tin của tôi: false */
  pinnedTeam: z.boolean(),
  /** mình đã ghim riêng */
  pinnedMine: z.boolean(),
  /** thẻ Tin tức: mình có Quản lí tin ở nhóm đang xem (Ghim vào nhóm, Bỏ ghim khỏi nhóm); Tin của tôi: false */
  canPinTeam: z.boolean(),
});
export type Post = z.infer<typeof PostSchema>;

/* ---------- Ghim tin ---------- */

/** Body của PUT /posts/:postId/pin: ghim vào nhóm (teamId) hoặc ghim riêng (null); pinned: ghim hay bỏ ghim. */
export const PostPinRequestSchema = z.object({ teamId: z.string().nullable(), pinned: z.boolean() });
export type PostPinRequest = z.infer<typeof PostPinRequestSchema>;

/** Trả về từ GET danh sách tin: một trang, kèm tổng số và lựa chọn lọc. */
export const PostPageResponseSchema = ListPageMetaSchema.extend({ posts: z.array(PostSchema) });
export type PostPageResponse = z.infer<typeof PostPageResponseSchema>;

/* ---------- Tin chưa đọc ---------- */

/** Số tin nhiều nhất của một lần đánh dấu đã đọc (giao diện gom các tin vừa hiện, gửi một lần). */
export const POST_READ_MAX = 100;

/** Body của POST /posts/read: các tin vừa hiện trên màn hình. */
export const PostReadRequestSchema = z.object({ postIds: z.array(z.string()).min(1).max(POST_READ_MAX) });
export type PostReadRequest = z.infer<typeof PostReadRequestSchema>;

/** Trả về từ GET /posts/unread. */
export const PostUnreadResponseSchema = z.object({
  /** Tin của tôi: tin chưa đọc của mọi nhóm, mỗi tin đếm một lần */
  total: z.number().int(),
  /** thẻ Tin tức: id nhóm → số tin chưa đọc của nhóm (tin của nhóm, tin chia sẻ cho nhóm); nhóm không có tin chưa đọc thì không có */
  teams: z.record(z.string(), z.number().int()),
});
export type PostUnreadResponse = z.infer<typeof PostUnreadResponseSchema>;

/** Số tin mỗi lần tải khi cuộn (docs 11): tin có ảnh, tệp xem ngay nên cao, tải ít hơn danh sách việc. */
export const POST_PAGE_SIZE = 10;

/* ---------- Đăng, sửa tin ---------- */

/** Tên trường multipart của đăng / sửa tin: 'post' một lần, 'files' mỗi tệp mới một lần. */
export const POST_FORM_PARTS = { post: 'post', files: 'files' } as const;

/** Số tệp đính kèm nhiều nhất của một tin. */
export const POST_FILES_MAX = 20;

/** Số chữ nhiều nhất của nội dung tin. */
export const POST_TEXT_MAX = 10000;

/** Các ô sửa được của tin: nội dung (chữ thường), Chia sẻ cho (nhóm mình có Đăng tin, trừ nhóm sở hữu), tệp mới chọn trên Google Drive,
    việc, nguồn, tổ hợp gắn vào tin (theo thứ tự chọn; sửa tin: thứ đã gắn mà mình không còn xem được thì giữ, không hiện trong ô). */
const postFields = {
  text: z.string().max(POST_TEXT_MAX),
  sharedTeamIds: z.array(z.string()).max(200).default([]),
  /** tệp mới chọn trên Google Drive, thêm vào sau tệp tải lên */
  driveFiles: z.array(DriveFileChoiceSchema).max(POST_FILES_MAX).default([]),
  taskIds: z.array(z.number().int().positive()).max(POST_LINKS_MAX).default([]),
  sourceIds: z.array(z.string()).max(POST_LINKS_MAX).default([]),
  groupIds: z.array(z.string()).max(POST_LINKS_MAX).default([]),
};

/** Trường 'post' của POST /posts. teamId: nhóm ở Thuộc nhóm; null = Cá nhân. Không đổi được sau khi đăng. */
export const CreatePostRequestSchema = z.object({ teamId: z.string().nullable(), ...postFields });
export type CreatePostRequest = z.infer<typeof CreatePostRequestSchema>;

/** Trường 'post' của PUT /posts/:postId. keepFileIds: tệp giữ lại theo thứ tự (bỏ là xóa tệp); tệp mới gửi ở 'files', tệp Drive mới ở driveFiles, thêm vào cuối.
    sharedTeamIds: nhóm tích trong ô; nhóm đã chia sẻ mà mình không còn Đăng tin thì giữ (không hiện trong ô). */
export const EditPostRequestSchema = z.object({ ...postFields, keepFileIds: z.array(z.string()).max(POST_FILES_MAX).default([]) });
export type EditPostRequest = z.infer<typeof EditPostRequestSchema>;

export type PostFormErrors = Partial<Record<'text' | 'files', string>>;

/**
 * Kiểm hộp Đăng tin / Sửa tin như máy chủ: có nội dung hoặc ít nhất một tệp; tệp mới đúng định dạng, không quá cỡ (như tệp gốc); không quá số tệp.
 * @param text   nội dung
 * @param files  tệp sau khi lưu: số tệp giữ lại (đã kiểm lúc đăng nên chỉ đếm), tệp mới (tải lên, Drive: tên, cỡ)
 * @returns      lỗi theo ô; rỗng là đúng hết
 */
export function postFormErrors(text: string, files: { kept: number; added: readonly SourceFileChoice[] }): PostFormErrors {
  const errors: PostFormErrors = {};
  if (!text.trim() && !files.kept && !files.added.length) errors.text = POST_MESSAGES.required;
  const fileError = files.added.map(sourceFileError).find(Boolean);
  if (fileError) errors.files = fileError;
  else if (files.kept + files.added.length > POST_FILES_MAX) errors.files = POST_MESSAGES.tooManyFiles;
  return errors;
}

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
 * Tệp hiện trong lưới ảnh của tin, không có thanh tên: ảnh, video còn tệp (mất tệp thì hiện khung báo như tệp khác).
 * @param file  tệp đính kèm
 * @returns     true = ảnh, video
 */
export const isPostMedia = (file: Pick<z.infer<typeof SourceFileSchema>, 'name' | 'missing'>) => ['image', 'video'].includes(previewKindOf(file.name) ?? '') && !file.missing;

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
  /** Hộp Đăng tin: không có nội dung lẫn tệp */
  required: 'Viết nội dung hoặc chọn tệp.',
  tooManyFiles: `Một tin có tối đa ${POST_FILES_MAX} tệp đính kèm.`,
  /** Ô Thuộc nhóm của hộp Đăng tin */
  ownerHint: 'Cá nhân: chỉ bạn và các nhóm được chia sẻ thấy.',
  /** Ô Chia sẻ cho của hộp Đăng tin */
  shareHint: 'Tin hiện thêm ở Tin tức của các nhóm này. Chỉ gồm nhóm bạn có quyền Đăng tin.',
  /** Ô Tệp đính kèm của hộp Đăng tin */
  filesHint: 'Ảnh, PDF, Word, Excel, ghi âm, video hiện ngay trên tin. Một tin có thể vừa có tệp từ máy vừa có tệp Drive.',
  /** Ô Gắn việc, nguồn của hộp Đăng tin */
  linksHint: 'Ai xem tin chỉ thấy việc, nguồn, tổ hợp họ vốn xem được.',
  linksCount: (tasks: number, sources: number, groups: number) => `Đã gắn ${tasks} việc, ${sources} nguồn, ${groups} tổ hợp.`,
  /** Gắn việc, nguồn mình không xem được, hoặc không có (422) */
  linkNotAllowed: 'Có việc, nguồn hoặc tổ hợp không có, hoặc bạn không xem được.',
  posted: 'Đã đăng tin.',
  saved: 'Đã sửa tin.',
  deleted: 'Đã xóa tin.',
  unshared: 'Đã gỡ tin khỏi nhóm này.',
  /** Ghim tin: chữ ở danh sách chọn của nút 📌 */
  pinTeam: (teamName: string) => `Ghim vào nhóm ${teamName}`,
  unpinTeam: 'Bỏ ghim khỏi nhóm',
  pinMine: 'Ghim riêng',
  unpinMine: 'Bỏ ghim riêng',
  pinned: 'Đã ghim',
  pinnedTitle: 'Tin đã ghim',
  pinnedEmpty: 'Chưa có tin nào được ghim.',
  pinnedTeamHint: 'Tin ghim vào nhóm, cả nhóm thấy.',
  pinnedMineHint: 'Tin bạn ghim riêng, chỉ bạn thấy.',
  /** Ghim tin vào nhóm mà tin không hiện ở nhóm đó */
  notInTeam: 'Tin không hiện ở nhóm này.',
  /** Ghim / bỏ ghim lỗi (lỗi mạng, máy chủ) */
  pinFailed: 'Chưa lưu được ghim. Kiểm tra kết nối mạng rồi thử lại.',
  /** Sửa tin: tệp giữ lại không thuộc tin */
  fileNotInPost: 'Tệp không thuộc tin này.',
  /** Không có quyền đăng, sửa, xóa, gỡ (403) */
  403: 'Bạn không có quyền làm việc này với tin.',
  /** Thả cảm xúc lỗi (lỗi mạng, máy chủ) */
  reactFailed: 'Chưa lưu được cảm xúc. Kiểm tra kết nối mạng rồi thử lại.',
  /** Không có tin, hoặc không xem được (404) */
  404: 'Không có tin này, hoặc bạn không xem được.',
  /** Body sai định dạng (422) */
  422: 'Thông tin tin chưa hợp lệ.',
} as const;
