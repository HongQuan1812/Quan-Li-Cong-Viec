/* Test hàm thuần của Sao lưu: biến libpq cho pg_dump, đường dẫn mở trên Google Drive. */
import { describe, expect, test } from 'vitest';
import { pgEnvOf } from './backup-archive';
import { driveFileUrlOf, driveFolderUrlOf } from './google-drive-backup.service';

describe('pgEnvOf', () => {
  test('đọc chuỗi kết nối thành biến libpq, bỏ ?schema của Prisma, giải mã mật khẩu', () => {
    expect(pgEnvOf('postgresql://qlcv:p%40ss@postgres:5432/quan_li_cong_viec?schema=public')).toEqual({
      PGHOST: 'postgres',
      PGPORT: '5432',
      PGUSER: 'qlcv',
      PGPASSWORD: 'p@ss',
      PGDATABASE: 'quan_li_cong_viec',
    });
  });
});

describe('đường dẫn Google Drive', () => {
  test('tệp, thư mục; My Drive có đường dẫn riêng', () => {
    expect(driveFileUrlOf('tep 1')).toBe('https://drive.google.com/file/d/tep%201/view');
    expect(driveFolderUrlOf('thu-muc')).toBe('https://drive.google.com/drive/folders/thu-muc');
    expect(driveFolderUrlOf('root')).toBe('https://drive.google.com/drive/my-drive');
  });
});
