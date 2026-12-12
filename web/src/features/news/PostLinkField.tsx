/* Khung Gắn việc, nguồn, tổ hợp của hộp Đăng tin / Sửa tin (docs 11, mục Gắn việc, nguồn, tổ hợp): nút Công việc / Nguồn / Tổ hợp, ô tìm theo tên,
   danh sách tích chọn nhiều (việc mình xem được ở mọi nhóm, việc mới trước; nguồn, tổ hợp như Nguồn của tôi); dưới khung đếm số đã gắn.
   + Thêm việc mở hộp Thêm việc mới, việc thêm ngay rồi được tích · + Thêm nguồn, + Tạo tổ hợp mở hộp Thêm nguồn / Thêm tổ hợp, nguồn / tổ hợp mới
   chỉ ghi vào form (id tạm, nhãn Mới), lưu cùng tin (usePostActions). Thuộc nhóm của các hộp chọn sẵn theo tin (không có quyền ở nhóm đó: Cá nhân).
   Thứ tự: thứ mới thêm lên đầu, rồi thứ đang gắn lúc mở (không đổi khi tích thêm). Thứ đã gắn mà mình không còn xem được: máy chủ giữ, không hiện ở đây. */
import { useId, useState } from 'react';
import {
  POST_LINKS_MAX,
  POST_MESSAGES,
  SOURCE_MESSAGES,
  SOURCE_TYPE_LABEL,
  TASK_STATUS_LABEL,
  canCreateTask,
  canEditSources,
  formatDate,
  normalizeText,
  sourceTypeOf,
  taskStatusOf,
  teamAccessOf,
  vietnamNow,
  type PostGroupLink,
  type PostSourceLink,
  type PostTaskLink,
  type TaskTeam,
  type TeamAccess,
} from '@qlcv/shared';
import { usePostLinkOptions } from '../../api/posts';
import { useMyTeams } from '../../api/teams';
import { Button } from '../../components/Button';
import { ChoiceEmpty, ChoiceList, ChoiceOption } from '../../components/ChoiceList';
import { Field } from '../../components/Field';
import { FieldGroup } from '../../components/FieldGroup';
import { PickSearch } from '../../components/PickSearch';
import { Segmented } from '../../components/Segmented';
import { useAuth } from '../auth/useAuth';
import { SourceGroupFormDialog, type SourceGroupFormResult } from '../source-groups/SourceGroupFormDialog';
import { SourceFormDialog, type NewSourceDraft } from '../sources/SourceFormDialog';
import { newFileInfo } from '../sources/newSourceFile';
import { TaskFormDialog } from '../tasks/TaskFormDialog';

/** Việc, nguồn, tổ hợp đang gắn; nguồn, tổ hợp mới thêm trong form (chưa lưu) có id tạm newLinkId(chỗ trong newSources / newGroups). */
export interface PostLinksValue {
  tasks: PostTaskLink[];
  sources: PostSourceLink[];
  groups: PostGroupLink[];
  /** nguồn mới thêm trong form; chỉ nguồn đang tích mới lưu */
  newSources: NewSourceDraft[];
  /** tổ hợp mới thêm trong form; chỉ tổ hợp đang tích mới lưu */
  newGroups: SourceGroupFormResult[];
}

/** Đầu id tạm của nguồn, tổ hợp mới chưa lưu, vd '_new:0'. */
const NEW_LINK_PREFIX = '_new:';

/**
 * Id tạm của nguồn / tổ hợp mới.
 * @param index  chỗ trong newSources / newGroups
 * @returns      vd '_new:0'
 */
const newLinkId = (index: number) => `${NEW_LINK_PREFIX}${index}`;

/**
 * Chỗ của nguồn / tổ hợp mới trong newSources / newGroups.
 * @param id  id đang gắn
 * @returns   chỗ; nguồn / tổ hợp đã có: null
 */
export const newLinkIndex = (id: string): number | null => (id.startsWith(NEW_LINK_PREFIX) ? Number(id.slice(NEW_LINK_PREFIX.length)) : null);

/**
 * Giá trị của khung khi mở hộp.
 * @param post  tin đang sửa; đăng tin: không có
 * @returns     việc, nguồn, tổ hợp đang gắn, chưa có nguồn / tổ hợp mới
 */
export const postLinksValueOf = (post?: Pick<PostLinksValue, 'tasks' | 'sources' | 'groups'>): PostLinksValue => ({
  tasks: post?.tasks ?? [],
  sources: post?.sources ?? [],
  groups: post?.groups ?? [],
  newSources: [],
  newGroups: [],
});

/** Một dòng lựa chọn: khóa, tên, dòng mô tả, mới thêm trong form. */
interface LinkChoice<Link> {
  key: string;
  link: Link;
  title: string;
  description: string;
  isNew: boolean;
}

type LinkKind = 'tasks' | 'sources' | 'groups';

/**
 * Khung Gắn việc, nguồn, tổ hợp.
 * @param value     việc, nguồn, tổ hợp đang gắn
 * @param teamId    Thuộc nhóm của tin (Cá nhân: null): chọn sẵn ở hộp Thêm việc / nguồn / tổ hợp
 * @param onChange  gọi với giá trị mới
 * @returns         FieldGroup
 */
export function PostLinkField({ value, teamId, onChange }: { value: PostLinksValue; teamId: string | null; onChange: (next: PostLinksValue) => void }) {
  const [kind, setKind] = useState<LinkKind>('tasks');
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState<LinkKind | null>(null);
  const options = usePostLinkOptions().data;
  // Thứ tự lúc mở: thứ đang gắn lên đầu
  const [firstKeys] = useState(
    () => new Set([...value.tasks.map((task) => `task:${task.id}`), ...value.sources.map((source) => `source:${source.id}`), ...value.groups.map((group) => `group:${group.id}`)]),
  );
  const now = vietnamNow();

  // Nhóm chọn sẵn ở hộp Thêm: nhóm của tin nếu mình có quyền ở đó, không thì Cá nhân
  const userId = useAuth().user.id;
  const myTeams = useMyTeams().data ?? [];
  const presetTeam = (allowed: (access: TeamAccess) => boolean) => {
    const team = teamId ? myTeams.find((one) => one.id === teamId) : undefined;
    return team && allowed(teamAccessOf(team, userId)) ? team.id : null;
  };
  const teamOf = (id: string | null): TaskTeam => {
    const team = id ? myTeams.find((one) => one.id === id) : undefined;
    return team ? { id: team.id, name: team.name, personal: false } : { id: '', name: SOURCE_MESSAGES.personalTeam, personal: true };
  };

  // Nguồn, tổ hợp mới thêm trong form, thành dòng gắn với id tạm
  const draftSources = value.newSources.map((draft, index) => ({ ...newSourceLinkOf(draft, teamOf), id: newLinkId(index) }));
  const draftGroups = value.newGroups.map((result, index) => ({ ...newGroupLinkOf(result, teamOf), id: newLinkId(index) }));

  const taskChoices = mergeChoices(value.tasks, [], options?.tasks ?? [], firstKeys, (task) => ({
    key: `task:${task.id}`,
    title: task.title,
    description: `${TASK_STATUS_LABEL[taskStatusOf(task, now)]}${task.due ? ` · hạn ${formatDate(task.due)}` : ''} · ${task.team.name}`,
  }));
  const sourceChoices = mergeChoices(value.sources, draftSources, options?.sources ?? [], firstKeys, (source) => ({
    key: `source:${source.id}`,
    title: source.title,
    description: `${SOURCE_TYPE_LABEL[source.type]} · ${formatDate(source.date)} · ${source.team.name}`,
  }));
  const groupChoices = mergeChoices(value.groups, draftGroups, options?.groups ?? [], firstKeys, (group) => ({
    key: `group:${group.id}`,
    title: group.title,
    description: `${group.sourceCount} nguồn · ${group.fileCount} tệp riêng · ${group.team.name}`,
  }));
  const shared = { loading: !options, query, onQuery: setQuery, onAdd: () => setAdding(kind) };
  const sameId = (first: { id: string | number }, second: { id: string | number }) => first.id === second.id;
  const count = (length: number) => (length ? ` (${length})` : '');

  return (
    <FieldGroup title="Gắn việc, nguồn, tổ hợp" collapsible filled={value.tasks.length + value.sources.length + value.groups.length > 0}>
      <Field label="Gắn việc, nguồn, tổ hợp" hideLabel hint={POST_MESSAGES.linksHint} tag="div">
        <Segmented
          name="post-link-kind"
          label="Gắn"
          options={[
            ['tasks', `Công việc${count(value.tasks.length)}`],
            ['sources', `Nguồn${count(value.sources.length)}`],
            ['groups', `Tổ hợp${count(value.groups.length)}`],
          ]}
          value={kind}
          onChange={(next) => {
            setKind(next);
            setQuery('');
          }}
          fill
        />
        {kind === 'tasks' && (
          <LinkChoices
            {...shared}
            label="Công việc"
            searchLabel="Tìm việc"
            placeholder="Tìm việc theo tên…"
            emptyText="Chưa có việc nào bạn xem được."
            addLabel="+ Thêm việc"
            choices={taskChoices}
            chosen={value.tasks}
            sameLink={sameId}
            onChosen={(tasks) => onChange({ ...value, tasks })}
          />
        )}
        {kind === 'sources' && (
          <LinkChoices
            {...shared}
            label="Nguồn"
            searchLabel="Tìm nguồn"
            placeholder="Tìm nguồn theo tên…"
            emptyText="Chưa có nguồn nào bạn xem được."
            addLabel="+ Thêm nguồn"
            choices={sourceChoices}
            chosen={value.sources}
            sameLink={sameId}
            onChosen={(sources) => onChange({ ...value, sources })}
          />
        )}
        {kind === 'groups' && (
          <LinkChoices
            {...shared}
            label="Tổ hợp"
            searchLabel="Tìm tổ hợp"
            placeholder="Tìm tổ hợp theo tên…"
            emptyText="Chưa có tổ hợp nào bạn xem được."
            addLabel="+ Tạo tổ hợp"
            choices={groupChoices}
            chosen={value.groups}
            sameLink={sameId}
            onChosen={(groups) => onChange({ ...value, groups })}
          />
        )}
        {value.tasks.length + value.sources.length + value.groups.length > 0 && (
          <small>{POST_MESSAGES.linksCount(value.tasks.length, value.sources.length, value.groups.length)}</small>
        )}
      </Field>

      <TaskFormDialog
        target={
          adding === 'tasks'
            ? {
                teamId: presetTeam(canCreateTask),
                onCreated: (tasks) => onChange({ ...value, tasks: [...value.tasks, ...tasks.map(({ id, title, team, status, due, doneAt }) => ({ id, title, team, status, due, doneAt }))] }),
              }
            : null
        }
        onClose={() => setAdding(null)}
      />
      <SourceFormDialog
        target={adding === 'sources' ? { kind: 'add', teamId: presetTeam(canEditSources) } : null}
        onClose={() => setAdding(null)}
        onSubmit={(sourceInput, placement, file, tagChanges) => {
          const draft: NewSourceDraft = { sourceInput: { ...sourceInput, ...placement }, file: file!, tagChanges };
          const id = newLinkId(value.newSources.length);
          onChange({ ...value, newSources: [...value.newSources, draft], sources: [...value.sources, { ...newSourceLinkOf(draft, teamOf), id }] });
          setQuery('');
        }}
      />
      <SourceGroupFormDialog
        target={adding === 'groups' ? { kind: 'add', teamId: presetTeam(canEditSources) } : null}
        onClose={() => setAdding(null)}
        onSubmit={(result) => {
          const id = newLinkId(value.newGroups.length);
          onChange({ ...value, newGroups: [...value.newGroups, result], groups: [...value.groups, { ...newGroupLinkOf(result, teamOf), id }] });
          setQuery('');
        }}
      />
    </FieldGroup>
  );
}

/**
 * Dòng gắn của nguồn mới (chưa có id).
 * @param draft   nguồn mới
 * @param teamOf  nhóm theo id (Cá nhân: null)
 * @returns       dòng gắn, trừ id
 */
const newSourceLinkOf = (draft: NewSourceDraft, teamOf: (id: string | null) => TaskTeam): Omit<PostSourceLink, 'id'> => ({
  title: draft.sourceInput.title.trim(),
  team: teamOf(draft.sourceInput.teamId),
  type: sourceTypeOf(newFileInfo(draft.file).name) ?? 'text',
  date: draft.sourceInput.date,
});

/**
 * Dòng gắn của tổ hợp mới (chưa có id).
 * @param result  tổ hợp mới
 * @param teamOf  nhóm theo id (Cá nhân: null)
 * @returns       dòng gắn, trừ id
 */
const newGroupLinkOf = (result: SourceGroupFormResult, teamOf: (id: string | null) => TaskTeam): Omit<PostGroupLink, 'id'> => ({
  title: result.groupInput.title.trim(),
  team: teamOf(result.placement.teamId),
  sourceCount: result.groupInput.sourceIds.length + result.newSources.length,
  fileCount: result.files.length,
});

/**
 * Các lựa chọn: thứ mới thêm trong form lên đầu (mới nhất trước), rồi thứ đang gắn lúc mở, rồi còn lại theo thứ tự máy chủ;
 * thứ đang gắn mà không có trong danh sách chọn được (vd nguồn thấy qua tổ hợp, việc vừa thêm) vẫn hiện.
 * @param chosen     thứ đang gắn
 * @param drafts     thứ mới thêm trong form
 * @param options    thứ chọn được (máy chủ trả)
 * @param firstKeys  khóa của thứ đang gắn lúc mở
 * @param toChoice   khóa, tên, mô tả của một thứ
 * @returns          các dòng lựa chọn
 */
function mergeChoices<Link extends { id: string | number }>(
  chosen: readonly Link[],
  drafts: readonly Link[],
  options: readonly Link[],
  firstKeys: ReadonlySet<string>,
  toChoice: (link: Link) => Pick<LinkChoice<Link>, 'key' | 'title' | 'description'>,
): LinkChoice<Link>[] {
  const known = [...drafts, ...options];
  const missing = chosen.filter((link) => !known.some((one) => one.id === link.id));
  const rank = (choice: LinkChoice<Link>) => (choice.isNew ? 2 : firstKeys.has(choice.key) ? 1 : 0);
  return [
    ...[...drafts].reverse().map((link) => ({ ...toChoice(link), link, isNew: true })),
    ...[...missing, ...options].map((link) => ({ ...toChoice(link), link, isNew: false })),
  ].sort((first, second) => rank(second) - rank(first));
}

/**
 * Ô tìm, danh sách tích chọn và nút thêm mới của một loại (việc, nguồn, tổ hợp); đủ POST_LINKS_MAX thì khóa các dòng chưa tích và nút thêm.
 * @returns  ChoiceList
 */
function LinkChoices<Link>({
  label,
  searchLabel,
  placeholder,
  emptyText,
  addLabel,
  loading,
  query,
  onQuery,
  onAdd,
  choices,
  chosen,
  sameLink,
  onChosen,
}: {
  label: string;
  searchLabel: string;
  placeholder: string;
  emptyText: string;
  addLabel: string;
  loading: boolean;
  query: string;
  onQuery: (query: string) => void;
  onAdd: () => void;
  choices: readonly LinkChoice<Link>[];
  chosen: readonly Link[];
  sameLink: (first: Link, second: Link) => boolean;
  onChosen: (next: Link[]) => void;
}) {
  const name = useId();
  const words = normalizeText(query.trim());
  const shown = choices.filter((choice) => normalizeText(`${choice.title} ${choice.description}`).includes(words));
  const full = chosen.length >= POST_LINKS_MAX;
  return (
    <ChoiceList
      label={label}
      hideLabel
      scroll
      before={<PickSearch value={query} onChange={onQuery} label={searchLabel} placeholder={placeholder} />}
      after={
        <div>
          <Button onClick={onAdd} disabled={full} title={full ? `Đã gắn đủ ${POST_LINKS_MAX}.` : undefined}>
            {addLabel}
          </Button>
        </div>
      }
    >
      {shown.map((choice) => {
        const checked = chosen.some((link) => sameLink(link, choice.link));
        return (
          <ChoiceOption
            key={choice.key}
            type="checkbox"
            name={name}
            title={choice.title}
            description={choice.description}
            tag={choice.isNew ? 'Mới' : undefined}
            checked={checked}
            disabled={!checked && full}
            onChange={() => onChosen(checked ? chosen.filter((link) => !sameLink(link, choice.link)) : [...chosen, choice.link])}
          />
        );
      })}
      {!shown.length && <ChoiceEmpty>{loading ? 'Đang tải…' : choices.length ? 'Không có gì khớp.' : emptyText}</ChoiceEmpty>}
    </ChoiceList>
  );
}
