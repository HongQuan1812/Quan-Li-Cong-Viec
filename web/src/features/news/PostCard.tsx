/* Một tin ở bảng tin (postCard của bản mẫu, docs 11): người đăng, dòng nhóm (Tin của tôi: nhóm sở hữu; thẻ Tin tức: "Từ …" khi tin chia sẻ vào;
   kèm "chia sẻ cho …"), lúc đăng, "đã sửa"; nội dung (giữ xuống dòng, đường dẫn bấm được, dài quá 6 dòng thì Xem thêm); ảnh, tệp (nhiều tệp: số tệp, nút Xem tệp; tệp không phải ảnh mỗi tệp một hàng tên, tối đa 3 hàng rồi "+N tệp khác"); cảm xúc.
   Tên nhóm mình đang ở bấm được, mở thẻ Tin tức của nhóm. Đang tìm thì tô vàng chữ khớp (đường dẫn không bấm được). */
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import { formatDateTime, isPostImage, type Post, type SourceFile, type TaskTeam } from '@qlcv/shared';
import { teamPagePath } from '../../app/paths';
import { Avatar } from '../../components/Avatar';
import { Highlight } from '../../components/table/Highlight';
import { POST_ATTACHMENTS_SHOWN, PostFileBox, PostImages } from './PostAttachments';
import { PostReactions } from './PostReactions';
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
  /** id các nhóm mình đang ở: tên nhóm bấm được */
  myTeamIds: ReadonlySet<string>;
  /** chữ đang tìm */
  query: string;
  /** mở một tệp trong trình xem toàn màn hình */
  onOpenFile: (file: SourceFile) => void;
}

/**
 * Một tin.
 * @param props  xem PostCardProps
 * @returns      <article>
 */
export function PostCard({ post, viewTeamId, myTeamIds, query, onOpenFile }: PostCardProps) {
  const images = post.files.filter(isPostImage);
  const otherFiles = post.files.filter((file) => !isPostImage(file));
  const shownFiles = otherFiles.slice(0, POST_ATTACHMENTS_SHOWN);
  const hiddenFiles = otherFiles.slice(POST_ATTACHMENTS_SHOWN);
  const author = post.by?.name ?? 'Tài khoản đã xóa';
  return (
    <article className={styles.post} aria-label={`Tin của ${author}`}>
      <header className={styles.head}>
        <Avatar name={author} />
        <div className={styles.who}>
          <strong>
            <Highlight text={author} query={query} />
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
          </span>
        </div>
      </header>
      <PostText post={post} query={query} />
      {post.files.length > 1 && (
        <div className={styles.filesHead}>
          <span>{post.files.length} tệp đính kèm</span>
          <button type="button" className={styles.filesView} onClick={() => onOpenFile(post.files[0]!)}>
            Xem tệp
          </button>
        </div>
      )}
      {images.length > 0 && <PostImages files={images} onOpen={onOpenFile} />}
      {shownFiles.map((file) => (
        <PostFileBox key={file.id} file={file} query={query} onOpen={() => onOpenFile(file)} compact={post.files.length > 1} />
      ))}
      {hiddenFiles.length > 0 && (
        <button type="button" className={styles.filesMore} onClick={() => onOpenFile(hiddenFiles[0]!)}>
          +{hiddenFiles.length} tệp khác
        </button>
      )}
      <PostReactions post={post} />
    </article>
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
