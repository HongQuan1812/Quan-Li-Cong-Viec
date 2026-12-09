/* Dùng chung cho test gọi Google (đăng nhập Google, kết nối Google Drive): ID token giả, đọc cookie của response,
   bật bản thật với OAuth client cho trước rồi trả biến môi trường về như cũ. */
import type request from 'supertest';

/** OAuth client giả của test. */
export const TEST_GOOGLE_CLIENT_ID = 'test-client.apps.googleusercontent.com';
export const TEST_GOOGLE_CLIENT_SECRET = 'test-secret';

/**
 * Dựng ID token giả (JWT không ký) Google trả về cho một email.
 * @param email  email Google
 * @param name   tên tài khoản Google; null = Google không gửi tên
 * @param sub    mã tài khoản Google; mặc định ghép từ email
 * @returns      JWT giả
 */
export function fakeIdToken(email: string, name: string | null = 'Người Thử Google', sub = `sub-${email}`): string {
  const encode = (part: object) => Buffer.from(JSON.stringify(part)).toString('base64url');
  const claims = {
    iss: 'https://accounts.google.com',
    aud: TEST_GOOGLE_CLIENT_ID,
    exp: Date.now() / 1000 + 600,
    sub,
    email,
    email_verified: true,
    ...(name === null ? {} : { name }),
  };
  return `${encode({ alg: 'RS256' })}.${encode(claims)}.chu-ky`;
}

/** Lấy phần "tên=giá trị" của các cookie trong response. */
export function cookiesOf(response: request.Response): string[] {
  return ((response.headers['set-cookie'] as unknown as string[] | undefined) ?? []).map((cookie) => cookie.split(';')[0]!);
}

/** Biến môi trường các test này đổi. */
const CHANGED_ENV = ['ENABLE_DEMO_APIS', 'ALWAYS_REAL_APIS', 'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET'] as const;

/**
 * Dùng bản thật với OAuth client cho trước. Gọi trước khi tạo app.
 * @param clientId      GOOGLE_CLIENT_ID; trống = chưa cấu hình
 * @param clientSecret  GOOGLE_CLIENT_SECRET
 * @param realApis      bỏ trống: tắt mọi bản giả (ENABLE_DEMO_APIS trống) · có: vẫn bật bản giả (đăng nhập thử), chỉ các API này dùng bản thật (ALWAYS_REAL_APIS)
 * @returns             hàm trả biến môi trường về như trước (gọi ở afterAll)
 */
export function useRealGoogle(clientId = TEST_GOOGLE_CLIENT_ID, clientSecret = TEST_GOOGLE_CLIENT_SECRET, realApis = ''): () => void {
  const originalEnv = Object.fromEntries(CHANGED_ENV.map((name) => [name, process.env[name]]));
  process.env['ENABLE_DEMO_APIS'] = realApis ? 'true' : '';
  process.env['ALWAYS_REAL_APIS'] = realApis;
  process.env['GOOGLE_CLIENT_ID'] = clientId;
  process.env['GOOGLE_CLIENT_SECRET'] = clientSecret;
  return () => {
    for (const name of CHANGED_ENV) {
      if (originalEnv[name] === undefined) delete process.env[name];
      else process.env[name] = originalEnv[name];
    }
  };
}
