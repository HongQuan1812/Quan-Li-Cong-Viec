/* Xem Excel (.xlsx): giống Excel / Google Sheets: tiêu đề cột A, B, C, số dòng bên trái, thẻ sheet ở đáy.
   Bản xem là gần đúng: có chữ trong ô và ô gộp, không giữ màu, công thức; file lớn bị cắt bớt.
   Cỡ xem (nút − 100% +): cả bảng to nhỏ theo biến CSS --zoom của khung, cột và chỗ xuống dòng giữ như lúc 100%.
   Đoạn trích (Trình Preview): tô nền các ô trong vùng, viền bao ngoài vùng; chọn đoạn ở sheet khác thì sang sheet đó.
   Chế độ Thêm: nhấn giữ một ô rồi kéo để chọn vùng ô (điện thoại: kéo trên ô không cuộn bảng, cuộn bằng cột số dòng, hàng tên cột). */
import { useEffect, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';
import { CITE_MESSAGES } from '@qlcv/shared';
import { hitStyle, type CiteHit, type CiteHits } from './citeHits';
import type { PickProps } from './citePick';
import { columnLabel, parseCellRange, type CellArea } from './columnLabel';
import { MAX_PREVIEW_COLUMNS, MAX_PREVIEW_ROWS, readWorkbookSheets, type PreviewMerge, type PreviewSheet } from './readWorkbookSheets';
import { PreviewMessage } from './PreviewMessage';
import styles from './FilePreview.module.css';

/**
 * Tra cứu ô gộp: ô trên cùng bên trái giữ chỗ cho cả vùng, các ô còn lại trong vùng không vẽ.
 * @param merges  các vùng gộp của sheet
 * @returns       vùng gộp theo vị trí "hàng,cột" của ô chính, và tập vị trí các ô bị phủ
 */
function indexMerges(merges: readonly PreviewMerge[]): { masters: Map<string, PreviewMerge>; covered: Set<string> } {
  const masters = new Map<string, PreviewMerge>();
  const covered = new Set<string>();
  for (const merge of merges) {
    masters.set(`${merge.row},${merge.column}`, merge);
    for (let row = merge.row; row < merge.row + merge.rowSpan; row++) {
      for (let column = merge.column; column < merge.column + merge.columnSpan; column++) {
        if (row !== merge.row || column !== merge.column) covered.add(`${row},${column}`);
      }
    }
  }
  return { masters, covered };
}

/** Vùng ô của một đoạn trích. */
interface HitArea {
  hit: CiteHit;
  area: CellArea;
}

/**
 * Vùng ô của các đoạn trích trong một sheet; đoạn đang chọn sau cùng (ô chung thì đoạn đang chọn thắng).
 * @param citeHits   đoạn trích
 * @param sheetName  tên sheet
 * @returns          các vùng
 */
function hitAreasOf(citeHits: CiteHits | undefined, sheetName: string): HitArea[] {
  return (citeHits?.hits ?? [])
    .flatMap((hit) => {
      const area = 'sheet' in hit.place && hit.place.sheet === sheetName ? parseCellRange(hit.place.range) : null;
      return area ? [{ hit, area }] : [];
    })
    .sort((first, second) => Number(first.hit.id === citeHits?.currentId) - Number(second.hit.id === citeHits?.currentId));
}

/**
 * Ô có trong một đoạn trích không: lớp, màu và viền ở mép vùng.
 * @param hitAreas  vùng của các đoạn trích
 * @param row       hàng (từ 0)
 * @param column    cột (từ 0)
 * @param lastRow   hàng cuối của ô (ô gộp)
 * @param lastColumn  cột cuối của ô (ô gộp)
 * @returns         đoạn trích, style; không có: null
 */
function cellHitOf(
  hitAreas: readonly HitArea[],
  row: number,
  column: number,
  lastRow: number,
  lastColumn: number,
): { hit: CiteHit; style: CSSProperties } | null {
  const found = hitAreas.filter(({ area }) => row >= area.firstRow && row <= area.lastRow && column >= area.firstColumn && column <= area.lastColumn).at(-1);
  if (!found) return null;
  const { area } = found;
  const edges = [
    row === area.firstRow && 'inset 0 var(--edge) 0 var(--hitLine)',
    lastRow >= area.lastRow && 'inset 0 calc(-1 * var(--edge)) 0 var(--hitLine)',
    column === area.firstColumn && 'inset var(--edge) 0 0 var(--hitLine)',
    lastColumn >= area.lastColumn && 'inset calc(-1 * var(--edge)) 0 0 var(--hitLine)',
  ].filter(Boolean);
  return { hit: found.hit, style: { ...hitStyle(found.hit), boxShadow: edges.join(',') || undefined } };
}

/**
 * Vùng ô bao hai ô (kể cả ô gộp phủ ra ngoài).
 * @param first   ô thứ nhất
 * @param second  ô thứ hai
 * @returns       vùng ô
 */
const areaBetween = (first: CellArea, second: CellArea): CellArea => ({
  firstRow: Math.min(first.firstRow, second.firstRow),
  firstColumn: Math.min(first.firstColumn, second.firstColumn),
  lastRow: Math.max(first.lastRow, second.lastRow),
  lastColumn: Math.max(first.lastColumn, second.lastColumn),
});

/**
 * Vùng ô ghi kiểu Excel.
 * @param area  vùng ô
 * @returns     vd 'B4' (một ô) hoặc 'B4:D6'
 */
function cellRangeText(area: CellArea): string {
  const first = `${columnLabel(area.firstColumn)}${area.firstRow + 1}`;
  const last = `${columnLabel(area.lastColumn)}${area.lastRow + 1}`;
  return first === last ? first : `${first}:${last}`;
}

/**
 * Ô (hoặc ô gộp) của một <td> trong bảng.
 * @param target  phần tử dưới con trỏ
 * @returns       vùng của ô; không phải ô: null
 */
function cellAreaOf(target: Element | null): CellArea | null {
  const cell = target?.closest<HTMLElement>('td[data-row]');
  if (!cell) return null;
  const [firstRow, firstColumn, lastRow, lastColumn] = ['row', 'column', 'lastRow', 'lastColumn'].map((key) => Number(cell.dataset[key]));
  return { firstRow: firstRow!, firstColumn: firstColumn!, lastRow: lastRow!, lastColumn: lastColumn! };
}

/**
 * @param blob            nội dung tệp .xlsx
 * @param citeHits        đoạn trích tô trên sheet (Trình Preview); không có: không tô
 * @param pick            chế độ Thêm: kéo vùng ô để chọn; không có: không chọn
 * @param firstSheetOnly  chỉ hiện sheet đầu, không có thẻ chọn sheet, ghi số sheet còn lại (tệp xem ngay trên tin, docs 11)
 * @returns               thẻ chọn sheet và bảng của sheet đang chọn; đang mở thì có chữ chờ; hỏng thì có câu báo
 */
export function ExcelView({ blob, citeHits, pick, firstSheetOnly = false }: { blob: Blob; citeHits?: CiteHits; pick?: PickProps; firstSheetOnly?: boolean }) {
  const [sheets, setSheets] = useState<PreviewSheet[] | null>(null);
  const [selectedSheetIndex, setSelectedSheetIndex] = useState(0);
  const [hasError, setHasError] = useState(false);
  // Vùng đang kéo; không kéo: null (vùng đã chọn lấy từ pick.picked)
  const [draggingArea, setDraggingArea] = useState<CellArea | null>(null);

  useEffect(() => {
    let cancelled = false;

    /** Đọc các sheet của file; hỏng thì báo lỗi. */
    async function load() {
      try {
        const loadedSheets = await readWorkbookSheets(await blob.arrayBuffer());
        if (!cancelled) setSheets(loadedSheets);
      } catch {
        if (!cancelled) setHasError(true);
      }
    }
    void load();

    return () => {
      cancelled = true;
    };
  }, [blob]);

  // Chọn đoạn trích (hoặc mới mở): sang sheet của đoạn đang chọn, chưa chọn thì sheet của đoạn đầu; đang chọn vùng (chế độ Thêm) thì giữ sheet
  const focusHit = citeHits?.hits.find((hit) => hit.id === citeHits.currentId) ?? citeHits?.hits[0];
  const focusSheet = focusHit && 'sheet' in focusHit.place ? focusHit.place.sheet : null;
  const picking = !!pick;
  useEffect(() => {
    const index = picking ? -1 : (sheets?.findIndex((sheet) => sheet.name === focusSheet) ?? -1);
    if (index >= 0) setSelectedSheetIndex(index);
  }, [sheets, focusSheet, citeHits?.currentId, picking]);

  if (hasError) {
    return <PreviewMessage title="Không xem trước được file này">Tải file về máy để mở bằng Excel.</PreviewMessage>;
  }
  if (!sheets) return <PreviewMessage>Đang mở file Excel…</PreviewMessage>;
  if (sheets.length === 0) return <PreviewMessage title="File không có sheet nào" />;

  const sheet = sheets[selectedSheetIndex] ?? sheets[0]!;
  const columnCount = sheet.rows[0]?.length ?? 0;
  const { masters, covered } = indexMerges(sheet.merges);
  const hitAreas = hitAreasOf(citeHits, sheet.name);
  const currentHit = hitAreas.find(({ hit }) => hit.id === citeHits?.currentId) ?? hitAreas[0];
  const pickedArea = draggingArea ?? (pick?.picked && 'sheet' in pick.picked && pick.picked.sheet === sheet.name ? parseCellRange(pick.picked.range) : null);

  /**
   * Báo vùng đã chọn: chữ các ô trong vùng nối bằng ' · '; vùng không có chữ thì báo lỗi.
   * @param area  vùng ô
   */
  const reportArea = (area: CellArea) => {
    const texts = sheet.rows
      .slice(area.firstRow, area.lastRow + 1)
      .flatMap((row, offset) =>
        row
          .slice(area.firstColumn, area.lastColumn + 1)
          .filter((cellText, columnOffset) => !covered.has(`${area.firstRow + offset},${area.firstColumn + columnOffset}`) && cellText.trim()),
      )
      .map((cellText) => cellText.trim());
    if (!texts.length) return pick!.onPick(null, CITE_MESSAGES.emptyRange);
    pick!.onPick({ place: { sheet: sheet.name, range: cellRangeText(area) }, text: texts.join(' · ') });
  };

  /**
   * Nhấn giữ một ô: kéo tới ô nào thì vùng tới ô đó; thả ra thì báo vùng.
   * @param event  sự kiện con trỏ
   */
  const startArea = (event: ReactPointerEvent<HTMLTableElement>) => {
    const anchor = cellAreaOf(event.target as Element);
    if (!pick || !anchor || event.button !== 0) return;
    event.preventDefault();
    let area = anchor;
    setDraggingArea(area);
    const move = (moveEvent: PointerEvent) => {
      const focus = cellAreaOf(document.elementFromPoint(moveEvent.clientX, moveEvent.clientY));
      if (!focus) return;
      area = areaBetween(anchor, focus);
      setDraggingArea(area);
    };
    const end = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      setDraggingArea(null);
      reportArea(area);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  };

  return (
    <div className={styles.excel}>
      {pickedArea ? (
        <div className={styles.nameBox}>
          <b>{`${sheet.name}!${cellRangeText(pickedArea)}`}</b>
          <span>Vùng đang chọn</span>
        </div>
      ) : (
        currentHit && (
          <div className={styles.nameBox}>
            <b>{`${sheet.name}!${'sheet' in currentHit.hit.place ? currentHit.hit.place.range : ''}`}</b>
            <span>Vùng trích việc</span>
          </div>
        )
      )}
      <div className={styles.sheetScroll}>
        {sheet.rows.length === 0 ? (
          <p className={styles.sheetEmpty}>Sheet này không có dữ liệu.</p>
        ) : (
          <div className={styles.sheetZoom}>
            <table className={styles.sheetTable} onPointerDown={pick ? startArea : undefined}>
              <thead>
                <tr>
                  <th className={styles.sheetCorner} aria-hidden="true" />
                  {Array.from({ length: columnCount }, (_, columnIndex) => (
                    <th key={columnIndex} scope="col" className={styles.sheetColumnHead}>
                      {columnLabel(columnIndex)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sheet.rows.map((row, rowIndex) => (
                  <tr key={rowIndex}>
                    <th scope="row" className={styles.sheetRowHead}>
                      {rowIndex + 1}
                    </th>
                    {row.map((cellText, columnIndex) => {
                      const cellKey = `${rowIndex},${columnIndex}`;
                      if (covered.has(cellKey)) return null;
                      const merge = masters.get(cellKey);
                      const lastRow = rowIndex + (merge?.rowSpan ?? 1) - 1;
                      const lastColumn = columnIndex + (merge?.columnSpan ?? 1) - 1;
                      const cellHit = cellHitOf(hitAreas, rowIndex, columnIndex, lastRow, lastColumn);
                      const isPicked =
                        !!pickedArea &&
                        rowIndex >= pickedArea.firstRow &&
                        rowIndex <= pickedArea.lastRow &&
                        columnIndex >= pickedArea.firstColumn &&
                        columnIndex <= pickedArea.lastColumn;
                      const cellClass = [cellHit && styles.cellHit, cellHit?.hit.id === citeHits?.currentId && styles.hitCurrent, isPicked && styles.cellPicked]
                        .filter(Boolean)
                        .join(' ');
                      return (
                        <td
                          key={columnIndex}
                          rowSpan={merge?.rowSpan}
                          colSpan={merge?.columnSpan}
                          data-cite-id={cellHit?.hit.id}
                          data-row={pick ? rowIndex : undefined}
                          data-column={pick ? columnIndex : undefined}
                          data-last-row={pick ? lastRow : undefined}
                          data-last-column={pick ? lastColumn : undefined}
                          className={cellClass || undefined}
                          style={cellHit?.style}
                        >
                          {cellText}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
      {firstSheetOnly ? (
        sheets.length > 1 && (
          <div className={styles.sheetBar}>
            <span className={styles.sheetNote}>
              {sheet.name} · còn {sheets.length - 1} sheet khác, bấm Phóng to để xem
            </span>
          </div>
        )
      ) : (
        <div className={styles.sheetBar}>
          <div className={styles.sheetTabs} role="tablist" aria-label="Các sheet">
            {sheets.map((tabSheet, index) => (
              <button
                key={tabSheet.name}
                type="button"
                role="tab"
                aria-selected={index === selectedSheetIndex}
                className={styles.sheetTab}
                onClick={() => {
                  if (pick && index !== selectedSheetIndex) pick.onPick(null);
                  setSelectedSheetIndex(index);
                }}
              >
                {tabSheet.name}
              </button>
            ))}
          </div>
          {sheet.isTruncated && (
            <span className={styles.sheetNote}>
              Chỉ hiện tối đa {MAX_PREVIEW_ROWS} dòng, {MAX_PREVIEW_COLUMNS} cột đầu · tải file về để xem đủ
            </span>
          )}
        </div>
      )}
    </div>
  );
}
