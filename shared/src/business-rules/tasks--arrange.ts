/* Chốt người (docs 05, mục Chốt người; planShifts, openArrange của bản mẫu): đề xuất người cho các việc đang mở đăng kí đã hết hạn đăng kí của nhóm, lí do xếp. */

/** Một việc chờ chốt người: phần cần để đề xuất. Giờ là giờ Việt Nam 'YYYY-MM-DDTHH:mm'. */
export interface ArrangeSlot {
  id: number;
  /** đầu việc (tên chung của các buổi); không có: chỉ tính riêng việc này */
  series: string | null;
  /** lúc bắt đầu; việc hạn chót: hạn chót (tháng của ca, thứ tự xếp) */
  when: string;
  /** số người cần */
  need: number;
  /** lượt đăng kí, sớm nhất trước */
  registrations: { userId: string; at: string }[];
}

/** Một người đăng kí trong hộp Chốt người. */
export interface ArrangeCandidate {
  userId: string;
  /** lúc đăng kí */
  at: string;
  /** số buổi đã được xếp (cùng đầu việc, trong tháng của ca) lúc xét ca này */
  shifts: number;
}

/** Đề xuất cho một việc: người được chọn (đủ số người cần nếu đủ người đăng kí), người còn lại. */
export interface ArrangePlan {
  id: number;
  picked: ArrangeCandidate[];
  left: ArrangeCandidate[];
}

/**
 * Khóa đếm buổi: người, đầu việc, tháng.
 * @param userId  người
 * @param slot    việc
 * @returns       khóa
 */
const shiftKey = (userId: string, slot: Pick<ArrangeSlot, 'id' | 'series' | 'when'>) => `${userId}|${slot.series ?? `#${slot.id}`}|${slot.when.slice(0, 7)}`;

/**
 * Đề xuất người cho các việc chờ chốt (planShifts của bản mẫu): xét ca sớm nhất trước; mỗi ca xếp người đăng kí theo
 * ít buổi hơn trước (số buổi đã được xếp của đầu việc đó, trong tháng của ca), bằng nhau thì đăng kí sớm hơn trước; lấy đủ số người cần,
 * người được chọn cộng thêm 1 buổi rồi xét ca tiếp theo.
 * @param slots           các việc chờ chốt (thứ tự bất kì)
 * @param assignedShifts  số buổi đã được xếp từ trước của một người (đầu việc, tháng như slot): việc đã giao cùng đầu việc, cùng tháng có người đó thực hiện
 * @returns               đề xuất từng việc, ca sớm nhất trước
 */
export function planArrangement(slots: readonly ArrangeSlot[], assignedShifts: (userId: string, slot: ArrangeSlot) => number): ArrangePlan[] {
  const counts = new Map<string, number>();
  const countOf = (userId: string, slot: ArrangeSlot) => {
    const key = shiftKey(userId, slot);
    if (!counts.has(key)) counts.set(key, assignedShifts(userId, slot));
    return counts.get(key)!;
  };
  return [...slots]
    .sort((first, second) => first.when.localeCompare(second.when) || first.id - second.id)
    .map((slot) => {
      const ranked = slot.registrations
        .map((registration) => ({ userId: registration.userId, at: registration.at, shifts: countOf(registration.userId, slot) }))
        .sort((first, second) => first.shifts - second.shifts || first.at.localeCompare(second.at));
      const picked = ranked.slice(0, slot.need);
      picked.forEach((candidate) => counts.set(shiftKey(candidate.userId, slot), candidate.shifts + 1));
      return { id: slot.id, picked, left: ranked.slice(slot.need) };
    });
}

/**
 * Lí do xếp của một người, vd "2 buổi trong tháng · đăng kí 01/12 08:10"; người duyệt tự chọn (không có trong đề xuất): "An chọn · …".
 * @param candidate  người đăng kí
 * @param chooser    tên người duyệt nếu tự chọn; theo đề xuất: không có
 * @returns          chữ
 */
export function arrangeReason(candidate: Pick<ArrangeCandidate, 'at' | 'shifts'>, chooser?: string): string {
  const reason = `${candidate.shifts} buổi trong tháng · đăng kí ${candidate.at.slice(8, 10)}/${candidate.at.slice(5, 7)} ${candidate.at.slice(11, 16)}`;
  return chooser ? `${chooser} chọn · ${reason}` : reason;
}
