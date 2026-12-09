/* Hàng cảm xúc của tin (postReacts của bản mẫu, docs 11, mục Cảm xúc): mỗi cảm xúc một nút kèm số người; nút mình đang chọn tô màu;
   di chuột thấy tên người đã thả ("Bạn" cho mình). Bấm cảm xúc khác là đổi, bấm lại là bỏ; lưu ngay, không chờ 10 giây. */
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
  return (
    <footer className={styles.reacts}>
      {POST_REACTIONS.map((kind) => {
        const people = post.reactions[kind];
        const label = POST_REACTION_LABEL[kind];
        const isOn = post.myReaction === kind;
        const names = people.map((person) => (person.id === me.id ? 'Bạn' : person.name)).join(', ');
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
    </footer>
  );
}
