import { describe, expect, it } from 'vitest';
import { parseTaskListGroup, taskListFields, visibleTaskStatuses } from './tasks';

describe('danh sách việc', () => {
  it('tham số nhóm của danh sách: bỏ trống được, sai thì null', () => {
    expect(parseTaskListGroup(undefined)).toBeUndefined();
    expect(parseTaskListGroup('')).toBeUndefined();
    expect(parseTaskListGroup('late')).toBe('late');
    expect(parseTaskListGroup('khongco')).toBeNull();
  });

  it('Chờ duyệt chỉ có ở thống kê, bộ lọc khi có quyền Duyệt và giao việc hoặc Xem mọi việc', () => {
    expect(visibleTaskStatuses(true)[0]).toBe('proposed');
    expect(visibleTaskStatuses(false)).not.toContain('proposed');
    const statusOptions = (showsProposed: boolean) => taskListFields({ mine: false, showsProposed, workGroups: [] }).find((field) => field.key === 'status')?.options;
    expect(statusOptions(false)?.map((option) => option.value)).toEqual(visibleTaskStatuses(false));
  });

  it('cột Nhóm chỉ có ở Việc của tôi; Thực hiện, Người liên quan chỉ lọc', () => {
    const keys = (mine: boolean) => taskListFields({ mine, showsProposed: true, workGroups: [] }).map((field) => field.key);
    expect(keys(false)).not.toContain('team');
    expect(keys(true)).toContain('team');
    const fields = taskListFields({ mine: false, showsProposed: true, workGroups: [] });
    expect(fields.filter((field) => field.sortable === false).map((field) => field.key)).toEqual(['doer', 'person']);
  });
});
