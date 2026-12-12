/* Tệp lưu ở máy chủ: lưu tệp mới (kèm mã băm), kiểm tệp còn không (ghi lại Mất tệp), đọc tệp và phát hiện Tệp đã sửa (docs 06, mục Mất tệp, tệp đã sửa).
   Không chặn, chỉ phát hiện và báo; kiểm lúc có người mở / đọc tệp, không quét định kì.
   Tệp mới chỉ đến máy chủ khi bấm lưu, cùng một lần với thứ chứa nó (nguồn, tổ hợp, báo cáo tiến độ, giá trị kiểu Tệp, câu tự điền): withStored ghi tệp và chỗ chứa
   trong một giao dịch. Tệp không còn thuộc chỗ nào (thay tệp, xóa giá trị, rời nhóm, bỏ trường, xóa việc…) thì removeUnused xóa.
   Tệp trên Google Drive (docs 06): không có trên ổ đĩa, đọc qua DriveFilesService bằng token của người chọn tệp; Mất tệp / Tệp đã sửa ghi lại như tệp tải lên.
   Ngừng chia sẻ với nhóm: tệp của nhóm đó thành Mất tệp, không đọc nữa. Người chọn tệp rời / bị bỏ khỏi nhóm: như vậy. */
import { randomUUID } from 'node:crypto';
import type { Readable } from 'node:stream';
import { Injectable } from '@nestjs/common';
import { DRIVE_MESSAGES, FILE_MESSAGES, type SourceFile, type SourceFileChoice } from '@qlcv/shared';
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

/** Tệp mới của nguồn / tổ hợp / tin: tải lên từ máy, hoặc tệp chọn trên Drive (đã kiểm bằng DriveFilesService.choose). */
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
  };
}

/**
 * Điều kiện: tệp thuộc nguồn, tổ hợp (tệp riêng), việc (tệp riêng) hoặc tin (tệp đính kèm) của một nhóm sở hữu. Thêm chỗ chứa tệp Drive mới thì thêm vào đây.
 * @param teamId  nhóm
 * @returns       điều kiện Prisma
 */
export const fileOfTeam = (teamId: string): Prisma.FileObjectWhereInput => ({
  OR: [{ source: { is: { teamId } } }, { groupFile: { is: { group: { teamId } } } }, { tasks: { some: { teamId } } }, { postFile: { is: { post: { teamId } } } }],
});

/** Nội dung một tệp để trả cho trình duyệt: cả tệp (tải lên) hoặc dòng chảy chuyển tiếp từ Drive. */
export interface FileContent {
  body: Buffer | Readable;
  /** số byte nếu biết trước */
  size: number | null;
}

/** Tệp không thuộc nguồn, tổ hợp, việc (tệp riêng), giá trị trong hồ sơ, câu tự điền, báo cáo tiến độ, tin nào. Thêm chỗ chứa tệp mới thì thêm vào đây. */
const UNUSED_FILE = {
  source: { is: null },
  groupFile: { is: null },
  tasks: { none: {} },
  profileValue: { is: null },
  memberInfo: { is: null },
  reportFile: { is: null },
  postFile: { is: null },
} satisfies Prisma.FileObjectWhereInput;

@Injectable()
export class FilesService {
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
   * @returns            dòng tệp vừa ghi
   */
  async create(transaction: Prisma.TransactionClient, upload: UploadedFile): Promise<FileObject> {
    const storagePath = await this.storage.save(upload.content, upload.name);
    return transaction.fileObject.create({
      data: { id: randomUUID(), name: upload.name, sizeBytes: upload.content.byteLength, storagePath, sha256: sha256Of(upload.content) },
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
   * Xóa các tệp không thuộc chỗ nào (dòng tệp và tệp trên ổ đĩa): thay tệp, xóa giá trị, rời nhóm, bỏ trường, xóa việc…
   * Gọi sau khi ghi xong những việc có thể bỏ tệp. Tệp đang ghi trong một giao dịch chưa xong thì giao dịch khác không thấy, nên không bị xóa nhầm.
   */
  async removeUnused(): Promise<void> {
    const unused = await this.prisma.fileObject.findMany({ where: UNUSED_FILE });
    if (!unused.length) return;
    await this.prisma.fileObject.deleteMany({ where: { id: { in: unused.map((file) => file.id) }, ...UNUSED_FILE } });
    await Promise.all(unused.map((file) => this.removeStored(file)));
  }

  /**
   * Ghi các tệp mới rồi ghi phần còn lại trong một giao dịch; giao dịch không thành thì xóa các tệp vừa ghi trên ổ đĩa.
   * @param uploads  các tệp mới (có thể rỗng)
   * @param write    ghi phần còn lại (nguồn, tổ hợp, báo cáo, giá trị, câu trả lời), nhận các dòng tệp vừa ghi theo thứ tự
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
   * Ngừng chia sẻ một tài khoản Drive với một nhóm: tệp của nguồn, tổ hợp, tin nhóm đó đọc từ tài khoản này thành Mất tệp, không đọc nữa; không gọi Google.
   * @param account  tài khoản Drive (của người chọn tệp)
   * @param teamId   nhóm sở hữu nguồn, tổ hợp, tin
   */
  async stopDriveShare(account: Pick<DriveAccount, 'userId' | 'googleSub'>, teamId: string): Promise<void> {
    await this.prisma.fileObject.updateMany({
      where: { driveUserId: account.userId, driveGoogleSub: account.googleSub, driveStopped: false, ...fileOfTeam(teamId) },
      data: { driveStopped: true, missingAt: new Date(), driveLostReason: 'stopped' },
    });
  }

  /**
   * Người chọn tệp rời / bị bỏ khỏi nhóm: tệp Drive của người đó (mọi tài khoản) ở nguồn, tổ hợp, việc, tin của nhóm thành Mất tệp, không đọc nữa; không gọi Google.
   * Tệp đã ngừng chia sẻ cũng đổi lí do (không Chia sẻ lại được nữa).
   * @param teamId  nhóm
   * @param userId  người rời
   * @returns       số tệp vừa thành Mất tệp (để báo thành viên còn lại)
   */
  async stopDriveOfLeaver(teamId: string, userId: string): Promise<number> {
    const { count } = await this.prisma.fileObject.updateMany({
      where: { driveUserId: userId, AND: [fileOfTeam(teamId), { OR: [{ driveStopped: false }, { driveLostReason: 'stopped' }] }] },
      data: { driveStopped: true, missingAt: new Date(), driveLostReason: 'left' },
    });
    return count;
  }

  /**
   * Chia sẻ lại một tài khoản Drive với một nhóm: tệp của nhóm đó mất vì ngừng chia sẻ đọc lại được; lần đọc sau kiểm lại với Google.
   * @param account  tài khoản Drive (của người chọn tệp)
   * @param teamId   nhóm sở hữu nguồn, tổ hợp, việc, tin
   */
  async reshareDrive(account: Pick<DriveAccount, 'userId' | 'googleSub'>, teamId: string): Promise<void> {
    await this.prisma.fileObject.updateMany({
      where: { driveUserId: account.userId, driveGoogleSub: account.googleSub, driveStopped: true, driveLostReason: 'stopped', ...fileOfTeam(teamId) },
      data: { driveStopped: false, missingAt: null, driveLostReason: null },
    });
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
