/* Thẻ tổ hợp ở lưới Tổ hợp nguồn (groupCard của bản mẫu, docs 06): biểu tượng, tên, trạng thái trích việc; mô tả (chữ thường); tối đa 3 nguồn
   (biểu tượng loại, tên), còn lại "và N nguồn khác"; dòng nhóm (như dòng nguồn, mỗi thông tin một dòng), dưới là dòng Tag (Kho nguồn: tag của nhóm; Nguồn của tôi: tag cá nhân); chân thẻ "N nguồn · K tệp riêng · người tạo", ngày tạo;
   nhãn Mất tệp / Tệp đã sửa; góc dưới phải: nút xóa (người sửa được; khóa khi còn việc thuộc tổ hợp), đang chờ xóa thì thẻ mờ đi, ghi "Đang chờ xóa".
   Bấm thẻ mở trang tổ hợp. */
import { Link } from 'react-router';
import { SOURCE_GROUP_MESSAGES, formatDateTime, listTagsOf, richTextToPlainText, sourceOwnerLines, type SourceGroupSummary } from '@qlcv/shared';
import { sourceGroupPagePath } from '../../app/paths';
import { PendingDeleteLabel, RowDeleteButton } from '../../components/DeleteButton';
import { Highlight } from '../../components/table/Highlight';
import { SourceExtractPill } from '../sources/SourceExtractPill';
import { SourceTypeIcon } from '../sources/SourceTypeIcon';
import { TagLine } from '../tags/TagLine';
import { useItemDeleting } from '../sources/useItemDelete';
import type { BackTarget } from '../tasks/taskBack';
import { FolderIcon } from './FolderIcon';
import { GroupFileNotes } from './GroupFileNotes';
import styles from './SourceGroupCard.module.css';

/** Số nguồn hiện trên thẻ (GROUP_CARD_SRCS của bản mẫu). */
const CARD_SOURCES = 3;

interface SourceGroupCardProps {
  group: SourceGroupSummary;
  /** chữ đang tìm, để tô sáng */
  query: string;
  /** Kho nguồn đang xem; Nguồn của tôi: null (dòng nhóm) */
  viewTeamId: string | null;
  /** trang này, cho nút ‹ Quay lại của trang tổ hợp */
  backTo: BackTarget;
  /** xóa tổ hợp (người sửa được mới thấy nút) */
  onDelete: () => void;
}

/**
 * Một thẻ tổ hợp.
 * @param props  xem SourceGroupCardProps
 * @returns      liên kết sang trang tổ hợp
 */
export function SourceGroupCard({ group, query, viewTeamId, backTo, onDelete }: SourceGroupCardProps) {
  const deleting = useItemDeleting('group', group.id);
  const shown = group.sources.slice(0, CARD_SOURCES);
  const ownerLines = sourceOwnerLines(group, viewTeamId);
  const tags = listTagsOf(group, viewTeamId);
  const description = richTextToPlainText(group.description);
  return (
    <div className={`${styles.cardWrap} ${deleting ? styles.pending : ''}`}>
      <Link to={sourceGroupPagePath(group.id)} state={{ backTo }} className={styles.card}>
        <div className={styles.head}>
          <span className={styles.icon}>
            <FolderIcon />
          </span>
          <strong className={styles.title}>
            <Highlight text={group.title} query={query} />
          </strong>
          <SourceExtractPill status={group.extract} />
        </div>
        <span className={styles.description}>{description && <Highlight text={description} query={query} />}</span>
        <ul className={styles.sources} aria-label={`${group.sources.length} nguồn`}>
          {shown.map((source) => (
            <li key={source.id}>
              <span className={styles.sourceIcon}>
                <SourceTypeIcon type={source.type} size={16} />
              </span>
              <span>
                <Highlight text={source.title} query={query} />
              </span>
            </li>
          ))}
          {group.sources.length > shown.length && <li className={styles.more}>và {group.sources.length - shown.length} nguồn khác</li>}
          {!group.sources.length && <li className={styles.more}>Chưa có nguồn nào</li>}
        </ul>
        <span className={`${styles.slot} ${styles.owner} ${viewTeamId === null ? '' : styles.shared}`}>
          {ownerLines.map((line) => (
            <span key={line}>
              <Highlight text={line} query={query} />
            </span>
          ))}
        </span>
        <span className={styles.slot}>{tags.length > 0 && <TagLine kind="source" scope={viewTeamId === null ? 'mine' : { teamId: viewTeamId }} tags={tags} search={query} />}</span>
        <div className={styles.foot}>
          <span>
            {group.sources.length} nguồn{group.files.length ? ` · ${group.files.length} tệp riêng` : ''}
            {group.createdBy && (
              <>
                {' · '}
                <Highlight text={group.createdBy.name} query={query} />
              </>
            )}
          </span>
          <span>{formatDateTime(group.createdAt)}</span>
        </div>
        <div className={styles.notes}>
          <GroupFileNotes group={group} />
        </div>
      </Link>
      <span className={styles.delete}>
        {deleting ? (
          <PendingDeleteLabel />
        ) : (
          group.canEdit && <RowDeleteButton what="tổ hợp" name={group.title} blocked={group.inUse ? SOURCE_GROUP_MESSAGES.inUse : null} onDelete={onDelete} />
        )}
      </span>
    </div>
  );
}
