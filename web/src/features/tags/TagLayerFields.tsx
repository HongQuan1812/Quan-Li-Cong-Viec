/* Các ô tag của form việc, nguồn, tổ hợp (docs 04, mục Tag công việc · docs 06, mục Tag nguồn): mỗi nhóm của mình một ô "Tag nhóm <tên>"
   (danh sách tag của nhóm đó), rồi ô "Tag cá nhân" (chỉ mình thấy). Ô của nhóm mình không gắn được thì khóa; Tag cá nhân luôn đổi được.
   Người gắn được gõ tên mới ngay trong ô; tag mới chỉ lưu khi bấm Thêm / Lưu của form (máy chủ tạo). */
import { TAG_MESSAGES, tagLayerLabel, type Tag, type TagInput, type TagKind } from '@qlcv/shared';
import { useTags } from '../../api/tags';
import { Field } from '../../components/Field';
import { TagPicker } from '../../components/TagPicker';
import { tagLayerKey, type TagLayer, type TagValues } from './tagLayers';

/** Dòng gợi ý dưới ô tag của nhóm (đổi được), theo loại. */
const TEAM_HINT: Record<TagKind, string> = {
  task: 'Gắn tag theo mảng (VD: Khảo thí, Tuyển sinh) để lọc cho dễ; gắn được nhiều tag. Bỏ trống được.',
  source: 'Tag nguồn của nhóm, dùng chung cho nguồn và tổ hợp.',
};

interface TagLayerFieldsProps {
  kind: TagKind;
  /** các ô, theo thứ tự hiện (ô đầu: ô của nhóm sở hữu, nhận lỗi của form) */
  layers: readonly TagLayer[];
  /** các tag đang chọn ở từng ô (khóa: tagLayerKey) */
  values: TagValues;
  onChange: (key: string, tags: TagInput[]) => void;
  /** lỗi ô tag của form (hiện ở ô đầu) */
  error?: string;
}

/**
 * Các ô tag.
 * @param props  xem TagLayerFieldsProps
 * @returns      các ô có nhãn
 */
export function TagLayerFields({ kind, layers, values, onChange, error }: TagLayerFieldsProps) {
  return layers.map((layer, index) => {
    const key = tagLayerKey(layer);
    return <TagLayerField key={key} kind={kind} layer={layer} value={values[key] ?? []} onChange={(tags) => onChange(key, tags)} error={index === 0 ? error : undefined} />;
  });
}

interface TagLayerFieldProps {
  kind: TagKind;
  layer: TagLayer;
  value: readonly TagInput[];
  onChange: (tags: TagInput[]) => void;
  error?: string;
}

/**
 * Một ô tag: danh sách của nhóm đó / tag cá nhân.
 * @param props  xem TagLayerFieldProps
 * @returns      ô có nhãn
 */
function TagLayerField({ kind, layer, value, onChange, error }: TagLayerFieldProps) {
  const list = useTags(kind, layer.team ? { teamId: layer.team.id } : 'mine').data;
  const label = tagLayerLabel(layer.team?.name ?? null);
  const hint = !layer.team ? TAG_MESSAGES.personalHint : layer.locked ? TAG_MESSAGES.teamLocked[kind] : TEAM_HINT[kind];

  // Tag đang gắn chưa có trong danh sách (đang tải) vẫn hiện tên
  const tags: Tag[] = [...(list?.tags ?? [])];
  for (const tag of layer.current) if (!tags.some((listed) => listed.id === tag.id)) tags.push(tag);

  return (
    <Field label={label} tag="div" hint={hint} error={error}>
      <TagPicker label={label} tags={tags} value={value} onChange={onChange} canCreate={!layer.locked && !!list?.canEdit} disabled={layer.locked} invalid={!!error} />
    </Field>
  );
}
