/* Hàng cảm xúc của tin (postReacts của bản mẫu, docs 11, mục Cảm xúc): mỗi cảm xúc một nút kèm số người; nút mình đang chọn tô màu;
   di chuột thấy tên người đã thả ("Bạn" cho mình). Bấm cảm xúc khác là đổi, bấm lại là bỏ; lưu ngay, không chờ 10 giây.
   Góc phải: số người đã xem, di chuột thấy tên (docs 11, mục Tin chưa đọc). */
import { POST_MESSAGES, POST_REACTIONS, POST_REACTION_LABEL, nextPostReaction, type Post } from '@qlcv/shared';
import { usePostReact } from './usePostReact';
import { REACTION_ICON } from './reactionIcons';
import styles from './PostCard.module.css';

/**
 * Hàng nút cảm xúc.
 * @param post  tin
 * @returns     <footer>
 */
export function PostReactions({ post }: { post: Post }) {
  const { me, react } = usePostReact();
  const nameOf = (person: { id: string; name: string }) => (person.id === me.id ? 'Bạn' : person.name);
  return (
    <footer className={styles.reacts}>
      {POST_REACTIONS.map((kind) => {
        const people = post.reactions[kind];
        const label = POST_REACTION_LABEL[kind];
        const isOn = post.myReaction === kind;
        const names = people.map(nameOf).join(', ');
        return (
          <button
            key={kind}
            type="button"
            className={`${styles.reactButton} ${isOn ? styles.reactOn : ''}`}
            aria-pressed={isOn}
            aria-label={people.length ? `${label} ${people.length}` : label}
            title={people.length ? `${label}: ${names}` : label}
            onClick={() => react(post, nextPostReaction(post.myReaction, kind), POST_MESSAGES.reactFailed)}
          >
            <span className={styles.reactIcon}>{REACTION_ICON[kind]}</span>
            <span className={styles.reactLabel}>{label}</span>
            {people.length > 0 && <b>{people.length}</b>}
          </button>
        );
      })}
      {post.readers.length > 0 && (
        <span className={styles.seen} title={`Đã xem: ${post.readers.map(nameOf).join(', ')}`}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" />
            <circle cx="12" cy="12" r="3" />
          </svg>
          {post.readers.length} đã xem
        </span>
      )}
    </footer>
  );
}
