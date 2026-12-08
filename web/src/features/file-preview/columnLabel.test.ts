import { describe, expect, test } from 'vitest';
import { columnLabel, parseCellRange } from './columnLabel';

describe('columnLabel', () => {
  test('cột đầu là A, đến Z', () => {
    expect(columnLabel(0)).toBe('A');
    expect(columnLabel(1)).toBe('B');
    expect(columnLabel(25)).toBe('Z');
  });

  test('sau Z là AA, AB… rồi AZ, BA', () => {
    expect(columnLabel(26)).toBe('AA');
    expect(columnLabel(27)).toBe('AB');
    expect(columnLabel(51)).toBe('AZ');
    expect(columnLabel(52)).toBe('BA');
  });

  test('cột thứ 703 (chỉ số 702) là AAA', () => {
    expect(columnLabel(701)).toBe('ZZ');
    expect(columnLabel(702)).toBe('AAA');
  });
});

describe('parseCellRange', () => {
  test('một ô, một vùng, vùng viết ngược, cột hai chữ', () => {
    expect(parseCellRange('B4')).toEqual({ firstRow: 3, firstColumn: 1, lastRow: 3, lastColumn: 1 });
    expect(parseCellRange('B3:D4')).toEqual({ firstRow: 2, firstColumn: 1, lastRow: 3, lastColumn: 3 });
    expect(parseCellRange('D4:B3')).toEqual({ firstRow: 2, firstColumn: 1, lastRow: 3, lastColumn: 3 });
    expect(parseCellRange('AA1')).toEqual({ firstRow: 0, firstColumn: 26, lastRow: 0, lastColumn: 26 });
  });

  test('sai dạng: null', () => {
    expect(parseCellRange('b4')).toBeNull();
    expect(parseCellRange('B')).toBeNull();
  });
});
