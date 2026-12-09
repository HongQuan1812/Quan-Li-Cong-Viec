/* Ô trả lời một trường của nhóm (như answerInput của bản mẫu): Chọn một / Chọn nhiều hiện các lựa chọn (nút tròn / ô vuông),
   kiểu khác như ô nhập của hồ sơ Tôi (ProfileValueInput), kèm chữ gợi ý của trường; Tệp theo định dạng, dung lượng của trường.
   Dùng ở hộp điền thông tin và hộp thêm giá trị vào trang Tôi. */
import { isChoiceInfoKind, profileKindOfInfoField, splitChoiceAnswer, type TeamInfoField } from '@qlcv/shared';
import { ChoiceList, ChoiceOption } from '../../components/ChoiceList';
import { ProfileValueInput, type InfoFileInputProps } from '../profile/ProfileValueInput';

/**
 * Ô trả lời.
 * @param field      trường của nhóm
 * @param name       tên nhóm nút tròn / ô vuông (riêng cho từng ô)
 * @param value      giá trị đang có (Chọn nhiều: các lựa chọn nối ", ")
 * @param onChange   gọi với giá trị mới
 * @param invalid    đang báo lỗi
 * @param readOnly   chỉ xem (câu chọn: các lựa chọn khóa, cái đã chọn tô nền)
 * @param autoFocus  đưa con trỏ vào ô khi mở hộp
 * @param fileInput  kiểu Tệp: tệp đang chọn, đổi tệp, báo lỗi (luật lấy theo trường)
 * @returns          ô nhập
 */
export function InfoAnswerInput({
  field,
  name,
  value,
  onChange,
  invalid,
  readOnly = false,
  autoFocus = false,
  fileInput,
}: {
  field: TeamInfoField;
  name: string;
  value: string;
  onChange: (nextValue: string) => void;
  invalid: boolean;
  readOnly?: boolean;
  autoFocus?: boolean;
  fileInput?: Omit<InfoFileInputProps, 'fileRule'>;
}) {
  if (!isChoiceInfoKind(field.kind)) {
    return (
      <ProfileValueInput
        kind={profileKindOfInfoField(field.kind)}
        value={value}
        onChange={onChange}
        invalid={invalid}
        autoFocus={autoFocus}
        placeholder={field.placeholder}
        fileInput={fileInput && { ...fileInput, fileRule: { accept: field.accept, maxMB: field.maxMB } }}
      />
    );
  }

  // Chọn một: nút tròn · Chọn nhiều: ô vuông, giữ thứ tự lựa chọn của nhóm
  const multiple = field.kind === 'multi';
  const picked = multiple ? splitChoiceAnswer(value) : [value];

  /**
   * Bấm một lựa chọn.
   * @param option   lựa chọn
   * @param checked  đang được tích (Chọn nhiều)
   */
  function toggle(option: string, checked: boolean) {
    if (!multiple) return onChange(option);
    onChange(field.options.filter((candidate) => (candidate === option ? checked : picked.includes(candidate))).join(', '));
  }

  return (
    <ChoiceList label={field.label} hideLabel readOnly={readOnly} invalid={invalid}>
      {field.options.map((option) => (
        <ChoiceOption
          key={option}
          title={option}
          type={multiple ? 'checkbox' : 'radio'}
          name={name}
          value={option}
          checked={picked.includes(option)}
          onChange={(event) => toggle(option, event.target.checked)}
        />
      ))}
    </ChoiceList>
  );
}
