/* Mục Tag ở khung bên phải của trang nguồn, trang tổ hợp (docs 06, mục Tag nguồn): mỗi nhóm mình vào được Kho nguồn có mục một dòng
   (tên nhóm; nhóm sở hữu trước, rồi nhóm được chia sẻ theo tên), rồi dòng Của tôi. Dòng của nhóm mình có Thêm, sửa nguồn là ô Tag sửa ngay
   (ItemTagsField: bấm ra ngoài ô thì chờ 10 giây rồi gửi); không thì chỉ hiện nhãn (chưa có: "—"). */
import type { ReactNode } from 'react';
import type { ItemTeamTags, Tag } from '@qlcv/shared';
import { useSetItemTags, useTags, type SourceTagItem } from '../../api/tags';
import { InfoSection } from '../../components/InfoPanel';
import { TagChips } from '../../components/TagChips';
import { EMPTY_TEXT } from '../../lib/format';
import { ItemTagsField } from './ItemTagsField';

/** Nguồn / tổ hợp đang xem: đủ để hiện, sửa tag. */
interface TaggedItem {
  id: string;
  teamTags: ItemTeamTags[];
  myTags: Tag[];
}

interface SourceItemTagsSectionProps {
  /** nguồn hay tổ hợp */
  kind: SourceTagItem;
  item: TaggedItem;
  /** khóa localStorage nhớ thu gọn mục */
  storageKey: string;
}

/**
 * Mục Tag.
 * @param props  xem SourceItemTagsSectionProps
 * @returns      mục thu gọn được
 */
export function SourceItemTagsSection({ kind, item, storageKey }: SourceItemTagsSectionProps) {
  const rows: [string, ReactNode][] = [
    ...item.teamTags.map(
      (entry): [string, ReactNode] => [
        entry.team.name,
        entry.canEdit ? (
          <ItemLayerTags key={entry.team.id} kind={kind} itemId={item.id} teamId={entry.team.id} current={entry.tags} />
        ) : entry.tags.length ? (
          <TagChips key={entry.team.id} tags={entry.tags} />
        ) : (
          EMPTY_TEXT
        ),
      ],
    ),
    ['Của tôi', <ItemLayerTags key="mine" kind={kind} itemId={item.id} teamId={null} current={item.myTags} />],
  ];
  return <InfoSection title="Tag" storageKey={storageKey} rows={rows} />;
}

interface ItemLayerTagsProps {
  kind: SourceTagItem;
  itemId: string;
  /** nhóm giữ danh sách tag; null: tag của tôi */
  teamId: string | null;
  current: readonly Tag[];
}

/**
 * Ô Tag sửa ngay của một nhóm / của tôi.
 * @param props  xem ItemLayerTagsProps
 * @returns      ô Tag
 */
function ItemLayerTags({ kind, itemId, teamId, current }: ItemLayerTagsProps) {
  const list = useTags('source', teamId === null ? 'mine' : { teamId }).data;
  const setItemTags = useSetItemTags(kind);
  const mine = teamId === null;
  return (
    <ItemTagsField
      undoKey={`tag:${kind}:${itemId}:${teamId ?? 'mine'}`}
      current={current}
      choices={list?.tags ?? []}
      canCreate={mine || !!list?.canEdit}
      label={mine ? 'Tag của tôi (chỉ mình bạn thấy)' : 'Tag của nhóm'}
      placeholder={mine ? 'Thêm tag của bạn…' : 'Thêm tag…'}
      hint={mine ? 'Chỉ mình bạn thấy' : 'Mọi người xem Kho nguồn của nhóm thấy'}
      pendingMessage={`Lưu tag cho ${kind === 'source' ? 'nguồn' : 'tổ hợp'} này`}
      save={(tags) => setItemTags.mutateAsync({ itemId, teamId, tags })}
    />
  );
}
