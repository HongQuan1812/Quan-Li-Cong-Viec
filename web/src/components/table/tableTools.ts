/* Bộ công cụ bảng dùng chung: khai báo cột, tìm kiếm, lọc, so sánh để sắp xếp.
   Phần tìm, lọc, sắp xếp nằm ở @qlcv/shared (máy chủ dùng để trả từng trang); ở đây thêm phần chỉ giao diện cần:
   cây điều kiện lọc có số định danh, tên chiều sắp xếp, bấm ô thống kê để lọc. Chỉ có hàm thuần, không có giao diện. */
import type { SortingState } from '@tanstack/react-table';
import {
  isFilterActive,
  isFilterGroup,
  type FieldType,
  type FilterJoin,
  type FilterOperator,
  type ListFilter,
  type ListFilterGroup,
  type ListFilterNode,
} from '@qlcv/shared';

export {
  MAX_FILTER_GROUP_DEPTH,
  activeFilterRules,
  compareRows,
  displayText,
  filterOptionsOf,
  filterRows,
  isFilterActive,
  isFilterGroup,
  selectOptions,
  type FieldOption,
  type FieldType,
  type FilterJoin,
  type FilterOperator,
  type TableField,
} from '@qlcv/shared';

/* ---------- Sắp xếp ---------- */

/** Các dòng sắp xếp theo thứ tự ưu tiên, dòng đầu ưu tiên nhất: [{ id: tên cột, desc: giảm dần? }]. */
export type SortRules = SortingState;

/** Tên hai chiều sắp xếp theo kiểu cột: [tăng dần, giảm dần]. */
export const SORT_DIRECTION_LABELS: Record<FieldType, [string, string]> = {
  number: ['Nhỏ → lớn', 'Lớn → nhỏ'],
  text: ['A → Z', 'Z → A'],
  select: ['A → Z', 'Z → A'],
  date: ['Cũ → mới', 'Mới → cũ'],
  datetime: ['Cũ → mới', 'Mới → cũ'],
};

/* ---------- Lọc ---------- */

/** Một điều kiện lọc trên giao diện: như ListFilter gửi lên máy chủ, thêm số định danh. */
export interface FilterRule extends ListFilter {
  /** Số định danh để React giữ đúng dòng khi thêm / bỏ điều kiện, và để sửa đúng mục trong cây */
  id: number;
}

/** Một nhóm lọc trên giao diện: như ListFilterGroup, thêm số định danh. Bộ lọc của một bảng là một nhóm gốc. */
export interface FilterGroup {
  id: number;
  join: FilterJoin;
  children: FilterNode[];
}

/** Một mục trong nhóm lọc: điều kiện, hoặc nhóm con. */
export type FilterNode = FilterRule | FilterGroup;

/**
 * Các điều kiện lọc dùng được cho một kiểu cột.
 * @param type  kiểu cột
 * @returns     danh sách [điều kiện, tên hiện]
 */
export function filterOperators(type: FieldType): [FilterOperator, string][] {
  // "Trống" có ở mọi kiểu cột, đứng cuối
  const emptyOperator: [FilterOperator, string] = ['empty', 'Trống'];
  if (type === 'date' || type === 'datetime' || type === 'number') return [['equals', '='], ['range', 'Trong khoảng'], emptyOperator];
  if (type === 'text') return [['contains', 'Chứa'], ['startsWith', 'Bắt đầu bằng'], ['endsWith', 'Kết thúc bằng'], ['equals', '='], emptyOperator];
  return [['equals', '='], emptyOperator];
}

/**
 * Điều kiện lọc chọn sẵn khi thêm điều kiện hoặc đổi cột: cột chữ thì "Chứa", còn lại "=".
 * @param fields    các cột của bảng
 * @param fieldKey  cột được lọc
 * @returns         điều kiện đầu tiên của filterOperators; không tìm thấy cột thì "="
 */
export function defaultFilterOperator(fields: readonly { key: string; type: FieldType }[], fieldKey: string): FilterOperator {
  const field = fields.find((candidate) => candidate.key === fieldKey);
  return (field && filterOperators(field.type)[0]?.[0]) ?? 'equals';
}

let nextFilterNodeId = 1;

/**
 * Tạo một điều kiện lọc trống trên một cột.
 * @param fieldKey  cột được lọc
 * @param operator  điều kiện, mặc định "=" (thêm từ bảng Lọc thì truyền defaultFilterOperator của cột)
 * @returns         điều kiện lọc chưa có giá trị (chưa có tác dụng)
 */
export function createFilterRule(fieldKey: string, operator: FilterOperator = 'equals'): FilterRule {
  return { id: nextFilterNodeId++, fieldKey, operator, value: '', from: '', to: '', negate: false };
}

/**
 * Tạo một nhóm lọc.
 * @param join      cách nối các mục, mặc định Và
 * @param children  các mục ban đầu, mặc định không có (bộ lọc trống)
 * @returns         nhóm lọc mới
 */
export function createFilterGroup(join: FilterJoin = 'and', children: FilterNode[] = []): FilterGroup {
  return { id: nextFilterNodeId++, join, children };
}

/**
 * Bộ lọc gửi lên máy chủ: chỉ giữ mục đang có tác dụng (bỏ điều kiện chưa có giá trị, nhóm trống), bỏ số định danh; negate chỉ gửi khi bật.
 * @param group  nhóm lọc trên giao diện
 * @returns      nhóm lọc theo ListFilterGroup
 */
export function toListFilters(group: FilterGroup): ListFilterGroup {
  const children = group.children.filter(isFilterActive).map((node): ListFilterNode => {
    if (isFilterGroup(node)) return toListFilters(node);
    const { fieldKey, operator, value, from, to, negate } = node;
    return { fieldKey, operator, value, from, to, ...(negate && { negate }) };
  });
  return { join: group.join, children };
}

/**
 * Sửa một mục trong cây lọc (không đổi cây cũ).
 * @param group   nhóm gốc
 * @param nodeId  mục cần sửa
 * @param change  nhận mục cũ, trả mục mới; trả null thì bỏ mục đó
 * @returns       nhóm gốc mới
 */
export function updateFilterNode(group: FilterGroup, nodeId: number, change: (node: FilterNode) => FilterNode | null): FilterGroup {
  const children = group.children.flatMap((node): FilterNode[] => {
    if (node.id === nodeId) {
      const changedNode = change(node);
      return changedNode ? [changedNode] : [];
    }
    return isFilterGroup(node) ? [updateFilterNode(node, nodeId, change)] : [node];
  });
  return { ...group, children };
}

/**
 * Bỏ một mục khỏi cây lọc; nhóm con không còn mục nào thì bỏ luôn (nhóm gốc thì giữ, thành bộ lọc trống).
 * @param group   nhóm gốc
 * @param nodeId  mục cần bỏ
 * @returns       nhóm gốc mới
 */
export function removeFilterNode(group: FilterGroup, nodeId: number): FilterGroup {
  const children = group.children.flatMap((node): FilterNode[] => {
    if (node.id === nodeId) return [];
    if (!isFilterGroup(node)) return [node];
    const childGroup = removeFilterNode(node, nodeId);
    return childGroup.children.length ? [childGroup] : [];
  });
  return { ...group, children };
}

/**
 * Giá trị đang lọc bằng ô thống kê ở một cột: một điều kiện duy nhất ở tầng ngoài cùng của bộ lọc, "=" một giá trị hoặc "Trống", không phủ định
 * (soleFilter của bản mẫu; để tô viền ô thống kê đang chọn, chấm xanh ở nút Thống kê).
 * @param group     nhóm lọc gốc
 * @param fieldKey  cột
 * @returns         giá trị đang lọc · null = đang lọc "Trống" · undefined = không lọc kiểu này
 */
export function quickFilterValue(group: FilterGroup, fieldKey: string): string | null | undefined {
  const rules = group.children.filter((node): node is FilterRule => !isFilterGroup(node) && node.fieldKey === fieldKey && isFilterActive(node));
  const [rule] = rules;
  if (rules.length !== 1 || !rule || rule.negate) return undefined;
  return rule.operator === 'empty' ? null : rule.operator === 'equals' ? rule.value : undefined;
}

/**
 * Bấm một ô thống kê: lọc cột đó theo giá trị đã bấm ("=", hoặc "Trống" khi value là null), ở tầng ngoài cùng (thay điều kiện cùng cột ở tầng đó);
 * bấm lại đúng giá trị đó thì bỏ lọc. Nhóm con và điều kiện cột khác giữ nguyên.
 * @param group     nhóm lọc gốc
 * @param fieldKey  cột
 * @param value     giá trị vừa bấm; null = ô trống (vd Chưa có nhóm công việc)
 * @returns         nhóm lọc gốc mới
 */
export function toggleQuickFilter(group: FilterGroup, fieldKey: string, value: string | null): FilterGroup {
  if (quickFilterValue(group, fieldKey) !== value) return setQuickFilter(group, fieldKey, value);
  return { ...group, children: group.children.filter((node) => isFilterGroup(node) || node.fieldKey !== fieldKey) };
}

/**
 * Lọc một cột theo một giá trị ở tầng ngoài cùng (thay điều kiện cùng cột ở tầng đó), không bỏ khi đã đang lọc (setQuickFilter của bản mẫu,
 * vd bấm tên một người ở khung Công việc theo thành viên).
 * @param group     nhóm lọc gốc
 * @param fieldKey  cột
 * @param value     giá trị; null = "Trống"
 * @returns         nhóm lọc gốc mới
 */
export function setQuickFilter(group: FilterGroup, fieldKey: string, value: string | null): FilterGroup {
  const others = group.children.filter((node) => isFilterGroup(node) || node.fieldKey !== fieldKey);
  const rule = value === null ? createFilterRule(fieldKey, 'empty') : { ...createFilterRule(fieldKey), value };
  return { ...group, children: [...others, rule] };
}
