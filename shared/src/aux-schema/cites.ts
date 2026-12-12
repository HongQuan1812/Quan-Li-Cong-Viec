/* Vị trí của đoạn trích trong tệp (docs 02, 06), lưu JSONB: một trong năm dạng theo loại tệp.
   PDF, Word: trang đầu (trang cuối nếu khác) · Excel: sheet + vùng ô · ghi âm: mốc giờ bắt đầu, kết thúc · ảnh: khung [x, y, rộng, cao] theo %.
   Video: phần tiếng như ghi âm, phần hình là thời điểm + khung như ảnh. */
import { z } from 'zod';

/** Số trang. */
const PageNumberSchema = z.number().int().min(1).max(100_000);

/** Mốc giờ 'HH:mm:ss'. */
const ClockSchema = z.string().regex(/^\d{2}:[0-5]\d:[0-5]\d$/);

/** Một ô hoặc một vùng ô, vd 'B4' hoặc 'B4:D4'. */
export const CELL_RANGE_PATTERN = /^[A-Z]{1,3}[1-9]\d{0,6}(?::[A-Z]{1,3}[1-9]\d{0,6})?$/;

/** Phần trăm của khung ảnh. */
const PercentSchema = z.number().min(0).max(100);

/** PDF, Word: trang đầu, trang cuối (chỉ khi khác trang đầu). */
export const CitePagePlaceSchema = z
  .object({ page: PageNumberSchema, pageEnd: PageNumberSchema.optional() })
  .strict()
  .refine((place) => place.pageEnd === undefined || place.pageEnd > place.page, { message: 'Trang cuối phải sau trang đầu' });

/** Excel: tên sheet, vùng ô. */
export const CiteSheetPlaceSchema = z.object({ sheet: z.string().trim().min(1).max(100), range: z.string().regex(CELL_RANGE_PATTERN) }).strict();

/** Ghi âm: mốc giờ bắt đầu, kết thúc (không trước bắt đầu). */
export const CiteClockPlaceSchema = z
  .object({ start: ClockSchema, end: ClockSchema })
  .strict()
  .refine((place) => place.end >= place.start, { message: 'Giờ kết thúc phải sau giờ bắt đầu' });

/** Khung [x, y, rộng, cao] theo % của hình, nằm trong hình. */
const BoxSchema = z
  .tuple([PercentSchema, PercentSchema, PercentSchema, PercentSchema])
  .refine(([x, y, width, height]) => width > 0 && height > 0 && x + width <= 100 && y + height <= 100, { message: 'Khung phải nằm trong ảnh' });

/** Ảnh: khung trên ảnh. */
export const CiteBoxPlaceSchema = z.object({ box: BoxSchema }).strict();

/** Video, phần hình: giây của khung hình (lẻ được), khung trên hình. */
export const CiteFramePlaceSchema = z.object({ at: z.number().min(0).max(360_000), box: BoxSchema }).strict();

/** Vị trí của đoạn trích. */
export const CitePlaceSchema = z.union([CitePagePlaceSchema, CiteSheetPlaceSchema, CiteClockPlaceSchema, CiteBoxPlaceSchema, CiteFramePlaceSchema]);
export type CitePlace = z.infer<typeof CitePlaceSchema>;
