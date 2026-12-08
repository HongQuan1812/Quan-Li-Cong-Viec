/* Tệp lưu ở máy chủ: lưu tệp mới (kèm mã băm), xem tệp còn không, đọc tệp và phát hiện Tệp đã sửa (docs 06, mục Mất tệp, tệp đã sửa).
   Không chặn, chỉ phát hiện và báo; kiểm lúc có người mở / đọc tệp, không quét định kì. */
import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { SourceFile } from '@qlcv/shared';
import { PrismaService } from '../common/prisma.service';
import { toVietnamTime } from '../common/vietnam-time';
import type { FileObject, Prisma } from '../generated/prisma/client';
import { FileStorageService, sha256Of } from './file-storage.service';

/** Một tệp vừa nhận từ trình duyệt. */
export interface UploadedFile {
  name: string;
  content: Buffer;
}

@Injectable()
export class FilesService {
  /**
   * @param prisma   đọc, ghi bảng tệp
   * @param storage  đọc, ghi tệp trên ổ đĩa
   */
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: FileStorageService,
  ) {}

  /**
   * Lưu một tệp lên ổ đĩa, ghi vào bảng tệp.
   * @param transaction  giao dịch đang ghi (nguồn chứa tệp ghi cùng lúc)
   * @param upload       tên, nội dung
   * @returns            dòng tệp vừa ghi
   */
  async create(transaction: Prisma.TransactionClient, upload: UploadedFile): Promise<FileObject> {
    const storagePath = await this.storage.save(upload.content, upload.name);
    return transaction.fileObject.create({
      data: { id: randomUUID(), name: upload.name, sizeBytes: upload.content.byteLength, storagePath, sha256: sha256Of(upload.content) },
    });
  }

  /**
   * Xóa tệp khỏi ổ đĩa (dòng tệp đã xóa, hoặc giao dịch ghi tệp không thành).
   * @param file  dòng tệp
   */
  async removeStored(file: Pick<FileObject, 'storagePath'>): Promise<void> {
    await this.storage.remove(file.storagePath);
  }

  /**
   * Tệp ở danh sách: chỉ xem tệp còn không (không đọc nội dung); Tệp đã sửa theo lần đọc trước.
   * @param file  dòng tệp
   * @returns     theo SourceFileSchema
   */
  async listed(file: FileObject): Promise<SourceFile> {
    const missing = !(await this.storage.exists(file.storagePath));
    return this.toSourceFile(file, missing);
  }

  /**
   * Đọc nội dung tệp, so mã băm: khác lúc tải lên mà chưa ghi thì ghi lúc thấy khác (Tệp đã sửa).
   * @param file  dòng tệp
   * @returns     tệp theo SourceFileSchema; nội dung, mất tệp thì null
   */
  async read(file: FileObject): Promise<{ file: SourceFile; content: Buffer | null }> {
    const content = await this.storage.read(file.storagePath);
    let checked = file;
    if (content && !file.changedAt && sha256Of(content) !== file.sha256) {
      checked = await this.prisma.fileObject.update({ where: { id: file.id }, data: { changedAt: new Date() } });
    }
    return { file: this.toSourceFile(checked, !content), content };
  }

  /**
   * Dòng tệp theo SourceFileSchema.
   * @param file     dòng tệp
   * @param missing  không còn tệp trên máy chủ
   * @returns        tệp
   */
  private toSourceFile(file: FileObject, missing: boolean): SourceFile {
    return { id: file.id, name: file.name, size: file.sizeBytes, missing, changedAt: missing || !file.changedAt ? null : toVietnamTime(file.changedAt) };
  }
}
