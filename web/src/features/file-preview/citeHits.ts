/* Khung tô đoạn trích trên tệp (Trình Preview, docs 06): màu theo việc, gom đoạn trích theo việc, vẽ khung trên chữ của trang PDF / Word.
   Mỗi khung tô có data-cite-id (bấm, di chuột ở Trình Preview) và biến màu --hitFill, --hitLine của việc. */
import type { CSSProperties } from 'react';
import type { Cite, CitePlace, CiteTask, FileCiteGroup } from '@qlcv/shared';

/** Màu bút dạ của từng việc: [nền, viền]; việc thứ i dùng màu i, quay vòng (PV_HUES của bản mẫu). */
export const CITE_HUES: readonly (readonly [string, string])[] = [
  ['rgba(246,206,70,.36)', '#B98900'],
  ['rgba(83,177,253,.28)', '#1F78D1'],
  ['rgba(50,213,131,.26)', '#0E8A4F'],
  ['rgba(246,112,199,.26)', '#C11574'],
  ['rgba(155,138,251,.30)', '#6941C6'],
  ['rgba(253,133,58,.28)', '#C4520B'],
];

/** Một đoạn trích tô trên tệp. */
export interface CiteHit {
  id: string;
  place: CitePlace;
  text: string;
  /** màu nền, màu viền của việc */
  fill: string;
  line: string;
}

/** Khung tô đang hiện trên tệp và đoạn đang chọn. */
export interface CiteHits {
  hits: readonly CiteHit[];
  /** đoạn đang chọn; chưa chọn: null */
  currentId: string | null;
}

/** Một việc ở bảng Đoạn trích, kèm màu. */
export interface CiteGroupView {
  task: CiteTask;
  fill: string;
  line: string;
  cites: Cite[];
}

/**
 * Gắn màu cho từng việc theo thứ tự, bỏ các đoạn đang chờ xóa.
 * @param groups     đoạn trích gom theo việc (máy chủ trả)
 * @param hiddenIds  đoạn đang chờ xóa (Hoàn tác)
 * @returns          các việc còn đoạn trích, kèm màu
 */
export function citeGroupsWithHues(groups: readonly FileCiteGroup[], hiddenIds: ReadonlySet<string>): CiteGroupView[] {
  return groups
    .map((group, index) => {
      const [fill, line] = CITE_HUES[index % CITE_HUES.length]!;
      return { task: group.task, fill, line, cites: group.cites.filter((cite) => !hiddenIds.has(cite.id)) };
    })
    .filter((group) => group.cites.length);
}

/**
 * Biến màu của một khung tô (style của phần tử).
 * @param hit  đoạn trích
 * @returns    style React
 */
export const hitStyle = (hit: Pick<CiteHit, 'fill' | 'line'>) => ({ '--hitFill': hit.fill, '--hitLine': hit.line }) as CSSProperties;

/** Lớp CSS của khung tô (CSS Module của trình xem). */
export interface HitClasses {
  hit: string;
  current: string;
}

/** Lớp CSS của khối tô trên chữ PDF / Word: khung SVG, nền, viền ngoài. */
export interface TextHitClasses extends HitClasses {
  shape: string;
  shapeFill: string;
  shapeEdge: string;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * Nối các dòng liền nhau của một đoạn trích: khe giữa hai dòng (nhỏ hơn một dòng) chia đôi cho hai dòng, để các dòng thành một khối.
 * @param lines  ô chữ mỗi dòng
 * @returns      các ô đã kéo giãn theo chiều dọc, xếp từ trên xuống
 */
function bridgeLines(lines: readonly DOMRect[]): DOMRect[] {
  const sorted = [...lines].sort((first, second) => first.top - second.top);
  const meets = (upper: DOMRect, lower: DOMRect) => lower.top > upper.bottom && lower.top - upper.bottom < Math.min(upper.height, lower.height);
  return sorted.map((rect, index) => {
    const previous = sorted[index - 1];
    const next = sorted[index + 1];
    const top = previous && meets(previous, rect) ? (previous.bottom + rect.top) / 2 : rect.top;
    const bottom = next && meets(rect, next) ? (rect.bottom + next.top) / 2 : rect.bottom;
    return new DOMRect(rect.left, top, rect.width, bottom - top);
  });
}

/**
 * Hình gộp của các ô chữ: chia lưới theo mép các ô, tô ô lưới nằm trong ô chữ nào đó; viền là cạnh ô lưới giáp chỗ trống.
 * @param rects  các ô chữ (tọa độ theo khung SVG)
 * @returns      đường nền (các hình chữ nhật không chồng nhau), đường viền ngoài
 */
function unionOutline(rects: readonly DOMRect[]): { fill: string; edge: string } {
  const xs = [...new Set(rects.flatMap((rect) => [rect.left, rect.right]))].sort((first, second) => first - second);
  const ys = [...new Set(rects.flatMap((rect) => [rect.top, rect.bottom]))].sort((first, second) => first - second);
  const covered = (column: number, row: number) => {
    if (column < 0 || row < 0 || column >= xs.length - 1 || row >= ys.length - 1) return false;
    const x = (xs[column]! + xs[column + 1]!) / 2;
    const y = (ys[row]! + ys[row + 1]!) / 2;
    return rects.some((rect) => x > rect.left && x < rect.right && y > rect.top && y < rect.bottom);
  };

  // Nền: mỗi hàng lưới gộp các ô liền nhau thành một hình chữ nhật
  let fill = '';
  for (let row = 0; row < ys.length - 1; row++) {
    for (let column = 0; column < xs.length - 1; column++) {
      if (!covered(column, row)) continue;
      const start = column;
      while (covered(column + 1, row)) column++;
      fill += `M${xs[start]} ${ys[row]}H${xs[column + 1]}V${ys[row + 1]}H${xs[start]}Z`;
    }
  }

  // Viền: cạnh của ô lưới được tô mà bên kia là chỗ trống
  let edge = '';
  for (let row = 0; row < ys.length - 1; row++) {
    for (let column = 0; column < xs.length - 1; column++) {
      if (!covered(column, row)) continue;
      const [left, right, top, bottom] = [xs[column]!, xs[column + 1]!, ys[row]!, ys[row + 1]!];
      if (!covered(column, row - 1)) edge += `M${left} ${top}H${right}`;
      if (!covered(column, row + 1)) edge += `M${left} ${bottom}H${right}`;
      if (!covered(column - 1, row)) edge += `M${left} ${top}V${bottom}`;
      if (!covered(column + 1, row)) edge += `M${right} ${top}V${bottom}`;
    }
  }
  return { fill, edge };
}

/**
 * Các ô chữ (một ô mỗi dòng) của một câu trong các trang, tọa độ theo khung chứa.
 * Bỏ qua khoảng trắng khi so (chữ của PDF thường mất, thêm khoảng trắng ở chỗ xuống dòng).
 * @param pages   các trang để tìm, theo thứ tự
 * @param text    câu cần tìm
 * @param origin  khung chứa lớp tô
 * @returns       các ô chữ; không tìm thấy: []
 */
function textRects(pages: readonly HTMLElement[], text: string, origin: DOMRect): DOMRect[] {
  // Chữ không trắng của các trang, nhớ vị trí trong nút chữ
  const chars: { node: Text; offset: number }[] = [];
  let haystack = '';
  for (const page of pages) {
    const walker = document.createTreeWalker(page, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
      for (let offset = 0; offset < node.data.length; offset++) {
        if (/\s/.test(node.data[offset]!)) continue;
        chars.push({ node, offset });
        haystack += node.data[offset];
      }
    }
  }

  // Tìm câu (dạng dựng sẵn hoặc tách dấu của tiếng Việt)
  const needles = [text.normalize('NFC'), text.normalize('NFD')].map((form) => form.replace(/\s+/g, ''));
  const needle = needles.find((form) => form && haystack.includes(form));
  if (!needle) return [];
  const start = chars[haystack.indexOf(needle)]!;
  const end = chars[haystack.indexOf(needle) + needle.length - 1]!;
  const range = document.createRange();
  range.setStart(start.node, start.offset);
  range.setEnd(end.node, end.offset + 1);

  // Gộp các ô cùng dòng thành một ô
  const lines: DOMRect[] = [];
  for (const rect of range.getClientRects()) {
    if (!rect.width || !rect.height) continue;
    const sameLine = lines.find((line) => Math.abs(line.top + line.height / 2 - (rect.top + rect.height / 2)) < Math.min(line.height, rect.height) / 2);
    if (sameLine) {
      const left = Math.min(sameLine.left, rect.left);
      const top = Math.min(sameLine.top, rect.top);
      lines[lines.indexOf(sameLine)] = new DOMRect(left, top, Math.max(sameLine.right, rect.right) - left, Math.max(sameLine.bottom, rect.bottom) - top);
    } else lines.push(rect);
  }
  return lines.map((rect) => new DOMRect(rect.left - origin.left, rect.top - origin.top, rect.width, rect.height));
}

/**
 * Vẽ khung tô các đoạn trích trên chữ của trang PDF / Word vào một lớp phủ (thay các khung cũ).
 * Tìm ở các trang của đoạn trích trước, không thấy thì tìm cả tệp.
 * @param layer      lớp phủ, nằm trong khung chứa (position: relative)
 * @param pages      các trang (trang 1 trước)
 * @param citeHits   khung tô, đoạn đang chọn
 * @param classes    lớp CSS của khung tô, khối SVG
 */
export function drawTextHits(layer: HTMLElement, pages: readonly HTMLElement[], { hits, currentId }: CiteHits, classes: TextHitClasses): void {
  const origin = layer.getBoundingClientRect();
  const PAD = 2;
  const marks = hits.flatMap((hit) => {
    // Ô chữ mỗi dòng (nới ra PAD), nối các dòng liền nhau
    const place = hit.place;
    const ownPages = 'page' in place ? pages.slice(place.page - 1, place.pageEnd ?? place.page) : [];
    const ownRects = ownPages.length ? textRects(ownPages, hit.text, origin) : [];
    const found = ownRects.length ? ownRects : textRects(pages, hit.text, origin);
    if (!found.length) return [];
    const lines = bridgeLines(found.map((rect) => new DOMRect(rect.left - PAD, rect.top - PAD, rect.width + PAD * 2, rect.height + PAD * 2)));

    // Một khung SVG bao các dòng: nền gộp, chỉ viền ngoài
    const left = Math.min(...lines.map((rect) => rect.left));
    const top = Math.min(...lines.map((rect) => rect.top));
    const width = Math.max(...lines.map((rect) => rect.right)) - left;
    const height = Math.max(...lines.map((rect) => rect.bottom)) - top;
    const outline = unionOutline(lines.map((rect) => new DOMRect(rect.left - left, rect.top - top, rect.width, rect.height)));
    const mark = document.createElementNS(SVG_NS, 'svg');
    mark.setAttribute('class', `${classes.hit} ${classes.shape} ${hit.id === currentId ? classes.current : ''}`);
    mark.setAttribute('viewBox', `0 0 ${width} ${height}`);
    mark.dataset.citeId = hit.id;
    mark.style.cssText = `left:${left}px;top:${top}px;width:${width}px;height:${height}px;--hitFill:${hit.fill};--hitLine:${hit.line}`;
    for (const [className, path] of [[classes.shapeFill, outline.fill], [classes.shapeEdge, outline.edge]] as const) {
      const shape = document.createElementNS(SVG_NS, 'path');
      shape.setAttribute('class', className);
      shape.setAttribute('d', path);
      mark.append(shape);
    }
    return [mark];
  });
  // Đoạn đang chọn vẽ sau cùng cho nằm trên
  layer.replaceChildren(...marks.sort((first, second) => Number(first.dataset.citeId === currentId) - Number(second.dataset.citeId === currentId)));
}
