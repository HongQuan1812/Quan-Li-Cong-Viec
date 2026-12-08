import { describe, expect, it } from 'vitest';
import { arrangeReason, planArrangement, type ArrangeSlot } from './tasks--arrange';

const slot = (id: number, when: string, need: number, registrations: [string, string][], series: string | null = 'Trực'): ArrangeSlot => ({
  id,
  series,
  when,
  need,
  registrations: registrations.map(([userId, at]) => ({ userId, at })),
});

describe('planArrangement', () => {
  it('ca sớm trước; ít buổi trước, bằng nhau thì đăng kí sớm trước; người được chọn cộng buổi', () => {
    const plans = planArrangement(
      [
        slot(2, '2026-12-11T08:00', 1, [['an', '2026-12-01T08:00'], ['binh', '2026-12-01T09:00']]),
        slot(1, '2026-12-10T08:00', 1, [['an', '2026-12-01T08:00'], ['binh', '2026-12-01T09:00']]),
      ],
      () => 0,
    );
    expect(plans.map((plan) => plan.id)).toEqual([1, 2]);
    expect(plans[0]!.picked.map((pick) => pick.userId)).toEqual(['an']);
    // ca sau: An đã 1 buổi, Bình 0 buổi
    expect(plans[1]!.picked).toEqual([{ userId: 'binh', at: '2026-12-01T09:00', shifts: 0 }]);
    expect(plans[1]!.left).toEqual([{ userId: 'an', at: '2026-12-01T08:00', shifts: 1 }]);
  });

  it('tính buổi đã xếp từ trước, theo đầu việc và tháng', () => {
    const before = (userId: string, current: ArrangeSlot) => (userId === 'an' && current.series === 'Trực' && current.when.startsWith('2026-12') ? 2 : 0);
    const [december, january, other] = planArrangement(
      [
        slot(1, '2026-12-10T08:00', 1, [['an', '2026-12-01T08:00'], ['binh', '2026-12-02T08:00']]),
        slot(2, '2027-01-10T08:00', 1, [['an', '2026-12-01T08:00'], ['binh', '2026-12-02T08:00']]),
        slot(3, '2027-01-11T08:00', 1, [['binh', '2026-12-02T08:00'], ['an', '2026-12-03T08:00']], 'Coi thi'),
      ],
      before,
    );
    expect(december!.picked[0]!.userId).toBe('binh');
    expect(january!.picked[0]!.userId).toBe('an');
    // đầu việc khác đếm riêng
    expect(other!.picked[0]!).toEqual({ userId: 'binh', at: '2026-12-02T08:00', shifts: 0 });
  });

  it('không đủ người đăng kí: lấy hết; không ai đăng kí: rỗng', () => {
    const [few, none] = planArrangement([slot(1, '2026-12-10T08:00', 3, [['an', '2026-12-01T08:00']]), slot(2, '2026-12-12T08:00', 2, [])], () => 0);
    expect(few!.picked).toHaveLength(1);
    expect(none).toEqual({ id: 2, picked: [], left: [] });
  });
});

describe('arrangeReason', () => {
  it('đề xuất và người duyệt tự chọn', () => {
    expect(arrangeReason({ at: '2026-12-01T08:10', shifts: 2 })).toBe('2 buổi trong tháng · đăng kí 01/12 08:10');
    expect(arrangeReason({ at: '2026-12-01T08:10', shifts: 0 }, 'An')).toBe('An chọn · 0 buổi trong tháng · đăng kí 01/12 08:10');
  });
});
