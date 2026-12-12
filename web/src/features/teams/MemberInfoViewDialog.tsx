/* Hộp xem thông tin một thành viên (openMemberFillForm của bản mẫu, chế độ xem; docs 08): như xem lá đơn.
   Họ tên, Email, rồi từng trường: câu trả lời trong khung xám, câu chọn hiện các lựa chọn (khóa), tệp là dòng tệp (bấm để xem), trường bắt buộc chưa điền ghi "Thiếu".
   Thông tin người khác không ai sửa được. Mở từ bảng thành viên (Xem thông tin) và khung Chờ xử lí (người xin vào). */
import { isChoiceInfoKind, type MemberInfoAnswer, type TeamInfoField } from '@qlcv/shared';
import { useMemberInfo } from '../../api/memberInfo';
import { InfoRowList } from '../../components/InfoPanel';
import { LoadError, loadErrorMessage } from '../../components/LoadError';
import { Modal } from '../../components/Modal';
import { formatInfoValue } from '../../lib/format';
import { InfoFileRow } from '../profile/InfoFileView';
import { InfoAnswerInput } from './InfoAnswerInput';
import styles from './MemberInfoDialog.module.css';
import { QuestionLabel } from './MyInfoDialog';

/**
 * Hộp xem thông tin.
 * @param teamId    id nhóm
 * @param teamName  tên nhóm (tiêu đề)
 * @param person    người cần xem (id, họ tên); null = đóng
 * @param onClose   gọi khi đóng
 * @returns         hộp thoại
 */
export function MemberInfoViewDialog({
  teamId,
  teamName,
  person,
  onClose,
}: {
  teamId: string;
  teamName: string;
  person: { id: string; name: string } | null;
  onClose: () => void;
}) {
  const sheetQuery = useMemberInfo(teamId, person?.id ?? null);
  const sheet = sheetQuery.data;
  const loadError = loadErrorMessage(sheetQuery);

  return (
    <Modal open={person !== null} onClose={onClose} title={`Thông tin của ${person?.name ?? ''} · ${teamName}`}>
      {loadError ? (
        <LoadError message={loadError} />
      ) : !sheet ? (
        <p className={styles.lead}>Đang tải…</p>
      ) : (
        <div className={styles.form}>
          <InfoRowList
            rows={[
              ['Họ tên', sheet.user.name],
              ['Email', sheet.user.email],
            ]}
          />
          {sheet.fields.length === 0 ? (
            <p className={styles.empty}>Nhóm chưa yêu cầu thông tin nào.</p>
          ) : (
            sheet.fields.map((field) => <ViewQuestion key={field.id} field={field} answer={sheet.answers[field.id]} />)
          )}
          <p className={styles.lead}>Chỉ chính chủ sửa được.</p>
        </div>
      )}
    </Modal>
  );
}

/**
 * Một trường ở chế độ xem: tên · mô tả · câu trả lời (khung xám, hoặc các lựa chọn khóa) · "Thiếu" nếu bắt buộc mà chưa điền.
 * @param field   trường của nhóm
 * @param answer  câu trả lời; chưa điền: undefined
 * @returns       khối câu hỏi
 */
function ViewQuestion({ field, answer }: { field: TeamInfoField; answer: MemberInfoAnswer | undefined }) {
  return (
    <div className={styles.question} role="group" aria-labelledby={`info-${field.id}`}>
      <QuestionLabel field={field} />
      {field.help && <small className={styles.help}>{field.help}</small>}
      {isChoiceInfoKind(field.kind) ? (
        <InfoAnswerInput field={field} name={`view-${field.id}`} value={answer?.value ?? ''} onChange={() => undefined} invalid={false} readOnly />
      ) : answer?.file ? (
        <InfoFileRow file={answer.file} />
      ) : answer ? (
        <p className={styles.readBox}>
          {formatInfoValue(field.kind, answer.value)}
          {answer.note && <span className={styles.chip}>{answer.note}</span>}
        </p>
      ) : (
        <p className={`${styles.readBox} ${styles.emptyValue}`}>—</p>
      )}
      {!answer && field.required && <small className={styles.need}>Thiếu</small>}
    </div>
  );
}
