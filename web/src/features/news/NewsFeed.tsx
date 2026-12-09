/* Bảng tin (newsPage của bản mẫu, docs 11): thẻ Tin tức của nhóm, trang Tin của tôi.
   Thanh trên cùng dùng lại thanh công cụ của bảng, không có Sắp xếp (luôn mới nhất ở trên): ô tìm, Lọc, + Đăng tin (khi đăng được).
   Thanh dính trên cùng khi cuộn: cuộn xuống thì ẩn, cuộn lên là hiện lại ngay (useHideOnScrollDown).
   Tìm, lọc ở máy chủ, nhớ theo bảng (mỗi nhóm một bảng: đổi nhóm thì tìm, lọc về ban đầu). Tin đang chờ đăng luôn ở đầu, không theo tìm / lọc.
   Bấm ảnh, Phóng to: trình xem tệp toàn màn hình. Sửa, xóa, gỡ tin: chờ 10 giây hoàn tác (usePostActions). */
import { useMemo, useState } from 'react';
import { POST_MESSAGES, POST_PAGE_SIZE, postListFields, type Post, type SourceFile } from '@qlcv/shared';
import type { ListSource } from '../../api/lists';
import { useMyTeams } from '../../api/teams';
import { Button } from '../../components/Button';
import { LoadError } from '../../components/LoadError';
import { TableToolbar } from '../../components/table/TableToolbar';
import { useServerTable } from '../../components/table/useServerTable';
import tableStyles from '../../components/table/table.module.css';
import { useHideOnScrollDown } from '../../lib/useHideOnScrollDown';
import { FilePreview, type PreviewFile } from '../file-preview/FilePreview';
import { newFilePreview } from '../sources/newSourceFile';
import { PostCard } from './PostCard';
import { PostFormDialog, type PostFormTarget } from './PostFormDialog';
import { usePostActions, useWaitingPosts } from './usePostActions';
import styles from './NewsFeed.module.css';

interface NewsFeedProps {
  /** thẻ Tin tức của nhóm đang xem; Tin của tôi: null (thêm cột lọc Nhóm, mỗi tin ghi nhóm sở hữu) */
  viewTeamId: string | null;
  /** tên bảng để nhớ tìm, lọc */
  tableId: string;
  source: ListSource<Post>;
  /** hiện + Đăng tin: Tin của tôi luôn có; thẻ Tin tức khi có Đăng tin ở nhóm */
  canPost: boolean;
  /** thẻ Tin tức: tên nhóm đang xem (Gỡ khỏi nhóm này) */
  viewTeamName?: string;
}

/**
 * Bảng tin.
 * @param props  xem NewsFeedProps
 * @returns      thanh tìm / lọc, các tin
 */
export function NewsFeed({ viewTeamId, tableId, source, canPost, viewTeamName = '' }: NewsFeedProps) {
  const postsTable = useServerTable({ tableId, source, pageSize: POST_PAGE_SIZE });
  const { searchText, hasCriteria, isPageLoading, errorMessage } = postsTable;
  const myTeamsQuery = useMyTeams();
  const myTeamIds = useMemo(() => new Set((myTeamsQuery.data ?? []).map((team) => team.id)), [myTeamsQuery.data]);
  // Tệp đang xem và các tệp của tin chứa nó (tin nhiều tệp: dải tab tệp; tin chờ đăng: tệp vừa chọn, không có dải tab)
  const [previewing, setPreviewing] = useState<{ file: PreviewFile; postFiles: SourceFile[] } | null>(null);
  const [formTarget, setFormTarget] = useState<PostFormTarget | null>(null);
  const actions = usePostActions();
  const waitingPosts = useWaitingPosts(viewTeamId);
  const toolsBar = useHideOnScrollDown<HTMLDivElement>();

  // Không có tin: đang tìm / lọc · Tin của tôi khi chưa ở nhóm nào · nhóm chưa có tin
  const emptyNote = hasCriteria ? POST_MESSAGES.noMatch : viewTeamId === null && myTeamsQuery.data?.length === 0 ? POST_MESSAGES.noTeams : POST_MESSAGES.empty;

  return (
    <div className={styles.feed}>
      <div ref={toolsBar.markerRef} className={styles.toolsMarker} aria-hidden="true" />
      <div ref={toolsBar.stickRef} className={`${styles.tools} ${toolsBar.hidden ? styles.toolsHidden : ''}`}>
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
          extraButtons={
            canPost && (
              <Button variant="primary" onClick={() => setFormTarget({ kind: 'add', teamId: viewTeamId })}>
                + Đăng tin
              </Button>
            )
          }
        />
      </div>

      {/* Đang chờ trang mới: tin cũ mờ đi, không bấm được */}
      <div className={`${styles.posts} ${isPageLoading ? tableStyles.pageLoading : ''}`} aria-busy={isPageLoading}>
        {waitingPosts.map(({ post, files }) => (
          <PostCard
            key={post.id}
            post={post}
            viewTeamId={viewTeamId}
            myTeamIds={myTeamIds}
            query=""
            onOpenFile={() => undefined}
            waitingFiles={files}
            onOpenNew={(file) => setPreviewing({ file: newFilePreview(file), postFiles: [] })}
          />
        ))}
        {postsTable.isFirstLoad ? (
          <p className={styles.empty}>Đang tải tin…</p>
        ) : errorMessage ? (
          <div className={styles.empty}>
            <LoadError message={errorMessage} />
          </div>
        ) : postsTable.rows.length === 0 ? (
          !waitingPosts.length && <p className={styles.empty}>{emptyNote}</p>
        ) : (
          postsTable.rows.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              viewTeamId={viewTeamId}
              myTeamIds={myTeamIds}
              query={searchText}
              onOpenFile={(file) => setPreviewing({ file, postFiles: post.files })}
              onEdit={() => setFormTarget({ kind: 'edit', post })}
              onDelete={() => actions.scheduleDelete(post)}
              onUnshare={() => viewTeamId !== null && actions.scheduleUnshare(post, { id: viewTeamId, name: viewTeamName })}
            />
          ))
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
      <PostFormDialog
        target={formTarget}
        onClose={() => setFormTarget(null)}
        onSubmit={(owner, result) => (formTarget?.kind === 'edit' ? actions.scheduleSave(formTarget.post, result) : actions.scheduleCreate(owner, result))}
      />
    </div>
  );
}
