/* HỢP ĐỒNG nhóm API Google Drive (docs 06, mục Tệp gốc từ Google Drive, Trang Tôi; docs 10, mục Bảo mật): tài khoản Drive đã kết nối của mình,
   kết nối thêm tài khoản, ngắt kết nối. Chép từ nơi lưu Google Drive ở trang Sao lưu của Cổng xử lí đơn.
   Mỗi người kết nối được nhiều tài khoản Google, không cần trùng email đăng nhập; máy chủ ghi theo mã tài khoản Google (sub), giữ refresh token đã mã hóa,
   giao diện chỉ thấy email. Chọn tệp: Google Picker (bản giả: danh sách tệp Drive mẫu); tệp đã chọn gửi kèm nguồn (DriveFileChoice),
   máy chủ kiểm bằng token của chính người gửi, đọc tệp qua máy chủ (files.ts).
   Trang Tôi: mỗi tài khoản kèm số nguồn, tổ hợp đang đọc tệp theo nhóm sở hữu; Ngừng chia sẻ, Chia sẻ lại với một nhóm. Rời nhóm: tệp của nhóm đó thành Mất tệp (teams). */
import { z } from 'zod';
import { DRIVE_EXPORT_MAX_MB } from '../business-rules/drive';
import { GOOGLE_CONNECT_MESSAGES, GOOGLE_CONNECT_MODES, GoogleConnectRequestSchema, googleConnectMessageSchema, googleConnectResponseSchema, type GoogleConnectError } from './google-connect';

/* ---------- Đường dẫn (phần sau /api) ---------- */

export const DRIVE_ENDPOINTS = {
  /** GET → DriveAccountsResponse: các tài khoản Drive mình đã kết nối (theo lúc kết nối), kèm số nguồn, tổ hợp đang đọc tệp theo nhóm, cách kết nối của máy chủ */
  accounts: '/drive/accounts',
  /** POST ConnectDriveRequest → ConnectDriveResponse: kết nối thêm một tài khoản, lưu ngay.
      Bản giả (dev-google-drive): trả ngay 'connected' với email gửi kèm. Bản thật: trả 'redirect', giao diện mở đường dẫn trong cửa sổ popup sang Google;
      Google gọi về /drive/callback, trang đó gửi DriveConnectMessage cho cửa sổ của app rồi tự đóng */
  connect: '/drive/connect',
  /** GET: Google chuyển về (trong popup) sau khi chọn tài khoản, Cho phép hoặc Hủy → trang nhỏ gửi DriveConnectMessage rồi tự đóng. Không gọi từ giao diện */
  callback: '/drive/callback',
  /** DELETE → 204: ngắt kết nối một tài khoản của mình (bản thật: thu hồi token ở Google rồi xóa); không phải của mình: 404 */
  account: '/drive/accounts/:accountId',
  /** DELETE → 204: Ngừng chia sẻ một tài khoản của mình với một nhóm: nguồn, tổ hợp của nhóm đó đọc tệp từ tài khoản này thành Mất tệp, lưu ngay;
      không gọi Google. Tài khoản không phải của mình: 404 · nhóm cá nhân: 422.
      PUT → 204: Chia sẻ lại: tệp mất vì ngừng chia sẻ đọc lại được, lưu ngay. Tài khoản không phải của mình: 404 · không còn ở nhóm: 403 */
  teamShare: '/drive/accounts/:accountId/teams/:teamId',
  /** GET → DrivePickerResponse: mở Google Picker cho một tài khoản của mình: access token ngắn hạn (drive.file), API key, appId;
      tài khoản bản giả: danh sách tệp Drive mẫu. Không phải của mình: 404 · chưa có GOOGLE_PICKER_API_KEY: 503 · Google từ chối cấp token: 409 */
  picker: '/drive/accounts/:accountId/picker',
  /** GET → nội dung tệp (không phải JSON): xem trước tệp vừa chọn trên Drive ở form (chưa lưu), đọc bằng token của chính mình.
      Docs, Sheets, Slides: bản export. Không đọc được: 404 */
  file: '/drive/accounts/:accountId/files/:driveFileId',
} as const;

/**
 * Đường dẫn API mở Picker của một tài khoản.
 * @param accountId  id tài khoản Drive
 * @returns          vd '/drive/accounts/da-1/picker'
 */
export const drivePickerPath = (accountId: string) => DRIVE_ENDPOINTS.picker.replace(':accountId', encodeURIComponent(accountId));

/**
 * Đường dẫn API nội dung một tệp vừa chọn trên Drive (xem trước ở form).
 * @param choice  tài khoản, id tệp trên Drive
 * @returns       vd '/drive/accounts/da-1/files/1AbC'
 */
export const driveFilePath = (choice: DriveFileChoice) =>
  DRIVE_ENDPOINTS.file.replace(':accountId', encodeURIComponent(choice.accountId)).replace(':driveFileId', encodeURIComponent(choice.fileId));

/**
 * Đường dẫn API của một tài khoản Drive đã kết nối.
 * @param accountId  id tài khoản Drive
 * @returns          vd '/drive/accounts/da-3f2c…'
 */
export function driveAccountPath(accountId: string): string {
  return DRIVE_ENDPOINTS.account.replace(':accountId', encodeURIComponent(accountId));
}

/**
 * Đường dẫn API Ngừng chia sẻ (DELETE), Chia sẻ lại (PUT) một tài khoản Drive với một nhóm.
 * @param accountId  id tài khoản Drive
 * @param teamId     id nhóm
 * @returns          vd '/drive/accounts/da-1/teams/t1'
 */
export function driveTeamSharePath(accountId: string, teamId: string): string {
  return DRIVE_ENDPOINTS.teamShare.replace(':accountId', encodeURIComponent(accountId)).replace(':teamId', encodeURIComponent(teamId));
}

/* ---------- Dữ liệu gửi / nhận ---------- */

/** Một tài khoản Google Drive đã kết nối. */
export const DriveAccountSchema = z.object({
  id: z.string(),
  /** email tài khoản Google, viết thường */
  email: z.string(),
});
export type DriveAccount = z.infer<typeof DriveAccountSchema>;

/** Một nhóm sở hữu nguồn, tổ hợp, việc, tin đang đọc tệp từ một tài khoản Drive (tính theo nhóm sở hữu, việc: nhóm của việc; tệp đã mất không đếm). */
export const DriveTeamUseSchema = z.object({
  teamId: z.string(),
  /** tên nhóm; nhóm cá nhân: tên nhóm cá nhân (giao diện ghi "Cá nhân") */
  name: z.string(),
  personal: z.boolean(),
  /** số nguồn có tệp gốc từ tài khoản này */
  sources: z.number().int().min(0),
  /** số tổ hợp có tệp riêng từ tài khoản này */
  groups: z.number().int().min(0),
  /** số việc có tệp riêng từ tài khoản này */
  tasks: z.number().int().min(0),
  /** số tin có tệp đính kèm từ tài khoản này */
  posts: z.number().int().min(0),
});
export type DriveTeamUse = z.infer<typeof DriveTeamUseSchema>;

/** Một tài khoản Drive ở trang Tôi: kèm các nhóm đang đọc tệp từ tài khoản này, theo tên nhóm (cá nhân trước);
    các nhóm mình đã ngừng chia sẻ (mình còn ở nhóm), theo tên nhóm, số đếm là nguồn, tổ hợp, việc, tin mất tệp vì ngừng chia sẻ. */
export const DriveAccountUsesSchema = DriveAccountSchema.extend({ teams: z.array(DriveTeamUseSchema), stoppedTeams: z.array(DriveTeamUseSchema) });
export type DriveAccountUses = z.infer<typeof DriveAccountUsesSchema>;

/** Trả về từ GET /drive/accounts. connectMode: cách kết nối của máy chủ (GOOGLE_CONNECT_MODES). */
export const DriveAccountsResponseSchema = z.object({
  accounts: z.array(DriveAccountUsesSchema),
  connectMode: z.enum(GOOGLE_CONNECT_MODES),
});
export type DriveAccountsResponse = z.infer<typeof DriveAccountsResponseSchema>;

/** Body của POST /drive/connect (bản giả dev-google-drive: email; bản thật bỏ qua). */
export const ConnectDriveRequestSchema = GoogleConnectRequestSchema;
export type ConnectDriveRequest = z.infer<typeof ConnectDriveRequestSchema>;

/** Trả về từ POST /drive/connect: đã kết nối (bản giả), hoặc đường dẫn sang Google để mở trong popup (bản thật). */
export const ConnectDriveResponseSchema = googleConnectResponseSchema(DriveAccountSchema);
export type ConnectDriveResponse = z.infer<typeof ConnectDriveResponseSchema>;

/** Kết nối Drive xong hoặc lỗi (bản thật): trang callback trong popup gửi tin này cho cửa sổ mở nó (và BroadcastChannel cùng tên) rồi tự đóng. */
export const DRIVE_CONNECT_MESSAGE_TYPE = 'qlcv-drive-connect';
export const DriveConnectMessageSchema = googleConnectMessageSchema(DRIVE_CONNECT_MESSAGE_TYPE, DriveAccountSchema);
export type DriveConnectMessage = z.infer<typeof DriveConnectMessageSchema>;

/** Tệp chọn trên Drive, gửi kèm nguồn / tổ hợp: tài khoản của chính người gửi, id tệp. Tên, cỡ, lần sửa, đường dẫn máy chủ lấy từ Google. */
export const DriveFileChoiceSchema = z.object({ accountId: z.string().min(1).max(100), fileId: z.string().min(1).max(200) });
export type DriveFileChoice = z.infer<typeof DriveFileChoiceSchema>;

/* JUST FOR DEMO: START · bản giả dev-google-drive: Picker giả lập liệt kê tệp Drive mẫu (gd1–gd8 của bản mẫu). Bản thật: Google Picker */
/** Một tệp Drive mẫu ở Picker giả lập. */
export const DemoDriveFileSchema = z.object({
  id: z.string(),
  /** tên như khi xem trong app */
  name: z.string(),
  size: z.number().int().min(0),
  /** thư mục, vd 'My Drive › Phòng Đào tạo' */
  folder: z.string(),
  /** lần sửa cuối trên Drive, giờ Việt Nam */
  modifiedAt: z.string(),
});
export type DemoDriveFile = z.infer<typeof DemoDriveFileSchema>;
/* JUST FOR DEMO: END */

/** Trả về từ GET /drive/accounts/:accountId/picker: mở Google Picker, hoặc Picker giả lập (tài khoản bản giả). */
export const DrivePickerResponseSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('google'), accessToken: z.string(), apiKey: z.string(), appId: z.string() }),
  /* JUST FOR DEMO: START · tài khoản bản giả: tệp Drive mẫu. Bản thật: chỉ 'google' */
  z.object({ kind: z.literal('demo'), files: z.array(DemoDriveFileSchema) }),
  /* JUST FOR DEMO: END */
]);
export type DrivePickerResponse = z.infer<typeof DrivePickerResponseSchema>;

/** Vì sao không đọc được tệp Drive (Mất tệp): tệp đã xóa / bỏ vào thùng rác, người chọn tệp đã ngắt kết nối tài khoản,
    Google thu hồi quyền / token hết hạn, người chọn tệp ngừng chia sẻ với nhóm, người chọn tệp rời / bị bỏ khỏi nhóm. */
export const DRIVE_LOST_REASONS = ['deleted', 'disconnected', 'revoked', 'stopped', 'left'] as const;
export type DriveLostReason = (typeof DRIVE_LOST_REASONS)[number];

/** Phần Drive của một tệp (SourceFileSchema): tài khoản, đường dẫn Mở trên Drive (tệp đã xóa trên Drive: null), lí do mất tệp. */
export const SourceFileDriveSchema = z.object({
  /** email tài khoản Google của người chọn tệp */
  email: z.string(),
  /** webViewLink lấy từ Google (chỉ drive.google.com, docs.google.com); tệp đã xóa trên Drive: null */
  url: z.string().nullable(),
  /** mất tệp: lí do; đọc được: null */
  lostReason: z.enum(DRIVE_LOST_REASONS).nullable(),
});
export type SourceFileDrive = z.infer<typeof SourceFileDriveSchema>;

/* ---------- Câu thông báo ---------- */

export const DRIVE_MESSAGES = {
  /** Kết nối xong (toast) */
  connected: (email: string) => `Đã kết nối Google Drive ${email}`,
  /** Ngắt kết nối xong (toast) */
  disconnected: (email: string) => `Đã ngắt kết nối Google Drive ${email}`,
  /** Bản giả: email sai dạng (422, lỗi dưới ô) */
  invalidEmail: GOOGLE_CONNECT_MESSAGES.invalidEmail,
  /** Bản giả: tài khoản này đã kết nối (409, lỗi dưới ô) */
  alreadyConnected: 'Đã kết nối tài khoản này.',
  /** Máy chủ chưa cấu hình GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET (503) */
  notConfigured: 'Ứng dụng chưa bật Google Drive. Hãy báo quản trị viên.',
  /** Ngắt kết nối tài khoản không có, không phải của mình (404) */
  accountNotFound: 'Không có tài khoản Drive này.',
  /** Mở Picker khi máy chủ chưa có GOOGLE_PICKER_API_KEY (503) */
  pickerUnavailable: 'Ứng dụng chưa bật chọn tệp trên Google Drive. Hãy báo quản trị viên.',
  /** Mở Picker khi Google từ chối cấp token (409): tài khoản đã thu hồi quyền / hết hạn */
  accountRevoked: (email: string) => `Google Drive ${email} đã thu hồi quyền hoặc hết hạn. Ngắt kết nối ở trang Tôi rồi thêm lại tài khoản.`,
  /** Không tải được thư viện Google Picker */
  pickerLoadFailed: 'Không mở được Google Picker, thử lại.',
  /** Lưu nguồn với tệp Drive mình không đọc được (422): tài khoản không phải của mình, chưa chọn tệp bằng Picker, tệp đã xóa */
  fileUnreadable: 'Không đọc được tệp đã chọn trên Google Drive, chọn lại tệp.',
  /** Google Docs, Sheets, Slides quá cỡ export (422) */
  exportTooBig: (name: string) => `Google chỉ cho xuất tệp tối đa ${DRIVE_EXPORT_MAX_MB} MB, ${name} lớn hơn.`,
  /** Google không trả lời / lỗi (502) */
  googleFailed: 'Google Drive đang không trả lời, thử lại sau.',
  /** Dưới khung Google Drive của form (như bản mẫu) */
  paneHint: 'Tệp vẫn nằm trên Drive của bạn, không tải lên máy chủ. Ứng dụng chỉ đọc tệp bạn chọn.',
  /** Nhãn Drive ở dòng tệp: di chuột */
  storedOn: (email: string) => `Trên Google Drive của ${email}. Không lưu ở máy chủ.`,
  /** Nút Mở trên Drive: di chuột */
  openOn: (email: string) => `Mở trên Google Drive (Drive của ${email}). Cần quyền xem tệp trên Drive.`,
  /** Nhãn Mất tệp của tệp Drive: di chuột */
  lost: {
    deleted: 'Không đọc được tệp trên Google Drive: tệp đã bị xóa hoặc bỏ vào thùng rác.',
    disconnected: 'Không đọc được tệp trên Google Drive: người thêm đã ngắt kết nối tài khoản Drive này.',
    revoked: 'Không đọc được tệp trên Google Drive: tài khoản Google đã thu hồi quyền hoặc hết hạn.',
    stopped: 'Không đọc được tệp trên Google Drive: người thêm đã ngừng chia sẻ với nhóm.',
    left: 'Không đọc được tệp trên Google Drive: người thêm không còn ở nhóm.',
  } satisfies Record<DriveLostReason, string>,
  /** Nhãn Tệp đã sửa của tệp Drive: di chuột */
  edited: (at: string) => `Tệp đã sửa trên Google Drive lúc ${at}, sau khi thêm. Đoạn trích có thể lệch.`,
  /** Hộp Ngắt kết nối: câu thêm khi tài khoản đang được dùng (summary = driveUsesSummary) */
  disconnectUses: (summary: string) => `${summary} đang đọc tệp từ Drive này sẽ thành Mất tệp.`,
  /** Ngừng chia sẻ xong (toast) */
  stoppedShare: (email: string, teamName: string) => `Đã ngừng chia sẻ Drive ${email} với nhóm ${teamName}`,
  /** Ngừng chia sẻ với nhóm cá nhân (422) */
  stopPersonal: 'Nhóm cá nhân không ngừng chia sẻ được.',
  /** Chia sẻ lại xong (toast) */
  resharedShare: (email: string, teamName: string) => `Đã chia sẻ lại Drive ${email} với nhóm ${teamName}`,
  /** Chia sẻ lại với nhóm mình không còn ở (403) */
  reshareNotMember: 'Bạn không còn ở nhóm này, không chia sẻ lại được.',
  /** Hộp Rời nhóm khi nhóm đang đọc tệp Drive của mình (uses = driveUsesText) */
  leaveNote: (uses: string) => `${uses} của nhóm đang đọc tệp từ Google Drive của bạn. Khi rời nhóm, các tệp này thành Mất tệp.`,
  /** Lỗi khi kết nối (tin từ trang callback trong popup) */
  connectError: {
    denied: 'Bạn chưa cho phép ứng dụng đọc Google Drive.',
    failed: 'Không kết nối được Google Drive, thử lại.',
  } satisfies Record<GoogleConnectError, string>,
} as const;
