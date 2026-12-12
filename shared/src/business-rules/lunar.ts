/* Đổi ngày dương sang âm lịch Việt Nam (docs 05, mục Lịch), chỉ để hiện. Thuật toán của Hồ Ngọc Đức: tính thời điểm sóc, trung khí theo múi giờ +7.
   Không dùng lịch 'chinese' có sẵn của trình duyệt: tính theo giờ Trung Quốc (+8), có năm lệch với lịch Việt Nam (vd Tết 2007: ta 17/02, Trung Quốc 18/02). */
import { addDays, periodRange, type PeriodView } from './periods';

/** Một ngày âm lịch. */
export interface LunarDay {
  day: number;
  month: number;
  year: number;
  /** tháng nhuận */
  leap: boolean;
}

/** Múi giờ Việt Nam, tính bằng ngày. */
const ZONE_DAYS = 7 / 24;
/** Độ dài trung bình của tháng âm (ngày), mốc sóc đầu tiên (01/01/1900) tính bằng ngày Julius. */
const LUNAR_MONTH_DAYS = 29.530588853;
const FIRST_NEW_MOON = 2415021.076998695;
/** Ngày Julius của 01/01/1970. */
const EPOCH_JULIAN_DAY = 2440588;
const RADIAN = Math.PI / 180;

const CAN = ['Giáp', 'Ất', 'Bính', 'Đinh', 'Mậu', 'Kỷ', 'Canh', 'Tân', 'Nhâm', 'Quý'] as const;
const CHI = ['Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi', 'Thân', 'Dậu', 'Tuất', 'Hợi'] as const;

/**
 * Ngày Julius của một ngày dương lịch.
 * @param day  'YYYY-MM-DD'
 * @returns    số ngày
 */
const julianDayOf = (day: string) => Date.parse(`${day.slice(0, 10)}T00:00:00Z`) / 86_400_000 + EPOCH_JULIAN_DAY;

/**
 * Ngày (giờ Việt Nam) có sóc thứ k kể từ sóc 01/01/1900: ngày đầu của một tháng âm.
 * @param k  thứ tự sóc
 * @returns  ngày Julius
 */
function newMoonDay(k: number): number {
  const t = k / 1236.85;
  const t2 = t * t;
  const t3 = t2 * t;
  const mean = 2415020.75933 + 29.53058868 * k + 0.0001178 * t2 - 0.000000155 * t3 + 0.00033 * Math.sin((166.56 + 132.87 * t - 0.009173 * t2) * RADIAN);

  // Góc của mặt trời, mặt trăng; số hiệu chỉnh từ sóc trung bình sang sóc thật
  const sun = (359.2242 + 29.10535608 * k - 0.0000333 * t2 - 0.00000347 * t3) * RADIAN;
  const moon = (306.0253 + 385.81691806 * k + 0.0107306 * t2 + 0.00001236 * t3) * RADIAN;
  const node = (21.2964 + 390.67050646 * k - 0.0016528 * t2 - 0.00000239 * t3) * RADIAN;
  const correction =
    (0.1734 - 0.000393 * t) * Math.sin(sun) +
    0.0021 * Math.sin(2 * sun) -
    0.4068 * Math.sin(moon) +
    0.0161 * Math.sin(2 * moon) -
    0.0004 * Math.sin(3 * moon) +
    0.0104 * Math.sin(2 * node) -
    0.0051 * Math.sin(sun + moon) -
    0.0074 * Math.sin(sun - moon) +
    0.0004 * Math.sin(2 * node + sun) -
    0.0004 * Math.sin(2 * node - sun) -
    0.0006 * Math.sin(2 * node + moon) +
    0.001 * Math.sin(2 * node - moon) +
    0.0005 * Math.sin(2 * moon + sun);

  // Chênh giữa giờ thiên văn và giờ đồng hồ
  const deltaT = t < -11 ? 0.001 + 0.000839 * t + 0.0002261 * t2 - 0.00000845 * t3 - 0.000000081 * t * t3 : -0.000278 + 0.000265 * t + 0.000262 * t2;
  return Math.floor(mean + correction - deltaT + 0.5 + ZONE_DAYS);
}

/**
 * Cung trung khí (0–11, mỗi cung 30°) của mặt trời lúc 0 giờ một ngày.
 * @param julianDay  ngày Julius
 * @returns          0 = từ xuân phân, 9 = từ đông chí
 */
function sunSector(julianDay: number): number {
  const t = (julianDay - 0.5 - ZONE_DAYS - 2451545) / 36525;
  const t2 = t * t;
  const anomaly = (357.5291 + 35999.0503 * t - 0.0001559 * t2 - 0.00000048 * t * t2) * RADIAN;
  const meanLongitude = 280.46645 + 36000.76983 * t + 0.0003032 * t2;
  const center = (1.9146 - 0.004817 * t - 0.000014 * t2) * Math.sin(anomaly) + (0.019993 - 0.000101 * t) * Math.sin(2 * anomaly) + 0.00029 * Math.sin(3 * anomaly);
  const longitude = meanLongitude + center;
  return Math.floor((longitude - 360 * Math.floor(longitude / 360)) / 30);
}

/**
 * Ngày đầu tháng 11 âm (tháng chứa đông chí) của một năm dương.
 * @param year  năm dương
 * @returns     ngày Julius
 */
function lunarNovemberStart(year: number): number {
  const k = Math.floor((julianDayOf(`${year}-12-31`) - 2415021) / LUNAR_MONTH_DAYS);
  const start = newMoonDay(k);
  return sunSector(start) >= 9 ? newMoonDay(k - 1) : start;
}

/**
 * Tháng nhuận đứng thứ mấy kể từ tháng 11 âm: tháng đầu tiên không có trung khí.
 * @param november  ngày đầu tháng 11 âm
 * @returns         số tháng sau tháng 11
 */
function leapMonthOffset(november: number): number {
  const k = Math.floor((november - FIRST_NEW_MOON) / LUNAR_MONTH_DAYS + 0.5);
  let offset = 1;
  let sector = sunSector(newMoonDay(k + offset));
  let previous: number;
  do {
    previous = sector;
    offset++;
    sector = sunSector(newMoonDay(k + offset));
  } while (sector !== previous && offset < 14);
  return offset - 1;
}

/**
 * Đổi một ngày dương lịch sang âm lịch Việt Nam.
 * @param solarDay  'YYYY-MM-DD'
 * @returns         ngày âm, vd '2026-02-17' → { day: 1, month: 1, year: 2026, leap: false }
 */
export function toLunarDay(solarDay: string): LunarDay {
  const julianDay = julianDayOf(solarDay);
  const solarYear = Number(solarDay.slice(0, 4));

  // Ngày đầu của tháng âm chứa ngày này: ước lượng rồi lùi tới sóc không sau ngày này
  let k = Math.floor((julianDay - FIRST_NEW_MOON) / LUNAR_MONTH_DAYS) + 1;
  while (newMoonDay(k) > julianDay) k--;
  const monthStartDay = newMoonDay(k);

  // Hai tháng 11 âm kẹp tháng này
  const ownNovember = lunarNovemberStart(solarYear);
  const beforeNovember = ownNovember >= monthStartDay;
  const november = beforeNovember ? lunarNovemberStart(solarYear - 1) : ownNovember;
  const nextNovember = beforeNovember ? ownNovember : lunarNovemberStart(solarYear + 1);
  const year = beforeNovember ? solarYear : solarYear + 1;

  // Số tháng kể từ tháng 11 âm; giữa hai tháng 11 có 13 tháng thì có tháng nhuận
  const offset = Math.floor((monthStartDay - november) / 29);
  let month = offset + 11;
  let leap = false;
  if (nextNovember - november > 365) {
    const leapOffset = leapMonthOffset(november);
    if (offset >= leapOffset) month = offset + 10;
    leap = offset === leapOffset;
  }
  if (month > 12) month -= 12;
  return { day: julianDay - monthStartDay + 1, month, year: month >= 11 && offset < 4 ? year - 1 : year, leap };
}

/**
 * Tên can chi của năm âm.
 * @param year  năm âm, vd 2026
 * @returns     vd 'Bính Ngọ'
 */
export const lunarYearName = (year: number) => `${CAN[(year + 6) % 10]} ${CHI[(year + 8) % 12]}`;

/**
 * Ngày tháng âm ngắn.
 * @param lunar  ngày âm
 * @returns      'D/M', tháng nhuận thêm 'N', vd '4/11', '1/6N'
 */
export const lunarDayMonth = (lunar: LunarDay) => `${lunar.day}/${lunar.month}${lunar.leap ? 'N' : ''}`;

/**
 * Số tháng âm bằng chữ.
 * @param lunar  ngày âm
 * @returns      vd '10', '6 nhuận'
 */
const lunarMonthText = (lunar: LunarDay) => `${lunar.month}${lunar.leap ? ' nhuận' : ''}`;

/**
 * Các tháng âm nằm trong một tháng dương (thẻ tháng của lịch năm).
 * @param day  một ngày của tháng 'YYYY-MM-DD'
 * @returns    vd '10–11', '12–1', '6 nhuận–7'
 */
export function lunarMonthsOf(day: string): string {
  const { from, to } = periodRange('month', day);
  return [...new Set([from, addDays(to, -1)].map((edge) => lunarMonthText(toLunarDay(edge))))].join('–');
}

/**
 * Chữ âm lịch của kì đang xem, ghi cạnh chữ dương lịch.
 * @param view  kiểu xem
 * @param day   ngày mốc 'YYYY-MM-DD'
 * @returns     năm: 'Ất Tỵ – Bính Ngọ' · tháng: 'tháng 10 – 11 Bính Ngọ' · tuần: '28/10 – 4/11 Bính Ngọ'; kì vắt qua hai năm âm thì ghi cả hai tên năm
 */
export function lunarPeriodLabel(view: PeriodView, day: string): string {
  const { from, to } = periodRange(view, day);
  const first = toLunarDay(from);
  const last = toLunarDay(addDays(to, -1));
  const textOf = (lunar: LunarDay) => (view === 'year' ? '' : view === 'month' ? lunarMonthText(lunar) : lunarDayMonth(lunar));
  const joined = (parts: string[]) => parts.filter(Boolean).join(' ');

  const prefix = view === 'month' ? 'tháng ' : '';
  if (first.year !== last.year) return `${prefix}${joined([textOf(first), lunarYearName(first.year)])} – ${joined([textOf(last), lunarYearName(last.year)])}`;
  const texts = [...new Set([textOf(first), textOf(last)])];
  return `${prefix}${joined([texts.join(' – '), lunarYearName(first.year)])}`;
}
