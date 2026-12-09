/* Bảng tin (newsPage của bản mẫu, docs 11): thẻ Tin tức của nhóm, trang Tin của tôi.
   Thanh trên cùng dùng lại thanh công cụ của bảng, không có Sắp xếp (luôn mới nhất ở trên): ô tìm, Lọc, nút thêm sau Lọc (+ Đăng tin: 8b).
   Tìm, lọc ở máy chủ, nhớ theo bảng (mỗi nhóm một bảng: đổi nhóm thì tìm, lọc về ban đầu). Bấm ảnh, Phóng to: trình xem tệp toàn màn hình. */
import { useMemo, useState, type ReactNode } from 'react';
import { POST_MESSAGES, POST_PAGE_SIZE, postListFields, type Post, type SourceFile } from '@qlcv/shared';
import type { ListSource } from '../../api/lists';
import { useMyTeams } from '../../api/teams';
import { LoadError } from '../../components/LoadError';
import { TableToolbar } from '../../components/table/TableToolbar';
import { useServerTable } from '../../components/table/useServerTable';
import tableStyles from '../../components/table/table.module.css';
import { FilePreview } from '../file-preview/FilePreview';
import { PostCard } from './PostCard';
import styles from './NewsFeed.module.css';

interface NewsFeedProps {
  /** thẻ Tin tức của nhóm đang xem; Tin của tôi: null (thêm cột lọc Nhóm, mỗi tin ghi nhóm sở hữu) */
  viewTeamId: string | null;
  /** tên bảng để nhớ tìm, lọc */
  tableId: string;
  source: ListSource<Post>;
  /** nút sau Lọc (+ Đăng tin); không có quyền: không có */
  actions?: ReactNode;
}

/**
 * Bảng tin.
 * @param props  xem NewsFeedProps
 * @returns      thanh tìm / lọc, các tin
 */
export function NewsFeed({ viewTeamId, tableId, source, actions }: NewsFeedProps) {
  const postsTable = useServerTable({ tableId, source, pageSize: POST_PAGE_SIZE });
  const { searchText, hasCriteria, isPageLoading, errorMessage } = postsTable;
  const myTeamsQuery = useMyTeams();
  const myTeamIds = useMemo(() => new Set((myTeamsQuery.data ?? []).map((team) => team.id)), [myTeamsQuery.data]);
  // Tệp đang xem và các tệp của tin chứa nó (tin nhiều tệp: dải tab tệp)
  const [previewing, setPreviewing] = useState<{ file: SourceFile; postFiles: SourceFile[] } | null>(null);

  // Không có tin: đang tìm / lọc · Tin của tôi khi chưa ở nhóm nào · nhóm chưa có tin
  const emptyNote = hasCriteria ? POST_MESSAGES.noMatch : viewTeamId === null && myTeamsQuery.data?.length === 0 ? POST_MESSAGES.noTeams : POST_MESSAGES.empty;

  return (
    <div className={styles.feed}>
      <div className={styles.tools}>
        <TableToolbar
          fields={postListFields(viewTeamId)}
          filterOptions={postsTable.filterOptions}
          query={postsTable.query}
          onQueryChange={postsTable.setQuery}
          searchPlaceholder={POST_MESSAGES.searchPlaceholder}
          searchLabel="Tìm tin"
          filters={postsTable.filters}
          onFiltersChange={postsTable.setFilters}
          defaultFilterKey={viewTeamId === null ? 'team' : 'by'}
          extraButtons={actions}
        />
      </div>

      {/* Đang chờ trang mới: tin cũ mờ đi, không bấm được */}
      <div className={`${styles.posts} ${isPageLoading ? tableStyles.pageLoading : ''}`} aria-busy={isPageLoading}>
        {postsTable.isFirstLoad ? (
          <p className={styles.empty}>Đang tải tin…</p>
        ) : errorMessage ? (
          <div className={styles.empty}>
            <LoadError message={errorMessage} />
          </div>
        ) : postsTable.rows.length === 0 ? (
          <p className={styles.empty}>{emptyNote}</p>
        ) : (
          postsTable.rows.map((post) => <PostCard key={post.id} post={post} viewTeamId={viewTeamId} myTeamIds={myTeamIds} query={searchText} onOpenFile={(file) => setPreviewing({ file, postFiles: post.files })} />)
        )}
      </div>

      <FilePreview
        file={previewing?.file ?? null}
        tabs={
          previewing
            ? {
                label: 'Tệp của tin',
                files: previewing.postFiles,
                onSelect: (fileId) => setPreviewing({ ...previewing, file: previewing.postFiles.find((file) => file.id === fileId)! }),
              }
            : undefined
        }
        onClose={() => setPreviewing(null)}
      />
    </div>
  );
}
