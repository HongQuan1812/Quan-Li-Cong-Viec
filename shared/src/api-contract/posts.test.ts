import { describe, expect, it } from 'vitest';
import { POST_FILES_MAX, POST_MESSAGES, nextPostReaction, postFormErrors, postListFields } from './posts';

describe('tin tức', () => {
  it('bấm cảm xúc khác là đổi, bấm lại cảm xúc đang chọn là bỏ', () => {
    expect(nextPostReaction(null, 'like')).toBe('like');
    expect(nextPostReaction('like', 'love')).toBe('love');
    expect(nextPostReaction('haha', 'wow')).toBe('wow');
    expect(nextPostReaction('angry', 'angry')).toBeNull();
  });

  it('Tin của tôi có thêm cột lọc Nhóm, thẻ Tin tức thì không', () => {
    expect(postListFields(null).map((field) => field.key)).toEqual(['team', 'by', 'at', 'attach', 'reaction']);
    expect(postListFields('t1').map((field) => field.key)).toEqual(['by', 'at', 'attach', 'reaction']);
  });

  it('hộp Đăng tin: cần nội dung hoặc tệp, tệp đúng định dạng, không quá số tệp', () => {
    expect(postFormErrors('  ', { kept: 0, added: [] })).toEqual({ text: POST_MESSAGES.required });
    expect(postFormErrors('', { kept: 1, added: [] })).toEqual({});
    expect(postFormErrors('', { kept: 0, added: [{ name: 'anh.jpg', size: 1000 }] })).toEqual({});
    expect(postFormErrors('Tin', { kept: 0, added: [{ name: 'chay.exe', size: 1000 }] }).files).toBeTruthy();
    expect(postFormErrors('Tin', { kept: POST_FILES_MAX, added: [{ name: 'anh.jpg', size: 1000 }] })).toEqual({ files: POST_MESSAGES.tooManyFiles });
  });
});
