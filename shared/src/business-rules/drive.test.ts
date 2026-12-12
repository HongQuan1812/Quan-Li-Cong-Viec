import { describe, expect, it } from 'vitest';
import { DRIVE_PICKER_MIME_TYPES, driveAccountUseParts, driveFileNameOf, driveUsesSummary, driveUsesText, hasDriveUses, isDriveLink } from './drive';

describe('driveFileNameOf', () => {
  it('Docs, Slides thêm .pdf, Sheets thêm .xlsx; tệp thường giữ nguyên', () => {
    expect(driveFileNameOf('Kế hoạch', 'application/vnd.google-apps.document')).toBe('Kế hoạch.pdf');
    expect(driveFileNameOf('Bảng điểm', 'application/vnd.google-apps.spreadsheet')).toBe('Bảng điểm.xlsx');
    expect(driveFileNameOf('Trình chiếu.pdf', 'application/vnd.google-apps.presentation')).toBe('Trình chiếu.pdf');
    expect(driveFileNameOf('a.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')).toBe('a.docx');
  });

  it('Picker nhận định dạng của nguồn và Google Docs, không có thư mục', () => {
    expect(DRIVE_PICKER_MIME_TYPES).toContain('application/pdf');
    expect(DRIVE_PICKER_MIME_TYPES).toContain('audio/mp4');
    expect(DRIVE_PICKER_MIME_TYPES).toEqual(expect.arrayContaining(['video/mp4', 'video/quicktime', 'video/webm']));
    expect(DRIVE_PICKER_MIME_TYPES).toContain('application/vnd.google-apps.document');
    expect(DRIVE_PICKER_MIME_TYPES).not.toContain('application/vnd.google-apps.folder');
  });
});

describe('isDriveLink', () => {
  it('chỉ nhận https drive.google.com, docs.google.com', () => {
    expect(isDriveLink('https://drive.google.com/file/d/1/view')).toBe(true);
    expect(isDriveLink('https://docs.google.com/document/d/1/edit')).toBe(true);
    expect(isDriveLink('http://drive.google.com/file/d/1/view')).toBe(false);
    expect(isDriveLink('https://drive.google.com.evil.com/x')).toBe(false);
    expect(isDriveLink('javascript:alert(1)')).toBe(false);
    expect(isDriveLink('không phải link')).toBe(false);
  });
});

describe('driveUsesText, driveUsesSummary', () => {
  it('đếm nguồn, tổ hợp, việc, tin, bỏ phần bằng 0; kèm số nhóm', () => {
    expect(driveUsesText({ sources: 2, groups: 1, tasks: 0, posts: 0 })).toBe('2 nguồn, 1 tổ hợp');
    expect(driveUsesText({ sources: 0, groups: 1, tasks: 0, posts: 0 })).toBe('1 tổ hợp');
    expect(driveUsesText({ sources: 2, groups: 0, tasks: 1, posts: 3 })).toBe('2 nguồn, 1 việc, 3 tin');
    expect(driveUsesSummary([{ sources: 2, groups: 0, tasks: 1, posts: 1 }, { sources: 1, groups: 1, tasks: 1, posts: 0 }])).toBe('3 nguồn, 1 tổ hợp, 2 việc, 1 tin · 2 nhóm');
    expect(hasDriveUses({ sources: 0, groups: 0, tasks: 0, posts: 1 })).toBe(true);
    expect(hasDriveUses({ sources: 0, groups: 0, tasks: 0, posts: 0 })).toBe(false);
    expect(hasDriveUses({ sources: 0, groups: 0, tasks: 1, posts: 0 })).toBe(true);
    expect(driveUsesSummary([])).toBe('');
  });
});

describe('driveAccountUseParts', () => {
  const use = { sources: 1, groups: 0, tasks: 0, posts: 2 };
  it('đang đọc ở mấy nhóm, đã ngừng chia sẻ với mấy nhóm; không có gì: rỗng', () => {
    expect(driveAccountUseParts([use], [])).toEqual(['1 nguồn, 2 tin', '1 nhóm']);
    expect(driveAccountUseParts([use], [use])).toEqual(['1 nguồn, 2 tin', '1 nhóm', 'Ngừng chia sẻ 1 nhóm']);
    expect(driveAccountUseParts([], [use, use])).toEqual(['Ngừng chia sẻ 2 nhóm']);
    expect(driveAccountUseParts([], [])).toEqual([]);
  });
});
