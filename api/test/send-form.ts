/* Gửi body multipart trong test, như trình duyệt: phần chữ là chuỗi JSON ở một trường, tệp ở các trường khác (tệp chỉ gửi lúc lưu). */
import type { Test } from 'supertest';

/** Một tệp gửi kèm: [tên trường multipart, tên tệp, nội dung]. */
export type FormFile = readonly [part: string, name: string, content: string | Buffer];

/**
 * Gắn phần chữ và các tệp vào một request Supertest.
 * @param sending  request (đã gắn cookie)
 * @param part     tên trường chứa phần chữ, vd PROFILE_FORM_PARTS.request
 * @param json     phần chữ
 * @param files    các tệp gửi kèm
 * @returns        request để gọi tiếp .expect()
 */
export const sendForm = (sending: Test, part: string, json: unknown, files: readonly FormFile[] = []): Test =>
  files.reduce(
    (withFiles, [filePart, name, content]) => withFiles.attach(filePart, Buffer.isBuffer(content) ? content : Buffer.from(content), name),
    sending.field(part, JSON.stringify(json)),
  );
