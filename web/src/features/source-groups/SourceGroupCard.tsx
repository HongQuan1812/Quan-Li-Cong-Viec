/* Thẻ tổ hợp ở lưới Tổ hợp nguồn (groupCard của bản mẫu, docs 06): biểu tượng, tên, trạng thái trích việc; mô tả (chữ thường); tối đa 3 nguồn
   (biểu tượng loại, tên), còn lại "và N nguồn khác"; dòng nhóm (như dòng nguồn); chân thẻ "N nguồn · K tệp riêng · người tạo", ngày tạo;
   nhãn Mất tệp / Tệp đã sửa. Bấm thẻ mở trang tổ hợp. Chưa có ở đây: nút xóa (6h). */
import { Link } from 'react-router';
import { formatDateTime, richTextToPlainText, sourceOwnerLine, type SourceGroupSummary } from '@qlcv/shared';
import { sourceGroupPagePath } from '../../app/paths';
import { Highlight } from '../../components/table/Highlight';
import { SourceExtractPill } from '../sources/SourceExtractPill';
import { SourceTypeIcon } from '../sources/SourceTypeIcon';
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
}

/**
 * Một thẻ tổ hợp.
 * @param props  xem SourceGroupCardProps
 * @returns      liên kết sang trang tổ hợp
 */
export function SourceGroupCard({ group, query, viewTeamId, backTo }: SourceGroupCardProps) {
  const shown = group.sources.slice(0, CARD_SOURCES);
  const ownerLine = sourceOwnerLine(group, viewTeamId);
  const description = richTextToPlainText(group.description);
  return (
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
      <div className={styles.bottom}>
        {ownerLine && (
          <span className={`${styles.owner} ${viewTeamId === null ? '' : styles.shared}`}>
            <Highlight text={ownerLine} query={query} />
          </span>
        )}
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
      </div>
    </Link>
  );
}
