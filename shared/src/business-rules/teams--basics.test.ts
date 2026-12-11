import { describe, expect, it } from 'vitest';
import { TeamRequestSchema } from '../api-contract/teams';
import { TEAM_FIELD_MESSAGES, TEAM_TAG_PATTERN, joinModeText, publicTeamSearchKey, suggestTeamTag, teamMatchesSearch, teamNameTagKey } from './teams--basics';

describe('nhóm', () => {
  it('mã nhóm: 3–10 chữ cái (có dấu) hoặc số', () => {
    expect(['2611', 'CLB', 'HồChíMinh', 'VN2'].every((tag) => TEAM_TAG_PATTERN.test(tag))).toBe(true);
    expect(['AB', 'Hồ Chí Minh', 'a-b-c', '12345678901'].some((tag) => TEAM_TAG_PATTERN.test(tag))).toBe(false);
    expect(TEAM_TAG_PATTERN.test(suggestTeamTag())).toBe(true);
  });

  it('tên + mã trùng không phân biệt hoa thường', () => {
    expect(teamNameTagKey(' Phòng Đào tạo ', 'clb')).toBe(teamNameTagKey('phòng đào TẠO', 'CLB'));
  });

  it('form nhóm: câu báo theo ô', () => {
    const result = TeamRequestSchema.safeParse({ name: ' ', tag: 'a b', visibility: 'public', approveIn: false, approveOut: false });
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((issue) => issue.message)).toEqual([TEAM_FIELD_MESSAGES.nameRequired, TEAM_FIELD_MESSAGES.tagPattern]);
  });

  it('tìm nhóm: tên, tên#mã, #mã (mã khớp phần đầu), không phân biệt dấu', () => {
    const team = { name: 'CLB Pháp luật cộng đồng', tag: 'CLB' };
    expect(teamMatchesSearch(team, 'phap luat')).toBe(true);
    expect(teamMatchesSearch(team, 'pháp#cl')).toBe(true);
    expect(teamMatchesSearch(team, '#clb')).toBe(true);
    expect(teamMatchesSearch(team, '#lb')).toBe(false);
    expect(teamMatchesSearch({ name: 'Phòng Đào tạo', tag: '2611' }, 'Phòng đào tạo #2611')).toBe(true);
    expect(teamMatchesSearch({ name: 'Phòng Đào tạo', tag: 'VN2' }, 'Phòng đào tạo #2611')).toBe(false);
  });

  it('tìm nhóm công khai: phải đủ tên và mã, không phân biệt hoa thường, dấu', () => {
    expect(publicTeamSearchKey('  Phòng Đào Tạo #2611 ')).toEqual({ name: 'phong dao tao', tag: '2611' });
    expect(publicTeamSearchKey('phong dao tao')).toBeNull();
    expect(publicTeamSearchKey('#2611')).toBeNull();
    expect(publicTeamSearchKey('Phòng Đào tạo #')).toBeNull();
  });

  it('cách vào, ra bằng chữ', () => {
    expect(joinModeText({ approveIn: false, approveOut: false })).toBe('Không');
    expect(joinModeText({ approveIn: true, approveOut: true })).toBe('Lúc vào, lúc ra');
    expect(joinModeText({ approveIn: false, approveOut: true })).toBe('Lúc ra');
  });
});
