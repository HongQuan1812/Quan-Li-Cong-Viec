import { describe, expect, it } from 'vitest';
import { CitePlaceSchema } from '../aux-schema/cites';
import { CreateCiteRequestSchema } from '../api-contract/cites';
import { SEED_SOURCES } from '../seed/sources';
import { SEED_TASKS } from '../seed/tasks';
import { citePickHint, citePlaceFits, citePlaceText } from './cites';
import { previewKindOf } from './sources--transcript';

describe('citePlaceText', () => {
  it('ghi vị trí bằng lời như bản mẫu', () => {
    expect(citePlaceText({ page: 2 })).toBe('Trang 2');
    expect(citePlaceText({ page: 2, pageEnd: 3 })).toBe('Trang 2–3');
    expect(citePlaceText({ sheet: 'Phân công', range: 'B4:D4' })).toBe('Sheet Phân công, ô B4:D4');
    expect(citePlaceText({ start: '00:14:05', end: '00:14:32' })).toBe('00:14:05 → 00:14:32');
    expect(citePlaceText({ box: [2.5, 23, 83, 17] })).toBe('Vùng khoanh trên ảnh');
    expect(citePlaceText({ at: 12.48, box: [2.5, 23, 83, 17] })).toBe('Khung hình 00:00:12');
  });
});

describe('CitePlaceSchema', () => {
  it('nhận năm dạng vị trí', () => {
    for (const place of [{ page: 1 }, { page: 1, pageEnd: 4 }, { sheet: 'Sheet1', range: 'A1' }, { start: '00:00:00', end: '00:00:00' }, { box: [0, 0, 100, 100] }, { at: 12.48, box: [0, 0, 100, 100] }]) {
      expect(CitePlaceSchema.safeParse(place).success).toBe(true);
    }
  });

  it('từ chối vị trí sai: trang cuối không sau trang đầu, vùng ô sai, giờ ngược, khung ra ngoài ảnh, trộn hai dạng', () => {
    for (const place of [
      { page: 0 },
      { page: 3, pageEnd: 3 },
      { sheet: 'Sheet1', range: 'b4' },
      { sheet: 'Sheet1', range: 'A0:B2' },
      { start: '00:01:00', end: '00:00:59' },
      { start: '0:01:00', end: '00:02:00' },
      { box: [50, 0, 60, 10] },
      { box: [0, 0, 0, 10] },
      { at: -1, box: [0, 0, 10, 10] },
      { at: 1, box: [50, 0, 60, 10] },
      { at: 1 },
      { page: 1, sheet: 'Sheet1', range: 'A1' },
    ]) {
      expect(CitePlaceSchema.safeParse(place).success).toBe(false);
    }
  });

  it('body thêm đoạn trích: chữ bỏ khoảng trắng hai đầu, không trống', () => {
    expect(CreateCiteRequestSchema.parse({ fileId: 'df1', place: { page: 1 }, text: '  Câu trích  ' }).text).toBe('Câu trích');
    expect(CreateCiteRequestSchema.safeParse({ fileId: 'df1', place: { page: 1 }, text: '   ' }).success).toBe(false);
  });
});

describe('citePlaceFits, citePickHint', () => {
  it('vị trí theo loại tệp', () => {
    expect(citePlaceFits('pdf', { page: 1 })).toBe(true);
    expect(citePlaceFits('word', { page: 1 })).toBe(true);
    expect(citePlaceFits('excel', { page: 1 })).toBe(false);
    expect(citePlaceFits('excel', { sheet: 'A', range: 'A1' })).toBe(true);
    expect(citePlaceFits('audio', { start: '00:00:01', end: '00:00:02' })).toBe(true);
    expect(citePlaceFits('video', { start: '00:00:01', end: '00:00:02' })).toBe(true);
    expect(citePlaceFits('video', { at: 1.5, box: [0, 0, 10, 10] })).toBe(true);
    expect(citePlaceFits('video', { box: [0, 0, 10, 10] })).toBe(false);
    expect(citePlaceFits('image', { at: 1.5, box: [0, 0, 10, 10] })).toBe(false);
    expect(citePlaceFits('image', { box: [0, 0, 10, 10] })).toBe(true);
    expect(citePlaceFits(null, { page: 1 })).toBe(false);
  });

  it('câu hướng dẫn chọn trên tệp', () => {
    expect(citePickHint('excel')).toBe('Nhấn giữ một ô rồi kéo để chọn vùng ô.');
    expect(citePickHint('audio')).toBe('Bôi đen lời thoại cần trích.');
  });
});

describe('đoạn trích mẫu', () => {
  it('nằm trong tệp gốc của nguồn gắn với việc, vị trí hợp loại tệp, đúng dạng', () => {
    const sourceOfFile = new Map(SEED_SOURCES.map((source) => [source.file.id, source]));
    const cited = SEED_TASKS.filter((task) => task.cites?.length);
    expect(cited.length).toBe(13);
    for (const task of cited) {
      for (const cite of task.cites!) {
        const source = sourceOfFile.get(cite.file);
        expect(source && task.sources).toBeTruthy();
        expect(task.sources).toContain(source!.id);
        expect(CitePlaceSchema.safeParse(cite.place).success).toBe(true);
        expect(citePlaceFits(previewKindOf(source!.file.name), cite.place)).toBe(true);
      }
    }
  });
});
