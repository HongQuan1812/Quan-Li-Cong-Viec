/* Khung Danh sách thành viên ở thẻ Thành viên (theo members.js của bản mẫu, docs 08).
   Bảng: Họ tên (nhãn Chủ nhóm, Bạn), Vai trò, Việc chưa xong ("—" tới bước 4), nút ⋯; tìm / Sắp xếp / Lọc / phân trang ở máy chủ, mặc định xếp theo vai trò rồi họ tên.
   Nút ⋯: Đổi vai trò (Quản lí nhóm), Chuyển chủ nhóm (chủ nhóm, dòng người khác), Bỏ khỏi nhóm (Quản lí nhóm; chủ nhóm, người quản lí cuối cùng thì khóa kèm lí do).
   Xuất Excel: các dòng đang khớp tìm / lọc, theo thứ tự đang sắp, mọi trang; không dòng nào khớp thì nút khóa.
   Bước 3e thêm cột Thông tin, link Xem / Điền thông tin. */
import { useMemo, useState, type ReactNode } from 'react';
import {
  MEMBER_BLOCK_MESSAGES,
  MEMBER_LIST_FIELDS,
  MEMBER_MESSAGES,
  canManageTeam,
  canTransferOwner,
  type Team,
  type TeamAccess,
  type TeamMember,
} from '@qlcv/shared';
import { fetchMembersExcel, teamMembersSource } from '../../api/members';
import { Avatar } from '../../components/Avatar';
import { Button } from '../../components/Button';
import { LoadError } from '../../components/LoadError';
import { RefreshButton } from '../../components/RefreshButton';
import { RowMenu, type RowMenuItem } from '../../components/RowMenu';
import { HeaderCell } from '../../components/table/HeaderCell';
import { Highlight } from '../../components/table/Highlight';
import { Pager } from '../../components/table/Pager';
import { TableToolbar } from '../../components/table/TableToolbar';
import { displayText, toListFilters } from '../../components/table/tableTools';
import { useServerTable } from '../../components/table/useServerTable';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../features/auth/useAuth';
import { ChangeRoleDialog } from '../../features/teams/ChangeRoleDialog';
import { TransferOwnerDialog } from '../../features/teams/TransferOwnerDialog';
import { memberUndoKey, useMemberActions } from '../../features/teams/useMemberActions';
import { useUndoable } from '../../features/undo/UndoProvider';
import { FLASH_CLASS, useFlashing } from '../../lib/flash';
import { EMPTY_TEXT } from '../../lib/format';
import { saveToDevice } from '../../lib/saveToDevice';
import tableStyles from '../../components/table/table.module.css';
import styles from './MembersTab.module.css';
import { TabCard } from './TabCard';

/** Số thành viên mỗi trang. */
const PAGE_SIZE = 10;

/** Số cột: các cột dữ liệu và cột nút ⋯. */
const COLUMN_COUNT = MEMBER_LIST_FIELDS.length + 1;

/**
 * Khung Danh sách thành viên.
 * @param team          nhóm
 * @param access        quyền của mình ở nhóm
 * @param inviteButton  nút + Mời thành viên (không mời được: không có)
 * @returns             khung (TabCard)
 */
export function MembersListCard({ team, access, inviteButton }: { team: Team; access: TeamAccess; inviteButton: ReactNode }) {
  const { user } = useAuth();
  const toast = useToast();
  const source = useMemo(() => teamMembersSource(team.id), [team.id]);
  const membersTable = useServerTable({ tableId: `team.${team.id}.members`, source, pageSize: PAGE_SIZE });
  const { searchText: query, sorting, filters, hasCriteria, isPageLoading, errorMessage } = membersTable;
  const { scheduleChangeRole, scheduleTransferOwner, scheduleRemove } = useMemberActions(team.id);
  const manager = canManageTeam(access);
  const owner = canTransferOwner(access);
  // Hộp đang mở: Đổi vai trò / Chuyển chủ nhóm của một thành viên
  const [dialog, setDialog] = useState<{ kind: 'role' | 'owner'; member: TeamMember } | null>(null);
  const [exporting, setExporting] = useState(false);

  /**
   * Xuất Excel: tải file các dòng đang khớp rồi lưu về máy.
   */
  async function exportExcel() {
    setExporting(true);
    try {
      const { content, fileName } = await fetchMembersExcel(team.id, {
        page: 1,
        pageSize: PAGE_SIZE,
        search: query,
        sort: sorting,
        filters: toListFilters(filters),
      });
      saveToDevice(content, fileName);
    } catch (error) {
      toast(error instanceof Error ? error.message : MEMBER_MESSAGES.exportEmpty, 'error');
    } finally {
      setExporting(false);
    }
  }

  /**
   * Các mục của nút ⋯ ở một dòng, theo quyền của mình.
   * @param member  thành viên của dòng
   * @returns       các mục (không có quyền gì thì rỗng, nút ⋯ không hiện)
   */
  const menuItems = (member: TeamMember): RowMenuItem[] => [
    ...(manager ? [{ label: 'Đổi vai trò', onSelect: () => setDialog({ kind: 'role', member }) }] : []),
    ...(owner && member.id !== user.id ? [{ label: 'Chuyển chủ nhóm', onSelect: () => setDialog({ kind: 'owner', member }) }] : []),
    ...(manager
      ? [
          {
            label: 'Bỏ khỏi nhóm',
            danger: true,
            blockedReason: member.removeBlock && MEMBER_BLOCK_MESSAGES.remove[member.removeBlock],
            onSelect: () => scheduleRemove(member),
          },
        ]
      : []),
  ];

  const total = membersTable.total;
  const exportButton = (
    <Button
      disabled={!total || exporting}
      title={total ? 'Các dòng đang khớp tìm kiếm, bộ lọc' : MEMBER_MESSAGES.exportEmpty}
      onClick={() => void exportExcel()}
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <path d="M3 9h18M3 15h18M9 3v18" />
      </svg>
      Xuất Excel
    </Button>
  );

  return (
    <TabCard
      title="Danh sách thành viên"
      titleId="members-title"
      count={team.memberCount}
      refresh={<RefreshButton query={membersTable.pageQuery} label="danh sách thành viên" size="small" />}
      actions={
        <>
          {exportButton}
          {inviteButton}
        </>
      }
    >
      <TableToolbar
        fields={MEMBER_LIST_FIELDS}
        filterOptions={membersTable.filterOptions}
        query={membersTable.query}
        onQueryChange={membersTable.setQuery}
        searchPlaceholder="Tìm theo họ tên, vai trò"
        searchLabel="Tìm thành viên"
        sorting={sorting}
        onSortingChange={membersTable.setSorting}
        defaultSortNote="Bảng đang xếp theo vai trò, rồi họ tên A → Z."
        filters={filters}
        onFiltersChange={membersTable.setFilters}
        defaultFilterKey="role"
      />

      {/* Đang chờ trang mới: trang cũ mờ đi, có vạch tải ở mép trên bảng */}
      <div className={`${tableStyles.tableWrap} ${isPageLoading ? tableStyles.pageLoading : ''}`}>
        <table className={tableStyles.table} aria-busy={isPageLoading}>
          <thead>
            <tr>
              {MEMBER_LIST_FIELDS.map((field) => (
                <HeaderCell key={field.key} field={field} sorting={sorting} filters={filters} />
              ))}
              <th>
                <span className="sr-only">Thao tác</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {membersTable.isFirstLoad ? (
              <MessageRow>Đang tải danh sách thành viên…</MessageRow>
            ) : errorMessage ? (
              <MessageRow>
                <LoadError message={errorMessage} />
              </MessageRow>
            ) : membersTable.rows.length === 0 ? (
              <MessageRow>{hasCriteria ? MEMBER_MESSAGES.exportEmpty : 'Nhóm chưa có thành viên nào.'}</MessageRow>
            ) : (
              membersTable.rows.map((member) => (
                <MemberRow key={member.id} teamId={team.id} member={member} query={query} isMe={member.id === user.id} menuItems={menuItems(member)} />
              ))
            )}
          </tbody>
        </table>
      </div>

      <Pager
        pageIndex={membersTable.pageIndex}
        pageCount={membersTable.pageCount}
        pageSize={PAGE_SIZE}
        total={total}
        unit="thành viên"
        onPageChange={membersTable.setPageIndex}
        loading={isPageLoading}
      />

      {!manager && <p className={styles.foot}>Chỉ vai trò có quyền Quản lí nhóm mới bỏ người khỏi nhóm, đổi vai trò được.</p>}

      <ChangeRoleDialog
        team={team}
        member={dialog?.kind === 'role' ? dialog.member : null}
        onClose={() => setDialog(null)}
        onSubmit={(member, roleId) => {
          setDialog(null);
          scheduleChangeRole(member, roleId);
        }}
      />
      <TransferOwnerDialog
        team={team}
        member={dialog?.kind === 'owner' ? dialog.member : null}
        onClose={() => setDialog(null)}
        onConfirm={(member) => {
          setDialog(null);
          scheduleTransferOwner(member);
        }}
      />
    </TabCard>
  );
}

/**
 * Một dòng thành viên: đang chờ 10 giây (bỏ khỏi nhóm, đổi vai trò…) thì mờ đi; xong hoặc hoàn tác thì chớp sáng.
 * @param teamId     id nhóm
 * @param member     thành viên của dòng
 * @param query      chữ đang tìm, để tô sáng
 * @param isMe       dòng của mình (nhãn Bạn)
 * @param menuItems  các mục của nút ⋯
 * @returns          <tr>
 */
function MemberRow({ teamId, member, query, isMe, menuItems }: { teamId: string; member: TeamMember; query: string; isMe: boolean; menuItems: RowMenuItem[] }) {
  const undoable = useUndoable();
  const key = memberUndoKey(teamId, member.id);
  const flashing = useFlashing(key);
  const pending = undoable.isPending(key);
  const [nameField, roleField, openTasksField] = MEMBER_LIST_FIELDS;
  const openTasks = displayText(openTasksField!, member);

  return (
    <tr className={[flashing ? FLASH_CLASS : '', pending ? styles.pending : ''].filter(Boolean).join(' ') || undefined}>
      <td className={tableStyles.nameCell}>
        <span className={styles.memberName}>
          <Avatar name={member.name} size="sm" />
          <span className={tableStyles.wrapText}>
            <Highlight text={displayText(nameField!, member)} query={query} />
            {member.isOwner && <small className={styles.kind}>Chủ nhóm</small>}
            {isMe && <small className={styles.you}>Bạn</small>}
          </span>
        </span>
      </td>
      <td>
        <span className={styles.chip}>
          <Highlight text={displayText(roleField!, member)} query={query} />
        </span>
      </td>
      <td>{openTasks || <span className={tableStyles.dash}>{EMPTY_TEXT}</span>}</td>
      <td className={tableStyles.goCell}>
        <RowMenu label={`Thao tác với ${member.name}`} items={menuItems} />
      </td>
    </tr>
  );
}

/**
 * Một dòng chiếm cả bề ngang bảng: đang tải, lỗi, không có thành viên.
 * @param children  nội dung
 * @returns         <tr>
 */
function MessageRow({ children }: { children: ReactNode }) {
  return (
    <tr>
      <td colSpan={COLUMN_COUNT} className={tableStyles.messageCell}>
        {children}
      </td>
    </tr>
  );
}
