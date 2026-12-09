import { describe, expect, it } from 'vitest';
import { nextPostReaction, postListFields } from './posts';

describe('tin tức', () => {
  it('bấm cảm xúc khác là đổi, bấm lại cảm xúc đang chọn là bỏ', () => {
    expect(nextPostReaction(null, 'like')).toBe('like');
    expect(nextPostReaction('like', 'love')).toBe('love');
    expect(nextPostReaction('haha', 'haha')).toBeNull();
  });

  it('Tin của tôi có thêm cột lọc Nhóm, thẻ Tin tức thì không', () => {
    expect(postListFields(null).map((field) => field.key)).toEqual(['team', 'by', 'at', 'attach', 'reaction']);
    expect(postListFields('t1').map((field) => field.key)).toEqual(['by', 'at', 'attach', 'reaction']);
  });
});
