/* Tệp lưu ở máy chủ: lưu tệp mới (kèm mã băm), kiểm tệp còn không (ghi lại Mất tệp), đọc tệp và phát hiện Tệp đã sửa (docs 06, mục Mất tệp, tệp đã sửa).
   Không chặn, chỉ phát hiện và báo; kiểm lúc có người mở / đọc tệp, không quét định kì.
   Tệp của trường kiểu Tệp (docs 08): tải lên trước (uploadedById = người tải), lưu giá trị / câu trả lời thì nhận tệp (uploadedById = null);
   tệp không thuộc chỗ nào thì xóa: đã từng được nhận thì xóa ngay, tải lên mà chưa lưu thì sau 1 giờ. */
import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { FILE_MESSAGES, PROFILE_FILE_RULE, infoFileError, type SourceFile } from '@qlcv/shared';
import { ApiException } from '../common/api-exception';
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

/** Tệp tải lên cho trường kiểu Tệp mà chưa lưu vào đâu: giữ chừng này rồi xóa. */
const PENDING_UPLOAD_MS = 60 * 60 * 1000;

/** Tệp không thuộc nguồn, tổ hợp, giá trị trong hồ sơ, câu tự điền nào. Thêm chỗ chứa tệp mới (tệp đính kèm báo cáo, tin) thì thêm vào đây. */
const UNUSED_FILE = {
  source: { is: null },
  groupFile: { is: null },
  profileValue: { is: null },
  memberInfo: { is: null },
} satisfies Prisma.FileObjectWhereInput;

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
   * @param uploadedById tệp của trường kiểu Tệp: người tải lên; còn lại null
   * @returns            dòng tệp vừa ghi
   */
  async create(transaction: Prisma.TransactionClient, upload: UploadedFile, uploadedById: string | null = null): Promise<FileObject> {
    const storagePath = await this.storage.save(upload.content, upload.name);
    return transaction.fileObject.create({
      data: { id: randomUUID(), name: upload.name, sizeBytes: upload.content.byteLength, storagePath, sha256: sha256Of(upload.content), uploadedById },
    });
  }

  /**
   * Tải lên tệp cho trường kiểu Tệp: mọi định dạng của nguồn, tối đa 50 MB; chưa thuộc chỗ nào cho tới khi lưu giá trị / câu trả lời.
   * Dọn các tệp không còn dùng trước khi ghi.
   * @param userId  người tải lên
   * @param upload  tên, nội dung
   * @returns       tệp vừa lưu
   * @throws        422 sai định dạng, quá cỡ
   */
  async createInfoUpload(userId: string, upload: UploadedFile): Promise<SourceFile> {
    const error = infoFileError(PROFILE_FILE_RULE, { name: upload.name, size: upload.content.byteLength });
    if (error) throw new ApiException(422, error);
    await this.removeUnused();
    return sourceFileOf(await this.withStored([upload], async (_transaction, [stored]) => stored!, userId));
  }

  /**
   * Nhận một tệp cho giá trị / câu trả lời kiểu Tệp: tệp mình vừa tải lên, chưa thuộc chỗ nào; hoặc tệp đang có của chính chỗ đó (giữ nguyên).
   * @param database       transaction đang ghi giá trị / câu trả lời
   * @param fileId         id tệp gửi lên
   * @param userId         người lưu
   * @param currentFileId  tệp đang có của chỗ đó; chưa có: null
   * @returns              dòng tệp; isNew = tệp mới (cần kiểm định dạng, dung lượng theo trường)
   * @throws               422 không phải tệp mình vừa tải lên, hoặc đã bị xóa vì quá 1 giờ
   */
  async claimInfoFile(database: Prisma.TransactionClient, fileId: string, userId: string, currentFileId: string | null): Promise<{ file: FileObject; isNew: boolean }> {
    if (fileId === currentFileId) return { file: await database.fileObject.findUniqueOrThrow({ where: { id: fileId } }), isNew: false };
    const pending = await database.fileObject.findFirst({ where: { id: fileId, uploadedById: userId, ...UNUSED_FILE } });
    if (!pending) throw new ApiException(422, FILE_MESSAGES.uploadGone);
    return { file: await database.fileObject.update({ where: { id: fileId }, data: { uploadedById: null } }), isNew: true };
  }

  /**
   * Xóa các tệp không thuộc chỗ nào (dòng tệp và tệp trên ổ đĩa): tệp đã từng được nhận (thay tệp, xóa giá trị, rời nhóm, bỏ trường…) xóa ngay,
   * tệp tải lên mà chưa lưu thì sau 1 giờ. Gọi sau khi ghi xong những việc có thể bỏ tệp kiểu Tệp.
   */
  async removeUnused(): Promise<void> {
    const unused = await this.prisma.fileObject.findMany({
      where: { ...UNUSED_FILE, OR: [{ uploadedById: null }, { uploadedAt: { lt: new Date(Date.now() - PENDING_UPLOAD_MS) } }] },
    });
    if (!unused.length) return;
    await this.prisma.fileObject.deleteMany({ where: { id: { in: unused.map((file) => file.id) }, ...UNUSED_FILE } });
    await Promise.all(unused.map((file) => this.removeStored(file)));
  }

  /**
   * Ghi các tệp mới rồi ghi phần còn lại trong một giao dịch; giao dịch không thành thì xóa các tệp vừa ghi trên ổ đĩa.
   * @param uploads  các tệp mới (có thể rỗng)
   * @param write    ghi phần còn lại (nguồn, tổ hợp), nhận các dòng tệp vừa ghi theo thứ tự
   * @param uploadedById  tệp của trường kiểu Tệp: người tải lên; tệp của nguồn, tổ hợp: null
   * @returns        giá trị write trả về
   */
  async withStored<Result>(
    uploads: readonly UploadedFile[],
    write: (transaction: Prisma.TransactionClient, files: FileObject[]) => Promise<Result>,
    uploadedById: string | null = null,
  ): Promise<Result> {
    const stored: FileObject[] = [];
    try {
      return await this.prisma.$transaction(async (transaction) => {
        for (const upload of uploads) stored.push(await this.create(transaction, upload, uploadedById));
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
