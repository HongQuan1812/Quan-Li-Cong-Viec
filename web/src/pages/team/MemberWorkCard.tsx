/* Khung Công việc theo thành viên ở thẻ Thành viên (member-work.js của bản mẫu, docs 08; quyền Xem thành viên):
   thanh chọn kì (Năm / Tháng / Tuần, tab Tháng có ô Xem theo ngày) · Vai trò · Trạng thái · ô Việc · câu "Đang đếm" và cách tính · lưới nhiệt · dòng chú thích.
   Bấm tên một người: sang Phân công, lọc việc người đó theo dõi hoặc thực hiện. Xuất Excel: sheet Tổng, rồi mỗi việc đang chọn một sheet.
   Máy chủ đếm; cột Lượt đăng kí chỉ có khi đếm Thực hiện / Cả hai. */
import { useState } from 'react';
import { useNavigate } from 'react-router';
import {
  MEMBER_WORK_MESSAGES,
  MEMBER_WORK_ROLES,
  MEMBER_WORK_ROLE_LABEL,
  MEMBER_WORK_STATUSES,
  MEMBER_WORK_STATUS_LABEL,
  vietnamNow,
  type MemberWorkQuery,
  type MemberWorkResponse,
  type MemberWorkRole,
  type MemberWorkStatus,
} from '@qlcv/shared';
import { fetchMemberWorkExcel, useMemberWork } from '../../api/memberWork';
import { teamPagePath } from '../../app/paths';
import { Button } from '../../components/Button';
import { HeatScale, Heatmap } from '../../components/Heatmap';
import { ListCard } from '../../components/ListCard';
import { LoadError, loadErrorMessage } from '../../components/LoadError';
import { PeriodNav } from '../../components/PeriodNav';
import { PickMenu } from '../../components/PickMenu';
import { RefreshButton } from '../../components/RefreshButton';
import { Segmented } from '../../components/Segmented';
import { SheetIcon } from '../../components/table/icons';
import { useToast } from '../../components/Toast';
import { useAuth } from '../../features/auth/useAuth';
import { presetTaskListFilter, teamTasksTableId } from '../../features/tasks/useTaskListView';
import { saveToDevice } from '../../lib/saveToDevice';
import styles from './MemberWorkCard.module.css';

/** Lựa chọn ban đầu: tháng này, đếm việc thực hiện, mọi trạng thái, mọi việc. */
const initialQuery = (): MemberWorkQuery => ({ view: 'month', date: vietnamNow().slice(0, 10), byDay: false, role: 'doer', status: 'all', tasks: null });

/** Chữ vai trò, trạng thái trong câu "Đang đếm". */
const ROLE_TEXT: Record<MemberWorkRole, string> = {
  doer: 'mỗi người thực hiện',
  follower: 'mỗi người theo dõi',
  both: 'mỗi người thực hiện hoặc theo dõi (vừa thực hiện vừa theo dõi một việc thì vẫn tính 1)',
};
const STATUS_TEXT: Record<MemberWorkStatus, string> = { all: 'tất cả trạng thái (chưa xong và đã xong)', open: 'chỉ việc chưa xong', done: 'chỉ việc đã xong' };

/**
 * Khung Công việc theo thành viên.
 * @param teamId  id nhóm
 * @returns       <section>
 */
export function MemberWorkCard({ teamId }: { teamId: string }) {
  const [query, setQuery] = useState(initialQuery);
  const workQuery = useMemberWork(teamId, query);
  const table = workQuery.data;
  const toast = useToast();
  const [exporting, setExporting] = useState(false);
  const loadError = loadErrorMessage(workQuery);

  /** Xuất Excel: tải file rồi lưu về máy. */
  async function exportExcel() {
    setExporting(true);
    try {
      const { content, fileName } = await fetchMemberWorkExcel(teamId, query);
      saveToDevice(content, fileName);
    } catch (error) {
      toast(error instanceof Error ? error.message : MEMBER_WORK_MESSAGES.exportNoPick, 'error');
    } finally {
      setExporting(false);
    }
  }

  const noPick = !!table && !table.picks.length;
  const exportButton = (
    <Button disabled={!table || noPick || exporting} title={noPick ? MEMBER_WORK_MESSAGES.exportNoPick : 'Sheet đầu: tổng các việc đang tích. Sau đó mỗi việc 1 sheet.'} onClick={() => void exportExcel()}>
      <SheetIcon />
      Xuất Excel
    </Button>
  );

  return (
    <ListCard
      title="Công việc theo thành viên"
      refresh={<RefreshButton query={workQuery} label="công việc theo thành viên" size="small" />}
      actions={exportButton}
    >
      <div className={styles.nav}>
        <PeriodNav
          name={`work-view-${teamId}`}
          period={query}
          onChange={(period) => setQuery((current) => ({ ...current, ...period }))}
          extra={
            query.view === 'month' && (
              <label className={styles.byDay}>
                <input type="checkbox" checked={query.byDay} onChange={(event) => setQuery((current) => ({ ...current, byDay: event.target.checked }))} />
                Xem theo ngày
              </label>
            )
          }
        />
      </div>
      <div className={styles.body}>
        {loadError ? <LoadError message={loadError} /> : table ? <WorkBody teamId={teamId} query={query} table={table} onQueryChange={setQuery} /> : <p className={styles.loading}>Đang tải…</p>}
      </div>
    </ListCard>
  );
}

/**
 * Thân khung: các lựa chọn, câu "Đang đếm", lưới nhiệt, dòng chú thích.
 * @param teamId         id nhóm
 * @param query          các lựa chọn
 * @param table          số liệu
 * @param onQueryChange  đổi lựa chọn
 * @returns              nội dung
 */
function WorkBody({
  teamId,
  query,
  table,
  onQueryChange,
}: {
  teamId: string;
  query: MemberWorkQuery;
  table: MemberWorkResponse;
  onQueryChange: (update: (current: MemberWorkQuery) => MemberWorkQuery) => void;
}) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const { names, picks, cols, rows, unit, showRegs } = table;
  const allPicked = picks.length === names.length;

  // Câu "Đang đếm" ghép từ các lựa chọn
  const picked = allPicked ? (
    'tất cả việc'
  ) : picks.length ? (
    <>
      chỉ {picks.length > 1 ? 'các việc' : 'việc'} tên{' '}
      {picks.map((name, index) => (
        <span key={name}>
          {index > 0 && ', '}
          <b>{name}</b>
        </span>
      ))}
    </>
  ) : (
    <b>chưa chọn việc nào</b>
  );

  /**
   * Bấm tên một người: sang Phân công, lọc việc người đó theo dõi hoặc thực hiện.
   * @param userId  id người
   */
  const openPerson = (userId: string) => {
    presetTaskListFilter(teamTasksTableId(teamId), 'person', userId);
    void navigate(teamPagePath(teamId));
  };

  return (
    <>
      <div className={styles.options}>
        <div className={styles.option}>
          <span className={styles.optionLabel}>Vai trò</span>
          <Segmented
            name={`work-role-${teamId}`}
            label="Vai trò"
            options={MEMBER_WORK_ROLES.map((role) => [role, MEMBER_WORK_ROLE_LABEL[role]] as const)}
            value={query.role}
            onChange={(role) => onQueryChange((current) => ({ ...current, role }))}
          />
        </div>
        <div className={styles.option}>
          <span className={styles.optionLabel}>Trạng thái</span>
          <Segmented
            name={`work-status-${teamId}`}
            label="Trạng thái"
            options={MEMBER_WORK_STATUSES.map((status) => [status, MEMBER_WORK_STATUS_LABEL[status]] as const)}
            value={query.status}
            onChange={(status) => onQueryChange((current) => ({ ...current, status }))}
          />
        </div>
        <PickMenu
          label="Việc"
          options={names}
          values={picks}
          allText="Tất cả việc"
          noneText="Chưa chọn việc nào"
          unit="việc"
          // tích đủ mọi việc: về "Tất cả việc", việc thêm sau cũng được tính
          onChange={(values) => onQueryChange((current) => ({ ...current, tasks: values.length === names.length ? null : values }))}
        />
      </div>

      <div className={styles.hint}>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="10" />
          <path d="M12 11v5M12 8h.01" />
        </svg>
        <div>
          <p>
            <b>Đang đếm:</b> việc {ROLE_TEXT[query.role]}; {STATUS_TEXT[query.status]}; {picked}; trong <b>{table.period}</b>; việc xếp theo ngày kết thúc.
          </p>
          <ul>
            <li>
              <b>Mỗi ô:</b> số việc của một người trong một {unit}. Ô càng đậm là càng nhiều việc.
            </li>
            <li>
              <b>Tổng việc:</b> cộng các ô của cả hàng.
            </li>
            <li>
              <b>Việc được xếp vào {unit} nào:</b> theo ngày kết thúc.
              <ul>
                <li>
                  Việc có khung thời gian (giờ bắt đầu – kết thúc): theo ngày kết thúc. Việc kéo dài nhiều ngày vẫn tính 1,{' '}
                  {unit === 'ngày' ? 'ở ngày kết thúc' : `ở ${unit} của ngày kết thúc`}.
                </li>
                <li>
                  Việc lặp lại: mỗi lần lặp tính 1, {unit === 'ngày' ? 'ở ngày của lần đó' : `ở ${unit} của lần đó`}. Tạo kiểu "một việc cho cả đợt" hay "mỗi buổi một việc
                  riêng" đều ra cùng số.
                </li>
                <li>Việc có hạn chót: theo ngày hạn chót.</li>
              </ul>
            </li>
            {showRegs && (
              <li>
                <b>Lượt đăng kí:</b> số việc tự đăng kí trong kì mà người đó đã bấm Đăng kí.
              </li>
            )}
          </ul>
        </div>
      </div>

      <Heatmap
        dense={query.view === 'month' && query.byDay}
        cols={cols.map((col) => ({ key: col.from, head: col.head, note: col.note, noteFirst: col.noteFirst }))}
        totalHeads={showRegs ? ['Tổng việc', 'Lượt đăng kí'] : ['Tổng việc']}
        unit="việc"
        rows={rows.map((row) => ({
          key: row.user.id,
          name: (
            <button type="button" className={styles.person} title={`Xem việc ${row.user.name} theo dõi hoặc thực hiện ở Phân công`} onClick={() => openPerson(row.user.id)}>
              {row.user.name}
              {row.user.id === user.id && <small className={styles.you}>Bạn</small>}
            </button>
          ),
          cells: row.cells,
          totals: showRegs ? [<b key="total">{row.total}</b>, row.regs] : [<b key="total">{row.total}</b>],
        }))}
      />

      <div className={styles.key}>
        <span className={styles.count}>
          <b>{rows.length}</b> thành viên
        </span>
        <span>Ít</span>
        <HeatScale />
        <span>Nhiều việc</span>
      </div>
    </>
  );
}
