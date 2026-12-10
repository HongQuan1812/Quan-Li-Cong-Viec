/* Trang nhỏ mở trong cửa sổ popup khi Google chuyển về sau bước kết nối một dịch vụ Google (Drive, Calendar; chép từ Sao lưu của Cổng xử lí đơn):
   gửi kết quả cho cửa sổ của app rồi tự đóng. Kết quả nằm trong thẻ <script type="application/json">, một script nhỏ (chạy nhờ nonce của
   Content-Security-Policy) đọc ra rồi gửi bằng postMessage cho window.opener và BroadcastChannel cùng tên với loại tin.
   answerConnectCallback: cả bước callback (đọc, xóa cookie state, kiểm state + người, đổi code, trả trang) dùng chung cho mọi dịch vụ. */
import { randomBytes } from 'node:crypto';
import { GOOGLE_CONNECT_MESSAGES, type GoogleConnectError } from '@qlcv/shared';
import type { Request, Response } from 'express';
import { readCookie } from '../auth/session-cookie';
import { connectStateCookieOptions, decodeConnectState, type GoogleConnectState, type GoogleConnectTarget } from './google-connect';

/** id của thẻ chứa kết quả (test đọc thẻ này). */
export const CONNECT_RESULT_ID = 'google-connect-result';

/** Tin gửi về cửa sổ của app: kết nối được (tài khoản) hoặc lỗi. */
export type ConnectMessage<Type extends string, Account> = { type: Type; ok: true; account: Account } | { type: Type; ok: false; error: GoogleConnectError };

/** Trang đã dựng, kèm header Content-Security-Policy đi cùng. */
export interface ConnectPage {
  html: string;
  contentSecurityPolicy: string;
}

/**
 * Viết JSON để đặt trong thẻ <script> mà không thoát được ra ngoài (chặn "</script>", "<!--").
 * @param jsonValue  giá trị cần ghi
 * @returns          chuỗi JSON an toàn trong HTML
 */
export function jsonForHtml(jsonValue: unknown): string {
  return JSON.stringify(jsonValue).replace(/</g, '\\u003c').replace(/>/g, '\\u003e').replace(/&/g, '\\u0026');
}

/**
 * Dựng trang báo kết quả kết nối.
 * @param message    kết quả gửi về cửa sổ của app (type cũng là tên BroadcastChannel)
 * @param text       câu hiện trong popup
 * @param title      tiêu đề tab, vd 'Kết nối Google Drive'
 * @param webOrigin  địa chỉ gốc của app (chỉ gửi postMessage cho đúng địa chỉ này)
 * @returns          HTML và CSP (chỉ cho chạy đúng script của trang)
 */
export function connectPage(message: { type: string }, text: string, title: string, webOrigin: string): ConnectPage {
  const nonce = randomBytes(16).toString('base64');
  const escape = (plain: string) => plain.replace(/&/g, '&amp;').replace(/</g, '&lt;');

  // Gửi hai đường: opener (cách thường), BroadcastChannel (phòng khi trình duyệt cắt opener sau khi qua trang Google)
  const script = `
const message = JSON.parse(document.getElementById(${jsonForHtml(CONNECT_RESULT_ID)}).textContent);
try { if (window.opener) window.opener.postMessage(message, ${jsonForHtml(webOrigin)}); } catch {}
try { const channel = new BroadcastChannel(${jsonForHtml(message.type)}); channel.postMessage(message); channel.close(); } catch {}
setTimeout(() => window.close(), 300);`;

  const html = `<!doctype html>
<html lang="vi">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(title)}</title>
<style>body{font:15px/1.5 system-ui,sans-serif;margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;box-sizing:border-box;text-align:center}</style></head>
<body><p>${escape(`${text} ${GOOGLE_CONNECT_MESSAGES.willClose}`)}</p>
<script type="application/json" id="${CONNECT_RESULT_ID}">${jsonForHtml(message)}</script>
<script nonce="${nonce}">${script}</script></body>
</html>`;
  return { html, contentSecurityPolicy: `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'` };
}

/** Những gì một dịch vụ đưa cho bước callback. */
export interface ConnectCallbackOptions<Type extends string, Account> {
  target: GoogleConnectTarget;
  /** loại tin gửi về, vd 'qlcv-drive-connect' */
  messageType: Type;
  /** tiêu đề tab của popup */
  title: string;
  /** câu hiện trong popup theo kết quả */
  textOf: (message: ConnectMessage<Type, Account>) => string;
  /** đổi code lấy token, lưu tài khoản; không được: null */
  finish: (connectState: GoogleConnectState, code: string) => Promise<Account | null>;
  isDev: boolean;
  webBaseUrl: string;
}

/**
 * Google chuyển về (trong popup) sau khi chọn tài khoản, Cho phép hoặc Hủy: kiểm state trong cookie (dùng một lần) và người đang đăng nhập,
 * đổi code, rồi trả trang nhỏ gửi kết quả cho cửa sổ của app.
 * @param userId    người đang đăng nhập (phải là người đã bấm Kết nối)
 * @param query     code, state, error (Google gửi 'access_denied' khi bấm Hủy)
 * @param request   để đọc cookie state
 * @param response  để xóa cookie state, gửi trang
 * @param options   dịch vụ
 */
export async function answerConnectCallback<Type extends string, Account>(
  userId: string,
  query: { code: unknown; state: unknown; error: unknown },
  request: Request,
  response: Response,
  options: ConnectCallbackOptions<Type, Account>,
): Promise<void> {
  // Cookie state chỉ dùng một lần
  const connectState = decodeConnectState(readCookie(request.headers.cookie, options.target.cookieName));
  const { maxAge: _maxAge, ...clearOptions } = connectStateCookieOptions(options.isDev, options.target);
  response.clearCookie(options.target.cookieName, clearOptions);

  // Bấm Hủy; state không khớp, hết 10 phút hoặc người khác; Google từ chối
  const failed = (error: GoogleConnectError): ConnectMessage<Type, Account> => ({ type: options.messageType, ok: false, error });
  const message = await (async (): Promise<ConnectMessage<Type, Account>> => {
    if (query.error === 'access_denied') return failed('denied');
    const { code, state } = query;
    if (!connectState || typeof code !== 'string' || !code || state !== connectState.state || connectState.userId !== userId) return failed('failed');
    const account = await options.finish(connectState, code);
    return account ? { type: options.messageType, ok: true, account } : failed('failed');
  })();

  // Trang gửi kết quả; không lưu cache, chỉ chạy đúng script của trang
  const page = connectPage(message, options.textOf(message), options.title, new URL(options.webBaseUrl).origin);
  response.setHeader('Content-Type', 'text/html; charset=utf-8');
  response.setHeader('Cache-Control', 'no-store');
  response.setHeader('Content-Security-Policy', page.contentSecurityPolicy);
  response.status(200).send(page.html);
}
