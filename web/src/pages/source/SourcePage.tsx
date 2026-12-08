/* Trang nguồn (#/nguon/<id>; sourcePage của bản mẫu, docs 06 mục Trang nguồn).
   Đầu trang: nhãn "Nguồn · <loại>", tên nguồn, nút Thông tin nguồn, Sửa (Thêm, sửa nguồn ở nhóm sở hữu).
   Bên trái: Nội dung tóm tắt, Tệp gốc (bấm mở tệp ở thẻ mới; nhãn Mất tệp / Tệp đã sửa). Khung bên phải: Thông tin chung.
   Chưa có ở đây: Công việc gắn nguồn này, trạng thái trích việc, Lịch sử (6e), Tổ hợp (6g), Chia sẻ (6c), Xóa (6h), trình xem tệp, transcript (6d), Tóm tắt bằng AI (bước 9). */
import { useState, type ReactNode } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';
import { SOURCE_TYPE_LABEL, formatDateTime, isRichTextEmpty, type SourceDetail } from '@qlcv/shared';
import { useSource } from '../../api/sources';
import { PAGE_ICON } from '../../app/pageIcons';
import { PAGE_LABEL, PAGE_PATH, teamPagePath } from '../../app/paths';
import { BackButton } from '../../components/BackButton';
import { Button } from '../../components/Button';
import { DetailHead } from '../../components/DetailHead';
import { EditIcon } from '../../components/FieldList';
import { InfoPanel, InfoPanelColumns, InfoPanelToggle, InfoSection, useInfoPanel } from '../../components/InfoPanel';
import { LoadError, loadErrorMessage } from '../../components/LoadError';
import { RichTextView } from '../../components/rich-text/RichTextView';
import { FileList, FileRow } from '../../features/files/FileRow';
import { SourceFormDialog } from '../../features/sources/SourceFormDialog';
import { useSourceActions } from '../../features/sources/useSourceActions';
import type { BackTarget } from '../../features/tasks/taskBack';
import pageStyles from '../../styles/page.module.css';
import styles from './SourcePage.module.css';

/** Tên khung bên phải, cũng là chữ trên nút mở khung. */
const SIDE_PANEL_TITLE = 'Thông tin nguồn';

/** Khóa nhớ ẩn khung, nhớ thu gọn mục (dùng chung mọi nguồn). */
const SIDE_PANEL_STORAGE_KEY = 'sourcePanel.hidden';
const GENERAL_STORAGE_KEY = 'sourcePanel.general.collapsed';

/**
 * Trang để quay về: trang vừa rời (danh sách gửi theo đường dẫn); mở thẳng đường dẫn thì Kho nguồn của nhóm sở hữu (nguồn cá nhân: Nguồn của tôi).
 * @param source  nguồn (chưa tải xong: null)
 * @returns       trang để quay về
 */
function useSourceBackTarget(source: SourceDetail | null): BackTarget {
  const state = useLocation().state as { backTo?: BackTarget } | null;
  if (state?.backTo) return state.backTo;
  if (source && !source.team.personal) return { label: 'Kho nguồn', path: teamPagePath(source.team.id, 'sources') };
  return { label: PAGE_LABEL.mySources, path: PAGE_PATH.mySources };
}

/**
 * Trang nguồn: tải nguồn, vẽ trang.
 * @returns  trang nguồn, hoặc báo lỗi (không có, không xem được)
 */
export function SourcePage() {
  const sourceId = useParams().sourceId ?? '';
  const navigate = useNavigate();
  const sourceQuery = useSource(sourceId);
  const backTarget = useSourceBackTarget(sourceQuery.data ?? null);
  const backButton = <BackButton label={backTarget.label} onClick={() => navigate(backTarget.path)} />;
  const loadError = loadErrorMessage(sourceQuery);

  if (!sourceQuery.data) {
    return (
      <div className={pageStyles.page}>
        {backButton}
        {loadError ? <LoadError message={loadError} /> : <p className={styles.muted}>Đang tải nguồn…</p>}
      </div>
    );
  }
  return <SourceLoaded source={sourceQuery.data} backButton={backButton} />;
}

/**
 * Trang nguồn khi đã tải xong.
 * @param source      nguồn
 * @param backButton  nút ‹ Quay lại
 * @returns           khung trang
 */
function SourceLoaded({ source, backButton }: { source: SourceDetail; backButton: ReactNode }) {
  const sidePanel = useInfoPanel(SIDE_PANEL_STORAGE_KEY);
  const [editing, setEditing] = useState(false);
  const { scheduleSave } = useSourceActions();

  const generalRows: [string, ReactNode][] = [
    ['Thuộc nhóm', source.team.name],
    ['Loại nguồn', SOURCE_TYPE_LABEL[source.type]],
    ['Chủ thể ban hành', source.issuer],
    ['Ngày ban hành', formatDateTime(source.date)],
    ['Người tạo', source.createdBy?.name ?? '—'],
    ['Ngày tạo', formatDateTime(source.createdAt)],
  ];

  const headActions = (
    <>
      <InfoPanelToggle panel={sidePanel} label={SIDE_PANEL_TITLE} />
      {source.canEdit && (
        <Button onClick={() => setEditing(true)}>
          <EditIcon size={16} />
          Sửa
        </Button>
      )}
    </>
  );

  return (
    <div className={pageStyles.page}>
      {backButton}
      <DetailHead kind="source" icon={PAGE_ICON.mySources} label={`Nguồn · ${SOURCE_TYPE_LABEL[source.type]}`} title={source.title} actions={headActions} />

      <InfoPanelColumns panel={sidePanel}>
        <div className={styles.main}>
          <section className={styles.section}>
            <h2>Nội dung tóm tắt</h2>
            {isRichTextEmpty(source.summary) ? <p className={styles.muted}>Chưa có tóm tắt.</p> : <RichTextView value={source.summary} />}
          </section>
          <section className={styles.section}>
            <h2>Tệp gốc</h2>
            <FileList label="Tệp gốc">
              <FileRow file={source.file} />
            </FileList>
          </section>
        </div>

        <InfoPanel panel={sidePanel} title={SIDE_PANEL_TITLE}>
          <InfoSection title="Thông tin chung" storageKey={GENERAL_STORAGE_KEY} rows={generalRows} />
        </InfoPanel>
      </InfoPanelColumns>

      <SourceFormDialog
        target={editing ? { kind: 'edit', source } : null}
        onClose={() => setEditing(false)}
        onSubmit={(sourceInput, _teamId, file) => scheduleSave(source.id, sourceInput, file)}
      />
    </div>
  );
}
