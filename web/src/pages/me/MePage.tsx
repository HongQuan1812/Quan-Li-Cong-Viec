/* Trang Tôi (#/toi, docs 08): hồ sơ của mình, nhóm lấy thông tin thành viên từ đây.
   Bên trái khung Hồ sơ: Họ tên (sửa được, như Cổng), Email (khóa, lấy từ tài khoản), rồi các trường; mỗi trường nhiều giá trị,
   ★ chọn giá trị chính, nhãn, sửa / xóa. Hai trường Số điện thoại, CCCD luôn có, không đổi tên, không xóa được; CCCD che, bấm Hiện để xem.
   Mỗi giá trị ghi các nhóm đang dùng (bấm để mở thẻ Thiết lập của nhóm); xóa giá trị / trường nhóm đang dùng thì báo nhóm nào sẽ thiếu trường nào.
   Bên phải khung Tóm tắt (InfoPanel như Cổng): mục Tài khoản, mục Nhóm (các nhóm mình ở, vai trò của mình, thông tin đã cung cấp: Đủ / Thiếu),
   mục Google Drive (tài khoản Drive đã kết nối).
   Thêm, sửa, ★ lưu ngay; xóa trường / giá trị chờ 10 giây hoàn tác (dòng chờ xóa mờ đi, hoàn tác thì chớp sáng). */
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import {
  PROFILE_FIELD_KIND_LABEL,
  PROFILE_MESSAGES,
  type ProfileField,
  type ProfileFieldKind,
  type ProfileValue,
} from '@qlcv/shared';
import { useDeleteProfileField, useDeleteProfileValue, useMyCccds, useMyProfile, useSetMainProfileValue } from '../../api/profile';
import { TeamIcon } from '../../app/pageIcons';
import { teamPagePath } from '../../app/paths';
import { Avatar } from '../../components/Avatar';
import { Button } from '../../components/Button';
import { EditIcon, FieldList, FieldRow, IconButton, IconButtons, LockBadge, TrashIcon } from '../../components/FieldList';
import { InfoPanel, InfoPanelColumns, InfoPanelToggle, InfoRowList, PanelSection, useInfoPanel } from '../../components/InfoPanel';
import { LoadError, loadErrorMessage } from '../../components/LoadError';
import { PageHead } from '../../components/PageHead';
import { RefreshButton } from '../../components/RefreshButton';
import { SectionHead } from '../../components/SectionHead';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../features/auth/useAuth';
import { NameDialog } from '../../features/profile/NameDialog';
import { ProfileFieldDialog } from '../../features/profile/ProfileFieldDialog';
import { ProfileValueDialog } from '../../features/profile/ProfileValueDialog';
import { useUndoable } from '../../features/undo/UndoProvider';
import { FLASH_CLASS, flash, useFlashing } from '../../lib/flash';
import { formatInfoValue } from '../../lib/format';
import { InfoFileName } from '../../features/profile/InfoFileView';
import pageStyles from '../../styles/page.module.css';
import styles from './MePage.module.css';
import { MyDriveSection } from './MyDriveSection';
import { MyTeamsSection } from './MyTeamsSection';

/** Tên khung bên phải, cũng là chữ trên nút mở khung. */
const SIDE_PANEL_TITLE = 'Tóm tắt';

/** Khóa nhớ ẩn khung ở màn hình rộng, khóa nhớ thu gọn mục Tài khoản. */
const SIDE_PANEL_STORAGE_KEY = 'mePanel.hidden';
const ACCOUNT_SECTION_STORAGE_KEY = 'mePanel.account.collapsed';

/** Khóa chờ xóa / chớp sáng của một trường, một giá trị. */
const fieldKey = (fieldId: string) => `ho-so:truong:${fieldId}`;
const valueKey = (valueId: string) => `ho-so:gia-tri:${valueId}`;

/**
 * Câu báo khi xóa giá trị nhóm đang dùng: nhóm nào sẽ thiếu trường nào.
 * @param uses  chỗ nhóm đang dùng các giá trị sắp xóa
 * @returns     vd " Phòng Đào tạo sẽ thiếu “Số điện thoại”."; không nhóm nào dùng: ''
 */
const lostInfoNote = (uses: ProfileValue['usedBy']) => (uses.length ? ` ${uses.map((use) => `${use.teamName} sẽ thiếu “${use.fieldLabel}”`).join(', ')}.` : '');

/* Hộp đang mở: họ tên · thêm / sửa trường · thêm / sửa giá trị */
type OpenDialog =
  | { kind: 'name' }
  | { kind: 'field'; field: ProfileField | null }
  | { kind: 'value'; field: ProfileField; value: ProfileValue | null }
  | null;

/**
 * Trang Tôi.
 * @returns  đầu trang, khung Hồ sơ, khung Tóm tắt, các hộp thoại
 */
export function MePage() {
  const { user } = useAuth();
  const profileQuery = useMyProfile();
  const sidePanel = useInfoPanel(SIDE_PANEL_STORAGE_KEY);
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const fields = profileQuery.data?.fields ?? [];
  const valueCount = fields.reduce((count, field) => count + field.values.length, 0);
  const loadError = loadErrorMessage(profileQuery);

  return (
    <div className={pageStyles.page}>
      <PageHead
        title="Tôi"
        lead="Hồ sơ của bạn. Nhóm lấy thông tin thành viên từ đây."
        actions={<InfoPanelToggle panel={sidePanel} label={SIDE_PANEL_TITLE} />}
      />

      <InfoPanelColumns panel={sidePanel}>
        {/* Khung Hồ sơ */}
        <section className={`${pageStyles.card} ${styles.profileCard}`} aria-labelledby="profile-title">
          <SectionHead
            title="Hồ sơ"
            titleId="profile-title"
            refresh={<RefreshButton query={profileQuery} label="hồ sơ" size="small" />}
            actions={
              <Button variant="primary" onClick={() => setDialog({ kind: 'field', field: null })} disabled={!profileQuery.data}>
                + Thêm trường
              </Button>
            }
          />
          {loadError ? (
            <div className={styles.message}>
              <LoadError message={loadError} />
            </div>
          ) : !profileQuery.data ? (
            <p className={styles.message}>Đang tải hồ sơ…</p>
          ) : (
            <>
              <p className={styles.note}>
                {fields.length} trường · {valueCount} giá trị. Mỗi trường có thể có nhiều giá trị; nhóm chỉ thấy giá trị được chọn gửi.
              </p>
              <FieldList sideInline>
                <AccountRow
                  kind="text"
                  label="Họ tên"
                  value={user.name}
                  side={
                    <IconButton label="Sửa họ tên" onClick={() => setDialog({ kind: 'name' })}>
                      <EditIcon />
                    </IconButton>
                  }
                />
                <AccountRow
                  kind="email"
                  label="Email"
                  value={user.email}
                  locked
                  side={<LockBadge title="Lấy từ tài khoản Google, không sửa được">Tài khoản</LockBadge>}
                />
                {fields.map((field) => (
                  <FieldBlock
                    key={field.id}
                    field={field}
                    onAddValue={() => setDialog({ kind: 'value', field, value: null })}
                    onEditField={() => setDialog({ kind: 'field', field })}
                    onEditValue={(value) => setDialog({ kind: 'value', field, value })}
                  />
                ))}
              </FieldList>
            </>
          )}
        </section>

        {/* Khung Tóm tắt */}
        <InfoPanel panel={sidePanel} title={SIDE_PANEL_TITLE}>
          <PanelSection title="Tài khoản" storageKey={ACCOUNT_SECTION_STORAGE_KEY}>
            <div className={styles.accountCard}>
              <Avatar name={user.name} size="xl" />
              <div>
                <strong>{user.name}</strong>
                <span>{user.email}</span>
              </div>
            </div>
            <InfoRowList
              rows={[
                ['Số trường', String(fields.length)],
                ['Số giá trị', String(valueCount)],
              ]}
            />
          </PanelSection>
          <MyTeamsSection />
          <MyDriveSection />
        </InfoPanel>
      </InfoPanelColumns>

      <NameDialog open={dialog?.kind === 'name'} currentName={user.name} onClose={() => setDialog(null)} />
      <ProfileFieldDialog
        open={dialog?.kind === 'field'}
        field={dialog?.kind === 'field' ? dialog.field : null}
        allFields={fields}
        onClose={() => setDialog(null)}
      />
      <ProfileValueDialog
        open={dialog?.kind === 'value'}
        field={dialog?.kind === 'value' ? dialog.field : null}
        value={dialog?.kind === 'value' ? dialog.value : null}
        onClose={() => setDialog(null)}
      />
    </div>
  );
}

/**
 * Một dòng lấy từ tài khoản (Họ tên, Email), đứng đầu khung Hồ sơ.
 * @param kind    kiểu, để vẽ ô kiểu
 * @param label   tên dòng
 * @param value   giá trị
 * @param locked  không sửa được (nền xám)
 * @param side    nút / nhãn bên phải
 * @returns       thẻ <li>
 */
function AccountRow({ kind, label, value, locked = false, side }: { kind: ProfileFieldKind; label: string; value: string; locked?: boolean; side: ReactNode }) {
  return <FieldRow kind={kind} title={label} sub={<span className={styles.accountValue}>{value}</span>} side={side} locked={locked} />;
}

/**
 * Một trường của hồ sơ: ô kiểu, tên, kiểu · số giá trị, nút; bên dưới là các giá trị.
 * @param field        trường
 * @param onAddValue   bấm + Giá trị
 * @param onEditField  bấm sửa trường
 * @param onEditValue  bấm sửa một giá trị
 * @returns            thẻ <li>
 */
function FieldBlock({
  field,
  onAddValue,
  onEditField,
  onEditValue,
}: {
  field: ProfileField;
  onAddValue: () => void;
  onEditField: () => void;
  onEditValue: (value: ProfileValue) => void;
}) {
  const toast = useToast();
  const undoable = useUndoable();
  const deleteField = useDeleteProfileField();
  const flashing = useFlashing(fieldKey(field.id));
  const pendingDelete = undoable.isPending(fieldKey(field.id));
  // CCCD: bấm Hiện thì tải số đầy đủ
  const [showCccd, setShowCccd] = useState(false);
  const cccdsQuery = useMyCccds(showCccd);
  const isCccd = field.fixedKey === 'cccd';

  /** Bấm xóa trường: chờ 10 giây hoàn tác rồi mới xóa. */
  function scheduleDeleteField() {
    undoable.run({
      key: fieldKey(field.id),
      message: `Xóa trường “${field.label}”.${lostInfoNote(field.values.flatMap((value) => value.usedBy))}`,
      perform: async () => {
        try {
          await deleteField.mutateAsync(field.id);
          toast(PROFILE_MESSAGES.fieldDeleted(field.label), 'success');
        } catch (error) {
          toast(error instanceof Error ? error.message : PROFILE_MESSAGES[422], 'error');
        }
      },
      onUndo: () => flash([fieldKey(field.id)]),
    });
  }

  return (
    <FieldRow
      kind={field.kind}
      title={field.label}
      className={`${pendingDelete ? styles.pending : ''} ${flashing ? FLASH_CLASS : ''}`}
      sub={
        <>
          <span>{PROFILE_FIELD_KIND_LABEL[field.kind]}</span>
          <span>{field.values.length ? `${field.values.length} giá trị` : 'Chưa có giá trị'}</span>
          {pendingDelete && <span className={styles.pendingLabel}>Đang chờ xóa</span>}
        </>
      }
      side={
        <>
          {isCccd && field.values.length > 0 && (
            <Button className={styles.smallButton} aria-pressed={showCccd} disabled={showCccd && cccdsQuery.isFetching} onClick={() => setShowCccd(!showCccd)}>
              {showCccd ? 'Ẩn' : 'Hiện'}
            </Button>
          )}
          {/* màn hình hẹp: chỉ còn dấu +, nút tròn, để nút nằm cùng hàng tên trường */}
          <Button className={`${styles.smallButton} ${styles.addValue}`} aria-label={`Thêm giá trị vào ${field.label}`} title="Thêm giá trị" onClick={onAddValue} disabled={pendingDelete}>
            <span className={styles.addValueText}>+ Giá trị</span>
            <svg className={styles.addValueIcon} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
              <path d="M12 5v14M5 12h14" />
            </svg>
          </Button>
          {!field.fixedKey && (
            <IconButtons>
              <IconButton label={`Sửa trường ${field.label}`} onClick={onEditField} disabled={pendingDelete}>
                <EditIcon />
              </IconButton>
              <IconButton label={`Xóa trường ${field.label}`} danger onClick={scheduleDeleteField} disabled={pendingDelete}>
                <TrashIcon />
              </IconButton>
            </IconButtons>
          )}
        </>
      }
    >
      {field.values.length > 0 && (
        <ul className={styles.valueList}>
          {field.values.map((value, index) => (
            <ValueRow
              key={value.id}
              field={field}
              value={value}
              isMain={index === 0}
              showStar={field.values.length > 1}
              revealedValue={showCccd ? cccdsQuery.data?.[value.id] : undefined}
              disabled={pendingDelete}
              onEdit={() => onEditValue(value)}
            />
          ))}
        </ul>
      )}
    </FieldRow>
  );
}

/**
 * Một giá trị: ★ (khi có từ 2 giá trị), giá trị + nhãn, nút sửa / xóa.
 * @param field          trường của giá trị
 * @param value          giá trị
 * @param isMain         là giá trị chính
 * @param showStar       hiện ★ (trường có từ 2 giá trị)
 * @param revealedValue  CCCD đầy đủ khi đang Hiện; không có thì hiện như máy chủ trả (che)
 * @param disabled       trường đang chờ xóa
 * @param onEdit         bấm sửa
 * @returns              thẻ <li>
 */
function ValueRow({
  field,
  value,
  isMain,
  showStar,
  revealedValue,
  disabled,
  onEdit,
}: {
  field: ProfileField;
  value: ProfileValue;
  isMain: boolean;
  showStar: boolean;
  revealedValue: string | undefined;
  disabled: boolean;
  onEdit: () => void;
}) {
  const toast = useToast();
  const undoable = useUndoable();
  const deleteValue = useDeleteProfileValue();
  const setMainValue = useSetMainProfileValue();
  const flashing = useFlashing(valueKey(value.id));
  const pendingDelete = undoable.isPending(valueKey(value.id));
  const starLabel = isMain ? 'Giá trị chính' : 'Đặt làm giá trị chính';

  /** Bấm xóa giá trị: chờ 10 giây hoàn tác rồi mới xóa. */
  function scheduleDeleteValue() {
    undoable.run({
      key: valueKey(value.id),
      message: `Xóa giá trị · ${field.label}.${lostInfoNote(value.usedBy)}`,
      perform: async () => {
        try {
          await deleteValue.mutateAsync(value.id);
          toast(PROFILE_MESSAGES.valueDeleted, 'success');
        } catch (error) {
          toast(error instanceof Error ? error.message : PROFILE_MESSAGES[422], 'error');
        }
      },
      onUndo: () => flash([valueKey(value.id)]),
    });
  }

  /** Bấm ★: đặt làm giá trị chính (lưu ngay), xong thì dòng chớp sáng. */
  function makeMain() {
    setMainValue.mutate(value.id, {
      onSuccess: () => flash([valueKey(value.id)]),
      onError: (error) => toast(error.message, 'error'),
    });
  }

  return (
    <li className={`${styles.valueRow} ${showStar ? styles.withStar : ''} ${pendingDelete ? styles.pending : ''} ${flashing ? FLASH_CLASS : ''}`}>
      {showStar && (
        <button
          type="button"
          className={`${styles.star} ${isMain ? styles.starOn : ''}`}
          aria-label={starLabel}
          aria-pressed={isMain}
          title={starLabel}
          disabled={isMain || disabled || pendingDelete || setMainValue.isPending}
          onClick={makeMain}
        >
          ★
        </button>
      )}
      <div className={styles.valueMain}>
        <span className={styles.valueText}>
          {value.file ? <InfoFileName file={value.file} /> : formatInfoValue(field.kind, revealedValue ?? value.value, value.masked && !revealedValue)}
        </span>
        {value.note && <span className={styles.chip}>{value.note}</span>}
        {pendingDelete && <span className={styles.pendingLabel}>Đang chờ xóa</span>}
      </div>
      <div className={styles.uses}>
        {value.usedBy.length ? (
          value.usedBy.map((use) => (
            <Link
              key={`${use.teamId}-${use.fieldLabel}`}
              to={teamPagePath(use.teamId, 'settings')}
              className={styles.useChip}
              title={`Nhóm ${use.teamName} · trường “${use.fieldLabel}”`}
            >
              <TeamIcon size={12} strokeWidth={2.2} />
              {use.teamName}
            </Link>
          ))
        ) : (
          <span className={styles.useNone}>Chưa nhóm nào dùng</span>
        )}
      </div>
      <IconButtons className={styles.valueActions}>
        <IconButton label="Sửa giá trị" onClick={onEdit} disabled={disabled || pendingDelete}>
          <EditIcon />
        </IconButton>
        <IconButton label="Xóa giá trị" danger onClick={scheduleDeleteValue} disabled={disabled || pendingDelete}>
          <TrashIcon />
        </IconButton>
      </IconButtons>
    </li>
  );
}
