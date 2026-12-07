/* Trang Quản lí tài khoản (#/cau-hinh/tai-khoan, chỉ Admin; chép từ Cổng, theo docs 08).
   Bảng mọi tài khoản: họ tên (tài khoản của mình có nhãn "Bạn"), email, vai trò, SĐT, CCCD (che, nút Hiện CCCD);
   tìm / Sắp xếp / Lọc / phân trang ở máy chủ, mặc định xếp theo họ tên A → Z. Không bấm dòng để mở (app chưa có trang thông tin người khác).
   + Tạo tài khoản, nút Sửa cuối dòng: lưu chờ 10 giây hoàn tác; xong hoặc hoàn tác thì dòng đó chớp sáng (như bản mẫu). */
import { useMemo, useState } from 'react';
import { ACCOUNT_LIST_FIELDS, ACCOUNT_MESSAGES, APP_ROLE_LABEL, type Account, type AppRoleId, type CreateAccountRequest } from '@qlcv/shared';
import { ACCOUNTS_SOURCE, useAccountCccds, useCreateAccount, useUpdateAccount } from '../../api/accounts';
import { Button } from '../../components/Button';
import { LoadError } from '../../components/LoadError';
import { RefreshButton } from '../../components/RefreshButton';
import { useCccdToggle } from '../../components/table/CccdToggleButton';
import { HeaderCell } from '../../components/table/HeaderCell';
import { Highlight } from '../../components/table/Highlight';
import { Pager } from '../../components/table/Pager';
import { TableToolbar } from '../../components/table/TableToolbar';
import { createFilterGroup, displayText, type TableField } from '../../components/table/tableTools';
import { useServerTable } from '../../components/table/useServerTable';
import { useToast } from '../../components/Toast';
import { AccountDialog } from '../../features/accounts/AccountDialog';
import { useAuth, useIsAdmin } from '../../features/auth/useAuth';
import { useUndoable } from '../../features/undo/UndoProvider';
import { FLASH_CLASS, flash, useFlashing } from '../../lib/flash';
import { EMPTY_TEXT } from '../../lib/format';
import tableStyles from '../../components/table/table.module.css';
import pageStyles from '../../styles/page.module.css';
import { BackToSettings } from '../settings/BackToSettings';
import styles from './AccountsPage.module.css';

/** Số tài khoản mỗi trang (cũng là số tài khoản mỗi lần tải). */
const PAGE_SIZE = 10;

/** Tên bảng, để nhớ cách xem khi đi qua trang khác rồi quay lại. */
const TABLE_ID = 'accounts.all';

/** Số cột của bảng: các cột dữ liệu (ACCOUNT_LIST_FIELDS) và cột nút Sửa. */
const COLUMN_COUNT = ACCOUNT_LIST_FIELDS.length + 1;

/**
 * Khóa chớp sáng / hoàn tác của một tài khoản.
 * @param userId  id tài khoản
 * @returns       vd 'tai-khoan:u3'
 */
const accountKey = (userId: string) => `tai-khoan:${userId}`;

/**
 * Trang Quản lí tài khoản. Không phải Admin (mở thẳng đường dẫn) thì chỉ báo "Chỉ Admin xem được trang này."
 * @returns  nút quay lại Cấu hình, thẻ bảng tài khoản
 */
export function AccountsPage() {
  const isAdmin = useIsAdmin();
  return (
    <div className={pageStyles.page}>
      <BackToSettings />
      {isAdmin ? <AccountsCard /> : <p className={styles.adminOnly}>{ACCOUNT_MESSAGES.adminOnly}</p>}
    </div>
  );
}

/**
 * Thẻ bảng tài khoản: tiêu đề, nút ↻ và "+ Tạo tài khoản" ở đầu thẻ; thanh công cụ (có Hiện CCCD); hộp tạo / sửa tài khoản.
 * @returns  thẻ
 */
function AccountsCard() {
  const { user } = useAuth();
  const toast = useToast();
  const undoable = useUndoable();
  const createAccount = useCreateAccount();
  const updateAccount = useUpdateAccount();
  const accountsTable = useServerTable({ tableId: TABLE_ID, source: ACCOUNTS_SOURCE, pageSize: PAGE_SIZE });
  const { searchText: query, sorting, filters, hasCriteria, isPageLoading, errorMessage } = accountsTable;
  // Hộp tạo / sửa: null = đóng; account null = tạo mới
  const [dialog, setDialog] = useState<{ account: Account | null } | null>(null);

  // Hiện CCCD: chỉ tải CCCD của các tài khoản đang có trên trang bảng
  const pageAccounts = accountsTable.rows;
  const { revealedCccds: revealed, toggleButton: cccdToggleButton } = useCccdToggle(
    useAccountCccds,
    pageAccounts.map((account) => account.id),
  );

  // Đang hiện CCCD thì thay số che bằng số đầy đủ (tài khoản chưa có CCCD giữ nguyên null)
  const pageRows = useMemo(() => {
    if (!revealed) return pageAccounts;
    return pageAccounts.map((account) => ({ ...account, maskedCccd: revealed[account.id] ?? account.maskedCccd }));
  }, [pageAccounts, revealed]);

  /**
   * Bấm Tạo tài khoản / Lưu thay đổi: đóng hộp, chờ 10 giây hoàn tác rồi mới gửi.
   * Xong thì báo, dòng đó chớp sáng (tạo mới: bảng tìm theo email để hiện ngay dòng vừa tạo); lỗi (vd email đã có tài khoản) thì báo đỏ.
   * Hoàn tác khi sửa thì dòng đó chớp sáng (vẫn như cũ).
   * @param account       tài khoản đang sửa; null = tạo mới
   * @param accountInput  dữ liệu đã kiểm tra
   */
  function scheduleSave(account: Account | null, accountInput: CreateAccountRequest) {
    setDialog(null);
    const { email: _email, ...changes } = accountInput;
    undoable.run({
      key: accountKey(account?.id ?? `moi:${accountInput.email}`),
      message: account ? `Lưu thông tin tài khoản ${accountInput.name}` : `Tạo tài khoản ${accountInput.name}`,
      perform: async () => {
        try {
          if (account) {
            const saved = await updateAccount.mutateAsync({ userId: account.id, accountInput: changes });
            toast(ACCOUNT_MESSAGES.saved(saved.name), 'success');
            flash([accountKey(saved.id)]);
          } else {
            const created = await createAccount.mutateAsync(accountInput);
            toast(ACCOUNT_MESSAGES.created(created.name), 'success');
            accountsTable.setFilters(createFilterGroup());
            accountsTable.setQuery(created.email);
            flash([accountKey(created.id)]);
          }
        } catch (error) {
          toast(error instanceof Error ? error.message : ACCOUNT_MESSAGES[422], 'error');
        }
      },
      onUndo: account ? () => flash([accountKey(account.id)]) : undefined,
    });
  }

  return (
    <section className={`${pageStyles.card} ${styles.tableCard}`} aria-labelledby="accounts-title">
      <div className={styles.sectionHead}>
        <div className={styles.titleGroup}>
          <h1 id="accounts-title" className={styles.title}>
            Quản lí tài khoản
          </h1>
          <RefreshButton query={accountsTable.pageQuery} label="danh sách tài khoản" size="small" />
        </div>
        <Button variant="primary" onClick={() => setDialog({ account: null })}>
          + Tạo tài khoản
        </Button>
      </div>

      <TableToolbar
        fields={ACCOUNT_LIST_FIELDS}
        filterOptions={accountsTable.filterOptions}
        query={accountsTable.query}
        onQueryChange={accountsTable.setQuery}
        searchPlaceholder="Tìm theo họ tên, email, vai trò, số điện thoại, CCCD"
        searchLabel="Tìm tài khoản"
        sorting={sorting}
        onSortingChange={accountsTable.setSorting}
        defaultSortNote="Bảng đang xếp theo họ tên A → Z."
        filters={filters}
        onFiltersChange={accountsTable.setFilters}
        defaultFilterKey="role"
        extraButtons={cccdToggleButton}
      />

      {/* Đang chờ trang mới: trang cũ mờ đi, không bấm được, có vạch tải ở mép trên bảng */}
      <div className={`${tableStyles.tableWrap} ${isPageLoading ? tableStyles.pageLoading : ''}`}>
        <table className={tableStyles.table} aria-busy={isPageLoading}>
          <thead>
            <tr>
              {ACCOUNT_LIST_FIELDS.map((field) => (
                <HeaderCell key={field.key} field={field} sorting={sorting} filters={filters} />
              ))}
              <th>
                <span className="sr-only">Sửa tài khoản</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {accountsTable.isFirstLoad ? (
              <MessageRow text="Đang tải danh sách tài khoản…" />
            ) : errorMessage ? (
              <tr>
                <td colSpan={COLUMN_COUNT} className={tableStyles.messageCell}>
                  <LoadError message={errorMessage} />
                </td>
              </tr>
            ) : pageRows.length === 0 ? (
              <MessageRow text={hasCriteria ? 'Không có tài khoản nào khớp điều kiện tìm kiếm và bộ lọc.' : 'Chưa có tài khoản nào.'} />
            ) : (
              pageRows.map((account) => (
                <AccountRow
                  key={account.id}
                  account={account}
                  query={query}
                  isMe={account.id === user.id}
                  onEdit={() => setDialog({ account })}
                />
              ))
            )}
          </tbody>
        </table>
      </div>

      <Pager
        pageIndex={accountsTable.pageIndex}
        pageCount={accountsTable.pageCount}
        pageSize={PAGE_SIZE}
        total={accountsTable.total}
        unit="tài khoản"
        onPageChange={accountsTable.setPageIndex}
        loading={isPageLoading}
      />

      <AccountDialog
        open={dialog !== null}
        account={dialog?.account ?? null}
        onClose={() => setDialog(null)}
        onSubmit={(accountInput) => scheduleSave(dialog?.account ?? null, accountInput)}
      />
    </section>
  );
}

/**
 * Một dòng của bảng tài khoản; vừa lưu xong hoặc vừa hoàn tác thì chớp sáng.
 * @param account  tài khoản của dòng
 * @param query    chữ đang tìm, để tô sáng
 * @param isMe     là tài khoản của người đang đăng nhập (nhãn "Bạn")
 * @param onEdit   bấm nút Sửa
 * @returns        thẻ <tr>
 */
function AccountRow({ account, query, isMe, onEdit }: { account: Account; query: string; isMe: boolean; onEdit: () => void }) {
  const flashing = useFlashing(accountKey(account.id));
  return (
    <tr className={flashing ? FLASH_CLASS : undefined}>
      {ACCOUNT_LIST_FIELDS.map((field) => (
        <AccountCell key={field.key} field={field} account={account} query={query} isMe={isMe} />
      ))}
      <td className={tableStyles.goCell}>
        <Button className={styles.editButton} aria-label={`Sửa tài khoản ${account.name}`} onClick={onEdit}>
          Sửa
        </Button>
      </td>
    </tr>
  );
}

/**
 * Một ô của bảng tài khoản: họ tên in đậm (kèm nhãn "Bạn"), vai trò là nhãn màu, SĐT và CCCD kiểu số; ô trống ghi "—".
 * @param field    cột
 * @param account  tài khoản của dòng
 * @param query    chữ đang tìm, để tô sáng
 * @param isMe     dòng là tài khoản của người đang đăng nhập
 * @returns        thẻ <td>
 */
function AccountCell({ field, account, query, isMe }: { field: TableField<Account>; account: Account; query: string; isMe: boolean }) {
  if (field.key === 'role') {
    return (
      <td>
        <RolePill role={account.role} query={query} />
      </td>
    );
  }
  const text = displayText(field, account);
  const cellClass = field.key === 'name' ? tableStyles.nameCell : field.key === 'phone' || field.key === 'cccd' ? styles.numberText : '';
  return (
    <td className={cellClass}>
      {!text ? (
        <span className={tableStyles.dash}>{EMPTY_TEXT}</span>
      ) : field.key === 'name' || field.key === 'email' ? (
        // Họ tên, email: dài quá thì xuống dòng; nhãn "Bạn" đi liền sau họ tên
        <span className={tableStyles.wrapText}>
          <Highlight text={text} query={query} />
          {field.key === 'name' && isMe && <span className={styles.you}>Bạn</span>}
        </span>
      ) : (
        <Highlight text={text} query={query} />
      )}
    </td>
  );
}

/**
 * Nhãn vai trò: Người dùng xám, Admin xanh đậm.
 * @param role   vai trò
 * @param query  chữ đang tìm, để tô sáng
 * @returns      thẻ <span>
 */
function RolePill({ role, query }: { role: AppRoleId; query: string }) {
  return (
    <span className={`${styles.rolePill} ${styles[`role_${role}`]}`}>
      <Highlight text={APP_ROLE_LABEL[role]} query={query} />
    </span>
  );
}

/**
 * Một dòng chữ chiếm cả bề ngang bảng: đang tải, hoặc không có tài khoản.
 * @param text  câu cần hiện
 * @returns     thẻ <tr>
 */
function MessageRow({ text }: { text: string }) {
  return (
    <tr>
      <td colSpan={COLUMN_COUNT} className={tableStyles.messageCell}>
        {text}
      </td>
    </tr>
  );
}
