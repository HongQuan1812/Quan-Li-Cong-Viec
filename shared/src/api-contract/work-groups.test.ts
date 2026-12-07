import { describe, expect, it } from 'vitest';
import { ALL_TEAM_PERMISSIONS } from '../business-rules/teams--permissions';
import { canEditWorkGroups } from '../business-rules/tasks--access';
import { EMPTY_RICH_TEXT_DOC } from '../aux-schema/rich-text';
import { taskEditErrors, taskListFilters, type EditTaskRequest } from './tasks';
import { WORK_GROUP_MESSAGES, WORK_GROUP_NAME_MAX, normalizeWorkGroupName, workGroupNameError, workGroupNameKey } from './work-groups';

const EXISTING = [
  { id: 'wg1', name: 'Khảo thí' },
  { id: 'wg2', name: 'Tốt nghiệp' },
];

describe('tên nhóm công việc', () => {
  it('gộp khoảng trắng, so trùng không phân biệt hoa thường', () => {
    expect(normalizeWorkGroupName('  Khảo   thí ')).toBe('Khảo thí');
    expect(workGroupNameKey(' KHẢO  thí')).toBe('khảo thí');
  });

  it('bắt buộc, tối đa 60 kí tự, không trùng nhóm khác', () => {
    expect(workGroupNameError('   ', EXISTING, null)).toBe(WORK_GROUP_MESSAGES.nameRequired);
    expect(workGroupNameError('a'.repeat(WORK_GROUP_NAME_MAX + 1), EXISTING, null)).toBe(WORK_GROUP_MESSAGES.nameTooLong);
    expect(workGroupNameError('khảo THÍ', EXISTING, null)).toBe(WORK_GROUP_MESSAGES.nameTaken);
    expect(workGroupNameError('Tuyển sinh', EXISTING, null)).toBeUndefined();
  });

  it('đổi tên: trùng chính nó thì được (đổi hoa thường)', () => {
    expect(workGroupNameError('KHẢO THÍ', EXISTING, 'wg1')).toBeUndefined();
    expect(workGroupNameError('Tốt nghiệp', EXISTING, 'wg1')).toBe(WORK_GROUP_MESSAGES.nameTaken);
  });

  it('form việc: tên nhóm công việc tạo mới phải có, không quá dài', () => {
    const edit = (workGroup: EditTaskRequest['workGroup']): EditTaskRequest => ({
      title: 'Việc',
      content: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Nội dung' }] }] },
      workGroup,
      timeKind: 'due',
      due: '2026-12-20T17:00',
      start: '',
      end: '',
      allDay: false,
      repeat: null,
      people: null,
    });
    expect(taskEditErrors(edit({ name: '  ' })).workGroup).toBe(WORK_GROUP_MESSAGES.nameRequired);
    expect(taskEditErrors(edit({ name: 'x'.repeat(61) })).workGroup).toBe(WORK_GROUP_MESSAGES.nameTooLong);
    expect(taskEditErrors(edit({ name: 'Tuyển sinh' })).workGroup).toBeUndefined();
    expect(taskEditErrors(edit({ id: 'wg1' })).workGroup).toBeUndefined();
    expect(taskEditErrors({ ...edit(null), content: EMPTY_RICH_TEXT_DOC }).workGroup).toBeUndefined();
  });
});

describe('lọc danh sách việc theo nhóm công việc', () => {
  it('không lọc · một nhóm công việc · Chưa có nhóm công việc, kèm nhóm của danh sách', () => {
    expect(taskListFilters(undefined).children).toEqual([]);
    expect(taskListFilters('wg1', 'late').children).toEqual([
      { fieldKey: 'workGroup', operator: 'equals', value: 'wg1', from: '', to: '' },
      { fieldKey: 'group', operator: 'equals', value: 'late', from: '', to: '' },
    ]);
    expect(taskListFilters(null).children).toEqual([{ fieldKey: 'workGroup', operator: 'empty', value: '', from: '', to: '' }]);
  });
});

describe('quyền nhóm công việc', () => {
  it('quyền Thêm việc; nhóm cá nhân luôn được', () => {
    expect(canEditWorkGroups({ isOwner: false, personal: false, permissions: ['create'] })).toBe(true);
    expect(canEditWorkGroups({ isOwner: false, personal: false, permissions: ['approve'] })).toBe(false);
    expect(canEditWorkGroups({ isOwner: true, personal: true, permissions: [...ALL_TEAM_PERMISSIONS] })).toBe(true);
  });
});
