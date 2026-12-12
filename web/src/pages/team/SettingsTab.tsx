/* Thẻ Thiết lập của nhóm (theo roles.js của bản mẫu, docs 08): mọi thành viên xem được; thêm, sửa, xóa cần quyền Sửa thiết lập.
   Khung Danh sách vai trò: bảng Vai trò · Quyền · Số người (tìm, Sắp xếp, Lọc, phân trang trong trình duyệt), Sửa / Xóa (vai trò còn người,
   vai trò cuối cùng: Xóa khóa kèm lí do). Thêm, sửa, xóa vai trò chờ 10 giây hoàn tác.
   Khung Thông tin thành viên phải cung cấp: Họ tên, Email luôn có; các trường của nhóm (kiểu, định dạng và dung lượng tệp, mô tả, các lựa chọn, Bắt buộc), sửa / bỏ.
   Thêm, sửa trường lưu ngay, xong thì báo số thành viên đang thiếu thông tin; bỏ trường chờ 10 giây hoàn tác. */
import { useMemo, useState, type ReactNode } from 'react';
import {
  TEAM_INFO_FIELD_KIND_LABEL,
  TEAM_MESSAGES,
  TEAM_PERMISSION_LABEL,
  canEditTeamSettings,
  infoFileHint,
  roleRemoveBlock,
  type Team,
  type TeamInfoField,
  type TeamRole,
} from '@qlcv/shared';
import { useTeam } from '../../api/teams';
import { Button } from '../../components/Button';
import { EditIcon, FieldList, FieldRow, IconButton, IconButtons, LockBadge, TrashIcon } from '../../components/FieldList';
import { RefreshButton } from '../../components/RefreshButton';
import { HeaderCell } from '../../components/table/HeaderCell';
import { Highlight } from '../../components/table/Highlight';
import { Pager } from '../../components/table/Pager';
import { TableToolbar } from '../../components/table/TableToolbar';
import { filterOptionsOf, type TableField } from '../../components/table/tableTools';
import { useTableTools } from '../../components/table/useTableTools';
import { InfoFieldDialog } from '../../features/teams/InfoFieldDialog';
import { RoleDialog } from '../../features/teams/RoleDialog';
import { infoFieldUndoKey, roleUndoKey, useSettingsActions } from '../../features/teams/useSettingsActions';
import { useUndoable } from '../../features/undo/UndoProvider';
import { FLASH_CLASS, useFlashing } from '../../lib/flash';
import tableStyles from '../../components/table/table.module.css';
import styles from './SettingsTab.module.css';
import { ListCard } from '../../components/ListCard';
import { useTeamOutlet } from './teamOutlet';

/** Số vai trò mỗi trang. */
const PAGE_SIZE = 10;

/** Chữ ở cột Quyền khi vai trò không có quyền nào (như bản mẫu). */
const NO_PERMISSION_TEXT = 'Chỉ việc của mình';

/** Các cột của bảng vai trò (tìm theo tên vai trò, quyền). Chưa sắp xếp thì theo thứ tự ở thẻ Thiết lập. */
const ROLE_LIST_FIELDS: TableField<TeamRole>[] = [
  { key: 'name', label: 'Vai trò', type: 'text', getValue: (role) => role.name },
  {
    key: 'permissions',
    label: 'Quyền',
    type: 'text',
    getValue: (role) => (role.permissions.length ? role.permissions.map((permission) => TEAM_PERMISSION_LABEL[permission]).join(', ') : NO_PERMISSION_TEXT),
  },
  { key: 'memberCount', label: 'Số người', type: 'number', getValue: (role) => role.memberCount },
];

/* Hộp đang mở: thêm / sửa vai trò · thêm / sửa trường */
type OpenDialog = { kind: 'role'; role: TeamRole | null } | { kind: 'field'; field: TeamInfoField | null } | null;

/**
 * Thẻ Thiết lập.
 * @returns  khung Danh sách vai trò, khung Thông tin thành viên phải cung cấp, dòng ghi chú
 */
export function SettingsTab() {
  const { team, access } = useTeamOutlet();
  const teamQuery = useTeam(team.id);
  const canEdit = canEditTeamSettings(access);
  const { scheduleSaveRole, scheduleDeleteRole, scheduleRemoveInfoField } = useSettingsActions(team.id);
  const [dialog, setDialog] = useState<OpenDialog>(null);

  return (
    <>
      <RolesCard
        team={team}
        canEdit={canEdit}
        refresh={<RefreshButton query={teamQuery} label="danh sách vai trò" size="small" />}
        onAdd={() => setDialog({ kind: 'role', role: null })}
        onEdit={(role) => setDialog({ kind: 'role', role })}
        onDelete={scheduleDeleteRole}
      />
      <InfoFieldsCard
        team={team}
        canEdit={canEdit}
        refresh={<RefreshButton query={teamQuery} label="thông tin thành viên phải cung cấp" size="small" />}
        onAdd={() => setDialog({ kind: 'field', field: null })}
        onEdit={(field) => setDialog({ kind: 'field', field })}
        onRemove={scheduleRemoveInfoField}
      />
      <p className={styles.foot}>
        Xóa nhóm, chuyển chủ nhóm: chỉ chủ nhóm ({team.owner?.name ?? TEAM_MESSAGES.ownerVoting}).{canEdit ? '' : ' Chỉ xem. Cần quyền Sửa thiết lập để sửa.'}
      </p>

      <RoleDialog
        open={dialog?.kind === 'role'}
        team={team}
        role={dialog?.kind === 'role' ? dialog.role : null}
        onClose={() => setDialog(null)}
        onSubmit={(role, roleInput) => {
          setDialog(null);
          scheduleSaveRole(role, roleInput);
        }}
      />
      <InfoFieldDialog open={dialog?.kind === 'field'} teamId={team.id} field={dialog?.kind === 'field' ? dialog.field : null} onClose={() => setDialog(null)} />
    </>
  );
}

/* ---------- Danh sách vai trò ---------- */

interface RolesCardProps {
  team: Team;
  canEdit: boolean;
  refresh: ReactNode;
  onAdd: () => void;
  onEdit: (role: TeamRole) => void;
  onDelete: (role: TeamRole) => void;
}

/**
 * Khung Danh sách vai trò: bảng có tìm, Sắp xếp, Lọc, phân trang; người sửa được thì có + Thêm vai trò, Sửa, Xóa.
 * @param props  xem RolesCardProps
 * @returns      khung (ListCard)
 */
function RolesCard({ team, canEdit, refresh, onAdd, onEdit, onDelete }: RolesCardProps) {
  const rolesTable = useTableTools({
    tableId: `team.${team.id}.roles`,
    rows: team.roles,
    fields: ROLE_LIST_FIELDS,
    defaultSorting: [],
    pageSize: PAGE_SIZE,
    getRowId: (role) => role.id,
  });
  const filterOptions = useMemo(() => filterOptionsOf(ROLE_LIST_FIELDS, team.roles), [team.roles]);
  const { table, query, sorting, filters } = rolesTable;
  const rows = table.getRowModel().rows;

  return (
    <ListCard
      title="Danh sách vai trò"
      titleId="roles-title"
      count={team.roles.length}
      refresh={refresh}
      actions={
        canEdit && (
          <Button variant="primary" onClick={onAdd}>
            + Thêm vai trò
          </Button>
        )
      }
    >
      <TableToolbar
        fields={ROLE_LIST_FIELDS}
        filterOptions={filterOptions}
        query={query}
        onQueryChange={rolesTable.setQuery}
        searchPlaceholder="Tìm theo tên vai trò, quyền"
        searchLabel="Tìm vai trò"
        sorting={sorting}
        onSortingChange={rolesTable.setSorting}
        defaultSortNote="Bảng đang xếp theo thứ tự vai trò của nhóm."
        filters={filters}
        onFiltersChange={rolesTable.setFilters}
        defaultFilterKey="name"
      />

      <div className={tableStyles.tableWrap}>
        <table className={tableStyles.table}>
          <thead>
            <tr>
              {ROLE_LIST_FIELDS.map((field) => (
                <HeaderCell key={field.key} field={field} sorting={sorting} filters={filters} />
              ))}
              {canEdit && (
                <th>
                  <span className="sr-only">Thao tác</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={ROLE_LIST_FIELDS.length + 1} className={tableStyles.messageCell}>
                  Không có vai trò nào khớp tìm kiếm hoặc bộ lọc.
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <RoleRow key={row.id} team={team} role={row.original} query={query} canEdit={canEdit} onEdit={onEdit} onDelete={onDelete} />
              ))
            )}
          </tbody>
        </table>
      </div>

      <Pager
        pageIndex={table.getState().pagination.pageIndex}
        pageCount={table.getPageCount()}
        pageSize={PAGE_SIZE}
        total={rolesTable.matchedCount}
        unit="vai trò"
        onPageChange={table.setPageIndex}
      />
    </ListCard>
  );
}

/**
 * Một dòng vai trò: tên, các quyền (nhãn), số người, Sửa / Xóa. Đang chờ 10 giây thì mờ đi; xong hoặc hoàn tác thì chớp sáng.
 * @param team      nhóm
 * @param role      vai trò
 * @param query     chữ đang tìm, để tô sáng
 * @param canEdit   có quyền Sửa thiết lập
 * @param onEdit    bấm Sửa
 * @param onDelete  bấm Xóa
 * @returns         <tr>
 */
function RoleRow({ team, role, query, canEdit, onEdit, onDelete }: { team: Team; role: TeamRole; query: string; canEdit: boolean } & Pick<RolesCardProps, 'onEdit' | 'onDelete'>) {
  const undoable = useUndoable();
  const key = roleUndoKey(team.id, role.id);
  const flashing = useFlashing(key);
  const pending = undoable.isPending(key);
  const removeBlock = roleRemoveBlock(role, team.roles.length);

  return (
    <tr className={[flashing ? FLASH_CLASS : '', pending ? styles.pending : ''].filter(Boolean).join(' ') || undefined}>
      <td className={tableStyles.nameCell}>
        <Highlight text={role.name} query={query} />
      </td>
      <td>
        {role.permissions.length ? (
          <span className={styles.chips}>
            {role.permissions.map((permission) => (
              <span key={permission} className={styles.chip}>
                <Highlight text={TEAM_PERMISSION_LABEL[permission]} query={query} />
              </span>
            ))}
          </span>
        ) : (
          <span className={styles.muted}>{NO_PERMISSION_TEXT}</span>
        )}
      </td>
      <td>{role.memberCount}</td>
      {canEdit && (
        <td className={tableStyles.goCell}>
          <span className={styles.rowActions}>
            <button type="button" className={tableStyles.linkButton} disabled={pending} onClick={() => onEdit(role)}>
              Sửa
            </button>
            <button
              type="button"
              className={`${tableStyles.linkButton} ${styles.dangerLink}`}
              disabled={pending || !!removeBlock}
              title={removeBlock ?? undefined}
              onClick={() => onDelete(role)}
            >
              Xóa
            </button>
          </span>
        </td>
      )}
    </tr>
  );
}

/* ---------- Thông tin thành viên phải cung cấp ---------- */

interface InfoFieldsCardProps {
  team: Team;
  canEdit: boolean;
  refresh: ReactNode;
  onAdd: () => void;
  onEdit: (field: TeamInfoField) => void;
  onRemove: (field: TeamInfoField) => void;
}

/**
 * Khung Thông tin thành viên phải cung cấp: Họ tên, Email luôn có; các trường của nhóm.
 * @param props  xem InfoFieldsCardProps
 * @returns      khung (ListCard)
 */
function InfoFieldsCard({ team, canEdit, refresh, onAdd, onEdit, onRemove }: InfoFieldsCardProps) {
  const fields = team.infoFields;
  const requiredCount = fields.filter((field) => field.required).length;
  const alwaysBadge = <LockBadge title="Lấy từ tài khoản của thành viên">Luôn có</LockBadge>;

  return (
    <ListCard
      title="Thông tin thành viên phải cung cấp"
      titleId="info-fields-title"
      refresh={refresh}
      actions={
        canEdit && (
          <Button variant="primary" onClick={onAdd}>
            + Thêm trường
          </Button>
        )
      }
    >
      <p className={styles.note}>
        {fields.length ? `${fields.length} trường · ${requiredCount} bắt buộc. ` : ''}Giá trị lấy từ hồ sơ của từng thành viên.
      </p>
      <FieldList>
        <FieldRow kind="text" title="Họ tên" sub={<span>Lấy từ tài khoản</span>} side={alwaysBadge} locked />
        <FieldRow kind="email" title="Email" sub={<span>Lấy từ tài khoản</span>} side={alwaysBadge} locked />
        {fields.map((field) => (
          <InfoFieldRow key={field.id} teamId={team.id} field={field} canEdit={canEdit} onEdit={onEdit} onRemove={onRemove} />
        ))}
      </FieldList>
      {!fields.length && <div className={styles.empty}>Chưa có trường nào.</div>}
    </ListCard>
  );
}

/**
 * Một trường của nhóm: kiểu, mô tả, các lựa chọn; nhãn Bắt buộc / Không bắt buộc; sửa / bỏ.
 * @param teamId    id nhóm
 * @param field     trường
 * @param canEdit   có quyền Sửa thiết lập
 * @param onEdit    bấm sửa
 * @param onRemove  bấm bỏ
 * @returns         FieldRow
 */
function InfoFieldRow({ teamId, field, canEdit, onEdit, onRemove }: { teamId: string; field: TeamInfoField; canEdit: boolean } & Pick<InfoFieldsCardProps, 'onEdit' | 'onRemove'>) {
  const undoable = useUndoable();
  const key = infoFieldUndoKey(teamId, field.id);
  const flashing = useFlashing(key);
  const pending = undoable.isPending(key);

  return (
    <FieldRow
      kind={field.kind}
      title={field.label}
      className={`${pending ? styles.pending : ''} ${flashing ? FLASH_CLASS : ''}`}
      sub={
        <>
          <span>{TEAM_INFO_FIELD_KIND_LABEL[field.kind]}</span>
          {field.kind === 'file' && <span>{infoFileHint({ accept: field.accept, maxMB: field.maxMB })}</span>}
          {field.help && <span>{field.help}</span>}
          {field.options.length > 0 && (
            <span className={styles.chips}>
              {field.options.map((option) => (
                <span key={option} className={`${styles.chip} ${styles.optionChip}`}>
                  {option}
                </span>
              ))}
            </span>
          )}
        </>
      }
      side={
        <>
          <span className={`${styles.badge} ${field.required ? styles.must : ''}`}>{field.required ? 'Bắt buộc' : 'Không bắt buộc'}</span>
          {canEdit && (
            <IconButtons>
              <IconButton label={`Sửa trường ${field.label}`} disabled={pending} onClick={() => onEdit(field)}>
                <EditIcon />
              </IconButton>
              <IconButton label={`Bỏ trường ${field.label}`} danger disabled={pending} onClick={() => onRemove(field)}>
                <TrashIcon />
              </IconButton>
            </IconButtons>
          )}
        </>
      }
    />
  );
}
