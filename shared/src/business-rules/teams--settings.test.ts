import { describe, expect, it } from 'vitest';
import { TeamInfoFieldRequestSchema } from '../api-contract/team-settings';
import { INFO_FIELD_RULE_MESSAGES, ROLE_RULE_MESSAGES, cleanInfoFieldOptions, isRoleNameTaken, roleEditLeavesNoManager, roleRemoveBlock, type RoleWithCount } from './teams--settings';

describe('thẻ Thiết lập', () => {
  const roles: RoleWithCount[] = [
    { id: 'a', name: 'Trưởng nhóm', permissions: ['manage'], memberCount: 1 },
    { id: 'b', name: 'Phó nhóm', permissions: ['manage'], memberCount: 0 },
    { id: 'c', name: 'Thành viên', permissions: ['invite'], memberCount: 3 },
  ];

  it('tên vai trò không trùng, không phân biệt hoa thường', () => {
    expect(isRoleNameTaken(roles, ' thành VIÊN ')).toBe(true);
    expect(isRoleNameTaken(roles, 'Thành viên', 'c')).toBe(false);
    expect(isRoleNameTaken(roles, 'Cố vấn')).toBe(false);
  });

  it('bỏ Quản lí nhóm: chặn khi không vai trò quản lí nào khác có người', () => {
    expect(roleEditLeavesNoManager(roles, 'a', ['invite'])).toBe(true);
    expect(roleEditLeavesNoManager(roles, 'a', ['manage'])).toBe(false);
    expect(roleEditLeavesNoManager(roles, 'b', [])).toBe(false);
    expect(roleEditLeavesNoManager(roles, 'c', [])).toBe(false);
    expect(roleEditLeavesNoManager([...roles.slice(0, 2), { ...roles[2]!, permissions: ['manage'] }], 'a', [])).toBe(false);
  });

  it('xóa vai trò: còn người, vai trò cuối cùng', () => {
    expect(roleRemoveBlock({ memberCount: 3 }, 3)).toBe(ROLE_RULE_MESSAGES.hasMembers(3));
    expect(roleRemoveBlock({ memberCount: 0 }, 1)).toBe(ROLE_RULE_MESSAGES.lastRole);
    expect(roleRemoveBlock({ memberCount: 0 }, 2)).toBeNull();
  });

  it('trường: dọn lựa chọn, chỉ giữ cài đặt hợp với kiểu, kiểm câu chọn', () => {
    expect(cleanInfoFieldOptions([' S ', '', 'M', 'S'])).toEqual(['S', 'M']);
    const base = { label: 'Cỡ áo', required: true, help: '', placeholder: 'VD', options: ['S', 'M'] };
    expect(TeamInfoFieldRequestSchema.parse({ ...base, kind: 'choice' })).toMatchObject({ placeholder: '', options: ['S', 'M'] });
    expect(TeamInfoFieldRequestSchema.parse({ ...base, kind: 'text' })).toMatchObject({ placeholder: 'VD', options: [] });
    expect(TeamInfoFieldRequestSchema.parse({ ...base, kind: 'date' })).toMatchObject({ placeholder: '', options: [] });
    const issue = (fieldInput: object) => TeamInfoFieldRequestSchema.safeParse({ ...base, ...fieldInput }).error?.issues[0]?.message;
    expect(issue({ kind: 'multi', options: ['A'] })).toBe(INFO_FIELD_RULE_MESSAGES.optionsMin);
    expect(issue({ kind: 'multi', options: ['A, B', 'C'] })).toBe(INFO_FIELD_RULE_MESSAGES.optionComma);
    expect(issue({ kind: 'file', accept: [] })).toBe(INFO_FIELD_RULE_MESSAGES.acceptMin);
    expect(issue({ kind: 'file', maxMB: 51 })).toBe(INFO_FIELD_RULE_MESSAGES.maxMbRange);
    expect(TeamInfoFieldRequestSchema.parse({ ...base, kind: 'file', accept: ['word', 'pdf', 'pdf'] })).toMatchObject({ placeholder: '', options: [], accept: ['pdf', 'word'], maxMB: 10 });
    expect(TeamInfoFieldRequestSchema.parse({ ...base, kind: 'text', accept: ['word'], maxMB: 3 })).toMatchObject({ accept: [], maxMB: 10 });
  });
});
