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
 * @param classes    lớp CSS của khung tô
 */
export function drawTextHits(layer: HTMLElement, pages: readonly HTMLElement[], { hits, currentId }: CiteHits, classes: HitClasses): void {
  const origin = layer.getBoundingClientRect();
  const PAD = 2;
  const marks = hits.flatMap((hit) => {
    const place = hit.place;
    const ownPages = 'page' in place ? pages.slice(place.page - 1, place.pageEnd ?? place.page) : [];
    const ownRects = ownPages.length ? textRects(ownPages, hit.text, origin) : [];
    return (ownRects.length ? ownRects : textRects(pages, hit.text, origin)).map((rect) => {
      const mark = document.createElement('div');
      mark.className = `${classes.hit} ${hit.id === currentId ? classes.current : ''}`;
      mark.dataset.citeId = hit.id;
      mark.style.cssText = `left:${rect.left - PAD}px;top:${rect.top - PAD}px;width:${rect.width + PAD * 2}px;height:${rect.height + PAD * 2}px;--hitFill:${hit.fill};--hitLine:${hit.line}`;
      return mark;
    });
  });
  // Đoạn đang chọn vẽ sau cùng cho nằm trên
  layer.replaceChildren(...marks.sort((first, second) => Number(first.dataset.citeId === currentId) - Number(second.dataset.citeId === currentId)));
}
