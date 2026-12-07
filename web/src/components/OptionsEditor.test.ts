import { describe, expect, it } from 'vitest';
import { pasteOptions } from './OptionsEditor';

describe('khối soạn các lựa chọn', () => {
  it('dán nhiều dòng: mỗi dòng một lựa chọn, ghép chữ quanh con trỏ, bỏ dòng trống', () => {
    expect(pasteOptions(['A', 'xy'], 1, 1, 1, 'B\n\n C \nD')).toEqual({ options: ['A', 'xB', 'C', 'Dy'], lastIndex: 3 });
  });

  it('dán một dòng: để ô tự dán như thường', () => {
    expect(pasteOptions(['A'], 0, 0, 0, 'B')).toBeNull();
  });
});
