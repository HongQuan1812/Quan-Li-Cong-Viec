import { describe, expect, it } from 'vitest';
import { lunarDayMonth, lunarMonthsOf, lunarPeriodLabel, lunarYearName, toLunarDay } from './lunar';
import { addDays } from './periods';

describe('đổi sang âm lịch Việt Nam', () => {
  it('mùng 1 Tết, kể cả các năm lệch với lịch Trung Quốc (1985, 2007, 2030)', () => {
    for (const tet of ['1985-01-21', '2000-02-05', '2007-02-17', '2024-02-10', '2025-01-29', '2026-02-17', '2030-02-02']) {
      expect(toLunarDay(tet), tet).toEqual({ day: 1, month: 1, year: Number(tet.slice(0, 4)), leap: false });
    }
  });

  it('ngày thường, tháng nhuận, cuối năm âm', () => {
    expect(lunarDayMonth(toLunarDay('2026-12-12'))).toBe('4/11');
    expect(lunarDayMonth(toLunarDay('2025-07-25'))).toBe('1/6N');
    expect(toLunarDay('2033-12-22')).toEqual({ day: 1, month: 11, year: 2033, leap: true });
    expect(toLunarDay('2026-02-16')).toMatchObject({ month: 12, year: 2025 });
  });

  it('các ngày nối liền nhau: ngày sau tăng 1, hoặc về mùng 1 sau ngày 29, 30', () => {
    let previous = toLunarDay('1990-01-01');
    for (let day = '1990-01-02'; day < '2070-01-01'; day = addDays(day, 1)) {
      const current = toLunarDay(day);
      const follows = current.day === 1 ? previous.day >= 29 && previous.day <= 30 : current.day === previous.day + 1 && current.month === previous.month;
      if (!follows) throw new Error(`${day}: ${lunarDayMonth(previous)} → ${lunarDayMonth(current)}`);
      previous = current;
    }
  });

  it('chữ của kì, tên năm', () => {
    expect(lunarYearName(2026)).toBe('Bính Ngọ');
    expect(lunarPeriodLabel('month', '2026-12-12')).toBe('tháng 10 – 11 Bính Ngọ');
    expect(lunarPeriodLabel('month', '2026-02-10')).toBe('tháng 12 Ất Tỵ – 1 Bính Ngọ');
    expect(lunarPeriodLabel('week', '2026-12-12')).toBe('29/10 – 5/11 Bính Ngọ');
    expect(lunarPeriodLabel('year', '2026-12-12')).toBe('Ất Tỵ – Bính Ngọ');
    expect(lunarMonthsOf('2025-08-01')).toBe('6 nhuận–7');
  });
});
