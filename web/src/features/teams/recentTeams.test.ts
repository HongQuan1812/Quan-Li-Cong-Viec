import { describe, expect, it } from 'vitest';
import { RECENT_TEAMS_LIMIT, pushRecentTeam } from './recentTeams';

const team = (id: string, name = `Nhóm ${id}`) => ({ id, name, tag: id.toUpperCase() });

describe('nhóm tìm kiếm gần đây', () => {
  it('nhóm vừa bấm lên đầu; đã có thì chuyển lên đầu, cập nhật tên', () => {
    expect(pushRecentTeam([team('a'), team('b')], team('c')).map((recent) => recent.id)).toEqual(['c', 'a', 'b']);
    expect(pushRecentTeam([team('a'), team('b')], team('b', 'Tên mới'))).toEqual([team('b', 'Tên mới'), team('a')]);
  });

  it(`giữ tối đa ${RECENT_TEAMS_LIMIT} nhóm`, () => {
    const full = ['a', 'b', 'c', 'd', 'e'].map((id) => team(id));
    expect(pushRecentTeam(full, team('f')).map((recent) => recent.id)).toEqual(['f', 'a', 'b', 'c', 'd']);
  });
});
