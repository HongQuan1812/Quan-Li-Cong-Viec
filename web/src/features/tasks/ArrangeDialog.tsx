/* Hộp Chốt người cho các việc (openArrange của bản mẫu; docs 05, mục Chốt người): các việc đang mở đăng kí của nhóm đã hết hạn đăng kí, ca sớm nhất trước.
   Khác bản mẫu: mỗi việc có ô tích chốt việc này hay để lại. Trong việc: tích sẵn người đề xuất (nhãn Đề xuất, lí do), tích lại được, tối đa đủ số người cần.
   Về đề xuất đưa mọi ô về như lúc mở. Duyệt và giao N việc: đóng hộp, chờ 10 giây hoàn tác rồi gửi; xong thì mở nhóm chứa các việc, các dòng việc chớp sáng. */
import { useId, useState } from "react";
import {
  TASK_MESSAGES,
  formatTaskWhen,
  type TaskArrangeCandidate,
  type TaskArrangeItem,
} from "@qlcv/shared";
import { useArrangeTasks } from "../../api/tasks";
import { Button } from "../../components/Button";
import { Modal } from "../../components/Modal";
import { useToast } from "../../components/Toast";
import { useUndoable } from "../undo/UndoProvider";
import { flash } from "../../lib/flash";
import { useAuth } from "../auth/useAuth";
import { revealTasks } from "./openTaskGroups";
import { taskKey } from "./taskKey";
import formStyles from "./TaskFormDialog.module.css";
import styles from "./ArrangeDialog.module.css";

/** Ô tích của hộp: việc nào được chốt, người nào được tích ở từng việc (theo id việc). */
interface ArrangeChoice {
  tasksOn: Record<number, boolean>;
  people: Record<number, string[]>;
}

/**
 * Ô tích như lúc mở hộp: việc có người đăng kí được tích, người đề xuất được tích.
 * @param items  các việc chờ chốt
 * @returns      ô tích
 */
const suggestedChoice = (items: readonly TaskArrangeItem[]): ArrangeChoice => ({
  tasksOn: Object.fromEntries(
    items.map((item) => [item.task.id, item.picked.length > 0]),
  ),
  people: Object.fromEntries(
    items.map((item) => [
      item.task.id,
      item.picked.map((candidate) => candidate.user.id),
    ]),
  ),
});

/**
 * Hộp Chốt người.
 * @param teamId   nhóm
 * @param items    các việc chờ chốt lúc bấm nút; đóng: null
 * @param onClose  đóng hộp
 * @returns        hộp thoại
 */
export function ArrangeDialog({
  teamId,
  items,
  onClose,
}: {
  teamId: string;
  items: TaskArrangeItem[] | null;
  onClose: () => void;
}) {
  return (
    <Modal open={!!items} onClose={onClose} title="Chốt người cho các việc">
      {items && <ArrangeForm teamId={teamId} items={items} onClose={onClose} />}
    </Modal>
  );
}

/**
 * Nội dung hộp Chốt người.
 * @param teamId   nhóm
 * @param items    các việc chờ chốt
 * @param onClose  đóng hộp
 * @returns        câu nhắc, danh sách việc, hàng nút
 */
function ArrangeForm({
  teamId,
  items,
  onClose,
}: {
  teamId: string;
  items: TaskArrangeItem[];
  onClose: () => void;
}) {
  const [choice, setChoice] = useState(() => suggestedChoice(items));
  const arrangeTasks = useArrangeTasks();
  const undoable = useUndoable();
  const toast = useToast();
  const { user } = useAuth();

  // Việc sẵn sàng giao: được tích và có người được tích
  const ready = items.filter(
    (item) =>
      choice.tasksOn[item.task.id] && choice.people[item.task.id]!.length > 0,
  );

  /**
   * Tích / bỏ tích một người ở một việc.
   * @param taskId  id việc
   * @param userId  người
   * @param on      tích hay bỏ
   */
  const togglePerson = (taskId: number, userId: string, on: boolean) =>
    setChoice((current) => {
      const people = current.people[taskId]!.filter((id) => id !== userId);
      return {
        ...current,
        people: {
          ...current.people,
          [taskId]: on ? [...people, userId] : people,
        },
      };
    });

  /** Bấm Duyệt và giao: đóng hộp, hẹn gửi sau 10 giây. */
  function submit() {
    const arrangement = {
      tasks: ready.map((item) => ({
        taskId: item.task.id,
        userIds: choice.people[item.task.id]!,
      })),
    };
    // Sau khi giao: hết đăng kí, chưa ai báo xong (nhóm Cần thực hiện hoặc Quá hạn)
    const assigned = ready.map((item) => ({ ...item.task, status: "assigned" as const, regive: null, doers: [] }));
    const keys = ready.map((item) => taskKey(item.task.id));
    const doneMessage = TASK_MESSAGES.arranged(ready.length);
    undoable.run({
      key: `chot-nguoi:${teamId}`,
      message: doneMessage.replace(/^Đã x/, "X"),
      perform: async () => {
        try {
          await arrangeTasks.mutateAsync({ teamId, arrangement });
          toast(doneMessage, "success");
          revealTasks(assigned, user.id);
        } catch (error) {
          toast(
            error instanceof Error ? error.message : TASK_MESSAGES[422],
            "error",
          );
        }
      },
      onUndo: () => flash(keys),
    });
    onClose();
  }

  return (
    <div className={formStyles.form}>
      <p className={styles.note}>
        <b>Chỉ gồm các việc đã hết hạn đăng kí.</b>
        <br />
        <span>
          Đã tích sẵn người đề xuất: ai ít buổi trong tháng hơn, rồi ai đăng kí
          sớm hơn. Bấm để đổi người; bỏ tích việc nào thì việc đó để lại, chưa
          giao.
        </span>
      </p>
      <ol className={styles.list}>
        {items.map((item) => (
          <ArrangeRow
            key={item.task.id}
            item={item}
            on={choice.tasksOn[item.task.id]!}
            chosen={choice.people[item.task.id]!}
            onToggleTask={(on) =>
              setChoice((current) => ({
                ...current,
                tasksOn: { ...current.tasksOn, [item.task.id]: on },
              }))
            }
            onTogglePerson={(userId, on) =>
              togglePerson(item.task.id, userId, on)
            }
          />
        ))}
      </ol>
      <div className={`${formStyles.actions} ${styles.actions}`}>
        <Button
          variant="ghost"
          onClick={() => setChoice(suggestedChoice(items))}
        >
          Về đề xuất
        </Button>
        <span className={styles.grow} />
        <Button variant="ghost" onClick={onClose}>
          Hủy
        </Button>
        <Button variant="primary" className={styles.submit} disabled={!ready.length} onClick={submit}>
          Duyệt và giao {ready.length} việc
        </Button>
      </div>
    </div>
  );
}

/**
 * Một việc trong hộp: ô tích chốt việc nằm ngoài khung bên trái; trong khung tên, thời gian, số người đã tích, dưới là người đăng kí (đề xuất trước).
 * @param item            việc chờ chốt, người đề xuất, người còn lại
 * @param on              việc được tích (chốt)
 * @param chosen          người được tích
 * @param onToggleTask    tích / bỏ tích việc
 * @param onTogglePerson  tích / bỏ tích một người
 * @returns               <li>
 */
function ArrangeRow({
  item,
  on,
  chosen,
  onToggleTask,
  onTogglePerson,
}: {
  item: TaskArrangeItem;
  on: boolean;
  chosen: string[];
  onToggleTask: (on: boolean) => void;
  onTogglePerson: (userId: string, on: boolean) => void;
}) {
  const need = item.task.need ?? 1;
  const hasPeople = item.picked.length > 0;
  const count = chosen.length;
  const leftAlone = !on || !count;
  const checkId = useId();

  /**
   * Một người đăng kí: ô tích, tên, lí do, nhãn Đề xuất; khóa khi việc không được tích hoặc đã đủ người.
   * @param candidate  người đăng kí
   * @param suggested  người đề xuất
   * @returns          <li>
   */
  const person = (candidate: TaskArrangeCandidate, suggested: boolean) => {
    const checked = chosen.includes(candidate.user.id);
    const disabled = !on || (!checked && count >= need);
    return (
      <li key={candidate.user.id}>
        <label className={`${styles.pick} ${disabled ? styles.off : ""}`}>
          <input
            type="checkbox"
            checked={checked}
            disabled={disabled}
            onChange={(event) =>
              onTogglePerson(candidate.user.id, event.target.checked)
            }
          />
          <span className={styles.name}>{candidate.user.name}</span>
          <small>{candidate.reason}</small>
          {suggested && <span className={styles.tag}>Đề xuất</span>}
        </label>
      </li>
    );
  };

  return (
    <li className={styles.item}>
      <input
        id={checkId}
        className={styles.taskCheck}
        type="checkbox"
        checked={on}
        disabled={!hasPeople}
        onChange={(event) => onToggleTask(event.target.checked)}
      />
      <div className={`${styles.row} ${leftAlone ? styles.rowOff : ""}`}>
        <label className={styles.head} htmlFor={checkId}>
          <b>{item.task.title}</b>
          <span>{formatTaskWhen(item.task)}</span>
          {hasPeople && (
            <span
              className={
                leftAlone
                  ? styles.muted
                  : count < need
                    ? styles.need
                    : styles.muted
              }
            >
              {leftAlone
                ? `${count}/${need} người · để lại, chưa giao`
                : `${count}/${need} người`}
            </span>
          )}
        </label>
        {hasPeople ? (
          <ul className={styles.people}>
            {item.picked.map((candidate) => person(candidate, true))}
            {item.left.map((candidate) => person(candidate, false))}
          </ul>
        ) : (
          <p className={styles.need}>
            Không có ai đăng kí: việc này chưa giao được.
          </p>
        )}
      </div>
    </li>
  );
}
