import { describe, expect, it } from 'vitest';
import { EMPTY_RICH_TEXT_DOC, RichTextDocSchema, isRichTextEmpty, plainTextToRichText, richTextToPlainText } from './rich-text';

const sampleDoc = {
  type: 'doc',
  content: [
    { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: 'Lưu ý' }] },
    { type: 'bulletList', content: [{ type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Mục một' }] }] }] },
    { type: 'paragraph', content: [{ type: 'text', text: 'đậm', marks: [{ type: 'bold' }, { type: 'underline' }] }] },
  ],
};

describe('RichTextDocSchema', () => {
  it('nhận văn bản có tiêu đề, danh sách, chữ đậm / gạch chân', () => {
    expect(RichTextDocSchema.safeParse(sampleDoc).success).toBe(true);
  });

  it('nhận văn bản trống mặc định', () => {
    expect(RichTextDocSchema.safeParse(EMPTY_RICH_TEXT_DOC).success).toBe(true);
  });

  it('từ chối gốc không phải "doc"', () => {
    expect(RichTextDocSchema.safeParse({ type: 'paragraph' }).success).toBe(false);
  });

  it('từ chối loại nút lạ (vd script) và định dạng lạ', () => {
    expect(RichTextDocSchema.safeParse({ type: 'doc', content: [{ type: 'script' }] }).success).toBe(false);
    const withUnknownMark = { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'a', marks: [{ type: 'link' }] }] }] };
    expect(RichTextDocSchema.safeParse(withUnknownMark).success).toBe(false);
  });
});

describe('richTextToPlainText', () => {
  it('nối các đoạn bằng xuống dòng, danh sách có dấu đầu dòng / số thứ tự', () => {
    const doc = {
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'Mở đầu' }] },
        { type: 'bulletList', content: [{ type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'một' }] }] }] },
        {
          type: 'orderedList',
          content: [
            { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'a' }] }] },
            { type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'b' }] }] },
          ],
        },
      ],
    } as const;
    expect(richTextToPlainText(doc as never)).toBe('Mở đầu\n- một\n1. a\n2. b');
  });

  it('văn bản trống cho chuỗi rỗng', () => {
    expect(richTextToPlainText(EMPTY_RICH_TEXT_DOC)).toBe('');
  });
});

describe('isRichTextEmpty', () => {
  it('trống khi không có chữ hoặc chỉ có khoảng trắng', () => {
    expect(isRichTextEmpty(EMPTY_RICH_TEXT_DOC)).toBe(true);
    expect(isRichTextEmpty(plainTextToRichText('   '))).toBe(true);
    expect(isRichTextEmpty(plainTextToRichText('có chữ'))).toBe(false);
  });
});

describe('plainTextToRichText', () => {
  it('mỗi dòng thành một đoạn; chuỗi rỗng cho văn bản trống', () => {
    expect(plainTextToRichText('a\nb')).toEqual({
      type: 'doc',
      content: [
        { type: 'paragraph', content: [{ type: 'text', text: 'a' }] },
        { type: 'paragraph', content: [{ type: 'text', text: 'b' }] },
      ],
    });
    expect(plainTextToRichText('')).toEqual(EMPTY_RICH_TEXT_DOC);
  });
});
