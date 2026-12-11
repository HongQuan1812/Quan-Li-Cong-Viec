/* Một trang danh sách đọc thẳng từ database (docs 09, phân trang ở máy chủ): tìm, lọc, sắp xếp, đếm, chia trang bằng SQL, không đọc hết các dòng.
   Cùng cách so khớp với lists--query.ts của shared (bảng tải hết ở trình duyệt): tìm trên chữ hiện trong ô, không phân biệt hoa thường, dấu;
   chữ so Bằng / Chứa / Bắt đầu / Kết thúc; ô trống chỉ thỏa "Trống" và luôn xếp cuối; chữ xếp kiểu tiếng Việt, số trong chữ theo giá trị (collation vi_list).
   Mỗi danh sách khai báo một ListSource (bảng nguồn kèm điều kiện thấy được, các cột là biểu thức SQL, thứ tự); hàm ở đây trả id các dòng của trang,
   service tự đọc đủ dòng bằng Prisma rồi xếp lại theo thứ tự id (sortByIds). */
import {
  COMMON_MESSAGES,
  isFilterActive,
  isFilterGroup,
  listPageOf,
  normalizeText,
  parseListQuery,
  type FieldOption,
  type FieldType,
  type ListFilter,
  type ListFilterNode,
  type ListPageMeta,
  type ListQuery,
  type ListSortRule,
} from '@qlcv/shared';
import { Prisma } from '../generated/prisma/client';
import { ApiException } from './api-exception';

/** Một cột của danh sách. key trùng cột khai báo ở shared (parseListQuery đã kiểm cột được sắp xếp, lọc). */
export interface ListSourceField {
  key: string;
  type: FieldType;
  /** Giá trị thô để lọc, sắp xếp: chữ, số; ngày là chữ 'YYYY-MM-DD…' (giờ Việt Nam); NULL hoặc '' = ô trống */
  value: Prisma.Sql;
  /** Chỉ cột select: tên hiển thị (tìm kiếm, lựa chọn lọc); không có thì như value */
  label?: Prisma.Sql;
  /** Chỉ cột select: thứ tự khi sắp xếp (số nhỏ trước); không có thì theo tên hiển thị */
  order?: Prisma.Sql;
  /** Chỉ cột select không có lựa chọn cố định: trả kèm lựa chọn lọc lấy từ dữ liệu (filterOptions) */
  optionsFromData?: boolean;
  /** Chỉ cột select: lựa chọn lọc lấy bằng câu truy vấn riêng (các dòng value, label theo thứ tự), vd thành viên của nhóm thay cho người có trong dữ liệu */
  options?: Prisma.Sql;
  /** Chỉ cột select một ô nhiều giá trị (vd người thực hiện): điều kiện "ô có giá trị này" thay cho so bằng value; value chỉ dùng để biết ô trống */
  hasValue?: (value: string) => Prisma.Sql;
  /** Chỉ cột select một ô nhiều giá trị: câu truy vấn trả mọi giá trị của ô (cột value), để đếm theo từng giá trị (countListByField: một dòng đếm ở mỗi giá trị) */
  allValues?: Prisma.Sql;
  /** false: ô tìm không tìm trong cột này (vd Tệp gốc: mọi dòng đều ghi "Tải lên") */
  searchable?: false;
}

/** Nguồn của một danh sách. */
export interface ListSource {
  /** Bảng nguồn, vd Prisma.sql`"User" u` */
  from: Prisma.Sql;
  /** Điều kiện người xem thấy được; không có = mọi dòng */
  where?: Prisma.Sql;
  /** id của dòng, vd Prisma.sql`u.id` */
  id: Prisma.Sql;
  fields: readonly ListSourceField[];
  /** Chữ tìm được dù không hiện trong ô, vd số CCCD đầy đủ */
  extraSearch?: readonly Prisma.Sql[];
  /** Cách tìm riêng thay cho tìm trên các cột, vd "tên #mã" của ô tìm nhóm; nhận chữ gõ chưa chuẩn hóa */
  searchWhere?: (search: string) => Prisma.Sql;
  /** Thứ tự khi người dùng chưa chọn sắp xếp, theo cột */
  defaultSorting?: readonly ListSortRule[];
  /** Thứ tự sau cùng, để các dòng bằng nhau ở mọi cột vẫn đứng yên giữa các trang, vd Prisma.sql`t."createdAt" DESC, t.id DESC` */
  tieBreak: Prisma.Sql;
}

/** Một trang: id các dòng theo thứ tự, phần chung của trang (tổng, trang thật sự, lựa chọn lọc). */
export interface ListIdsPage<Id> extends ListPageMeta {
  ids: Id[];
}

/** Tìm, lọc của một lần hỏi (không tính trang, sắp xếp). */
export type ListCriteria = Pick<ListQuery, 'search' | 'filters'>;

/**
 * Đọc trang, tìm kiếm, sắp xếp, lọc trên đường dẫn (controller gọi).
 * @param queryParams  tham số trên đường dẫn
 * @param fields       các cột của danh sách (tên, kiểu) ở shared
 * @returns            lần hỏi trang
 * @throws             ApiException 422 tham số sai (COMMON_MESSAGES.listQuery)
 */
export function readListQuery(queryParams: Readonly<Record<string, string | undefined>>, fields: readonly { key: string; type: FieldType }[]): ListQuery {
  const listQuery = parseListQuery(queryParams, fields);
  if (!listQuery) throw new ApiException(422, COMMON_MESSAGES.listQuery);
  return listQuery;
}

/** Hai điều kiện luôn đúng / luôn sai. */
const ALWAYS = Prisma.sql`TRUE`;
const NEVER = Prisma.sql`FALSE`;

/**
 * Chữ đã chuẩn hóa như normalizeText của shared: bỏ dấu (cả đ → d), chữ thường.
 * @param text  biểu thức chữ
 * @returns     biểu thức SQL
 */
const normalized = (text: Prisma.Sql) => Prisma.sql`lower(unaccent(coalesce(${text}, '')))`;

/**
 * Mẫu LIKE của chữ gõ (đã chuẩn hóa), thoát kí tự đặc biệt của LIKE.
 * @param before  thêm % ở đầu (khớp ở giữa / cuối)
 * @param typed   chữ gõ đã chuẩn hóa
 * @param after   thêm % ở cuối (khớp ở đầu / giữa)
 * @returns       mẫu LIKE
 */
function likePattern(before: boolean, typed: string, after: boolean): string {
  return `${before ? '%' : ''}${typed.replace(/[\\%_]/g, '\\$&')}${after ? '%' : ''}`;
}

/**
 * Chữ khớp chữ gõ không phân biệt hoa thường, dấu (như normalizeText của shared).
 * @param text      biểu thức chữ
 * @param typed     chữ gõ đã chuẩn hóa (normalizeText)
 * @param operator  bằng · chứa · bắt đầu bằng · kết thúc bằng
 * @returns         biểu thức SQL
 */
export function textMatches(text: Prisma.Sql, typed: string, operator: 'equals' | 'contains' | 'startsWith' | 'endsWith'): Prisma.Sql {
  if (operator === 'equals') return Prisma.sql`${normalized(text)} = ${typed}`;
  return Prisma.sql`${normalized(text)} LIKE ${likePattern(operator !== 'startsWith', typed, operator !== 'endsWith')}`;
}

/**
 * Ô trống: NULL hoặc chữ rỗng.
 * @param field  cột
 * @returns      biểu thức SQL đúng khi ô trống
 */
const isEmptyCell = (field: ListSourceField) => Prisma.sql`(${field.value} IS NULL OR (${field.value})::text = '')`;

/**
 * Chữ hiện trong ô của một cột (displayText của shared): tìm kiếm chỉ tìm trong chữ này.
 * @param field  cột
 * @returns      biểu thức chữ
 */
function displayTextOf(field: ListSourceField): Prisma.Sql {
  const value = Prisma.sql`(${field.value})::text`;
  if (field.type === 'select') return field.label ?? value;
  // Ngày 'YYYY-MM-DD…' → 'DD/MM/YYYY'; thời điểm 'YYYY-MM-DDTHH:mm' → 'HH:mm · DD/MM/YYYY'
  const date = Prisma.sql`substr(${value}, 9, 2) || '/' || substr(${value}, 6, 2) || '/' || substr(${value}, 1, 4)`;
  if (field.type === 'date') return date;
  if (field.type === 'datetime') return Prisma.sql`substr(${value}, 12, 5) || ' · ' || ${date}`;
  return value;
}

/**
 * Điều kiện của ô tìm kiếm: dòng có ít nhất một ô (hoặc một chữ thêm) chứa chữ gõ; source có cách tìm riêng thì dùng cách đó.
 * @param source  nguồn
 * @param search  chữ gõ
 * @returns       biểu thức SQL
 */
function searchCondition(source: ListSource, search: string): Prisma.Sql {
  const typed = search.trim();
  if (!typed) return ALWAYS;
  if (source.searchWhere) return source.searchWhere(typed);
  const texts = [...source.fields.filter((field) => field.searchable !== false).map(displayTextOf), ...(source.extraSearch ?? [])];
  return texts.length
    ? Prisma.sql`(${Prisma.join(
        texts.map((text) => textMatches(text, normalizeText(typed), 'contains')),
        ' OR ',
      )})`
    : NEVER;
}

/**
 * Một điều kiện lọc (matchesFilter của shared): ô trống chỉ thỏa "Trống"; chữ so không phân biệt hoa thường, dấu; ngày so phần ngày.
 * @param field   cột của điều kiện
 * @param filter  điều kiện (đã có tác dụng)
 * @returns       biểu thức SQL
 */
function filterCondition(field: ListSourceField, filter: ListFilter): Prisma.Sql {
  if (filter.operator === 'empty') return isEmptyCell(field);
  const value = field.value;

  // Lựa chọn: phải bằng · chữ: bằng, chứa, bắt đầu, kết thúc (parseListQuery đã chặn "Trong khoảng" ở cột chữ)
  let matches: Prisma.Sql;
  if (field.type === 'select') matches = field.hasValue ? field.hasValue(filter.value) : Prisma.sql`(${value})::text = ${filter.value}`;
  else if (field.type === 'text') matches = textMatches(value, normalizeText(filter.value.trim()), filter.operator === 'range' ? 'equals' : filter.operator);

  // Số: bằng, hoặc trong khoảng · ngày: so phần 'YYYY-MM-DD'
  else {
    const isNumber = field.type === 'number';
    const compared = isNumber ? Prisma.sql`(${value})::numeric` : Prisma.sql`left((${value})::text, 10)`;
    const bound = (text: string) => (isNumber ? Prisma.sql`${Number(text)}::numeric` : Prisma.sql`${text}`);
    if (filter.operator === 'equals') matches = Prisma.sql`${compared} = ${bound(filter.value)}`;
    else {
      const parts = [filter.from && Prisma.sql`${compared} >= ${bound(filter.from)}`, filter.to && Prisma.sql`${compared} <= ${bound(filter.to)}`].filter((part) => !!part);
      matches = parts.length ? Prisma.join(parts, ' AND ') : ALWAYS;
    }
  }
  return Prisma.sql`(NOT ${isEmptyCell(field)} AND ${matches})`;
}

/**
 * Điều kiện của một mục lọc (filterRows của shared): điều kiện "không" thì phủ định; nhóm nối các mục có tác dụng bằng Và / Hoặc; không còn mục nào thì thỏa.
 * @param source  nguồn (các cột)
 * @param node    điều kiện hoặc nhóm lọc
 * @returns       biểu thức SQL; mục không có tác dụng: null
 */
function filterNodeCondition(source: ListSource, node: ListFilterNode): Prisma.Sql | null {
  if (!isFilterGroup(node)) {
    const field = source.fields.find((candidate) => candidate.key === node.fieldKey);
    if (!field || !isFilterActive(node)) return null;
    return node.negate ? Prisma.sql`(NOT ${filterCondition(field, node)})` : filterCondition(field, node);
  }
  const children = node.children.map((child) => filterNodeCondition(source, child)).filter((child) => child !== null);
  return children.length ? Prisma.sql`(${Prisma.join(children, node.join === 'and' ? ' AND ' : ' OR ')})` : null;
}

/**
 * Điều kiện đầy đủ của một lần hỏi: thấy được, khớp tìm kiếm, khớp bộ lọc.
 * @param source    nguồn
 * @param criteria  tìm, lọc
 * @returns         biểu thức SQL
 */
function whereOf(source: ListSource, criteria: ListCriteria): Prisma.Sql {
  return Prisma.join([source.where ?? ALWAYS, searchCondition(source, criteria.search), filterNodeCondition(source, criteria.filters) ?? ALWAYS], ' AND ');
}

/**
 * Thứ tự (sortRows của shared): theo các dòng sắp xếp (chưa chọn thì thứ tự mặc định), ô trống luôn cuối; sau cùng là tieBreak.
 * @param source   nguồn
 * @param sorting  các dòng sắp xếp người dùng chọn
 * @returns        biểu thức ORDER BY
 */
function orderOf(source: ListSource, sorting: readonly ListSortRule[]): Prisma.Sql {
  const rules = sorting.length ? sorting : (source.defaultSorting ?? []);
  const parts = rules.flatMap((rule) => {
    const field = source.fields.find((candidate) => candidate.key === rule.id);
    if (!field) return [];
    const direction = Prisma.raw(rule.desc ? 'DESC' : 'ASC');
    const sortValue =
      field.type === 'number'
        ? Prisma.sql`(${field.value})::numeric`
        : field.type === 'select'
          ? (field.order ?? Prisma.sql`(${displayTextOf(field)}) COLLATE "vi_list"`)
          : field.type === 'text'
            ? Prisma.sql`(${field.value})::text COLLATE "vi_list"`
            : Prisma.sql`(${field.value})::text`;
    return [isEmptyCell(field), Prisma.sql`${sortValue} ${direction}`];
  });
  return Prisma.join([...parts, source.tieBreak], ', ');
}

/**
 * Lựa chọn lọc của các cột select không có lựa chọn cố định (filterOptionsOf của shared): câu truy vấn riêng của cột (options),
 * hoặc lấy từ dữ liệu trên mọi dòng thấy được, không theo tìm kiếm, bộ lọc.
 * @param db      kết nối (Prisma hoặc transaction)
 * @param source  nguồn
 * @returns       lựa chọn theo tên cột
 */
export async function filterOptionsOf(db: Prisma.TransactionClient, source: ListSource): Promise<Record<string, FieldOption[]>> {
  const fields = source.fields.filter((field) => field.optionsFromData || field.options);
  const entries = await Promise.all(
    fields.map(async (field) => {
      if (field.options) return [field.key, await db.$queryRaw<FieldOption[]>(field.options)] as const;
      const label = displayTextOf(field);
      const order = field.order ? Prisma.sql`min(${field.order})` : Prisma.sql`min(${label}) COLLATE "vi_list"`;
      const options = await db.$queryRaw<FieldOption[]>`
        SELECT (${field.value})::text AS value, min(${label}) AS label FROM ${source.from}
        WHERE ${source.where ?? ALWAYS} AND NOT ${isEmptyCell(field)} GROUP BY 1 ORDER BY ${order}`;
      return [field.key, options] as const;
    }),
  );
  return Object.fromEntries(entries);
}

/**
 * Một trang: đếm số dòng khớp, tính trang thật sự (hỏi quá trang cuối thì trang cuối), lấy id các dòng của trang.
 * @param db         kết nối (Prisma hoặc transaction)
 * @param source     nguồn
 * @param listQuery  trang, số dòng, tìm, sắp xếp, lọc
 * @returns          id các dòng theo thứ tự, tổng, trang, lựa chọn lọc
 */
export async function findListPage<Id extends string | number>(db: Prisma.TransactionClient, source: ListSource, listQuery: ListQuery): Promise<ListIdsPage<Id>> {
  const where = whereOf(source, listQuery);
  const [{ total }] = await db.$queryRaw<[{ total: number }]>`SELECT count(*)::int AS total FROM ${source.from} WHERE ${where}`;
  const { page, offset } = listPageOf(total, listQuery);
  const [rows, filterOptions] = await Promise.all([
    db.$queryRaw<{ id: Id }[]>`
      SELECT ${source.id} AS id FROM ${source.from} WHERE ${where}
      ORDER BY ${orderOf(source, listQuery.sort)} LIMIT ${listQuery.pageSize} OFFSET ${offset}`,
    filterOptionsOf(db, source),
  ]);
  return { ids: rows.map((row) => row.id), total, page, filterOptions };
}

/**
 * Mọi dòng khớp tìm kiếm, bộ lọc, theo thứ tự đang sắp (Xuất Excel: bỏ qua trang).
 * @param db         kết nối
 * @param source     nguồn
 * @param listQuery  tìm, sắp xếp, lọc (trang bỏ qua)
 * @returns          id các dòng theo thứ tự
 */
export async function findListIds<Id extends string | number>(db: Prisma.TransactionClient, source: ListSource, listQuery: ListQuery): Promise<Id[]> {
  const rows = await db.$queryRaw<{ id: Id }[]>`
    SELECT ${source.id} AS id FROM ${source.from} WHERE ${whereOf(source, listQuery)} ORDER BY ${orderOf(source, listQuery.sort)}`;
  return rows.map((row) => row.id);
}

/**
 * Số dòng thấy được (khớp tìm, lọc nếu có) theo từng giá trị của một cột (vd số việc ở từng nhóm của danh sách việc).
 * @param db        kết nối
 * @param source    nguồn
 * @param key       tên cột
 * @param criteria  tìm, lọc; bỏ trống = mọi dòng thấy được
 * @returns         số dòng theo giá trị (giá trị không có dòng nào thì không có mặt; ô nhiều giá trị: dòng đếm ở mỗi giá trị); ô trống đếm chung ở khóa ''
 */
export async function countListByField(db: Prisma.TransactionClient, source: ListSource, key: string, criteria?: ListCriteria): Promise<Record<string, number>> {
  const field = source.fields.find((candidate) => candidate.key === key);
  if (!field) throw new Error(`Danh sách không có cột ${key}`);
  const where = criteria ? whereOf(source, criteria) : (source.where ?? ALWAYS);

  // Ô nhiều giá trị: một dòng đếm ở mỗi giá trị của ô, ô trống đếm riêng
  if (field.allValues) {
    const [rows, [empty]] = await Promise.all([
      db.$queryRaw<{ value: string; count: number }[]>`
        SELECT cell.value::text AS value, count(*)::int AS count FROM ${source.from} CROSS JOIN LATERAL (${field.allValues}) cell WHERE ${where} GROUP BY 1`,
      db.$queryRaw<[{ count: number }]>`SELECT count(*)::int AS count FROM ${source.from} WHERE ${where} AND ${isEmptyCell(field)}`,
    ]);
    return Object.fromEntries([...rows.map((row) => [row.value, row.count] as const), ...(empty.count ? [['', empty.count] as const] : [])]);
  }

  const rows = await db.$queryRaw<{ value: string; count: number }[]>`
    SELECT coalesce((${field.value})::text, '') AS value, count(*)::int AS count FROM ${source.from} WHERE ${where} GROUP BY 1`;
  return Object.fromEntries(rows.map((row) => [row.value, row.count]));
}

/**
 * Đổi giá trị theo bảng cho sẵn (tên hiển thị, thứ tự của cột select), vd vai trò 'admin' → 'Admin'.
 * @param value    biểu thức giá trị
 * @param mapping  giá trị → chữ hoặc số
 * @returns        biểu thức CASE; giá trị không có trong bảng: NULL
 */
export function sqlCase(value: Prisma.Sql, mapping: Readonly<Record<string, string | number>>): Prisma.Sql {
  const branches = Object.entries(mapping).map(([key, result]) => Prisma.sql`WHEN ${key} THEN ${result}`);
  return Prisma.sql`(CASE (${value})::text ${Prisma.join(branches, ' ')} END)`;
}

/**
 * Xếp các dòng đã đọc bằng Prisma theo thứ tự id của trang.
 * @param ids    id theo thứ tự
 * @param rows   các dòng (thứ tự bất kì)
 * @param idOf   id của một dòng
 * @returns      các dòng theo thứ tự ids (id không đọc được thì bỏ)
 */
export function sortByIds<Id, Row>(ids: readonly Id[], rows: readonly Row[], idOf: (row: Row) => Id): Row[] {
  const rowById = new Map(rows.map((row) => [idOf(row), row]));
  return ids.flatMap((id) => {
    const row = rowById.get(id);
    return row ? [row] : [];
  });
}
