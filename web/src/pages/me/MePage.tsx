/* Trang Tôi (#/toi, docs 08): hồ sơ của mình, nhóm lấy thông tin thành viên từ đây.
   Bên trái khung Hồ sơ: Họ tên (sửa được, như Cổng), Email (khóa, lấy từ tài khoản), rồi các trường; mỗi trường nhiều giá trị,
   ★ chọn giá trị chính, nhãn, sửa / xóa. Hai trường Số điện thoại, CCCD luôn có, không đổi tên, không xóa được; CCCD che, bấm Hiện để xem.
   Bên phải khung Tóm tắt (InfoPanel như Cổng): mục Tài khoản, mục Nhóm (các nhóm mình ở, vai trò của mình).
   Bước 3e thêm vào mục Nhóm thông tin đã cung cấp (Đủ / Thiếu), và nhóm đang dùng mỗi giá trị;
   bước Google Drive thêm mục Google Drive.
   Thêm, sửa, ★ lưu ngay; xóa trường / giá trị chờ 10 giây hoàn tác (dòng chờ xóa mờ đi, hoàn tác thì chớp sáng). */
import { useState, type ReactNode } from 'react';
import {
  PROFILE_FIELD_KIND_LABEL,
  PROFILE_MESSAGES,
  formatDate,
  formatPhone,
  type ProfileField,
  type ProfileFieldKind,
  type ProfileValue,
} from '@qlcv/shared';
import { useDeleteProfileField, useDeleteProfileValue, useMyCccds, useMyProfile, useSetMainProfileValue } from '../../api/profile';
import { Icon } from '../../app/pageIcons';
import { Avatar } from '../../components/Avatar';
import { Button } from '../../components/Button';
import { InfoPanel, InfoPanelColumns, InfoPanelToggle, InfoRowList, PanelSection, useInfoPanel } from '../../components/InfoPanel';
import { LoadError, loadErrorMessage } from '../../components/LoadError';
import { PageHead } from '../../components/PageHead';
import { RefreshButton } from '../../components/RefreshButton';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../features/auth/useAuth';
import { NameDialog } from '../../features/profile/NameDialog';
import { ProfileFieldDialog } from '../../features/profile/ProfileFieldDialog';
import { ProfileValueDialog } from '../../features/profile/ProfileValueDialog';
import { useUndoable } from '../../features/undo/UndoProvider';
import { FLASH_CLASS, flash, useFlashing } from '../../lib/flash';
import pageStyles from '../../styles/page.module.css';
import styles from './MePage.module.css';
import { MyTeamsSection } from './MyTeamsSection';

/** Tên khung bên phải, cũng là chữ trên nút mở khung. */
const SIDE_PANEL_TITLE = 'Tóm tắt';

/** Khóa nhớ ẩn khung ở màn hình rộng, khóa nhớ thu gọn mục Tài khoản. */
const SIDE_PANEL_STORAGE_KEY = 'mePanel.hidden';
const ACCOUNT_SECTION_STORAGE_KEY = 'mePanel.account.collapsed';

/** Khóa chờ xóa / chớp sáng của một trường, một giá trị. */
const fieldKey = (fieldId: string) => `ho-so:truong:${fieldId}`;
const valueKey = (valueId: string) => `ho-so:gia-tri:${valueId}`;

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
          <div className={styles.sectionHead}>
            <div className={styles.titleGroup}>
              <h2 id="profile-title">Hồ sơ</h2>
              <RefreshButton query={profileQuery} label="hồ sơ" size="small" />
            </div>
            <Button variant="primary" onClick={() => setDialog({ kind: 'field', field: null })} disabled={!profileQuery.data}>
              + Thêm trường
            </Button>
          </div>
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
              <ul className={styles.fieldList}>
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
                  side={
                    <span className={styles.lockBadge} title="Lấy từ tài khoản Google, không sửa được">
                      <LockIcon />
                      Tài khoản
                    </span>
                  }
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
              </ul>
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
  return (
    <li className={`${styles.fieldItem} ${locked ? styles.locked : ''}`}>
      <div className={styles.fieldRow}>
        <KindTile kind={kind} />
        <div className={styles.fieldMain}>
          <strong>{label}</strong>
          <div className={styles.fieldSub}>
            <span className={styles.accountValue}>{value}</span>
          </div>
        </div>
        <div className={styles.fieldSide}>{side}</div>
      </div>
    </li>
  );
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
      message: `Xóa trường “${field.label}”`,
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
    <li className={`${styles.fieldItem} ${pendingDelete ? styles.pending : ''} ${flashing ? FLASH_CLASS : ''}`}>
      <div className={styles.fieldRow}>
        <KindTile kind={field.kind} />
        <div className={styles.fieldMain}>
          <strong>{field.label}</strong>
          <div className={styles.fieldSub}>
            <span>{PROFILE_FIELD_KIND_LABEL[field.kind]}</span>
            <span>{field.values.length ? `${field.values.length} giá trị` : 'Chưa có giá trị'}</span>
            {pendingDelete && <span className={styles.pendingLabel}>Đang chờ xóa</span>}
          </div>
        </div>
        <div className={styles.fieldSide}>
          {isCccd && field.values.length > 0 && (
            <Button className={styles.smallButton} aria-pressed={showCccd} disabled={showCccd && cccdsQuery.isFetching} onClick={() => setShowCccd(!showCccd)}>
              {showCccd ? 'Ẩn' : 'Hiện'}
            </Button>
          )}
          <Button className={styles.smallButton} onClick={onAddValue} disabled={pendingDelete}>
            + Giá trị
          </Button>
          {!field.fixedKey && (
            <span className={styles.actions}>
              <IconButton label={`Sửa trường ${field.label}`} onClick={onEditField} disabled={pendingDelete}>
                <EditIcon />
              </IconButton>
              <IconButton label={`Xóa trường ${field.label}`} danger onClick={scheduleDeleteField} disabled={pendingDelete}>
                <TrashIcon />
              </IconButton>
            </span>
          )}
        </div>
      </div>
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
    </li>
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
      message: `Xóa giá trị · ${field.label}`,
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
        <span className={styles.valueText}>{displayValue(field.kind, revealedValue ?? value.value, value.masked && !revealedValue)}</span>
        {value.note && <span className={styles.chip}>{value.note}</span>}
        {pendingDelete && <span className={styles.pendingLabel}>Đang chờ xóa</span>}
      </div>
      <span className={styles.actions}>
        <IconButton label="Sửa giá trị" onClick={onEdit} disabled={disabled || pendingDelete}>
          <EditIcon />
        </IconButton>
        <IconButton label="Xóa giá trị" danger onClick={scheduleDeleteValue} disabled={disabled || pendingDelete}>
          <TrashIcon />
        </IconButton>
      </span>
    </li>
  );
}

/**
 * Chữ hiện cho một giá trị: ngày dd/mm/yyyy, số điện thoại tách nhóm; CCCD che thì hiện nguyên.
 * @param kind    kiểu trường
 * @param value   giá trị
 * @param masked  CCCD đang che
 * @returns       chữ hiện
 */
function displayValue(kind: ProfileFieldKind, value: string, masked: boolean): string {
  if (masked) return value;
  if (kind === 'date') return formatDate(value);
  if (kind === 'phone') return formatPhone(value);
  return value;
}

/* ---------- ô kiểu, nút biểu tượng ---------- */

/** Chữ ngắn hoặc hình trong ô kiểu (như KIND_GLYPH của bản mẫu). */
const KIND_GLYPH: Record<ProfileFieldKind, ReactNode> = {
  text: 'Aa',
  long: '¶',
  amount: '1,5',
  number: '123',
  email: '@',
  date: (
    <Icon size={16} strokeWidth={2}>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M3 10h18M8 3v4M16 3v4" />
    </Icon>
  ),
  phone: (
    <Icon size={16} strokeWidth={2}>
      <rect x="6" y="2" width="12" height="20" rx="2" />
      <path d="M11 18h2" />
    </Icon>
  ),
  file: (
    <Icon size={16} strokeWidth={2}>
      <path d="m21 11-8.6 8.6a5 5 0 0 1-7.1-7.1l8.6-8.6a3.3 3.3 0 0 1 4.7 4.7l-8.6 8.6a1.7 1.7 0 0 1-2.4-2.4L15.5 7" />
    </Icon>
  ),
};

/**
 * Ô vuông nhỏ cho biết kiểu trường.
 * @param kind  kiểu trường
 * @returns     thẻ <span> (trình đọc màn hình bỏ qua)
 */
function KindTile({ kind }: { kind: ProfileFieldKind }) {
  return (
    <span className={styles.kindTile} aria-hidden="true">
      {KIND_GLYPH[kind]}
    </span>
  );
}

/**
 * Nút tròn chỉ có biểu tượng (sửa, xóa).
 * @param label     chữ cho trình đọc màn hình, cũng hiện khi rê chuột
 * @param danger    nút xóa (rê chuột thì đỏ)
 * @param onClick   bấm
 * @param disabled  khóa
 * @param children  biểu tượng
 * @returns         thẻ <button>
 */
function IconButton({
  label,
  danger = false,
  onClick,
  disabled = false,
  children,
}: {
  label: string;
  danger?: boolean;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button type="button" className={`${styles.iconButton} ${danger ? styles.danger : ''}`} aria-label={label} title={label} disabled={disabled} onClick={onClick}>
      {children}
    </button>
  );
}

function EditIcon() {
  return (
    <Icon size={15} strokeWidth={2}>
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z" />
    </Icon>
  );
}

function TrashIcon() {
  return (
    <Icon size={15} strokeWidth={2}>
      <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
    </Icon>
  );
}

function LockIcon() {
  return (
    <Icon size={13} strokeWidth={2}>
      <rect x="5" y="11" width="14" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </Icon>
  );
}
