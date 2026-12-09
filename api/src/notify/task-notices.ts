/* Tin về việc (docs 12, mục Gửi tin): sau mỗi thao tác của vòng đời việc (WorkflowService, rời nhóm), dựng người nhận rồi báo qua NotificationsService.
   Không báo cho chính người làm thao tác. Mỗi người một tin cho mỗi sự việc. */
import { Injectable } from '@nestjs/common';
import type { NotifyTask, TaskSummary } from '@qlcv/shared';
import { PrismaService } from '../common/prisma.service';
import { toVietnamTime } from '../common/vietnam-time';
import { NotificationsService, type Notice } from './notifications.service';

/** Người của một việc: người theo dõi, người thực hiện. */
interface TaskPeopleIds {
  followerId: string | null;
  doerIds: readonly string[];
}

/**
 * Việc nhắc trong tin, từ việc trả về giao diện.
 * @param task  việc
 * @returns     id, tên, hạn
 */
const notifyTaskOf = (task: Pick<TaskSummary, 'id' | 'title' | 'due' | 'allDay'>): NotifyTask => ({ id: task.id, title: task.title, due: task.due, allDay: task.allDay });

/**
 * Người của việc trả về giao diện.
 * @param task  việc
 * @returns     người theo dõi, người thực hiện
 */
const peopleOf = (task: Pick<TaskSummary, 'follower' | 'doers'>): TaskPeopleIds => ({ followerId: task.follower?.id ?? null, doerIds: task.doers.map((doer) => doer.user.id) });

/**
 * Tin "Được giao việc" cho người của việc: người thực hiện (kể cả khi cũng theo dõi), người theo dõi.
 * @param task      việc
 * @param people    người của việc
 * @param sessions  số buổi tạo cùng lúc
 * @param skip      người không báo (người làm thao tác, người đã có trước)
 * @returns         các tin
 */
function assignedNotices(task: NotifyTask, people: TaskPeopleIds, sessions: number, skip: ReadonlySet<string>): Notice[] {
  const doers = people.doerIds.filter((doerId) => !skip.has(doerId));
  const follower = people.followerId && !skip.has(people.followerId) && !people.doerIds.includes(people.followerId) ? [people.followerId] : [];
  return [
    ...doers.map((userId): Notice => ({ userId, event: { type: 'assigned', role: 'do', task, sessions }, about: { taskId: task.id } })),
    ...follower.map((userId): Notice => ({ userId, event: { type: 'assigned', role: 'follow', task, sessions }, about: { taskId: task.id } })),
  ];
}

@Injectable()
export class TaskNotices {
  /**
   * @param prisma         đọc tên người, người duyệt của nhóm, việc
   * @param notifications  ghi, gửi tin
   */
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  /**
   * Thêm việc (một việc, hoặc mỗi buổi một việc: báo một lần theo buổi đầu): việc Chờ duyệt → người duyệt được của nhóm ·
   * việc giao ngay → người thực hiện, người theo dõi · mở đăng kí → người theo dõi.
   * @param tasks    các việc vừa thêm, theo thứ tự buổi
   * @param actorId  người thêm
   */
  created(tasks: readonly TaskSummary[], actorId: string): void {
    const [first] = tasks;
    if (!first) return;
    const task = notifyTaskOf(first);
    this.notifications.notify('thêm việc', async () => {
      if (first.status !== 'proposed') return assignedNotices(task, peopleOf(first), tasks.length, new Set([actorId]));
      const byName = await this.nameOf(actorId);
      const approverIds = (await this.approversOf(first.team.id)).filter((userId) => userId !== actorId);
      return approverIds.map((userId) => ({ userId, event: { type: 'approve', reason: 'new', task, byName, sessions: tasks.length }, about: { taskId: first.id } }));
    });
  }

  /**
   * Duyệt và giao (kể cả giao lại sau khi có người rời nhóm): người thực hiện, người theo dõi được giao.
   * @param task     việc sau khi duyệt
   * @param actorId  người duyệt
   */
  approved(task: TaskSummary, actorId: string): void {
    this.notifications.notify('duyệt và giao', async () => assignedNotices(notifyTaskOf(task), peopleOf(task), 1, new Set([actorId])));
  }

  /**
   * Đổi người (hộp Đổi người, Sửa việc kèm người): người mới → Được giao việc; người bị bỏ → Bạn không còn làm việc này (gửi khi còn ở nhóm, vì không còn thấy việc).
   * @param before   việc trước khi đổi
   * @param after    việc sau khi đổi
   * @param actorId  người đổi
   */
  peopleChanged(before: TaskSummary, after: TaskSummary, actorId: string): void {
    const beforePeople = peopleOf(before);
    const afterPeople = peopleOf(after);
    const everyone = (people: TaskPeopleIds) => new Set([...(people.followerId ? [people.followerId] : []), ...people.doerIds]);
    const beforeIds = everyone(beforePeople);
    const removedIds = [...beforeIds].filter((userId) => userId !== actorId && !everyone(afterPeople).has(userId));
    const task = notifyTaskOf(after);
    this.notifications.notify('đổi người', async () => {
      const byName = await this.nameOf(actorId);
      return [
        ...assignedNotices(task, afterPeople, 1, new Set([actorId, ...beforeIds])),
        ...removedIds.map((userId): Notice => ({ userId, event: { type: 'returned', reason: 'removed', task, byName }, about: { teamId: after.team.id } })),
      ];
    });
  }

  /**
   * Chốt người: người được xếp vào từng việc → Được giao việc.
   * @param taskIds  các việc vừa giao
   * @param actorId  người chốt
   */
  arranged(taskIds: readonly number[], actorId: string): void {
    this.notifications.notify('chốt người', async () => {
      const rows = await this.prisma.task.findMany({
        where: { id: { in: [...taskIds] } },
        select: { id: true, title: true, due: true, allDay: true, doers: { select: { userId: true }, orderBy: { position: 'asc' } } },
      });
      return rows.flatMap((row) => assignedNotices(this.notifyTaskOfRow(row), { followerId: null, doerIds: row.doers.map((doer) => doer.userId) }, 1, new Set([actorId])));
    });
  }

  /**
   * Báo xong phần việc: người theo dõi (khi không phải chính người báo xong).
   * @param task     việc sau khi báo xong
   * @param actorId  người báo xong
   */
  finished(task: TaskSummary, actorId: string): void {
    const followerId = task.follower?.id;
    if (!followerId || followerId === actorId) return;
    const allFinished = task.doers.every((doer) => doer.finishedAt !== null);
    this.notifications.notify('báo xong', async () => [
      { userId: followerId, event: { type: 'reported', task: notifyTaskOf(task), byName: await this.nameOf(actorId), allFinished }, about: { taskId: task.id } },
    ]);
  }

  /**
   * Người rời nhóm làm việc về Chờ duyệt (sendBackToPending): người duyệt được của nhóm → Có việc cần giao lại; người còn lại của việc → Việc về Chờ duyệt để giao lại.
   * Người vừa là người duyệt vừa ở việc: chỉ một tin (Có việc cần giao lại). Không báo người rời, người làm thao tác (tự rời, duyệt xin rời, bỏ khỏi nhóm).
   * @param teamId    nhóm
   * @param taskIds   các việc vừa về Chờ duyệt
   * @param leaverId  người rời
   * @param actorId   người làm thao tác
   */
  sentBack(teamId: string, taskIds: readonly number[], leaverId: string, actorId: string): void {
    if (!taskIds.length) return;
    this.notifications.notify('việc về Chờ duyệt', async () => {
      const byName = await this.nameOf(leaverId);
      const skip = new Set([leaverId, actorId]);
      const approverIds = (await this.approversOf(teamId)).filter((userId) => !skip.has(userId));
      const rows = await this.prisma.task.findMany({
        where: { id: { in: [...taskIds] } },
        select: { id: true, title: true, due: true, allDay: true, followerId: true, doers: { select: { userId: true } } },
      });
      return rows.flatMap((row) => {
        const task = this.notifyTaskOfRow(row);
        const remainingIds = [...new Set([...(row.followerId ? [row.followerId] : []), ...row.doers.map((doer) => doer.userId)])].filter(
          (userId) => !skip.has(userId) && !approverIds.includes(userId),
        );
        return [
          ...approverIds.map((userId): Notice => ({ userId, event: { type: 'approve', reason: 'regive', task, byName, sessions: 1 }, about: { taskId: row.id } })),
          ...remainingIds.map((userId): Notice => ({ userId, event: { type: 'returned', reason: 'sentBack', task, byName }, about: { taskId: row.id } })),
        ];
      });
    });
  }

  /**
   * Việc nhắc trong tin, từ dòng của database.
   * @param row  việc
   * @returns    id, tên, hạn (giờ Việt Nam)
   */
  private notifyTaskOfRow(row: { id: number; title: string; due: Date | null; allDay: boolean }): NotifyTask {
    return { id: row.id, title: row.title, due: row.due ? toVietnamTime(row.due) : null, allDay: row.allDay };
  }

  /**
   * @param userId  id người dùng
   * @returns       họ tên; tài khoản đã xóa: 'Một thành viên'
   */
  private async nameOf(userId: string): Promise<string> {
    return (await this.prisma.user.findUnique({ where: { id: userId }, select: { name: true } }))?.name ?? 'Một thành viên';
  }

  /**
   * Thành viên có quyền Duyệt và giao việc của nhóm.
   * @param teamId  nhóm
   * @returns       id người
   */
  private async approversOf(teamId: string): Promise<string[]> {
    const members = await this.prisma.member.findMany({ where: { teamId, role: { permissions: { has: 'approve' } } }, select: { userId: true } });
    return members.map((member) => member.userId);
  }
}
