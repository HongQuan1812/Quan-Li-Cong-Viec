/* Trang nguồn (#/nguon/<id>; sourcePage của bản mẫu, docs 06 mục Trang nguồn).
   Đầu trang: nhãn "Nguồn · <loại>", tên nguồn, nút Thông tin nguồn, Sửa (Thêm, sửa nguồn ở nhóm sở hữu).
   Bên trái: Nội dung tóm tắt, Tệp gốc (bấm mở trình xem tệp, ghi âm kèm transcript; nhãn Mất tệp / Tệp đã sửa).
   Khung bên phải: Thông tin chung · Nhóm (Thuộc nhóm, Chia sẻ cho; nút Chia sẻ khi có Chia sẻ nguồn ở nhóm sở hữu; nguồn nhóm khác chia sẻ thì ghi chú chỉ xem, trích).
   Chưa có ở đây: Công việc gắn nguồn này, trạng thái trích việc, Lịch sử (6e), Tổ hợp (6g), Xóa (6h), Tóm tắt bằng AI (bước 9). */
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
import { InfoPanel, InfoPanelColumns, InfoPanelToggle, InfoRowList, InfoSection, PanelSection, useInfoPanel } from '../../components/InfoPanel';
import { LoadError, loadErrorMessage } from '../../components/LoadError';
import { RichTextView } from '../../components/rich-text/RichTextView';
import { FileList, FileRow } from '../../features/files/FileRow';
import { SourceFilePreview } from '../../features/sources/SourceFilePreview';
import { ShareSourceDialog } from '../../features/sources/ShareSourceDialog';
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
const SHARE_STORAGE_KEY = 'sourcePanel.share.collapsed';

/**
 * Trang để quay về: trang vừa rời (danh sách gửi theo đường dẫn); mở thẳng đường dẫn thì Kho nguồn của nhóm sở hữu
 * (nguồn cá nhân, nguồn chỉ thấy qua nhóm được chia sẻ: Nguồn của tôi).
 * @param source  nguồn (chưa tải xong: null)
 * @returns       trang để quay về
 */
function useSourceBackTarget(source: SourceDetail | null): BackTarget {
  const state = useLocation().state as { backTo?: BackTarget } | null;
  if (state?.backTo) return state.backTo;
  if (source && !source.team.personal && !source.viaShare) return { label: 'Kho nguồn', path: teamPagePath(source.team.id, 'sources') };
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
  const [sharing, setSharing] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const { scheduleSave, scheduleShare } = useSourceActions();

  const generalRows: [string, ReactNode][] = [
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
              <FileRow file={source.file} onOpen={() => setPreviewing(true)} />
            </FileList>
          </section>
        </div>

        <InfoPanel panel={sidePanel} title={SIDE_PANEL_TITLE}>
          <InfoSection title="Thông tin chung" storageKey={GENERAL_STORAGE_KEY} rows={generalRows} />
          <ShareSection source={source} onShare={() => setSharing(true)} />
        </InfoPanel>
      </InfoPanelColumns>

      <SourceFormDialog
        target={editing ? { kind: 'edit', source } : null}
        onClose={() => setEditing(false)}
        onSubmit={(sourceInput, _placement, file) => scheduleSave(source.id, sourceInput, file)}
      />
      <SourceFilePreview source={previewing ? source : null} onClose={() => setPreviewing(false)} />
      <ShareSourceDialog source={sharing ? source : null} onClose={() => setSharing(false)} onSubmit={(teamIds) => scheduleShare(source.id, source.title, teamIds)} />
    </div>
  );
}

/**
 * Mục Nhóm của khung bên phải (shareSec của bản mẫu): nhóm sở hữu, các nhóm được chia sẻ, nút Chia sẻ.
 * @param source   nguồn
 * @param onShare  mở hộp Chia sẻ cho nhóm khác
 * @returns        mục thu gọn được
 */
function ShareSection({ source, onShare }: { source: SourceDetail; onShare: () => void }) {
  const shareButton = source.canShare && (
    <button type="button" className={styles.shareButton} onClick={onShare}>
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="18" cy="5" r="3" />
        <circle cx="6" cy="12" r="3" />
        <circle cx="18" cy="19" r="3" />
        <path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" />
      </svg>
      Chia sẻ
    </button>
  );
  const rows: [string, ReactNode][] = [
    ['Thuộc nhóm', source.team.name],
    ['Chia sẻ cho', source.shared.length ? source.shared.map((team) => team.name).join(', ') : <span className={styles.need}>Chưa chia sẻ</span>],
  ];
  return (
    <PanelSection title="Nhóm" action={shareButton} storageKey={SHARE_STORAGE_KEY}>
      <InfoRowList rows={rows} />
      {source.viaShare && <p className={styles.note}>Nhóm {source.team.name} chia sẻ nguồn này cho nhóm bạn: xem và trích việc được, không sửa, không xóa được.</p>}
    </PanelSection>
  );
}
