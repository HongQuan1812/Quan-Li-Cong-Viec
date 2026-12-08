/* Tên cột kiểu bảng tính: A, B, … Z, AA, AB, … */

/**
 * Tên cột theo thứ tự, như tiêu đề cột trong Excel.
 * @param columnIndex  vị trí cột, tính từ 0 (0 = A)
 * @returns            tên cột, vd 0 → 'A', 26 → 'AA'
 */
export function columnLabel(columnIndex: number): string {
  let label = '';
  let remaining = columnIndex + 1;
  while (remaining > 0) {
    const letterIndex = (remaining - 1) % 26;
    label = String.fromCharCode(65 + letterIndex) + label;
    remaining = Math.floor((remaining - 1) / 26);
  }
  return label;
}

/** Một vùng ô, đếm từ 0, gồm cả hai đầu. */
export interface CellArea {
  firstRow: number;
  firstColumn: number;
  lastRow: number;
  lastColumn: number;
}

/**
 * Đọc vùng ô kiểu Excel.
 * @param range  vd 'B4' hoặc 'B4:D6'
 * @returns      vùng ô; sai dạng: null
 */
export function parseCellRange(range: string): CellArea | null {
  const cells = range.split(':').map((cell) => /^([A-Z]+)(\d+)$/.exec(cell));
  if (!cells.length || cells.some((cell) => !cell)) return null;
  const [first, last] = [cells[0]!, cells.at(-1)!].map(([, letters, rowNumber]) => ({
    row: Number(rowNumber) - 1,
    column: [...letters!].reduce((index, letter) => index * 26 + letter.charCodeAt(0) - 64, 0) - 1,
  }));
  return {
    firstRow: Math.min(first!.row, last!.row),
    firstColumn: Math.min(first!.column, last!.column),
    lastRow: Math.max(first!.row, last!.row),
    lastColumn: Math.max(first!.column, last!.column),
  };
}
