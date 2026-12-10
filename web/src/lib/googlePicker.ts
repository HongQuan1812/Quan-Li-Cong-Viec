/* Google Picker: cửa sổ duyệt Drive của Google (chép từ trang Sao lưu của Cổng xử lí đơn) để chọn một tệp gốc (nguồn, tổ hợp, tin)
   hoặc một thư mục (nơi lưu Google Drive của trang Sao lưu). Tệp, thư mục được chọn trong Picker (kèm appId của project) được cấp cho app,
   nên máy chủ đọc tệp, lưu vào thư mục mà vẫn chỉ có quyền drive.file. Script của Google chỉ tải khi mở Picker lần đầu. */
import { DRIVE_PICKER_MIME_TYPES } from '@qlcv/shared';

/** Phần của thư viện Picker mà app dùng (thư viện không có kiểu TypeScript đi kèm). */
interface PickerLibrary {
  DocsView: new (viewId: string) => PickerDocsView;
  PickerBuilder: new () => PickerBuilder;
  ViewId: { DOCS: string; FOLDERS: string };
  Action: { PICKED: string; CANCEL: string };
}
interface PickerDocsView {
  setIncludeFolders(included: boolean): PickerDocsView;
  setMimeTypes(mimeTypes: string): PickerDocsView;
  setSelectFolderEnabled(enabled: boolean): PickerDocsView;
  setParent(parentId: string): PickerDocsView;
}
interface PickerBuilder {
  addView(view: PickerDocsView): PickerBuilder;
  setOAuthToken(accessToken: string): PickerBuilder;
  setDeveloperKey(apiKey: string): PickerBuilder;
  setAppId(appId: string): PickerBuilder;
  setLocale(locale: string): PickerBuilder;
  setTitle(title: string): PickerBuilder;
  setCallback(callback: (pickerEvent: { action: string; docs?: PickerDoc[] }) => void): PickerBuilder;
  build(): { setVisible(visible: boolean): void };
}
/** Một tệp Picker trả về. */
interface PickerDoc {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes?: number | string;
}
declare global {
  interface Window {
    gapi?: { load(libraryName: string, options: { callback: () => void; onerror: () => void }): void };
    google?: { picker?: PickerLibrary };
  }
}

/** Script nạp thư viện của Google. */
const GOOGLE_API_SCRIPT_URL = 'https://apis.google.com/js/api.js';
const DRIVE_FOLDER_MIME = 'application/vnd.google-apps.folder';

/** Quyền mở Picker máy chủ trả: accessToken (drive.file của tài khoản đã kết nối), apiKey, appId. */
export interface DrivePickerSession {
  accessToken: string;
  apiKey: string;
  appId: string;
}

/** Đang / đã nạp thư viện Picker (nạp một lần cho cả trang). */
let pickerLibrary: Promise<PickerLibrary> | null = null;

/**
 * Nạp thư viện Picker của Google.
 * @returns  thư viện Picker
 * @throws   lỗi khi không tải được script (mất mạng, bị chặn)
 */
function loadPickerLibrary(): Promise<PickerLibrary> {
  pickerLibrary ??= new Promise<PickerLibrary>((resolve, reject) => {
    // Script api.js có rồi thì nạp phần picker, chưa có thì chèn script trước
    const loadPicker = () =>
      window.gapi!.load('picker', {
        callback: () => (window.google?.picker ? resolve(window.google.picker) : reject(new Error('Không có Google Picker.'))),
        onerror: () => reject(new Error('Không tải được Google Picker.')),
      });
    if (window.gapi) return loadPicker();
    const script = document.createElement('script');
    script.src = GOOGLE_API_SCRIPT_URL;
    script.async = true;
    script.onload = loadPicker;
    script.onerror = () => reject(new Error('Không tải được Google Picker.'));
    document.head.append(script);
  }).catch((error: unknown) => {
    // Lỗi thì lần bấm sau thử nạp lại
    pickerLibrary = null;
    throw error;
  });
  return pickerLibrary;
}

/** Tệp người dùng chọn trên Drive (tên gốc trên Drive, chưa thêm đuôi export). */
export interface PickedDriveFile {
  id: string;
  name: string;
  mimeType: string;
  size: number;
}

/**
 * Mở Picker với một khung xem, chờ chọn hoặc Hủy.
 * @param session   quyền mở Picker
 * @param title     tiêu đề cửa sổ
 * @param makeView  dựng khung xem từ thư viện
 * @returns         mục đã chọn; bấm Hủy thì null
 * @throws          lỗi khi không tải được Picker
 */
async function openPicker(session: DrivePickerSession, title: string, makeView: (picker: PickerLibrary) => PickerDocsView): Promise<PickerDoc | null> {
  const picker = await loadPickerLibrary();
  return new Promise((resolve) => {
    new picker.PickerBuilder()
      .addView(makeView(picker))
      .setOAuthToken(session.accessToken)
      .setDeveloperKey(session.apiKey)
      .setAppId(session.appId)
      .setLocale('vi')
      .setTitle(title)
      .setCallback((pickerEvent) => {
        const picked = pickerEvent.docs?.[0];
        if (pickerEvent.action === picker.Action.PICKED && picked) resolve(picked);
        else if (pickerEvent.action === picker.Action.CANCEL) resolve(null);
      })
      .build()
      .setVisible(true);
  });
}

/**
 * Mở Picker chọn một tệp trên Drive: Drive của tôi, tìm, đi vào thư mục; chỉ các định dạng nguồn nhận.
 * @param session  quyền mở Picker do máy chủ trả (GET /drive/accounts/:accountId/picker)
 * @returns        tệp đã chọn; bấm Hủy thì null
 * @throws         lỗi khi không tải được Picker
 */
export async function pickDriveFile(session: DrivePickerSession): Promise<PickedDriveFile | null> {
  const picked = await openPicker(session, 'Chọn tệp gốc trên Google Drive', (picker) =>
    new picker.DocsView(picker.ViewId.DOCS).setIncludeFolders(true).setMimeTypes(DRIVE_PICKER_MIME_TYPES.join(',')),
  );
  return picked && { id: picked.id, name: picked.name, mimeType: picked.mimeType, size: Number(picked.sizeBytes ?? 0) };
}

/** Thư mục Drive Admin chọn cho nơi lưu sao lưu. */
export interface PickedDriveFolder {
  id: string;
  name: string;
}

/**
 * Mở Picker chọn một thư mục trên Drive: chỉ hiện thư mục, bắt đầu ở My Drive.
 * @param session  quyền mở Picker do máy chủ trả (POST /backups/google-drive/picker)
 * @returns        thư mục đã chọn; bấm Hủy thì null
 * @throws         lỗi khi không tải được Picker
 */
export async function pickDriveFolder(session: DrivePickerSession): Promise<PickedDriveFolder | null> {
  const picked = await openPicker(session, 'Chọn thư mục lưu bản sao lưu', (picker) =>
    new picker.DocsView(picker.ViewId.FOLDERS).setIncludeFolders(true).setSelectFolderEnabled(true).setMimeTypes(DRIVE_FOLDER_MIME).setParent('root'),
  );
  return picked && { id: picked.id, name: picked.name };
}
