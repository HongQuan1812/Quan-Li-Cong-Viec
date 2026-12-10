import { describe, expect, test } from 'vitest';
import { connectPage, jsonForHtml } from './google-connect-page';

describe('trang kết quả kết nối Google', () => {
  test('JSON đặt trong thẻ <script> không thoát được ra ngoài: <, >, & viết thành \\u…, đọc lại vẫn đúng', () => {
    const tricky = { email: '</script><script>alert(1)</script>&' };
    const written = jsonForHtml(tricky);
    expect(written).not.toMatch(/[<>&]/);
    expect(JSON.parse(written)).toEqual(tricky);
  });

  test('trang không chứa thẻ </script> nào ngoài hai thẻ của chính nó', () => {
    const page = connectPage({ type: 'qlcv-thu', email: '</script><b>x</b>' } as { type: string }, 'Đã kết nối', 'Thử', 'https://localhost:5174');
    expect(page.html.match(/<\/script>/g)).toHaveLength(2);
  });
});
