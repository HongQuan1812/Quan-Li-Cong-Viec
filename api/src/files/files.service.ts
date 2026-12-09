/* Tệp lưu ở máy chủ: lưu tệp mới (kèm mã băm), kiểm tệp còn không (ghi lại Mất tệp), đọc tệp và phát hiện Tệp đã sửa (docs 06, mục Mất tệp, tệp đã sửa).
   Không chặn, chỉ phát hiện và báo; kiểm lúc có người mở / đọc tệp, không quét định kì.
   Tệp của trường kiểu Tệp (docs 08): tải lên trước (uploadedById = người tải), lưu giá trị / câu trả lời thì nhận tệp (uploadedById = null);
   tệp không thuộc chỗ nào thì xóa: đã từng được nhận thì xóa ngay, tải lên mà chưa lưu thì sau 1 giờ.
   Tệp trên Google Drive (docs 06): không có trên ổ đĩa, đọc qua DriveFilesService bằng token của người chọn tệp; Mất tệp / Tệp đã sửa ghi lại như tệp tải lên.
   Ngừng chia sẻ với nhóm: tệp của nhóm đó thành Mất tệp, không đọc nữa. Người chọn tệp rời nhóm: chép tệp lên máy chủ (Bản sao từ Drive). */
import { randomUUID } from 'node:crypto';
import type { Readable } from 'node:stream';
import { Injectable, Logger } from '@nestjs/common';
import { DRIVE_MESSAGES, FILE_MESSAGES, PROFILE_FILE_RULE, infoFileError, type SourceFile, type SourceFileChoice } from '@qlcv/shared';
import { DriveFilesService, DriveLostError, type DriveFileMeta } from '../drive/drive-files.service';
import { ApiException } from '../common/api-exception';
import { PrismaService } from '../common/prisma.service';
import { toVietnamTime } from '../common/vietnam-time';
import type { DriveAccount, FileObject, Prisma } from '../generated/prisma/client';
import { FileStorageService, sha256Of } from './file-storage.service';

/** Một tệp vừa nhận từ trình duyệt. */
export interface UploadedFile {
  name: string;
  content: Buffer;
}

/** Tệp mới của nguồn / tổ hợp: tải lên từ máy, hoặc tệp chọn trên Drive (đã kiểm bằng DriveFilesService.choose). */
export type NewFile = { upload: UploadedFile } | { drive: { account: DriveAccount; meta: DriveFileMeta } };

/**
 * Tên, cỡ của một tệp mới để kiểm như form (định dạng, cỡ tối đa).
 * @param newFile  tệp mới
 * @returns        tên, cỡ (tệp Drive: theo Google)
 */
export function newFileChoice(newFile: NewFile): SourceFileChoice {
  return 'upload' in newFile ? { name: newFile.upload.name, size: newFile.upload.content.byteLength } : { name: newFile.drive.meta.name, size: newFile.drive.meta.size };
}

/** Các cột của dòng tệp đủ để trả SourceFileSchema. */
type FileView = Pick<
  FileObject,
  | 'id'
  | 'name'
  | 'sizeBytes'
  | 'missingAt'
  | 'changedAt'
  | 'driveFileId'
  | 'driveEmail'
  | 'driveWebViewLink'
  | 'driveLostReason'
  | 'copiedFromDriveEmail'
  | 'copiedFromDriveByName'
  | 'copiedFromDriveAt'
>;

/**
 * Dòng tệp theo SourceFileSchema, theo lần kiểm gần nhất (checkMissing, inspect, open). Mất tệp thì không báo Tệp đã sửa.
 * Tệp Drive đã xóa trên Drive thì không có đường dẫn Mở trên Drive.
 * @param file  dòng tệp
 * @returns     tệp
 */
export function sourceFileOf(file: FileView): SourceFile {
  const missing = !!file.missingAt;
  const lostReason = missing ? file.driveLostReason : null;
  return {
    id: file.id,
    name: file.name,
    size: file.sizeBytes,
    missing,
    changedAt: missing || !file.changedAt ? null : toVietnamTime(file.changedAt),
    drive: file.driveFileId
      ? { email: file.driveEmail ?? '', url: lostReason === 'deleted' ? null : file.driveWebViewLink, lostReason: lostReason ?? null }
      : null,
    copiedFromDrive: file.copiedFromDriveAt
      ? { email: file.copiedFromDriveEmail ?? '', byName: file.copiedFromDriveByName ?? '', at: toVietnamTime(file.copiedFromDriveAt) }
      : null,
  };
}

/**
 * Điều kiện: tệp thuộc nguồn hoặc tổ hợp (tệp riêng) của một nhóm sở hữu. Thêm chỗ chứa tệp Drive mới (tệp đính kèm báo cáo, tin) thì thêm vào đây.
 * @param teamId  nhóm
 * @returns       điều kiện Prisma
 */
export const fileOfTeam = (teamId: string): Prisma.FileObjectWhereInput => ({ OR: [{ source: { is: { teamId } } }, { groupFile: { is: { group: { teamId } } } }] });

/**
 * Đọc hết một dòng chảy vào bộ nhớ.
 * @param body  dòng chảy
 * @returns     nội dung
 */
async function readAll(body: Readable): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of body) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk as Uint8Array));
  return Buffer.concat(chunks);
}

/** Nội dung một tệp để trả cho trình duyệt: cả tệp (tải lên) hoặc dòng chảy chuyển tiếp từ Drive. */
export interface FileContent {
  body: Buffer | Readable;
  /** số byte nếu biết trước */
  size: number | null;
}

/** Bỏ các cột Drive khi tệp đã chép lên máy chủ. */
const DRIVE_COLUMNS_CLEARED = {
  driveFileId: null,
  driveUserId: null,
  driveGoogleSub: null,
  driveEmail: null,
  driveMimeType: null,
  driveModifiedAt: null,
  driveWebViewLink: null,
  driveLostReason: null,
  driveStopped: false,
} satisfies Prisma.FileObjectUpdateInput;

/** Tệp tải lên cho trường kiểu Tệp mà chưa lưu vào đâu: giữ chừng này rồi xóa. */
const PENDING_UPLOAD_MS = 60 * 60 * 1000;

/** Tệp không thuộc nguồn, tổ hợp, giá trị trong hồ sơ, câu tự điền, báo cáo tiến độ nào. Thêm chỗ chứa tệp mới (tệp của tin) thì thêm vào đây. */
const UNUSED_FILE = {
  source: { is: null },
  groupFile: { is: null },
  profileValue: { is: null },
  memberInfo: { is: null },
  reportFile: { is: null },
} satisfies Prisma.FileObjectWhereInput;

@Injectable()
export class FilesService {
  private readonly logger = new Logger(FilesService.name);

  /**
   * @param prisma      đọc, ghi bảng tệp
   * @param storage     đọc, ghi tệp trên ổ đĩa
   * @param driveFiles  đọc tệp trên Google Drive
   */
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: FileStorageService,
    private readonly driveFiles: DriveFilesService,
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
   * Ghi dòng tệp của một tệp chọn trên Drive (không có tệp trên ổ đĩa): tài khoản, tên, cỡ, lần sửa, đường dẫn lấy từ Google.
   * @param transaction  giao dịch đang ghi
   * @param account      tài khoản Drive của người chọn tệp
   * @param meta         thông tin tệp
   * @returns            dòng tệp vừa ghi
   */
  createDrive(transaction: Prisma.TransactionClient, account: DriveAccount, meta: DriveFileMeta): Promise<FileObject> {
    return transaction.fileObject.create({
      data: {
        id: randomUUID(),
        name: meta.name,
        sizeBytes: meta.size,
        driveFileId: meta.fileId,
        driveUserId: account.userId,
        driveGoogleSub: account.googleSub,
        driveEmail: account.email,
        driveMimeType: meta.mimeType,
        driveModifiedAt: meta.modifiedAt,
        driveWebViewLink: meta.webViewLink,
      },
    });
  }

  /**
   * Ghi các tệp mới (tải lên hoặc từ Drive) rồi ghi phần còn lại trong một giao dịch (như withStored).
   * @param newFiles  tệp mới
   * @param write     ghi nguồn / tổ hợp, nhận các dòng tệp vừa ghi theo thứ tự newFiles
   * @returns         giá trị write trả về
   */
  withNewFiles<Result>(newFiles: readonly NewFile[], write: (transaction: Prisma.TransactionClient, files: FileObject[]) => Promise<Result>): Promise<Result> {
    const uploads = newFiles.flatMap((newFile) => ('upload' in newFile ? [newFile.upload] : []));
    return this.withStored(uploads, async (transaction, stored) => {
      const files: FileObject[] = [];
      let uploadIndex = 0;
      for (const newFile of newFiles) files.push('upload' in newFile ? stored[uploadIndex++]! : await this.createDrive(transaction, newFile.drive.account, newFile.drive.meta));
      return write(transaction, files);
    });
  }

  /**
   * Ghi một tệp mới (tải lên hoặc từ Drive) rồi ghi phần còn lại trong một giao dịch (như withNewFiles).
   * @param newFile  tệp mới
   * @param write    ghi nguồn, nhận dòng tệp vừa ghi
   * @returns        giá trị write trả về
   */
  withNewFile<Result>(newFile: NewFile, write: (transaction: Prisma.TransactionClient, file: FileObject) => Promise<Result>): Promise<Result> {
    return this.withNewFiles([newFile], (transaction, [file]) => write(transaction, file!));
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
    if (file.storagePath) await this.storage.remove(file.storagePath);
  }

  /**
   * Kiểm các tệp còn không (không đọc nội dung, không gọi Google), ghi lại lúc thấy mất / bỏ khi thấy lại, để lọc cột Tệp gốc, đếm dung lượng ở máy chủ.
   * Tệp tải lên: còn trên ổ đĩa không. Tệp Drive: người chọn tệp còn kết nối tài khoản không (tệp đã xóa trên Drive chỉ biết khi đọc).
   * Gọi lúc mở danh sách nguồn, thẻ Dung lượng nguồn (docs 06: kiểm lúc có người mở, không quét định kì).
   * @param files  dòng tệp
   */
  async checkMissing(files: readonly FileObject[]): Promise<void> {
    const uploads = files.filter((file) => !file.driveFileId);
    const changed = (await Promise.all(uploads.map(async (file) => ({ file, missing: !(await this.storage.exists(file.storagePath ?? '')) })))).filter(
      ({ file, missing }) => missing !== !!file.missingAt,
    );
    const found = changed.filter(({ missing }) => !missing).map(({ file }) => file.id);
    const lost = changed.filter(({ missing }) => missing).map(({ file }) => file.id);
    if (found.length) await this.prisma.fileObject.updateMany({ where: { id: { in: found } }, data: { missingAt: null } });
    if (lost.length) await this.prisma.fileObject.updateMany({ where: { id: { in: lost } }, data: { missingAt: new Date() } });

    // Tệp Drive: ngắt kết nối thì Mất tệp; kết nối lại thì bỏ Mất tệp do ngắt kết nối
    const driveFiles = files.filter((file) => file.driveFileId);
    const connected = await this.driveFiles.connectedKeys(driveFiles);
    const isConnected = (file: FileObject) => connected.has(`${file.driveUserId}:${file.driveGoogleSub}`);
    const reconnected = driveFiles.filter((file) => file.driveLostReason === 'disconnected' && !file.driveStopped && isConnected(file)).map((file) => file.id);
    const disconnected = driveFiles.filter((file) => !file.missingAt && !isConnected(file)).map((file) => file.id);
    if (reconnected.length) await this.prisma.fileObject.updateMany({ where: { id: { in: reconnected } }, data: { missingAt: null, driveLostReason: null } });
    if (disconnected.length) {
      await this.prisma.fileObject.updateMany({ where: { id: { in: disconnected } }, data: { missingAt: new Date(), driveLostReason: 'disconnected' } });
    }
  }

  /**
   * Ghi lại kết quả đọc một tệp Drive: mất tệp (lí do), hoặc còn (cỡ, đường dẫn mới; Drive báo sửa sau lần sửa lúc chọn thì Tệp đã sửa).
   * @param file     dòng tệp
   * @param outcome  thông tin tệp, hoặc lỗi không đọc được
   * @param extra    cột ghi thêm (Đã kiểm tra: lần sửa mới làm mốc)
   * @returns        dòng tệp sau khi ghi
   */
  private async recordDrive(file: FileObject, outcome: DriveFileMeta | DriveLostError, extra: Prisma.FileObjectUpdateInput = {}): Promise<FileObject> {
    const data: Prisma.FileObjectUpdateInput =
      outcome instanceof DriveLostError
        ? { missingAt: file.missingAt ?? new Date(), driveLostReason: outcome.reason }
        : {
            missingAt: null,
            driveLostReason: null,
            sizeBytes: outcome.size,
            driveWebViewLink: outcome.webViewLink ?? file.driveWebViewLink,
            changedAt: file.driveModifiedAt && outcome.modifiedAt > file.driveModifiedAt ? outcome.modifiedAt : null,
          };
    return this.prisma.fileObject.update({ where: { id: file.id }, data: { ...data, ...extra } });
  }

  /**
   * Hỏi lại một tệp Drive (không đọc nội dung), ghi lại kết quả.
   * @param file  dòng tệp Drive
   * @returns     dòng tệp sau khi ghi
   * @throws      502 Google lỗi
   */
  private async inspectDrive(file: FileObject): Promise<FileObject> {
    try {
      return await this.recordDrive(file, await this.driveFiles.inspect(file));
    } catch (error) {
      if (error instanceof DriveLostError) return this.recordDrive(file, error);
      throw error;
    }
  }

  /**
   * Kiểm một tệp cho trang nguồn: tệp tải lên đọc nội dung, so mã băm (Mất tệp, Tệp đã sửa); tệp Drive hỏi Google (còn không, sửa lúc nào).
   * Google không trả lời thì giữ tình trạng lần kiểm trước.
   * @param file  dòng tệp
   * @returns     tệp theo SourceFileSchema
   */
  async inspect(file: FileObject): Promise<SourceFile> {
    if (!file.driveFileId) return (await this.readStored(file)).file;
    return sourceFileOf(await this.inspectDrive(file).catch(() => file));
  }

  /**
   * Nội dung một tệp để xem, tải về: tệp tải lên đọc từ ổ đĩa (so mã băm), tệp Drive đọc bằng token của người chọn tệp, chuyển tiếp.
   * @param file  dòng tệp
   * @returns     nội dung
   * @throws      404 mất tệp (câu lí do) · 422 tệp Google quá cỡ export · 502 Google lỗi
   */
  async open(file: FileObject): Promise<FileContent> {
    if (!file.driveFileId) {
      const { content } = await this.readStored(file);
      if (!content) throw new ApiException(404, FILE_MESSAGES.missing);
      return { body: content, size: content.byteLength };
    }
    try {
      const { meta, content } = await this.driveFiles.open(file);
      await this.recordDrive(file, meta);
      return content;
    } catch (error) {
      if (!(error instanceof DriveLostError)) throw error;
      await this.recordDrive(file, error);
      throw new ApiException(404, DRIVE_MESSAGES.lost[error.reason]);
    }
  }

  /**
   * Đã kiểm tra tệp đã sửa: bỏ cảnh báo Tệp đã sửa, lần sau chỉ báo khi tệp lại khác bản hiện tại.
   * Tệp tải lên: lưu mã băm của bản hiện tại. Tệp Drive: hỏi Google, ghi lần sửa mới làm mốc.
   * @param file  dòng tệp
   * @returns     tệp theo SourceFileSchema sau khi ghi
   * @throws      404 mất tệp (tệp Drive: kèm lí do) · 502 Google lỗi
   */
  async markChecked(file: FileObject): Promise<SourceFile> {
    // Tệp tải lên: mã băm bản hiện tại
    if (!file.driveFileId) {
      const content = file.storagePath ? await this.storage.read(file.storagePath) : null;
      if (!content) {
        await this.readStored(file);
        throw new ApiException(404, FILE_MESSAGES.missing);
      }
      return sourceFileOf(await this.prisma.fileObject.update({ where: { id: file.id }, data: { sha256: sha256Of(content), changedAt: null, missingAt: null } }));
    }

    // Tệp Drive: lần sửa mới trên Drive
    try {
      const meta = await this.driveFiles.inspect(file);
      return sourceFileOf(await this.recordDrive({ ...file, driveModifiedAt: meta.modifiedAt }, meta, { driveModifiedAt: meta.modifiedAt }));
    } catch (error) {
      if (!(error instanceof DriveLostError)) throw error;
      await this.recordDrive(file, error);
      throw new ApiException(404, DRIVE_MESSAGES.lost[error.reason]);
    }
  }

  /**
   * Ngừng chia sẻ một tài khoản Drive với một nhóm: tệp của nguồn, tổ hợp nhóm đó đọc từ tài khoản này thành Mất tệp, không đọc nữa; không gọi Google.
   * @param account  tài khoản Drive (của người chọn tệp)
   * @param teamId   nhóm sở hữu nguồn, tổ hợp
   */
  async stopDriveShare(account: Pick<DriveAccount, 'userId' | 'googleSub'>, teamId: string): Promise<void> {
    await this.prisma.fileObject.updateMany({
      where: { driveUserId: account.userId, driveGoogleSub: account.googleSub, driveStopped: false, ...fileOfTeam(teamId) },
      data: { driveStopped: true, missingAt: new Date(), driveLostReason: 'stopped' },
    });
  }

  /**
   * Người chọn tệp rời / bị bỏ khỏi nhóm: chép các tệp Drive của người đó ở nguồn, tổ hợp của nhóm lên máy chủ (Bản sao từ Drive), từ đó là tệp tải lên.
   * Tệp đã sửa trên Drive: chép bản mới, giữ cảnh báo Tệp đã sửa (giờ sửa trên Drive). Không chép được (mất tệp, token hết hạn, Google lỗi):
   * Mất tệp, không đọc Drive cho tệp này nữa. Gọi sau khi đã bỏ người đó khỏi nhóm.
   * @param teamId  nhóm
   * @param userId  người rời
   */
  async copyDriveToServer(teamId: string, userId: string): Promise<void> {
    const files = await this.prisma.fileObject.findMany({ where: { driveUserId: userId, driveStopped: false, ...fileOfTeam(teamId) } });
    if (!files.length) return;
    const leaver = await this.prisma.user.findUnique({ where: { id: userId }, select: { name: true } });
    for (const file of files) await this.copyOneDriveFile(file, leaver?.name ?? '');
  }

  /**
   * Chép một tệp Drive lên máy chủ (copyDriveToServer).
   * @param file    dòng tệp Drive
   * @param byName  tên người rời
   */
  private async copyOneDriveFile(file: FileObject, byName: string): Promise<void> {
    let storagePath: string | null = null;
    try {
      // Đọc bằng token của người rời, lưu như tệp tải lên
      const { meta, content } = await this.driveFiles.open(file);
      const body = await readAll(content.body);
      storagePath = await this.storage.save(body, meta.name);
      const editedAt = file.driveModifiedAt && meta.modifiedAt > file.driveModifiedAt ? meta.modifiedAt : null;
      await this.prisma.fileObject.update({
        where: { id: file.id },
        data: {
          name: meta.name,
          sizeBytes: body.byteLength,
          storagePath,
          sha256: sha256Of(body),
          changedAt: editedAt,
          missingAt: null,
          ...DRIVE_COLUMNS_CLEARED,
          copiedFromDriveEmail: file.driveEmail,
          copiedFromDriveByName: byName,
          copiedFromDriveAt: new Date(),
        },
      });
    } catch (error) {
      // Không chép được: Mất tệp (giữ lí do), không đọc Drive của người đã rời nữa
      if (storagePath) await this.storage.remove(storagePath);
      if (!(error instanceof DriveLostError)) this.logger.warn(`Không chép được tệp Drive ${file.id} lên máy chủ: ${String(error)}`);
      const reason = error instanceof DriveLostError ? error.reason : (file.driveLostReason ?? 'stopped');
      await this.prisma.fileObject.update({ where: { id: file.id }, data: { driveStopped: true, missingAt: file.missingAt ?? new Date(), driveLostReason: reason } });
    }
  }

  /**
   * Đọc nội dung tệp tải lên: ghi lại Mất tệp như checkMissing; so mã băm, khác lúc tải lên mà chưa ghi thì ghi lúc thấy khác (Tệp đã sửa).
   * @param file  dòng tệp tải lên
   * @returns     tệp theo SourceFileSchema; nội dung, mất tệp thì null
   */
  private async readStored(file: FileObject): Promise<{ file: SourceFile; content: Buffer | null }> {
    const content = file.storagePath ? await this.storage.read(file.storagePath) : null;
    const data: Prisma.FileObjectUpdateInput = {};
    if (!content !== !!file.missingAt) data.missingAt = content ? null : new Date();
    if (content && !file.changedAt && sha256Of(content) !== file.sha256) data.changedAt = new Date();
    const checked = Object.keys(data).length ? await this.prisma.fileObject.update({ where: { id: file.id }, data }) : file;
    return { file: sourceFileOf(checked), content };
  }

  /**
   * Dòng tệp theo SourceFileSchema, theo lần kiểm gần nhất (checkMissing, inspect, open). Mất tệp thì không báo Tệp đã sửa.
   * @param file  dòng tệp
   * @returns     tệp
   */
  sourceFileOf(file: FileObject): SourceFile {
    return sourceFileOf(file);
  }
}
