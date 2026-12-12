/* Hộp Đăng tin / Sửa tin (openPostForm của bản mẫu, docs 11 mục Viết tin), giống nhau ở thẻ Tin tức và Tin của tôi.
   Thuộc nhóm: Cá nhân và các nhóm mình có Đăng tin; chọn sẵn theo chỗ đang đăng; Sửa tin: khóa.
   Chia sẻ cho: các nhóm khác mình có Đăng tin (trừ nhóm ở Thuộc nhóm); sửa tin đổi được, nhóm đã mất Đăng tin không hiện và vẫn giữ chia sẻ.
   Nội dung: chữ thường, giữ xuống dòng. Gắn việc, nguồn, tổ hợp: thứ có sẵn mình xem được, hoặc thêm mới (PostLinkField). Tệp đính kèm: Từ máy (kéo thả, chọn nhiều tệp) / Google Drive (chọn trên Drive thì thêm vào danh sách,
   một tin trộn được cả hai), bấm tên tệp để xem, gỡ tệp. Các ô gom thành khung như form việc: Tin · Gắn việc, nguồn, tổ hợp · Tệp đính kèm.
   Cần nội dung hoặc ít nhất một tệp. Bấm Đăng / Lưu: đóng hộp, chờ 10 giây hoàn tác rồi mới gửi. */
import { useState, type FormEvent } from 'react';
import {
  POST_MESSAGES,
  SOURCE_FILE_ACCEPT,
  SOURCE_FILE_HINT,
  SOURCE_MESSAGES,
  canPostNews,
  postFormErrors,
  sourceFileError,
  teamAccessOf,
  type Post,
  type PostFormErrors,
  type SourceFile,
} from '@qlcv/shared';
import { useMyTeams } from '../../api/teams';
import { Button } from '../../components/Button';
import { Field } from '../../components/Field';
import { FieldGroup } from '../../components/FieldGroup';
import { FileDropZone } from '../../components/FileDropZone';
import { Form } from '../../components/Form';
import { Modal } from '../../components/Modal';
import { Segmented } from '../../components/Segmented';
import { useAuth } from '../auth/useAuth';
import { DriveFilePane } from '../drive/DriveFilePane';
import { FilePreview, type PreviewFile } from '../file-preview/FilePreview';
import { FileList, FileRow } from '../files/FileRow';
import { newFileInfo, newFilePreview, type NewSourceFile } from '../sources/newSourceFile';
import { ShareTeamChoices } from '../sources/ShareTeamChoices';
import { EditedOwnerTeamField, OwnerTeamField } from '../teams/OwnerTeamField';
import { PostLinkField, postLinksValueOf } from './PostLinkField';
import type { PostFormResult } from './usePostActions';
import formStyles from '../tasks/TaskFormDialog.module.css';

/** Mở hộp: đăng tin (chọn sẵn nhóm ở Thuộc nhóm; Cá nhân: null) hoặc sửa một tin. */
export type PostFormTarget = { kind: 'add'; teamId: string | null } | { kind: 'edit'; post: Post };

interface PostFormDialogProps {
  /** đang mở; đóng: null */
  target: PostFormTarget | null;
  onClose: () => void;
  /** bấm Đăng / Lưu (đã kiểm); owner: nhóm sở hữu */
  onSubmit: (owner: Post['team'], result: PostFormResult) => void;
}

/**
 * Hộp Đăng tin / Sửa tin.
 * @param props  xem PostFormDialogProps
 * @returns      hộp thoại
 */
export function PostFormDialog({ target, onClose, onSubmit }: PostFormDialogProps) {
  return (
    <Modal open={!!target} onClose={onClose} title={target?.kind === 'edit' ? 'Sửa tin' : 'Đăng tin'}>
      {target && <PostForm target={target} onClose={onClose} onSubmit={onSubmit} />}
    </Modal>
  );
}

/**
 * Form trong hộp.
 * @param props  xem PostFormDialogProps (target đang mở)
 * @returns      form
 */
function PostForm({ target, onClose, onSubmit }: PostFormDialogProps & { target: PostFormTarget }) {
  const editing = target.kind === 'edit' ? target.post : null;

  // Thuộc nhóm: Cá nhân, rồi các nhóm mình có Đăng tin (sửa: khóa)
  const userId = useAuth().user.id;
  const postTeams = (useMyTeams().data ?? []).filter((team) => canPostNews(teamAccessOf(team, userId)));
  const [teamId, setTeamId] = useState<string | null>(target.kind === 'add' ? target.teamId : editing!.team.personal ? null : editing!.team.id);

  // Chia sẻ cho: nhóm khác mình có Đăng tin; sửa: tích sẵn các nhóm đang được chia sẻ
  const shareTeams = postTeams.filter((team) => team.id !== teamId);
  const [sharedTeamIds, setSharedTeamIds] = useState<string[]>(() => editing?.shared.map((team) => team.id) ?? []);

  const [text, setText] = useState(editing?.text ?? '');
  const [links, setLinks] = useState(() => postLinksValueOf(editing ?? undefined));
  // Tệp đính kèm: lấy từ máy / Google Drive; tệp đang có giữ lại (sửa), tệp mới chọn
  const [fileFrom, setFileFrom] = useState<'device' | 'drive'>('device');
  const [keptFiles, setKeptFiles] = useState<SourceFile[]>(editing?.files ?? []);
  const [newFiles, setNewFiles] = useState<NewSourceFile[]>([]);
  const [previewing, setPreviewing] = useState<PreviewFile | null>(null);
  const [errors, setErrors] = useState<PostFormErrors>({});

  /**
   * Chọn tệp (từ máy hoặc Drive): thêm vào cuối danh sách; tệp sai định dạng, quá cỡ thì báo, không thêm.
   * @param chosen  các tệp vừa chọn / kéo thả
   */
  function pickFiles(chosen: NewSourceFile[]) {
    const fileError = (file: NewSourceFile) => sourceFileError(newFileInfo(file));
    setErrors({ files: chosen.map(fileError).find(Boolean) });
    setNewFiles((files) => [...files, ...chosen.filter((file) => !fileError(file))]);
  }

  /**
   * Bấm Đăng / Lưu: kiểm như máy chủ, đóng hộp, hẹn gửi sau 10 giây.
   * @param event  sự kiện gửi form
   */
  function submit(event: FormEvent) {
    event.preventDefault();
    const found = postFormErrors(text, { kept: keptFiles.length, added: newFiles.map(newFileInfo) });
    setErrors(found);
    if (Object.values(found).some(Boolean)) return;

    // Nhóm sở hữu: sửa thì giữ nguyên; đăng thì theo ô Thuộc nhóm (Cá nhân: nhóm cá nhân)
    const ownerTeam = teamId && postTeams.find((team) => team.id === teamId);
    const owner = editing?.team ?? (ownerTeam ? { id: ownerTeam.id, name: ownerTeam.name, personal: false } : { id: '', name: SOURCE_MESSAGES.personalTeam, personal: true });
    onClose();
    onSubmit(owner, {
      teamId,
      text,
      sharedTeams: shareTeams.filter((team) => sharedTeamIds.includes(team.id)).map((team) => ({ id: team.id, name: team.name, personal: false })),
      keepFileIds: keptFiles.map((file) => file.id),
      files: newFiles,
      ...links,
    });
  }

  return (
    <Form className={formStyles.form} onSubmit={submit}>
      <FieldGroup title="Tin">
        {editing ? (
          <EditedOwnerTeamField team={editing.team} />
        ) : (
          <OwnerTeamField value={teamId} teams={postTeams} hint={POST_MESSAGES.ownerHint} onChange={setTeamId} />
        )}
        {shareTeams.length > 0 && (
          <ShareTeamChoices label="Chia sẻ cho" hint={POST_MESSAGES.shareHint} teams={shareTeams} checked={sharedTeamIds} onChange={setSharedTeamIds} />
        )}
        <Field label="Nội dung" error={errors.text}>
          <textarea
            rows={6}
            placeholder="Viết tin cho nhóm…"
            value={text}
            aria-invalid={!!errors.text}
            autoFocus
            onChange={(event) => {
              setText(event.target.value);
              setErrors((now) => ({ ...now, text: undefined }));
            }}
          />
        </Field>
      </FieldGroup>

      <PostLinkField value={links} teamId={teamId} onChange={setLinks} />

      <FieldGroup title="Tệp đính kèm" collapsible filled={keptFiles.length + newFiles.length > 0}>
        <Field label="Tệp đính kèm" hideLabel hint={POST_MESSAGES.filesHint} error={errors.files} tag="div">
          <Segmented
            name="post-file-from"
            label="Lấy tệp từ"
            options={[
              ['device', 'Từ máy'],
              ['drive', 'Google Drive'],
            ]}
            value={fileFrom}
            onChange={setFileFrom}
            fill
          />
          {fileFrom === 'device' ? (
            <FileDropZone
              accept={SOURCE_FILE_ACCEPT}
              hint={SOURCE_FILE_HINT}
              invalid={!!errors.files}
              onFiles={(chosenFiles) => pickFiles([...chosenFiles].map((upload) => ({ kind: 'upload', upload })))}
            />
          ) : (
            <DriveFilePane onPick={(picked) => pickFiles([{ kind: 'drive', picked }])} />
          )}
          {keptFiles.length + newFiles.length > 0 && (
            <FileList label="Các tệp đã chọn">
              {keptFiles.map((file) => (
                <FileRow key={file.id} file={file} onOpen={() => setPreviewing(file)} onRemove={() => setKeptFiles((files) => files.filter((one) => one !== file))} />
              ))}
              {newFiles.map((file, index) => (
                <FileRow
                  key={`${newFileInfo(file).name}:${index}`}
                  file={newFilePreview(file)}
                  onOpen={() => setPreviewing(newFilePreview(file))}
                  onRemove={() => {
                    setNewFiles((files) => files.filter((one) => one !== file));
                    setErrors((now) => ({ ...now, files: undefined }));
                  }}
                />
              ))}
            </FileList>
          )}
        </Field>
      </FieldGroup>

      <FilePreview file={previewing} onClose={() => setPreviewing(null)} />

      <div className={formStyles.actions}>
        <Button variant="ghost" onClick={onClose}>
          Hủy
        </Button>
        <Button variant="primary" type="submit">
          {editing ? 'Lưu' : 'Đăng'}
        </Button>
      </div>
    </Form>
  );
}
