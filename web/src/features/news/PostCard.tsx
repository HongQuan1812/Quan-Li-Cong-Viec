/* Một tin ở bảng tin (postCard của bản mẫu, docs 11): người đăng, dòng nhóm (Tin của tôi: nhóm sở hữu; thẻ Tin tức: "Từ …" khi tin chia sẻ vào;
   kèm "chia sẻ cho …"), lúc đăng, "đã sửa"; nội dung (giữ xuống dòng, đường dẫn bấm được, dài quá 6 dòng thì Xem thêm); việc, nguồn gắn vào tin (thẻ gọn); ảnh, tệp (nhiều tệp: số tệp, nút Xem tệp; tệp không phải ảnh mỗi tệp một hàng tên, tối đa 3 hàng rồi "+N tệp khác"); cảm xúc.
   Tên nhóm mình đang ở bấm được, mở thẻ Tin tức của nhóm. Đang tìm thì tô vàng chữ khớp (đường dẫn không bấm được).
   Nút ở đầu tin (theo quyền máy chủ trả): Ghim tin (PostPinMenu), Sửa tin, Gỡ khỏi nhóm này (thẻ Tin tức của nhóm nhận), Xóa tin; tin đã ghim ở chỗ đang xem có nhãn Đã ghim. Đang chờ 10 giây: tin mờ đi, nút đổi thành
   "Đang chờ đăng" (tin mới: tệp vừa chọn hiện thành danh sách tên, chưa có cảm xúc) / "Đang chờ xóa" / "Đang chờ gỡ". */
import { useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { Link } from 'react-router';
import { POST_MESSAGES, formatDateTime, isPostMedia, type Post, type SourceFile, type TaskTeam } from '@qlcv/shared';
import { Icon } from '../../app/pageIcons';
import { teamPagePath } from '../../app/paths';
import { Avatar } from '../../components/Avatar';
import { PendingDeleteLabel } from '../../components/DeleteButton';
import { EditIcon, IconButton, IconButtons, TrashIcon } from '../../components/FieldList';
import { Highlight } from '../../components/table/Highlight';
import { useAuth } from '../auth/useAuth';
import { FileList, FileRow } from '../files/FileRow';
import { newFileInfo, newFilePreview, type NewSourceFile } from '../sources/newSourceFile';
import { POST_ATTACHMENTS_SHOWN, PostFileBox, PostMedia } from './PostAttachments';
import { PostLinks } from './PostLinks';
import { PinIcon, PostPinMenu, isPinnedHere } from './PostPin';
import { PostReactions } from './PostReactions';
import { markPostRead, useReadOnInnerScroll } from './useMarkReadOnView';
import { usePostPending } from './usePostActions';
import styles from './PostCard.module.css';

/** Tin dài (thu lại, có Xem thêm): quá số dòng hoặc số chữ này (như bản mẫu). */
const CLAMP_LINES = 6;
const CLAMP_CHARS = 420;

/** Đường dẫn trong nội dung tin. */
const LINK_PATTERN = /(https?:\/\/[^\s<]+)/g;

interface PostCardProps {
  post: Post;
  /** thẻ Tin tức của nhóm đang xem; Tin của tôi: null */
  viewTeamId: string | null;
  /** thẻ Tin tức: tên nhóm đang xem (Ghim vào nhóm <tên>) */
  viewTeamName?: string;
  /** id các nhóm mình đang ở: tên nhóm bấm được */
  myTeamIds: ReadonlySet<string>;
  /** chữ đang tìm */
  query: string;
  /** mở một tệp trong trình xem toàn màn hình */
  onOpenFile: (file: SourceFile) => void;
  /** tin mới đang chờ đăng: tệp vừa chọn, từ máy hoặc Drive (bấm tên tệp: onOpenNew); tin đã đăng: không có */
  waitingFiles?: readonly NewSourceFile[];
  onOpenNew?: (file: NewSourceFile) => void;
  /** bấm Sửa tin, Xóa tin, Gỡ khỏi nhóm này (hiện theo canEdit, canDelete, canUnshare của tin) */
  onEdit?: () => void;
  onDelete?: () => void;
  onUnshare?: () => void;
}

/**
 * Một tin.
 * @param props  xem PostCardProps
 * @returns      <article>
 */
export function PostCard({ post, viewTeamId, viewTeamName = '', myTeamIds, query, onOpenFile, waitingFiles, onOpenNew, onEdit, onDelete, onUnshare }: PostCardProps) {
  const pending = usePostPending(post.id, viewTeamId);
  const myId = useAuth().user.id;
  const media = post.files.filter(isPostMedia);
  const otherFiles = post.files.filter((file) => !isPostMedia(file));
  const shownFiles = otherFiles.slice(0, POST_ATTACHMENTS_SHOWN);
  const hiddenFiles = otherFiles.slice(POST_ATTACHMENTS_SHOWN);
  const author = post.by?.name ?? 'Tài khoản đã xóa';
  const postRef = useRef<HTMLElement>(null);
  useReadOnInnerScroll(postRef, post.viewed ? null : post.id);

  /** Bấm nút, đường dẫn trong thân tin (Xem thêm, ảnh, video, tệp, cảm xúc…) thì tính đã đọc; đầu tin (người đăng, nhóm, Sửa / Xóa) thì không. */
  const readOnClick = (event: MouseEvent<HTMLElement>) => {
    const target = event.target as Element;
    if (!post.viewed && target.closest('button, a, video') && !target.closest('header')) markPostRead(post.id);
  };

  return (
    <article
      ref={postRef}
      className={`${styles.post} ${waitingFiles || pending ? styles.pending : ''}`}
      aria-label={`Tin của ${author}`}
      data-unviewed-post={post.viewed ? undefined : post.id}
      onClickCapture={readOnClick}
    >
      <header className={styles.head}>
        <Avatar name={author} />
        <div className={styles.who}>
          <strong>
            <Highlight text={author} query={query} />
            {!waitingFiles && isPinnedHere(post, viewTeamId) && (
              <span className={styles.pinnedTag}>
                <PinIcon size={12} />
                {POST_MESSAGES.pinned}
              </span>
            )}
          </strong>
          <span className={styles.meta}>
            <PostWhere post={post} viewTeamId={viewTeamId} myTeamIds={myTeamIds} query={query} />
            {formatDateTime(post.at)}
            {post.editedAt && (
              <>
                {' · '}
                <span title={`Sửa lúc ${formatDateTime(post.editedAt)}`}>đã sửa</span>
              </>
            )}
            {post.unread && <span className={styles.newTag}>Mới</span>}
          </span>
        </div>
        {waitingFiles ? (
          <span className={styles.waitLabel}>Đang chờ đăng</span>
        ) : pending === 'delete' ? (
          <PendingDeleteLabel />
        ) : pending === 'unshare' ? (
          <span className={styles.unshareLabel}>Đang chờ gỡ</span>
        ) : (
          <IconButtons>
            <PostPinMenu post={post} viewTeamId={viewTeamId} viewTeamName={viewTeamName} />
            {post.canEdit && onEdit && (
              <IconButton label="Sửa tin" onClick={onEdit}>
                <EditIcon size={16} />
              </IconButton>
            )}
            {viewTeamId !== null && post.canUnshare && onUnshare && (
              <IconButton label={`Gỡ khỏi nhóm này (tin vẫn còn ở ${post.team.name})`} onClick={onUnshare}>
                <UnplugIcon />
              </IconButton>
            )}
            {post.canDelete && onDelete && (
              <IconButton label={post.by && post.by.id !== myId ? `Xóa tin của ${post.by.name}` : 'Xóa tin'} danger onClick={onDelete}>
                <TrashIcon size={16} />
              </IconButton>
            )}
          </IconButtons>
        )}
      </header>
      <PostText post={post} query={query} />
      <PostLinks post={post} viewTeamId={viewTeamId} waiting={!!waitingFiles} />
      {waitingFiles && waitingFiles.length > 0 && (
        <FileList label="Tệp đính kèm">
          {waitingFiles.map((file, index) => (
            <FileRow key={`${newFileInfo(file).name}:${index}`} file={newFilePreview(file)} onOpen={() => onOpenNew?.(file)} />
          ))}
        </FileList>
      )}
      {post.files.length > 1 && (
        <div className={styles.filesHead}>
          <span>{post.files.length} tệp đính kèm</span>
          <button type="button" className={styles.filesView} onClick={() => onOpenFile(post.files[0]!)}>
            Xem tệp
          </button>
        </div>
      )}
      {media.length > 0 && <PostMedia files={media} onOpen={onOpenFile} />}
      {shownFiles.map((file) => (
        <PostFileBox key={file.id} file={file} query={query} onOpen={() => onOpenFile(file)} compact={post.files.length > 1} />
      ))}
      {hiddenFiles.length > 0 && (
        <button type="button" className={styles.filesMore} onClick={() => onOpenFile(hiddenFiles[0]!)}>
          +{hiddenFiles.length} tệp khác
        </button>
      )}
      {!waitingFiles && <PostReactions post={post} />}
    </article>
  );
}

/**
 * Biểu tượng phích cắm rời (Gỡ khỏi nhóm này, icon unplug của bản mẫu).
 * @returns  <svg>
 */
function UnplugIcon() {
  return (
    <Icon size={16} strokeWidth={2}>
      <path d="m19 5 3-3M2 22l3-3M6.3 20.3a2.4 2.4 0 0 0 3.4 0L12 18l-6-6-2.3 2.3a2.4 2.4 0 0 0 0 3.4ZM7.5 13.5 10 11M10.5 16.5 13 14M12 6l6 6 2.3-2.3a2.4 2.4 0 0 0 0-3.4l-2.6-2.6a2.4 2.4 0 0 0-3.4 0Z" />
    </Icon>
  );
}

/**
 * Tên một nhóm trên tin: nhóm mình ở (không phải nhóm cá nhân) thì bấm được, mở thẻ Tin tức của nhóm.
 * @param team       nhóm
 * @param myTeamIds  các nhóm mình ở
 * @param query      chữ đang tìm
 * @returns          liên kết hoặc chữ
 */
function TeamName({ team, myTeamIds, query }: { team: TaskTeam; myTeamIds: ReadonlySet<string>; query: string }) {
  const name = <Highlight text={team.name} query={query} />;
  if (team.personal || !myTeamIds.has(team.id)) return name;
  return (
    <Link className={styles.teamLink} to={teamPagePath(team.id, 'news')}>
      {name}
    </Link>
  );
}

/**
 * Dòng nhóm của tin, trước giờ đăng (postWhere của bản mẫu): Tin của tôi ghi nhóm sở hữu; thẻ Tin tức ghi "Từ …" khi tin do nhóm khác / cá nhân chia sẻ vào;
 * kèm "chia sẻ cho …" (hai nhóm trở lên: "chia sẻ cho N nhóm", di chuột thấy đủ tên). Mỗi phần có " · " ở cuối.
 * @returns  các phần; không có gì thì không vẽ
 */
function PostWhere({ post, viewTeamId, myTeamIds, query }: { post: Post; viewTeamId: string | null; myTeamIds: ReadonlySet<string>; query: string }) {
  const parts: ReactNode[] = [];
  const owner = <TeamName team={post.team} myTeamIds={myTeamIds} query={query} />;
  if (viewTeamId === null) parts.push(owner);
  else if (post.team.id !== viewTeamId) parts.push(<>Từ {owner}</>);
  if (post.shared.length) {
    const names = post.shared.map((team) => team.name).join(', ');
    parts.push(
      <span className={styles.shared} title={`Chia sẻ cho ${names}`}>
        chia sẻ cho {post.shared.length === 1 ? <TeamName team={post.shared[0]!} myTeamIds={myTeamIds} query={query} /> : `${post.shared.length} nhóm`}
      </span>,
    );
  }
  return (
    <>
      {parts.map((part, index) => (
        <span key={index}>
          {part}
          {' · '}
        </span>
      ))}
    </>
  );
}

/**
 * Nội dung tin: giữ xuống dòng; không tìm thì đường dẫn bấm được, đang tìm thì tô chữ khớp; tin dài thu lại, có nút Xem thêm / Thu gọn.
 * @returns  khối chữ và nút; tin không có chữ: không vẽ
 */
function PostText({ post, query }: { post: Post; query: string }) {
  const [open, setOpen] = useState(false);
  const text = post.text.trim();
  if (!text) return null;
  const long = text.split('\n').length > CLAMP_LINES || text.length > CLAMP_CHARS;
  const content = query.trim() ? (
    <Highlight text={text} query={query} />
  ) : (
    text.split(LINK_PATTERN).map((part, index) =>
      index % 2 ? (
        <a key={index} href={part} target="_blank" rel="noopener noreferrer">
          {part}
        </a>
      ) : (
        part
      ),
    )
  );
  return (
    <>
      <div className={`${styles.text} ${long && !open ? styles.clamped : ''}`}>{content}</div>
      {long && (
        <button type="button" className={styles.more} onClick={() => setOpen(!open)}>
          {open ? 'Thu gọn' : 'Xem thêm'}
        </button>
      )}
    </>
  );
}
