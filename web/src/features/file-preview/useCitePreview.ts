/* Trạng thái phần đoạn trích của Trình Preview (docs 06, chế độ Xem): đoạn trích của tệp gom theo việc, đoạn đang chọn, tìm, Lọc theo việc,
   sửa chữ (lưu ngay), xóa (ẩn ngay, chờ 10 giây ở thanh Hoàn tác của hệ thống rồi mới gửi, docs 09). */
import { useMemo, useState } from 'react';
import { CITE_MESSAGES, citePlaceText, type Cite, type FileCitesResponse } from '@qlcv/shared';
import { useEditCite, useFileCites, useRemoveCite, type CiteScope } from '../../api/cites';
import { useToast } from '../../components/Toast';
import { useUndoable } from '../undo/UndoProvider';
import { citeGroupsWithHues, type CiteGroupView, type CiteHit } from './citeHits';

/** Khóa localStorage: bảng Đoạn trích đang mở hay ẩn (nhớ trên máy này). */
const PANEL_KEY = 'citePanel';

/**
 * Đọc lựa chọn ẩn / hiện bảng đã nhớ; trình duyệt chặn localStorage thì coi như hiện.
 * @returns  true: hiện bảng
 */
function readPanelPref(): boolean {
  try {
    return localStorage.getItem(PANEL_KEY) !== '0';
  } catch {
    return true;
  }
}

/**
 * Khóa của đoạn trích ở thanh Hoàn tác.
 * @param citeId  id đoạn trích
 * @returns       vd 'cite:c1'
 */
const citeKey = (citeId: string) => `cite:${citeId}`;

/** Trình Preview mở tệp của nguồn: giới hạn nhóm, đoạn chọn sẵn. */
export interface CitePreviewOptions extends CiteScope {
  /** đoạn trích chọn sẵn (bấm đoạn trích ở trang việc, trang nguồn); bảng luôn mở */
  selectedCiteId?: string;
}

/** Một đoạn trích ở bảng, kèm việc và màu. */
export interface CiteEntry {
  cite: Cite;
  group: CiteGroupView;
}

/**
 * Phần đoạn trích của Trình Preview.
 * @param fileId   id tệp
 * @param options  giới hạn nhóm, đoạn chọn sẵn
 * @param enabled  true: tệp của nguồn, có đoạn trích
 * @returns        dữ liệu, trạng thái và các thao tác của bảng Đoạn trích
 */
export function useCitePreview(fileId: string, options: CitePreviewOptions, enabled: boolean) {
  const toast = useToast();
  const undoable = useUndoable();
  const citesQuery = useFileCites(fileId, options, enabled);
  const editCite = useEditCite();
  const { mutate: mutateRemove } = useRemoveCite();
  const [panelOpen, setPanelOpen] = useState(() => readPanelPref() || !!options.selectedCiteId);
  const [currentId, setCurrentId] = useState<string | null>(options.selectedCiteId ?? null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<ReadonlySet<number>>(new Set());

  // Việc kèm màu; đoạn đang chờ xóa (thanh Hoàn tác) thì ẩn
  const response: FileCitesResponse | undefined = citesQuery.data;
  const removingIds = (response?.groups ?? []).flatMap((group) => group.cites.filter((cite) => undoable.isPending(citeKey(cite.id))).map((cite) => cite.id));
  const removingText = removingIds.join(',');
  const groups = useMemo(() => citeGroupsWithHues(response?.groups ?? [], new Set(removingText ? removingText.split(',') : [])), [response, removingText]);
  const total = groups.reduce((sum, group) => sum + group.cites.length, 0);
  const activeFilter = useMemo(() => new Set([...filter].filter((taskId) => groups.some((group) => group.task.id === taskId))), [filter, groups]);

  // Đoạn đang hiện theo Lọc theo việc và ô tìm (tìm trong chữ, tên việc, vị trí)
  const shownGroups = useMemo(() => {
    const words = search.trim().toLowerCase();
    return groups
      .filter((group) => !activeFilter.size || activeFilter.has(group.task.id))
      .map((group) => ({ ...group, cites: group.cites.filter((cite) => !words || `${cite.text} ${group.task.title} ${citePlaceText(cite.place)}`.toLowerCase().includes(words)) }))
      .filter((group) => group.cites.length);
  }, [groups, activeFilter, search]);
  const shownEntries: CiteEntry[] = useMemo(() => shownGroups.flatMap((group) => group.cites.map((cite) => ({ cite, group }))), [shownGroups]);
  const hits: CiteHit[] = useMemo(
    () => shownEntries.map(({ cite, group }) => ({ id: cite.id, place: cite.place, text: cite.text, fill: group.fill, line: group.line })),
    [shownEntries],
  );
  const allEntries: CiteEntry[] = groups.flatMap((group) => group.cites.map((cite) => ({ cite, group })));
  const current = allEntries.find((entry) => entry.cite.id === currentId) ?? null;

  /**
   * Ẩn / hiện bảng, nhớ lựa chọn trên máy này.
   * @param open  true: hiện
   */
  const showPanel = (open: boolean) => {
    setPanelOpen(open);
    try {
      localStorage.setItem(PANEL_KEY, open ? '1' : '0');
    } catch {
      // trình duyệt chặn localStorage: chỉ nhớ trong lần mở này
    }
  };

  /**
   * Đoạn trước / sau trong các đoạn đang hiện (▲ ▼); chưa chọn thì ▼ chọn đoạn đầu, ▲ chọn đoạn cuối.
   * @param step  -1: trước · 1: sau
   */
  const stepCurrent = (step: -1 | 1) => {
    if (!shownEntries.length) return;
    const index = shownEntries.findIndex((entry) => entry.cite.id === currentId);
    const next = index < 0 ? (step > 0 ? 0 : shownEntries.length - 1) : Math.max(0, Math.min(shownEntries.length - 1, index + step));
    setCurrentId(shownEntries[next]!.cite.id);
  };

  /**
   * Xóa đoạn trích: ẩn ngay, chờ 10 giây ở thanh Hoàn tác rồi mới gửi (đóng Trình Preview vẫn gửi); Hoàn tác thì đoạn hiện lại.
   * @param cite  đoạn trích
   */
  const remove = (cite: Cite) => {
    setCurrentId(null);
    undoable.run({
      key: citeKey(cite.id),
      message: 'Xóa đoạn trích',
      perform: () =>
        mutateRemove(cite.id, {
          onSuccess: () => toast(CITE_MESSAGES.removed, 'success'),
          onError: (error) => toast(error instanceof Error ? error.message : CITE_MESSAGES.forbidden, 'error'),
        }),
    });
  };

  /**
   * Lưu chữ mới của đoạn trích.
   * @param cite  đoạn trích
   * @param text  chữ mới (đã bỏ khoảng trắng hai đầu, không trống)
   * @returns     true nếu lưu được
   */
  const saveText = async (cite: Cite, text: string): Promise<boolean> => {
    try {
      await editCite.mutateAsync({ citeId: cite.id, text });
      toast(CITE_MESSAGES.saved);
      return true;
    } catch (error) {
      toast(error instanceof Error ? error.message : CITE_MESSAGES.forbidden, 'error');
      return false;
    }
  };

  return {
    citesQuery,
    response,
    groups,
    total,
    shownGroups,
    shownEntries,
    hits,
    current,
    currentId,
    setCurrentId,
    panelOpen,
    showPanel,
    search,
    setSearch,
    filter: activeFilter,
    setFilter,
    stepCurrent,
    remove,
    saveText,
    saving: editCite.isPending,
    openedTaskId: options.taskId ?? null,
  };
}

/** Trạng thái phần đoạn trích của Trình Preview. */
export type CitePreview = ReturnType<typeof useCitePreview>;
