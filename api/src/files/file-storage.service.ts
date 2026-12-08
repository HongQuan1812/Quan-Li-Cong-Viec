/* Lưu, đọc, xóa tệp trên ổ đĩa máy chủ (thư mục UPLOAD_DIR). Database chỉ giữ đường dẫn tương đối trong thư mục đó.
   Chép từ Cổng xử lí đơn, thêm: mã băm (biết Tệp đã sửa), xem tệp còn không (biết Mất tệp). */
import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, isAbsolute, relative, resolve } from 'node:path';
import { Injectable } from '@nestjs/common';
import { fileExtension } from '@qlcv/shared';
import { AppConfig } from '../config/app-config';

/**
 * Mã băm SHA-256 của nội dung tệp.
 * @param content  nội dung
 * @returns        chuỗi hex
 */
export const sha256Of = (content: Buffer) => createHash('sha256').update(content).digest('hex');

@Injectable()
export class FileStorageService {
  /** @param config  cho biết thư mục lưu tệp */
  constructor(private readonly config: AppConfig) {}

  /**
   * Ghép đường dẫn lưu trong database với thư mục tệp, từ chối đường dẫn chui ra ngoài thư mục.
   * @param storagePath  đường dẫn tương đối trong thư mục tệp
   * @returns            đường dẫn tuyệt đối; nằm ngoài thư mục thì null
   */
  private resolveInUploadDir(storagePath: string): string | null {
    const uploadRoot = resolve(this.config.uploadDir);
    const absolutePath = resolve(uploadRoot, storagePath);
    const fromRoot = relative(uploadRoot, absolutePath);
    return fromRoot && !fromRoot.startsWith('..') && !isAbsolute(fromRoot) ? absolutePath : null;
  }

  /**
   * Lưu nội dung một tệp dưới tên ngẫu nhiên (giữ đuôi tệp), để tên người dùng đặt không ảnh hưởng đường dẫn trên ổ đĩa.
   * @param content   nội dung tệp
   * @param fileName  tên tệp người dùng đặt, vd 'Bảng điểm.pdf' (chỉ lấy đuôi)
   * @param storagePath  đường dẫn muốn dùng (seed); bỏ trống thì đặt tên ngẫu nhiên
   * @returns         đường dẫn tương đối để lưu vào database
   */
  async save(content: Buffer, fileName: string, storagePath?: string): Promise<string> {
    const extension = fileExtension(fileName).replace(/[^a-z0-9]/g, '');
    const savedPath = storagePath ?? `${randomUUID()}${extension ? `.${extension}` : ''}`;
    const absolutePath = this.resolveInUploadDir(savedPath)!;
    await mkdir(dirname(absolutePath), { recursive: true });
    await writeFile(absolutePath, content);
    return savedPath;
  }

  /**
   * Đọc nội dung một tệp đã lưu.
   * @param storagePath  đường dẫn tương đối lấy từ database
   * @returns            nội dung; đường dẫn chui ra ngoài thư mục, hoặc tệp mất trên ổ đĩa, thì null
   */
  async read(storagePath: string): Promise<Buffer | null> {
    const absolutePath = this.resolveInUploadDir(storagePath);
    if (!absolutePath) return null;
    try {
      return await readFile(absolutePath);
    } catch {
      return null;
    }
  }

  /**
   * Tệp còn trên ổ đĩa không (không đọc nội dung, dùng cho danh sách).
   * @param storagePath  đường dẫn tương đối lấy từ database
   * @returns            true nếu còn
   */
  async exists(storagePath: string): Promise<boolean> {
    const absolutePath = this.resolveInUploadDir(storagePath);
    if (!absolutePath) return false;
    try {
      return (await stat(absolutePath)).isFile();
    } catch {
      return false;
    }
  }

  /**
   * Xóa hẳn một tệp khỏi ổ đĩa. Không có tệp thì bỏ qua.
   * @param storagePath  đường dẫn tương đối lấy từ database
   */
  async remove(storagePath: string): Promise<void> {
    const absolutePath = this.resolveInUploadDir(storagePath);
    if (absolutePath) await rm(absolutePath, { force: true });
  }
}
