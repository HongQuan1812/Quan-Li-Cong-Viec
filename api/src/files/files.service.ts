/* Tệp lưu ở máy chủ: lưu tệp mới (kèm mã băm), kiểm tệp còn không (ghi lại Mất tệp), đọc tệp và phát hiện Tệp đã sửa (docs 06, mục Mất tệp, tệp đã sửa).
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

/**
 * Dòng tệp theo SourceFileSchema, theo lần kiểm gần nhất (checkMissing, read). Mất tệp thì không báo Tệp đã sửa.
 * @param file  dòng tệp
 * @returns     tệp
 */
export function sourceFileOf(file: Pick<FileObject, 'id' | 'name' | 'sizeBytes' | 'missingAt' | 'changedAt'>): SourceFile {
  const missing = !!file.missingAt;
  return { id: file.id, name: file.name, size: file.sizeBytes, missing, changedAt: missing || !file.changedAt ? null : toVietnamTime(file.changedAt) };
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
   * Ghi các tệp mới rồi ghi phần còn lại trong một giao dịch; giao dịch không thành thì xóa các tệp vừa ghi trên ổ đĩa.
   * @param uploads  các tệp mới (có thể rỗng)
   * @param write    ghi phần còn lại (nguồn, tổ hợp), nhận các dòng tệp vừa ghi theo thứ tự
   * @returns        giá trị write trả về
   */
  async withStored<Result>(uploads: readonly UploadedFile[], write: (transaction: Prisma.TransactionClient, files: FileObject[]) => Promise<Result>): Promise<Result> {
    const stored: FileObject[] = [];
    try {
      return await this.prisma.$transaction(async (transaction) => {
        for (const upload of uploads) stored.push(await this.create(transaction, upload));
        return write(transaction, stored);
      });
    } catch (error) {
      await Promise.all(stored.map((file) => this.removeStored(file)));
      throw error;
    }
  }

  /**
   * Xóa tệp khỏi ổ đĩa (dòng tệp đã xóa, hoặc giao dịch ghi tệp không thành).
   * @param file  dòng tệp
   */
  async removeStored(file: Pick<FileObject, 'storagePath'>): Promise<void> {
    await this.storage.remove(file.storagePath);
  }

  /**
   * Kiểm các tệp còn trên ổ đĩa không (không đọc nội dung), ghi lại lúc thấy mất / bỏ khi thấy lại, để lọc cột Tệp gốc, đếm dung lượng ở máy chủ.
   * Gọi lúc mở danh sách nguồn, thẻ Dung lượng nguồn (docs 06: kiểm lúc có người mở, không quét định kì).
   * @param files  dòng tệp
   */
  async checkMissing(files: readonly FileObject[]): Promise<void> {
    const changed = (await Promise.all(files.map(async (file) => ({ file, missing: !(await this.storage.exists(file.storagePath)) })))).filter(
      ({ file, missing }) => missing !== !!file.missingAt,
    );
    const found = changed.filter(({ missing }) => !missing).map(({ file }) => file.id);
    const lost = changed.filter(({ missing }) => missing).map(({ file }) => file.id);
    if (found.length) await this.prisma.fileObject.updateMany({ where: { id: { in: found } }, data: { missingAt: null } });
    if (lost.length) await this.prisma.fileObject.updateMany({ where: { id: { in: lost } }, data: { missingAt: new Date() } });
  }

  /**
   * Đọc nội dung tệp: ghi lại Mất tệp như checkMissing; so mã băm, khác lúc tải lên mà chưa ghi thì ghi lúc thấy khác (Tệp đã sửa).
   * @param file  dòng tệp
   * @returns     tệp theo SourceFileSchema; nội dung, mất tệp thì null
   */
  async read(file: FileObject): Promise<{ file: SourceFile; content: Buffer | null }> {
    const content = await this.storage.read(file.storagePath);
    const data: Prisma.FileObjectUpdateInput = {};
    if (!content !== !!file.missingAt) data.missingAt = content ? null : new Date();
    if (content && !file.changedAt && sha256Of(content) !== file.sha256) data.changedAt = new Date();
    const checked = Object.keys(data).length ? await this.prisma.fileObject.update({ where: { id: file.id }, data }) : file;
    return { file: this.sourceFileOf(checked), content };
  }

  /**
   * Dòng tệp theo SourceFileSchema, theo lần kiểm gần nhất (checkMissing, read). Mất tệp thì không báo Tệp đã sửa.
   * @param file  dòng tệp
   * @returns     tệp
   */
  sourceFileOf(file: FileObject): SourceFile {
    return sourceFileOf(file);
  }
}
