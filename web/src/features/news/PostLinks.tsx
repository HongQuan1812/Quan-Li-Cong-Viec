/* Việc, nguồn, tổ hợp gắn vào tin (docs 11, mục Gắn việc, nguồn, tổ hợp): mỗi thứ một thẻ gọn, dưới nội dung, trên tệp; bấm mở trang việc / nguồn / tổ hợp
   (nút Quay lại về bảng tin đang xem). Máy chủ chỉ trả thứ mình xem được. Tin đang chờ đăng: thẻ chưa bấm được (nguồn, tổ hợp mới chưa có trang). */
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { SOURCE_TYPE_LABEL, formatDate, taskStatusOf, vietnamNow, type Post } from '@qlcv/shared';
import { PAGE_ICON } from '../../app/pageIcons';
import { PAGE_LABEL, PAGE_PATH, sourceGroupPagePath, sourcePagePath, taskPagePath, teamPagePath } from '../../app/paths';
import { FolderIcon } from '../source-groups/FolderIcon';
import { StatusPill } from '../tasks/StatusPill';
import styles from './PostLinks.module.css';

/**
 * Các thẻ việc, nguồn, tổ hợp của tin.
 * @param post        tin (việc, nguồn, tổ hợp đã gắn)
 * @param viewTeamId  thẻ Tin tức của nhóm đang xem (Quay lại về thẻ đó); Tin của tôi: null
 * @param waiting     tin đang chờ đăng: thẻ chưa bấm được
 * @returns           danh sách thẻ; không có gì thì không vẽ
 */
export function PostLinks({ post, viewTeamId, waiting = false }: { post: Pick<Post, 'tasks' | 'sources' | 'groups'>; viewTeamId: string | null; waiting?: boolean }) {
  const { tasks, sources, groups } = post;
  if (!tasks.length && !sources.length && !groups.length) return null;
  const backTo = waiting ? null : viewTeamId === null ? { label: PAGE_LABEL.myNews, path: PAGE_PATH.myNews } : { label: 'Tin tức', path: teamPagePath(viewTeamId, 'news') };
  const now = vietnamNow();
  return (
    <ul className={styles.links} aria-label="Việc, nguồn, tổ hợp gắn vào tin">
      {tasks.map((task) => (
        <LinkCard
          key={`task:${task.id}`}
          to={taskPagePath(task.id)}
          backTo={backTo}
          icon={PAGE_ICON.myTasks}
          title={task.title}
          parts={[<StatusPill key="status" status={taskStatusOf(task, now)} small />, task.due && `hạn ${formatDate(task.due)}`, task.team.name]}
        />
      ))}
      {sources.map((source) => (
        <LinkCard
          key={`source:${source.id}`}
          to={sourcePagePath(source.id)}
          backTo={backTo}
          icon={PAGE_ICON.mySources}
          title={source.title}
          parts={[SOURCE_TYPE_LABEL[source.type], formatDate(source.date), source.team.name]}
        />
      ))}
      {groups.map((group) => (
        <LinkCard
          key={`group:${group.id}`}
          to={sourceGroupPagePath(group.id)}
          backTo={backTo}
          icon={<FolderIcon />}
          title={group.title}
          parts={[`${group.sourceCount} nguồn`, `${group.fileCount} tệp riêng`, group.team.name]}
        />
      ))}
    </ul>
  );
}

/**
 * Một thẻ: biểu tượng, tên, dòng phụ (các phần cách nhau bằng dấu ·, xuống hàng thì dấu ở cuối hàng trên).
 * @param to      trang mở khi bấm
 * @param backTo  trang để nút Quay lại về; tin đang chờ đăng: null (thẻ không bấm được)
 * @param icon    biểu tượng việc / nguồn / tổ hợp
 * @param title   tên
 * @param parts   các phần của dòng phụ; phần trống (false, null) thì bỏ
 * @returns       <li>
 */
function LinkCard({ to, backTo, icon, title, parts }: { to: string; backTo: { label: string; path: string } | null; icon: ReactNode; title: string; parts: ReactNode[] }) {
  const inner = (
    <>
      <span className={styles.icon}>{icon}</span>
      <span className={styles.body}>
        <span className={styles.title}>{title}</span>
        <span className={styles.meta}>
          {parts.filter(Boolean).map((part, index) => (
            <span key={index}>{part}</span>
          ))}
        </span>
      </span>
    </>
  );
  return (
    <li>
      {backTo ? (
        <Link className={styles.link} to={to} state={{ backTo }}>
          {inner}
        </Link>
      ) : (
        <span className={styles.link}>{inner}</span>
      )}
    </li>
  );
}
