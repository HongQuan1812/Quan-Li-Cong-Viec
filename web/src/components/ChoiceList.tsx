/* Danh sách lựa chọn có dòng mô tả (như hộp Sao lưu ngay của Cổng, .choiceList của bản mẫu): khung viền, mỗi lựa chọn một dòng.
   Dùng cho nút tròn (chọn một) lẫn ô tích (chọn nhiều), vd form nhóm: Hiển thị, Duyệt vào, ra nhóm; câu Chọn một / Chọn nhiều khi điền thông tin cho nhóm.
   ChoiceRows / ChoiceRow: khung các dòng chỉ xem cùng dáng (nguồn, tệp riêng của tổ hợp đang chọn ở ô Nguồn). */
import type { ComponentProps, ReactNode } from 'react';
import styles from './ChoiceList.module.css';

/**
 * Khung danh sách lựa chọn kèm tên nhóm lựa chọn và ghi chú.
 * @param label      tên nhóm lựa chọn, vd "Hiển thị"
 * @param hideLabel  true: tên nhóm chỉ cho trình đọc màn hình (tên đã hiện ở chỗ khác, vd đầu câu hỏi)
 * @param readOnly   chỉ xem: các lựa chọn khóa, lựa chọn đã chọn tô nền (như .choicesRO của bản mẫu)
 * @param invalid    đang báo lỗi: khung viền đỏ
 * @param hint       ghi chú dưới khung, vd "Không chọn: vào, ra tự do."
 * @param error      câu báo lỗi dưới khung (màu đỏ, như Field), vd "Nhóm phải còn ít nhất một người có quyền Quản lí nhóm."
 * @param scroll     danh sách dài (ô Nguồn của form việc, ô Chia sẻ cho): khung cao tối đa 264px, cuộn bên trong (.srcPick của bản mẫu)
 * @param before     thứ đứng giữa tên nhóm và khung, vd ô tìm
 * @param after      thứ đứng dưới ghi chú, vd nút + Thêm nguồn
 * @param children   các ChoiceOption
 * @returns          <fieldset>
 */
export function ChoiceList({
  label,
  hideLabel = false,
  readOnly = false,
  invalid = false,
  hint,
  error,
  scroll = false,
  before,
  after,
  children,
}: {
  label: string;
  hideLabel?: boolean;
  readOnly?: boolean;
  invalid?: boolean;
  hint?: string;
  error?: string;
  scroll?: boolean;
  before?: ReactNode;
  after?: ReactNode;
  children: ReactNode;
}) {
  return (
    <fieldset className={`${styles.group} ${readOnly ? styles.readOnly : ''}`} disabled={readOnly}>
      <legend className={hideLabel ? 'sr-only' : undefined}>{label}</legend>
      {before}
      <div className={`${styles.list} ${invalid ? styles.invalid : ''} ${scroll ? styles.scroll : ''}`}>{children}</div>
      {hint && <small className={styles.hint}>{hint}</small>}
      {error && (
        <span className={styles.error} role="alert">
          {error}
        </span>
      )}
      {after}
    </fieldset>
  );
}

/**
 * Dòng chữ trong khung khi không có lựa chọn nào, vd "Không có nguồn nào khớp."
 * @param children  chữ
 * @returns         <p>
 */
export function ChoiceEmpty({ children }: { children: ReactNode }) {
  return <p className={styles.empty}>{children}</p>;
}

/** Tên, dòng mô tả, nhãn, cột cuối của một dòng (ChoiceOption, ChoiceRow). */
interface ChoiceTextProps {
  title: string;
  description?: string | readonly string[];
  note?: ReactNode;
  tag?: string;
  aside?: ReactNode;
}

/**
 * Phần chữ của một dòng: tên đậm, dòng mô tả nhỏ (kèm note), nhãn, cột cuối.
 * @param props  xem ChoiceTextProps
 * @returns      các phần tử nằm trong dòng
 */
function ChoiceText({ title, description, note, tag, aside }: ChoiceTextProps) {
  return (
    <>
      <span className={styles.text}>
        <b>{title}</b>
        {typeof description === 'string' && (
          <small>
            {description}
            {note && <> {note}</>}
          </small>
        )}
        {Array.isArray(description) &&
          description.map((line) => (
            <small key={line} className={styles.bullet}>
              {line}
            </small>
          ))}
      </span>
      {tag && <span className={styles.tag}>{tag}</span>}
      {aside && <span className={styles.aside}>{aside}</span>}
    </>
  );
}

/**
 * Một lựa chọn: ô tích / nút tròn, tên đậm, dòng mô tả nhỏ.
 * @param title        tên lựa chọn, vd "Riêng tư"
 * @param description  dòng mô tả, vd "Chỉ vào được khi có lời mời."; nhiều dòng (vd mô tả quyền) thì mỗi dòng một gạch đầu dòng; bỏ trống = chỉ có tên
 * @param note         thứ thêm cuối dòng mô tả, vd nhãn Mất tệp
 * @param tag          nhãn cuối lựa chọn, vd "Mới" (.newTag của bản mẫu)
 * @param aside        cột cuối lựa chọn, vd nút + Thêm đoạn trích của ô Nguồn (≤ 480px: xuống hàng dưới tên)
 * @param inputProps   thuộc tính của <input> (type 'radio' | 'checkbox', value, và register của React Hook Form)
 * @returns            <label>
 */
export function ChoiceOption({ title, description, note, tag, aside, ...inputProps }: ChoiceTextProps & ComponentProps<'input'>) {
  return (
    <label className={styles.choice}>
      <input {...inputProps} />
      <ChoiceText title={title} description={description} note={note} tag={tag} aside={aside} />
    </label>
  );
}

/**
 * Khung các dòng chỉ xem, cùng dáng danh sách lựa chọn (vd nguồn, tệp riêng của tổ hợp đang chọn ở ô Nguồn; .grpSrcList của bản mẫu): cao tối đa 264px, cuộn bên trong.
 * @param label     tên khung cho trình đọc màn hình
 * @param children  các ChoiceRow
 * @returns         <div role="group">
 */
export function ChoiceRows({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className={`${styles.list} ${styles.scroll}`} role="group" aria-label={label}>
      {children}
    </div>
  );
}

/**
 * Một dòng chỉ xem trong ChoiceRows: tên, dòng mô tả, nhãn, cột cuối như ChoiceOption, không có ô chọn.
 * @param props  xem ChoiceTextProps
 * @returns      <div>
 */
export function ChoiceRow(props: ChoiceTextProps) {
  return (
    <div className={`${styles.choice} ${styles.row}`}>
      <ChoiceText {...props} />
    </div>
  );
}
