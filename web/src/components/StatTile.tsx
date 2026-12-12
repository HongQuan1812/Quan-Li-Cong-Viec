/* Thẻ số liệu nhỏ bấm được (statTile của bản mẫu): tên + tổng, thanh chia đoạn theo từng phần, danh sách số từng phần.
   Tên dài bị cắt thì di chuột / chọn bằng bàn phím / chạm một lần trên điện thoại (lib/tapPeek) hiện đủ tên (lớp phủ). Dùng ở khung Theo nhóm (Việc của tôi); bước Lịch dùng cho thẻ tháng của lịch năm. */
import styles from './StatTile.module.css';

/** Một phần của thẻ (chỉ phần có số > 0). */
export interface StatTilePart {
  key: string;
  label: string;
  color: string;
  count: number;
}

interface StatTileProps {
  name: string;
  /** chữ phụ nhỏ sau tên, vd tháng âm ở thẻ tháng của lịch năm */
  nameNote?: string;
  /** chữ tổng bên phải tên, vd '5 việc' */
  countText: string;
  parts: readonly StatTilePart[];
  /** chữ khi không có phần nào */
  empty: string;
  /** đang lọc theo thẻ này */
  selected: boolean;
  /** title của nút, vd 'Lọc việc của nhóm Phòng Đào tạo' */
  title: string;
  onClick: () => void;
  /** tên dài bị cắt thì hiện đủ (thẻ Theo nhóm; thẻ tháng của lịch năm không cần). Thẻ đang lọc thì chạm là bỏ lọc ngay, không mở rộng trước */
  peek?: boolean;
}

/**
 * Thẻ số liệu.
 * @param props  xem StatTileProps
 * @returns      <button>
 */
export function StatTile({ name, nameNote, countText, parts, empty, selected, title, onClick, peek = false }: StatTileProps) {
  const zero = !parts.length;
  return (
    <button type="button" className={`${styles.tile} ${selected ? styles.on : ''} ${zero ? styles.zero : ''}`} aria-pressed={selected} title={title} onClick={onClick} data-peek={(peek && !selected) || undefined}>
      <span className={styles.head}>
        <b className={styles.name}>
          {name}
          {nameNote && <small className={styles.nameNote}>{nameNote}</small>}
        </b>
        <span>{countText}</span>
      </span>
      {/* tên đủ, hiện đè lên đầu thẻ khi di chuột / chọn / chạm một lần */}
      {peek && (
        <span className={`${styles.head} ${styles.full}`} aria-hidden="true">
          <b>{name}</b>
          <span>{countText}</span>
        </span>
      )}
      {zero ? (
        <>
          <span className={`${styles.bar} ${styles.emptyBar}`} aria-hidden="true" />
          <span className={styles.empty}>{empty}</span>
        </>
      ) : (
        <>
          <span className={styles.bar} aria-hidden="true">
            {parts.map((part) => (
              <i key={part.key} style={{ flex: part.count, background: part.color }} />
            ))}
          </span>
          <span className={styles.list}>
            {parts.map((part) => (
              <span key={part.key} className={styles.row}>
                <i className={styles.dot} style={{ background: part.color }} />
                <span>{part.label}</span>
                <b>{part.count}</b>
              </span>
            ))}
          </span>
        </>
      )}
    </button>
  );
}
