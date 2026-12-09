/* Dòng phụ ghi nhóm của nguồn / tổ hợp ở ô chọn khi chọn từ Nguồn của tôi (việc cá nhân, tổ hợp cá nhân; pickTeamNote của bản mẫu). */
import type { SourceSummary } from '@qlcv/shared';

/**
 * Phần nhóm của dòng phụ: " · Nhóm A", nhóm cá nhân ghi tên của nó; không chọn từ Nguồn của tôi thì không có.
 * @param team      nhóm sở hữu nguồn / tổ hợp; không biết: undefined
 * @param fromMine  đang chọn từ Nguồn của tôi (nhóm của việc / tổ hợp là Cá nhân)
 * @returns         chữ, vd ' · Nhóm Phòng Đào tạo'; không có: ''
 */
export const pickTeamNote = (team: SourceSummary['team'] | undefined, fromMine: boolean) =>
  fromMine && team ? ` · ${team.personal ? team.name : `Nhóm ${team.name}`}` : '';
