/* Trạng thái phần đoạn trích của Trình Preview (docs 06).
   Chế độ Xem: đoạn trích của tệp gom theo việc, đoạn đang chọn, tìm, Lọc theo việc, sửa chữ (lưu ngay),
   xóa (ẩn ngay, chờ 10 giây ở thanh Hoàn tác của hệ thống rồi mới gửi, docs 09).
   Chế độ Thêm: chỗ chọn trên tệp, chữ (sửa được), việc nhận; thêm lưu ngay, báo bằng toast, vẫn ở chế độ Thêm để trích tiếp; lỗi: dòng đỏ trong bảng.
   Mở từ form việc (draft): việc đang soạn lên đầu, nhãn Đang soạn; thêm / sửa / xóa đoạn của việc đó chỉ ghi vào form, lưu cùng việc.
   Mở từ trang nguồn (onNewTask): thêm được việc mới từ đoạn vừa chọn (đoạn thành đoạn trích nháp của form Thêm việc nổi trên Trình Preview);
   thêm xong thì bỏ chỗ đã chọn (toast thêm việc của form), đóng form thì giữ chỗ đã chọn.
   Tệp riêng của tổ hợp: bảng gom đoạn trích của mọi tệp riêng (vị trí kèm tên tệp), chỉ tô đoạn của tệp đang xem; chọn đoạn ở tệp khác thì chuyển sang tệp đó (onOpenFile). */
import { useMemo, useState } from 'react';
import { CITE_MESSAGES, citePlaceText, vietnamNow, type Cite, type CitePlace, type CiteTarget, type FileCiteGroup, type FileCitesResponse } from '@qlcv/shared';
import { useAddCite, useEditCite, useFileCites, type CiteScope } from '../../api/cites';
import { useToast } from '../../components/Toast';
import { useAuth } from '../auth/useAuth';
import { citeGroupsWithHues, type CiteGroupView, type CiteHit } from './citeHits';
import type { CitePick } from './citePick';
import { useCiteRemover } from './useCiteRemover';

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

/** Id của việc đang soạn ở bảng Đoạn trích (việc thật có id từ 1). */
export const DRAFT_TASK_ID = 0;

/** Đoạn trích nháp của form việc (việc đang soạn). */
export interface CiteDraft {
  /** tên việc đang soạn */
  title: string;
  /** sửa việc: id việc (bỏ đoạn đã lưu của việc này ở dữ liệu máy chủ, dùng bản nháp); thêm việc: null */
  taskId: number | null;
  /** tệp đang mở: đoạn mới ghi tệp này (nguồn mới chưa lưu: id tạm) */
  fileId: string;
  /** mọi đoạn trích nháp của form (mọi tệp) */
  cites: readonly Cite[];
  /** đổi đoạn trích nháp */
  onChange: (cites: Cite[]) => void;
}

/** Trình Preview mở tệp của nguồn: giới hạn nhóm, đoạn chọn sẵn, mở sẵn chế độ Thêm, đoạn trích nháp của form việc. */
export interface CitePreviewOptions extends CiteScope {
  /** đoạn trích chọn sẵn (bấm đoạn trích ở trang việc, trang nguồn); bảng luôn mở */
  selectedCiteId?: string;
  /** mở sẵn chế độ Thêm (+ Thêm đoạn trích ở trang việc, form việc) */
  startAdding?: boolean;
  /** mở từ form việc */
  draft?: CiteDraft;
  /** mở từ trang nguồn, tệp riêng ở trang tổ hợp: ＋ Việc mới từ đoạn trích này, nhận đoạn vừa chọn (đoạn trích nháp) và hàm gọi khi đã thêm việc */
  onNewTask?: (cite: Cite, onCreated: () => void) => void;
  /** tổ hợp nhiều tệp riêng: chuyển sang tệp khác (dải tab, chọn đoạn trích ở tệp khác), kèm đoạn chọn sẵn */
  onOpenFile?: (fileId: string, citeId: string | null) => void;
}

/** Đầu id tạm của đoạn trích nháp (thêm từ form việc, chưa lưu). */
export const DRAFT_CITE_PREFIX = 'draft-';

/** Số để đặt id tạm cho đoạn trích nháp. */
let draftNumber = 0;

/** Bỏ bôi đen trên tệp (thêm xong, đổi chế độ). */
const clearTextSelection = () => window.getSelection()?.removeAllRanges();

/** Một việc ở Lọc theo việc: tên, số đoạn trích (việc của tổ hợp chưa có đoạn trích: 0). */
export interface FilterTask {
  id: number;
  title: string;
  count: number;
}

/** Một mục ở Lọc theo việc; Trình Preview của tổ hợp có hai mục, còn lại một mục không tiêu đề. */
export interface FilterSection {
  /** 'Công việc của tổ hợp' / 'Việc khác'; một mục: null */
  title: string | null;
  /** mục trống thì ghi câu này */
  emptyText: string;
  tasks: FilterTask[];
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
  const { user } = useAuth();
  const remover = useCiteRemover();
  const { draft } = options;
  const citesQuery = useFileCites(fileId, options, enabled && !!fileId);
  const editCite = useEditCite();
  const addCite = useAddCite();
  const [panelOpen, setPanelOpen] = useState(() => readPanelPref() || !!options.selectedCiteId || !!options.startAdding);
  const [currentId, setCurrentId] = useState<string | null>(options.selectedCiteId ?? null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<ReadonlySet<number>>(new Set());
  // Chế độ Thêm: chỗ chọn, chữ ở bước 2, việc đã chọn ở bước 3 (chưa chọn: việc mặc định), dòng báo lỗi (chọn không được, gửi lỗi)
  const [mode, setModeState] = useState<'view' | 'add'>(options.startAdding ? 'add' : 'view');
  const [picked, setPicked] = useState<CitePick | null>(null);
  const [pickText, setPickText] = useState('');
  const [chosenTargetId, setChosenTargetId] = useState<number | null>(null);
  const [pickError, setPickError] = useState<string | null>(null);

  // Việc kèm màu; đoạn đang chờ xóa (thanh Hoàn tác) thì ẩn. Form việc: việc đang soạn lên đầu, thay đoạn đã lưu của việc đang sửa
  const response: FileCitesResponse | undefined = citesQuery.data;
  const files = response?.files ?? [];
  const fileIdsText = (files.length ? files.map((file) => file.id) : [fileId]).join('\n');
  const draftCites = draft?.cites;
  const draftTitle = draft?.title;
  const draftTaskId = draft?.taskId;
  const sourceGroups: FileCiteGroup[] = useMemo(() => {
    const serverGroups = (response?.groups ?? []).filter((group) => !draft || group.task.id !== draftTaskId);
    if (!draftCites) return serverGroups;
    const draftGroup = {
      task: { id: DRAFT_TASK_ID, title: draftTitle ?? '', status: 'proposed' as const, canEditCites: true },
      cites: draftCites.filter((cite) => fileIdsText.split('\n').includes(cite.fileId)),
    };
    return [draftGroup, ...serverGroups];
  }, [response, draft, draftCites, draftTitle, draftTaskId, fileIdsText]);
  const removingIds = sourceGroups.flatMap((group) => group.cites.filter((cite) => remover.isRemoving(cite.id)).map((cite) => cite.id));
  const removingText = removingIds.join(',');
  const groups = useMemo(() => citeGroupsWithHues(sourceGroups, new Set(removingText ? removingText.split(',') : [])), [sourceGroups, removingText]);
  const total = groups.reduce((sum, group) => sum + group.cites.length, 0);

  // Lọc theo việc: Trình Preview của tổ hợp chia hai mục luôn hiện (việc của tổ hợp có cả việc chưa có đoạn trích; việc đang soạn ở mục tổ hợp), còn lại một mục
  const groupTasks = response?.groupTasks ?? null;
  const filterSections: FilterSection[] = useMemo(() => {
    const filterTask = (taskId: number, title: string): FilterTask => ({ id: taskId, title, count: groups.find((group) => group.task.id === taskId)?.cites.length ?? 0 });
    if (!groupTasks) return [{ title: null, emptyText: '', tasks: groups.map((group) => filterTask(group.task.id, group.task.title)) }];
    const inGroup = [
      ...(draft ? [filterTask(DRAFT_TASK_ID, draftTitle ?? '')] : []),
      ...groupTasks.filter((task) => !draft || task.id !== draftTaskId).map((task) => filterTask(task.id, task.title)),
    ];
    const others = groups.filter((group) => !inGroup.some((task) => task.id === group.task.id)).map((group) => filterTask(group.task.id, group.task.title));
    return [
      { title: 'Công việc của tổ hợp', emptyText: 'Chưa có việc nào', tasks: inGroup },
      { title: 'Việc khác', emptyText: 'Không có', tasks: others },
    ];
  }, [groups, groupTasks, draft, draftTitle, draftTaskId]);
  const activeFilter = useMemo(
    () => new Set([...filter].filter((taskId) => filterSections.some((section) => section.tasks.some((task) => task.id === taskId)))),
    [filter, filterSections],
  );

  // Đoạn đang hiện theo Lọc theo việc và ô tìm (tìm trong chữ, tên việc, vị trí)
  const shownGroups = useMemo(() => {
    const words = search.trim().toLowerCase();
    return groups
      .filter((group) => !activeFilter.size || activeFilter.has(group.task.id))
      .map((group) => ({
        ...group,
        cites: group.cites.filter((cite) => !words || `${cite.text} ${group.task.title} ${citePlaceText(cite.place)}`.toLowerCase().includes(words)),
      }))
      .filter((group) => group.cites.length);
  }, [groups, activeFilter, search]);
  const shownEntries: CiteEntry[] = useMemo(() => shownGroups.flatMap((group) => group.cites.map((cite) => ({ cite, group }))), [shownGroups]);
  const hits: CiteHit[] = useMemo(
    () => shownEntries.filter(({ cite }) => cite.fileId === fileId).map(({ cite, group }) => ({ id: cite.id, place: cite.place, text: cite.text, fill: group.fill, line: group.line })),
    [shownEntries, fileId],
  );
  const allEntries: CiteEntry[] = groups.flatMap((group) => group.cites.map((cite) => ({ cite, group })));
  const current = allEntries.find((entry) => entry.cite.id === currentId) ?? null;
  // Chế độ Thêm tô mọi đoạn trích (không theo tìm, lọc), không đoạn nào đang chọn
  const addHits: CiteHit[] = useMemo(
    () =>
      groups.flatMap((group) =>
        group.cites.filter((cite) => cite.fileId === fileId).map((cite) => ({ id: cite.id, place: cite.place, text: cite.text, fill: group.fill, line: group.line })),
      ),
    [groups, fileId],
  );

  // Nhiều tệp (tổ hợp): tên tệp ở vị trí đoạn trích, số đoạn trích từng tệp ở dải tab
  const manyFiles = files.length > 1;
  const fileNameOf = (cite: Cite) => (manyFiles ? (files.find((file) => file.id === cite.fileId)?.name ?? null) : null);
  const fileCounts = new Map(files.map((file) => [file.id, allEntries.filter((entry) => entry.cite.fileId === file.id).length]));

  /**
   * Chọn một đoạn trích (bỏ chọn: null); đoạn ở tệp khác thì chuyển sang tệp đó, chọn sẵn đoạn.
   * @param citeId  id đoạn trích
   */
  const selectCite = (citeId: string | null) => {
    const citeFileId = citeId && allEntries.find((entry) => entry.cite.id === citeId)?.cite.fileId;
    if (citeFileId && citeFileId !== fileId && options.onOpenFile) options.onOpenFile(citeFileId, citeId);
    else setCurrentId(citeId);
  };

  // Việc nhận đoạn trích: đã chọn, không thì việc đang mở, không nữa thì việc đầu. Form việc: chỉ việc đang soạn
  const targets = draft ? { linked: [{ id: DRAFT_TASK_ID, title: draft.title }], other: [] } : (response?.targets ?? { linked: [], other: [] });
  const allTargets: CiteTarget[] = [...targets.linked, ...targets.other];
  const canNewTask = !draft && !!options.onNewTask;
  const target = allTargets.find((task) => task.id === chosenTargetId) ?? allTargets.find((task) => task.id === options.taskId) ?? allTargets[0] ?? null;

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
   * Đổi chế độ: bỏ chỗ chọn, dòng báo lỗi, bôi đen; vào chế độ Thêm thì hiện bảng, bỏ chọn đoạn.
   * @param nextMode  'view': Xem · 'add': Thêm
   */
  const setMode = (nextMode: 'view' | 'add') => {
    setModeState(nextMode);
    setPicked(null);
    setPickText('');
    setPickError(null);
    clearTextSelection();
    if (nextMode === 'add') {
      setPanelOpen(true);
      setCurrentId(null);
    }
  };

  /**
   * Trình xem báo chỗ vừa chọn: chữ trong vùng vào ô ở bước 2.
   * @param nextPick  chỗ chọn; bỏ chọn: null
   * @param error     lí do chọn không được
   */
  const pick = (nextPick: CitePick | null, error?: string) => {
    setPicked(nextPick);
    setPickText(nextPick?.text ?? '');
    setPickError(error ?? null);
  };

  /**
   * Đoạn của việc đang soạn ở form việc không.
   * @param cite  đoạn trích
   * @returns     true: chỉ ghi vào form
   */
  const isDraftCite = (cite: Cite) => !!draft?.cites.some((one) => one.id === cite.id);

  /**
   * Đoạn trích nháp (chưa lưu, id tạm) của mình.
   * @param citeFileId  tệp của đoạn
   * @param place       chỗ trong tệp
   * @param text        chữ (đã bỏ khoảng trắng hai đầu)
   * @returns           đoạn trích nháp
   */
  const draftCiteOf = (citeFileId: string, place: CitePlace, text: string): Cite => {
    draftNumber += 1;
    return { id: `${DRAFT_CITE_PREFIX}${draftNumber}`, fileId: citeFileId, place, text, by: { id: user.id, name: user.name }, ai: false, at: vietnamNow() };
  };

  /** Bỏ chỗ đã chọn (và bôi đen) để trích tiếp. */
  const clearPick = () => {
    setPicked(null);
    setPickText('');
    clearTextSelection();
  };

  /** Thêm chỗ đã chọn vào việc nhận (form việc: vào bản nháp); xong thì toast, bỏ chỗ chọn để trích tiếp; lỗi: dòng đỏ. */
  const addPicked = async () => {
    const text = pickText.trim();
    if (!picked || !text || !target) return;
    try {
      if (draft) {
        draft.onChange([...draft.cites, draftCiteOf(draft.fileId, picked.place, text)]);
      } else await addCite.mutateAsync({ taskId: target.id, body: { fileId, place: picked.place, text } });
      clearPick();
      toast(CITE_MESSAGES.added(target.title), 'success');
    } catch (error) {
      setPickError(error instanceof Error ? error.message : CITE_MESSAGES.forbidden);
    }
  };

  /** ＋ Việc mới từ đoạn trích này: đưa chỗ đã chọn (đoạn trích nháp) cho trang nguồn / trang tổ hợp mở form Thêm việc; thêm xong thì bỏ chỗ chọn để trích tiếp. */
  const newTaskFromPicked = () => {
    const text = pickText.trim();
    if (!picked || !text || !options.onNewTask) return;
    options.onNewTask(draftCiteOf(fileId, picked.place, text), clearPick);
  };

  /**
   * Đoạn trước / sau trong các đoạn đang hiện (▲ ▼); chưa chọn thì ▼ chọn đoạn đầu, ▲ chọn đoạn cuối.
   * @param step  -1: trước · 1: sau
   */
  const stepCurrent = (step: -1 | 1) => {
    if (!shownEntries.length) return;
    const index = shownEntries.findIndex((entry) => entry.cite.id === currentId);
    const next = index < 0 ? (step > 0 ? 0 : shownEntries.length - 1) : Math.max(0, Math.min(shownEntries.length - 1, index + step));
    selectCite(shownEntries[next]!.cite.id);
  };

  /**
   * Xóa đoạn trích: ẩn ngay, chờ 10 giây ở thanh Hoàn tác rồi mới gửi (đóng Trình Preview vẫn gửi); Hoàn tác thì đoạn hiện lại.
   * Đoạn của việc đang soạn: bỏ khỏi bản nháp, lưu cùng việc.
   * @param cite  đoạn trích
   */
  const remove = (cite: Cite) => {
    setCurrentId(null);
    if (draft && isDraftCite(cite)) draft.onChange(draft.cites.filter((one) => one.id !== cite.id));
    else remover.remove(cite);
  };

  /**
   * Lưu chữ mới của đoạn trích.
   * @param cite  đoạn trích
   * @param text  chữ mới (đã bỏ khoảng trắng hai đầu, không trống)
   * @returns     true nếu lưu được
   */
  const saveText = async (cite: Cite, text: string): Promise<boolean> => {
    if (draft && isDraftCite(cite)) {
      draft.onChange(draft.cites.map((one) => (one.id === cite.id ? { ...one, text } : one)));
      return true;
    }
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
    hits: mode === 'add' ? addHits : hits,
    current,
    currentId: mode === 'add' ? null : currentId,
    setCurrentId: selectCite,
    /** tổ hợp nhiều tệp riêng: các tệp (dải tab), số đoạn trích từng tệp, tên tệp của một đoạn; một tệp: [] / null */
    files: manyFiles && options.onOpenFile ? files : [],
    fileCounts,
    fileNameOf,
    panelOpen,
    showPanel,
    search,
    setSearch,
    /** các mục của Lọc theo việc */
    filterSections,
    filter: activeFilter,
    setFilter,
    stepCurrent,
    remove,
    saveText,
    saving: editCite.isPending,
    openedTaskId: draft ? DRAFT_TASK_ID : (options.taskId ?? null),
    /** mở từ form việc: nhãn Đang soạn, bước 3 không chọn việc */
    isDraft: !!draft,
    mode,
    setMode,
    picked,
    pick,
    pickText,
    setPickText,
    targets,
    target,
    /** thêm được đoạn trích: có việc nhận, hoặc tạo được việc mới từ đoạn trích */
    canAdd: allTargets.length > 0 || canNewTask,
    /** có nút ＋ Việc mới từ đoạn trích này (mở từ trang nguồn, tệp riêng ở trang tổ hợp) */
    canNewTask,
    newTaskFromPicked,
    chooseTarget: setChosenTargetId,
    pickError,
    addPicked,
    adding: addCite.isPending,
  };
}

/** Trạng thái phần đoạn trích của Trình Preview. */
export type CitePreview = ReturnType<typeof useCitePreview>;
