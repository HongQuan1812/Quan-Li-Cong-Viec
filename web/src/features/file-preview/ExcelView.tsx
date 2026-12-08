/* Xem Excel (.xlsx): giống Excel / Google Sheets: tiêu đề cột A, B, C, số dòng bên trái, thẻ sheet ở đáy.
   Bản xem là gần đúng: có chữ trong ô và ô gộp, không giữ màu, công thức; file lớn bị cắt bớt.
   Đoạn trích (Trình Preview): tô nền các ô trong vùng, viền bao ngoài vùng; chọn đoạn ở sheet khác thì sang sheet đó. */
import { useEffect, useState, type CSSProperties } from 'react';
import { hitStyle, type CiteHit, type CiteHits } from './citeHits';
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
function cellHitOf(hitAreas: readonly HitArea[], row: number, column: number, lastRow: number, lastColumn: number): { hit: CiteHit; style: CSSProperties } | null {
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
 * @param blob      nội dung tệp .xlsx
 * @param citeHits  đoạn trích tô trên sheet (Trình Preview); không có: không tô
 * @returns         thẻ chọn sheet và bảng của sheet đang chọn; đang mở thì có chữ chờ; hỏng thì có câu báo
 */
export function ExcelView({ blob, citeHits }: { blob: Blob; citeHits?: CiteHits }) {
  const [sheets, setSheets] = useState<PreviewSheet[] | null>(null);
  const [selectedSheetIndex, setSelectedSheetIndex] = useState(0);
  const [hasError, setHasError] = useState(false);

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

  // Chọn đoạn trích (hoặc mới mở): sang sheet của đoạn đang chọn, chưa chọn thì sheet của đoạn đầu
  const focusHit = citeHits?.hits.find((hit) => hit.id === citeHits.currentId) ?? citeHits?.hits[0];
  const focusSheet = focusHit && 'sheet' in focusHit.place ? focusHit.place.sheet : null;
  useEffect(() => {
    const index = sheets?.findIndex((sheet) => sheet.name === focusSheet) ?? -1;
    if (index >= 0) setSelectedSheetIndex(index);
  }, [sheets, focusSheet, citeHits?.currentId]);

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
  return (
    <div className={styles.excel}>
      {currentHit && (
        <div className={styles.nameBox}>
          <b>{`${sheet.name}!${'sheet' in currentHit.hit.place ? currentHit.hit.place.range : ''}`}</b>
          <span>Vùng trích việc</span>
        </div>
      )}
      <div className={styles.sheetScroll}>
        {sheet.rows.length === 0 ? (
          <p className={styles.sheetEmpty}>Sheet này không có dữ liệu.</p>
        ) : (
          <table className={styles.sheetTable}>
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
                    const cellHit = cellHitOf(hitAreas, rowIndex, columnIndex, rowIndex + (merge?.rowSpan ?? 1) - 1, columnIndex + (merge?.columnSpan ?? 1) - 1);
                    return (
                      <td
                        key={columnIndex}
                        rowSpan={merge?.rowSpan}
                        colSpan={merge?.columnSpan}
                        data-cite-id={cellHit?.hit.id}
                        className={cellHit ? `${styles.cellHit} ${cellHit.hit.id === citeHits?.currentId ? styles.hitCurrent : ''}` : undefined}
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
        )}
      </div>
      <div className={styles.sheetBar}>
        <div className={styles.sheetTabs} role="tablist" aria-label="Các sheet">
          {sheets.map((tabSheet, index) => (
            <button
              key={tabSheet.name}
              type="button"
              role="tab"
              aria-selected={index === selectedSheetIndex}
              className={styles.sheetTab}
              onClick={() => setSelectedSheetIndex(index)}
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
    </div>
  );
}
