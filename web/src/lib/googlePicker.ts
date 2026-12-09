/* Google Picker: cửa sổ duyệt Drive của Google để chọn một tệp gốc (chép từ trang Sao lưu của Cổng xử lí đơn, ở đó chọn thư mục).
   Tệp được chọn trong Picker (kèm appId của project) được cấp cho app, nên máy chủ đọc được tệp mà vẫn chỉ có quyền drive.file.
   Chỉ hiện các định dạng nguồn nhận và Google Docs, Sheets, Slides. Script của Google chỉ tải khi bấm "Chọn tệp" lần đầu. */
import { DRIVE_PICKER_MIME_TYPES } from '@qlcv/shared';

/** Phần của thư viện Picker mà cổng dùng (thư viện không có kiểu TypeScript đi kèm). */
interface PickerLibrary {
  DocsView: new (viewId: string) => PickerDocsView;
  PickerBuilder: new () => PickerBuilder;
  ViewId: { DOCS: string };
  Action: { PICKED: string; CANCEL: string };
}
interface PickerDocsView {
  setIncludeFolders(included: boolean): PickerDocsView;
  setMimeTypes(mimeTypes: string): PickerDocsView;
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
 * Mở Picker chọn một tệp trên Drive.
 * @param session  accessToken (quyền drive.file của tài khoản đã kết nối), apiKey, appId do máy chủ trả (GET /drive/accounts/:accountId/picker)
 * @returns        tệp đã chọn; bấm Hủy thì null
 * @throws         lỗi khi không tải được Picker
 */
export async function pickDriveFile(session: { accessToken: string; apiKey: string; appId: string }): Promise<PickedDriveFile | null> {
  const picker = await loadPickerLibrary();
  return new Promise((resolve) => {
    // Drive của tôi, tìm, đi vào thư mục; chỉ các định dạng nguồn nhận
    const filesView = new picker.DocsView(picker.ViewId.DOCS).setIncludeFolders(true).setMimeTypes(DRIVE_PICKER_MIME_TYPES.join(','));
    new picker.PickerBuilder()
      .addView(filesView)
      .setOAuthToken(session.accessToken)
      .setDeveloperKey(session.apiKey)
      .setAppId(session.appId)
      .setLocale('vi')
      .setTitle('Chọn tệp gốc trên Google Drive')
      .setCallback((pickerEvent) => {
        const picked = pickerEvent.docs?.[0];
        if (pickerEvent.action === picker.Action.PICKED && picked) {
          resolve({ id: picked.id, name: picked.name, mimeType: picked.mimeType, size: Number(picked.sizeBytes ?? 0) });
        } else if (pickerEvent.action === picker.Action.CANCEL) resolve(null);
      })
      .build()
      .setVisible(true);
  });
}
