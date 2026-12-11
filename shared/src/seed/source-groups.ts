/* Dữ liệu mẫu: tổ hợp nguồn (theo seed-groups.js của bản mẫu, cùng mã tổ hợp, mã tệp), đều của Phòng Đào tạo.
   g4 có tệp riêng tf1 đã mất trên máy chủ (Mất tệp), tệp riêng dg5 trên Google Drive mẫu của u1.
   Việc thuộc tổ hợp: group của SeedTask (việc 4, 8 thuộc g1; việc 10 thuộc g4). */

import type { SeedDriveFileRef } from './sources';

export interface SeedSourceGroup {
  id: string;
  teamId: string;
  title: string;
  /** mô tả, chữ thường (mỗi dòng một đoạn); không có: '' */
  description: string;
  /** tag nguồn theo nhóm: key trong sourceTags của nhóm đó */
  tags?: Record<string, string[]>;
  /** các nguồn, theo thứ tự (đưa vào lúc tạo tổ hợp) */
  sources: string[];
  /** tệp riêng; missing: tệp đã mất trên máy chủ (không có tệp để đo, ghi cỡ); drive: tệp trên Google Drive mẫu */
  files?: { id: string; name: string; size?: number; missing?: true; drive?: SeedDriveFileRef }[];
  createdBy: string;
  createdAt: string;
}

export const SEED_SOURCE_GROUPS: SeedSourceGroup[] = [
  {
    id: 'g1',
    teamId: 't1',
    tags: { t1: ['stag1'] },
    createdBy: 'u2',
    createdAt: '2026-11-23T11:15',
    title: 'Giao ban phòng tuần 48',
    description: 'Kết luận và bảng phân công của buổi giao ban sáng 23/11/2026.',
    sources: ['s1', 's11'],
  },
  {
    id: 'g2',
    teamId: 't1',
    createdBy: 'u2',
    createdAt: '2026-11-11T08:30',
    title: 'Kế hoạch năm học 2026–2027',
    description: 'Công văn của Ban giám hiệu và buổi họp với các khoa về thời khóa biểu.',
    sources: ['s6', 's7'],
  },
  {
    id: 'g3',
    teamId: 't1',
    createdBy: 'u3',
    createdAt: '2026-11-30T09:00',
    title: 'Giao ban phòng tháng 11',
    description: '',
    sources: ['s5', 's1', 's11'],
  },
  {
    id: 'g4',
    teamId: 't1',
    tags: { t1: ['stag2'] },
    createdBy: 'u2',
    createdAt: '2026-11-30T15:40',
    title: 'Kiểm tra điểm học kỳ I',
    description: 'Trưởng phòng nhắn qua Zalo, yêu cầu kiểm tra dữ liệu điểm trước khi công bố cho sinh viên.',
    sources: [],
    files: [
      { id: 'tf1', name: 'tin-nhan-yeu-cau-kiem-tra-diem.png', size: 186000, missing: true },
      { id: 'dg5', name: 'Ảnh tin nhắn Trưởng phòng.jpg', drive: { userId: 'u1', email: 'leminhanh@gmail.com', fileId: 'gd5', modifiedAt: '2026-11-29T20:11' } },
    ],
  },
];
