import { describe, expect, it } from 'vitest';
import { EMPTY_RICH_TEXT_DOC } from '../aux-schema/rich-text';
import { SOURCE_MESSAGES, sourceFormErrors } from '../api-contract/sources';
import { TAG_MESSAGES } from '../api-contract/tags';
import { fileExtLabel, formatFileSize, formatStorageSize, sourceStorageOf, sourceTypeOf } from './sources';

describe('sourceTypeOf, fileExtLabel', () => {
  it('loại nguồn theo đuôi tệp, không phân biệt hoa thường', () => {
    expect(sourceTypeOf('Kết luận.PDF')).toBe('text');
    expect(sourceTypeOf('hop.m4a')).toBe('audio');
    expect(['a.mp4', 'IMG_01.MOV', 'a.webm'].map(sourceTypeOf)).toEqual(['video', 'video', 'video']);
    expect(sourceTypeOf('anh.JPEG')).toBe('image');
    expect(sourceTypeOf('ghi-chu.txt')).toBeNull();
    expect(sourceTypeOf('khong-duoi')).toBeNull();
  });

  it('nhãn đuôi tệp in hoa; không có đuôi ghi TỆP', () => {
    expect(fileExtLabel('a.docx')).toBe('DOCX');
    expect(fileExtLabel('README')).toBe('TỆP');
  });

  it('cỡ tệp', () => {
    expect(formatFileSize(248000)).toBe('242 KB');
    expect(formatFileSize(1680000)).toBe('1.6 MB');
  });
});

describe('sourceFormErrors', () => {
  const filled = { title: 'Kết luận', issuer: 'Phòng Đào tạo', date: '2026-12-01T08:00', summary: EMPTY_RICH_TEXT_DOC, tags: [] };

  it('thêm: tên, chủ thể, ngày, tệp bắt buộc; tóm tắt không bắt buộc', () => {
    expect(sourceFormErrors({ title: ' ', issuer: '', date: '', tags: [] }, null, true)).toEqual({
      title: SOURCE_MESSAGES.titleRequired,
      issuer: SOURCE_MESSAGES.issuerRequired,
      date: SOURCE_MESSAGES.dateRequired,
      file: SOURCE_MESSAGES.fileRequired,
    });
    expect(sourceFormErrors(filled, { name: 'a.pdf', size: 10 }, true)).toEqual({ file: undefined });
  });

  it('sửa: không đổi tệp thì không cần tệp; ngày sai, tệp sai định dạng, quá cỡ', () => {
    expect(sourceFormErrors(filled, null, false)).toEqual({});
    expect(sourceFormErrors({ ...filled, date: '2026-02-30T08:00' }, null, false).date).toBe(SOURCE_MESSAGES.dateInvalid);
    expect(sourceFormErrors(filled, { name: 'a.txt', size: 10 }, false).file).toBe(SOURCE_MESSAGES.fileType('a.txt'));
    expect(sourceFormErrors(filled, { name: 'a.mp3', size: 51 * 1048576 }, false).file).toBe(SOURCE_MESSAGES.fileTooBig('a.mp3'));
  });

  it('tag: tên tag tạo mới không trống, tối đa 10 tag', () => {
    expect(sourceFormErrors({ ...filled, tags: [{ name: ' ' }] }, null, false).tags).toBe(TAG_MESSAGES.nameRequired);
    expect(sourceFormErrors({ ...filled, tags: Array.from({ length: 11 }, (_, index) => ({ id: `tag${index}` })) }, null, false).tags).toBe(TAG_MESSAGES.tooMany);
  });
});

describe('sourceStorageOf, formatStorageSize', () => {
  it('đếm theo loại; tệp đã mất không tính dung lượng, chỉ đếm số tệp mất', () => {
    const storage = sourceStorageOf([
      { type: 'text', size: 1000, missing: false, drive: false },
      { type: 'text', size: 500, missing: true, drive: false },
      { type: 'audio', size: 2000, missing: false, drive: false },
    ], { groupCount: 0, files: [] });
    expect(storage.types).toEqual({ text: { sources: 2, size: 1000 }, audio: { sources: 1, size: 2000 }, video: { sources: 0, size: 0 }, image: { sources: 0, size: 0 } });
    expect(storage).toMatchObject({ size: 3000, sourceCount: 3, groupCount: 0, fileCount: 3, lostCount: 1, privateFiles: { files: 0, size: 0 } });
  });

  it('phần Tổ hợp tính tệp riêng của tổ hợp, cộng vào tổng, số tệp, số tệp mất', () => {
    const storage = sourceStorageOf([{ type: 'text', size: 1000, missing: false, drive: false }], {
      groupCount: 2,
      files: [
        { size: 300, missing: false, drive: false },
        { size: 700, missing: true, drive: false },
      ],
    });
    expect(storage).toMatchObject({ size: 1300, sourceCount: 1, groupCount: 2, fileCount: 3, lostCount: 1, privateFiles: { files: 2, size: 300 } });
  });

  it('tệp trên Drive gom vào phần Google Drive, không tính vào loại, tổ hợp; tổng gồm cả Drive', () => {
    const storage = sourceStorageOf(
      [
        { type: 'text', size: 1000, missing: false, drive: false },
        { type: 'text', size: 400, missing: false, drive: true },
        { type: 'text', size: 900, missing: true, drive: true },
      ],
      { groupCount: 1, files: [{ size: 200, missing: false, drive: true }] },
    );
    expect(storage.types.text).toEqual({ sources: 1, size: 1000 });
    expect(storage).toMatchObject({ size: 1000, totalSize: 1600, drive: { files: 2, size: 600 }, privateFiles: { files: 0, size: 0 }, sourceCount: 3, fileCount: 4, lostCount: 1 });
  });

  it('dung lượng: 0 KB, MB, GB', () => {
    expect(formatStorageSize(0)).toBe('0 KB');
    expect(formatStorageSize(1680000)).toBe('1.6 MB');
    expect(formatStorageSize(1342177280)).toBe('1.25 GB');
  });
});
