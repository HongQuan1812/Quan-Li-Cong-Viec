/* Tin "Tin mới trong nhóm" (docs 12, mục Gửi tin): đăng tin thì báo thành viên của nhóm sở hữu và các nhóm được chia sẻ, trừ người đăng.
   Tin Cá nhân chưa chia sẻ: không ai khác thấy nên không báo. */
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../common/prisma.service';
import { NotificationsService, type Notice } from './notifications.service';

@Injectable()
export class PostNotices {
  /**
   * @param prisma         đọc tin, thành viên các nhóm
   * @param notifications  ghi, gửi tin
   */
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
  ) {}

  /**
   * Đăng tin: mỗi người thấy tin một tin; tên nhóm là nhóm sở hữu nếu người đó ở đó, không thì nhóm được chia sẻ đầu tiên người đó ở.
   * @param postId    tin vừa đăng
   * @param authorId  người đăng
   */
  posted(postId: string, authorId: string): void {
    this.notifications.notify('tin mới', async () => {
      const teamWithMembers = { select: { name: true, personal: true, members: { select: { userId: true } } } } as const;
      const post = await this.prisma.post.findUnique({
        where: { id: postId },
        select: { text: true, by: { select: { name: true } }, team: teamWithMembers, shares: { select: { team: teamWithMembers } }, _count: { select: { files: true } } },
      });
      if (!post) return [];

      // Nhóm sở hữu trước (tin Cá nhân: chỉ người đăng ở đó), rồi các nhóm được chia sẻ
      const teamNameOf = new Map<string, string>();
      for (const team of [post.team, ...post.shares.map((share) => share.team)]) {
        team.members.forEach((member) => {
          if (member.userId !== authorId && !teamNameOf.has(member.userId)) teamNameOf.set(member.userId, team.name);
        });
      }
      const byName = post.by?.name ?? 'Một thành viên';
      return [...teamNameOf].map(
        ([userId, teamName]): Notice => ({ userId, event: { type: 'news', postId, teamName, byName, text: post.text, fileCount: post._count.files }, about: { postId } }),
      );
    });
  }
}
