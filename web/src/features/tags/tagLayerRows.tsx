/* Các dòng tag ở khung Thông tin của trang việc, trang nguồn, trang tổ hợp (docs 04, mục Tag công việc · docs 06, mục Tag nguồn):
   cùng tên như các ô tag ở form ("Tag nhóm <tên>", "Tag cá nhân"), chỉ hiện nhãn (chưa có: "—"); đổi ở form Sửa. */
import type { ReactNode } from 'react';
import { tagLayerLabel } from '@qlcv/shared';
import { TagChips } from '../../components/TagChips';
import { EMPTY_TEXT } from '../../lib/format';
import { tagLayerKey, type TagLayer } from './tagLayers';

/**
 * Các dòng tag.
 * @param layers  các ô tag (như ở form Sửa)
 * @returns       dòng [tên, nhãn tag] cho InfoSection
 */
export function tagLayerRows(layers: readonly TagLayer[]): [string, ReactNode][] {
  return layers.map((layer) => [tagLayerLabel(layer.team?.name ?? null), layer.current.length ? <TagChips key={tagLayerKey(layer)} tags={layer.current} /> : EMPTY_TEXT]);
}
