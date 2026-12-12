import { describe, expect, it } from 'vitest';
import { formatClock, parseClock, parseTranscript, previewKindOf, transcriptFileName, transcriptFor } from './sources--transcript';

describe('previewKindOf', () => {
  it('theo đuôi tệp, .doc / .xls cũ không xem được', () => {
    expect(previewKindOf('Kết luận.PDF')).toBe('pdf');
    expect(previewKindOf('a.docx')).toBe('word');
    expect(previewKindOf('a.doc')).toBeNull();
    expect(previewKindOf('a.xlsx')).toBe('excel');
    expect(previewKindOf('a.xls')).toBeNull();
    expect(previewKindOf('a.jpeg')).toBe('image');
    expect(previewKindOf('a.m4a')).toBe('audio');
    expect(previewKindOf('IMG_01.MOV')).toBe('video');
  });
});

describe('parseClock, formatClock', () => {
  it('đọc HH:mm:ss và mm:ss, sai dạng thì null', () => {
    expect(parseClock('00:12:40')).toBe(760);
    expect(parseClock('1:05')).toBe(65);
    expect(parseClock('00:61:00')).toBeNull();
    expect(parseClock('abc')).toBeNull();
  });
  it('viết HH:mm:ss', () => {
    expect(formatClock(760)).toBe('00:12:40');
    expect(formatClock(3725.8)).toBe('01:02:05');
  });
});

describe('parseTranscript', () => {
  it('mỗi dòng một câu, câu kết thúc ở mốc câu sau; dòng không mốc giờ giữ chữ', () => {
    expect(parseTranscript('[00:00:00] Mở đầu.\n\n[00:00:06] Việc một.\nGhi chú thêm\n[00:00:14] Hết.')).toEqual([
      { start: 0, end: 6, text: 'Mở đầu.' },
      { start: 6, end: 14, text: 'Việc một.' },
      { start: null, end: null, text: 'Ghi chú thêm' },
      { start: 14, end: null, text: 'Hết.' },
    ]);
  });
});

describe('transcriptFileName', () => {
  it('bỏ đuôi, thêm -transcript.txt', () => {
    expect(transcriptFileName('hop-phong-27-11.m4a')).toBe('hop-phong-27-11-transcript.txt');
  });
});

describe('transcriptFor', () => {
  it('chỉ ghi âm, bỏ khoảng trắng; trống thì null', () => {
    expect(transcriptFor('a.m4a', '  [00:00:01] Chào.\n')).toBe('[00:00:01] Chào.');
    expect(transcriptFor('a.m4a', '   ')).toBeNull();
    expect(transcriptFor('a.mp4', '[00:00:01] Chào.')).toBe('[00:00:01] Chào.');
    expect(transcriptFor('a.pdf', '[00:00:01] Chào.')).toBeNull();
  });
});
