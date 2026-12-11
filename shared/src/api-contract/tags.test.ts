/* Test tag (docs 04, mục Tag công việc): tên (chuẩn hóa, trùng, quá dài), các tag của ô Tag (tên mới, số tag), tìm tag theo chữ gõ, quyền sửa tag công việc. */
import { describe, expect, it } from 'vitest';
import { ALL_TEAM_PERMISSIONS } from '../business-rules/teams--permissions';
import { canEditTaskTags } from '../business-rules/tasks--access';
import { EMPTY_RICH_TEXT_DOC } from '../aux-schema/rich-text';
import { taskEditErrors, type EditTaskRequest } from './tasks';
import { TAG_MESSAGES, TAG_NAME_MAX, TAGS_PER_ITEM_MAX, matchingTags, normalizeTagName, tagInputsError, tagNameError, tagNameKey, type TagInput } from './tags';

const EXISTING = [
  { id: 'tag1', name: 'Khảo thí' },
  { id: 'tag2', name: 'Tốt nghiệp' },
];

describe('tên tag', () => {
  it('gộp khoảng trắng, so trùng không phân biệt hoa thường', () => {
    expect(normalizeTagName('  Khảo   thí ')).toBe('Khảo thí');
    expect(tagNameKey(' KHẢO  thí')).toBe('khảo thí');
  });

  it('bắt buộc, tối đa 60 kí tự, không trùng tag khác', () => {
    expect(tagNameError('   ', EXISTING, null)).toBe(TAG_MESSAGES.nameRequired);
    expect(tagNameError('a'.repeat(TAG_NAME_MAX + 1), EXISTING, null)).toBe(TAG_MESSAGES.nameTooLong);
    expect(tagNameError('khảo THÍ', EXISTING, null)).toBe(TAG_MESSAGES.nameTaken);
    expect(tagNameError('Tuyển sinh', EXISTING, null)).toBeUndefined();
  });

  it('đổi tên: trùng chính nó thì được (đổi hoa thường)', () => {
    expect(tagNameError('KHẢO THÍ', EXISTING, 'tag1')).toBeUndefined();
    expect(tagNameError('Tốt nghiệp', EXISTING, 'tag1')).toBe(TAG_MESSAGES.nameTaken);
  });
});

describe('ô Tag', () => {
  it('tên tag tạo mới phải có, không quá dài; tối đa 10 tag', () => {
    expect(tagInputsError([{ id: 'tag1' }, { name: 'Tuyển sinh' }])).toBeUndefined();
    expect(tagInputsError([{ name: '  ' }])).toBe(TAG_MESSAGES.nameRequired);
    expect(tagInputsError([{ name: 'x'.repeat(TAG_NAME_MAX + 1) }])).toBe(TAG_MESSAGES.nameTooLong);
    const many: TagInput[] = Array.from({ length: TAGS_PER_ITEM_MAX + 1 }, (_, index) => ({ id: `tag${index}` }));
    expect(tagInputsError(many)).toBe(TAG_MESSAGES.tooMany);
  });

  it('form việc báo lỗi ở ô Tag', () => {
    const edit = (tags: EditTaskRequest['tags']): EditTaskRequest => ({
      title: 'Việc',
      content: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Nội dung' }] }] },
      tags,
      timeKind: 'due',
      due: '2026-12-20T17:00',
      start: '',
      end: '',
      allDay: false,
      repeat: null,
      people: null,
      sourceIds: null,
      groupId: null,
      file: null,
    });
    expect(taskEditErrors(edit([{ name: '  ' }])).tags).toBe(TAG_MESSAGES.nameRequired);
    expect(taskEditErrors(edit([{ id: 'tag1' }, { name: 'Tuyển sinh' }])).tags).toBeUndefined();
    expect(taskEditErrors({ ...edit([]), content: EMPTY_RICH_TEXT_DOC }).tags).toBeUndefined();
  });

  it('tìm tag theo chữ gõ, không phân biệt hoa thường, dấu; bỏ tag đã chọn', () => {
    expect(matchingTags(EXISTING, 'khao', new Set()).map((tag) => tag.id)).toEqual(['tag1']);
    expect(matchingTags(EXISTING, '', new Set(['tag1'])).map((tag) => tag.id)).toEqual(['tag2']);
  });
});

describe('quyền tag công việc', () => {
  it('quyền Thêm việc; nhóm cá nhân luôn được', () => {
    expect(canEditTaskTags({ isOwner: false, personal: false, permissions: ['create'] })).toBe(true);
    expect(canEditTaskTags({ isOwner: false, personal: false, permissions: ['approve'] })).toBe(false);
    expect(canEditTaskTags({ isOwner: true, personal: true, permissions: [...ALL_TEAM_PERMISSIONS] })).toBe(true);
  });
});
