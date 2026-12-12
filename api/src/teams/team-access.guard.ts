/* Kiểm quyền theo nhóm cho route có :teamId (docs 03). Dùng cho mọi nhóm API nằm trong một nhóm (nhóm, thành viên, việc, nguồn, tin…).
   Đọc người đang đăng nhập (AuthGuard đã chạy trước, @RequireLogin ở controller), tìm vai trò của người đó ở nhóm:
   không ở nhóm, nhóm không có, hoặc nhóm cá nhân → 404 (người ngoài không biết nhóm có hay không) · thiếu quyền → 403. */
import { Injectable, SetMetadata, UseGuards, applyDecorators, createParamDecorator, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { TEAM_MESSAGES, type TeamAccess } from '@qlcv/shared';
import { MEMBER_ACCESS_INCLUDE, teamAccessOfMember } from '../tasks/task-rows';
import type { AuthenticatedRequest } from '../auth/auth.guard';
import { ApiException } from '../common/api-exception';
import { PrismaService } from '../common/prisma.service';
import type { Team } from '../generated/prisma/client';

/** Khóa lưu khai báo quyền theo nhóm trên route. */
const REQUIRED_TEAM_ACCESS_KEY = 'requiredTeamAccess';

/** Điều kiện của route: hàm kiểm quyền của shared (vd canManageTeam) và câu báo khi thiếu quyền. Không có = chỉ cần là thành viên. */
interface RequiredTeamAccess {
  check?: (access: TeamAccess) => boolean;
  forbiddenMessage?: string;
}

/** Nhóm và quyền của người đang đăng nhập ở nhóm đó, guard gắn vào request. */
export interface TeamContext {
  team: Team;
  access: TeamAccess;
  /** id vai trò của người đang đăng nhập */
  roleId: string;
}

type TeamRequest = AuthenticatedRequest & { teamContext: TeamContext };

@Injectable()
export class TeamAccessGuard implements CanActivate {
  /**
   * @param prisma     tìm vai trò của người đang đăng nhập ở nhóm
   * @param reflector  đọc khai báo của @RequireTeam
   */
  constructor(
    private readonly prisma: PrismaService,
    private readonly reflector: Reflector,
  ) {}

  /**
   * Cho request đi tiếp hay không.
   * @param context  ngữ cảnh request
   * @returns        true khi là thành viên nhóm và có quyền route yêu cầu
   * @throws         ApiException 404 không ở nhóm / nhóm cá nhân · 403 thiếu quyền
   */
  async canActivate(context: ExecutionContext): Promise<boolean> {
    // Vai trò của người đang đăng nhập ở nhóm; không ở nhóm hoặc nhóm cá nhân thì coi như không có
    const request = context.switchToHttp().getRequest<TeamRequest>();
    const teamId = String(request.params.teamId ?? '');
    const member = await this.prisma.member.findUnique({
      where: { teamId_userId: { teamId, userId: request.authUser.id } },
      include: MEMBER_ACCESS_INCLUDE,
    });
    if (!member || member.team.personal) throw new ApiException(404, TEAM_MESSAGES[404]);

    // Kiểm quyền route khai báo (chủ nhóm tạm có Quản lí nhóm khi nhóm không còn người quản lí)
    const access: TeamAccess = teamAccessOfMember(member, request.authUser.id);
    const required = this.reflector.getAllAndOverride<RequiredTeamAccess | undefined>(REQUIRED_TEAM_ACCESS_KEY, [context.getHandler(), context.getClass()]);
    if (required?.check && !required.check(access)) throw new ApiException(403, required.forbiddenMessage ?? TEAM_MESSAGES[404]);

    // Cho controller dùng
    request.teamContext = { team: member.team, access, roleId: member.roleId };
    return true;
  }
}

/**
 * Route trong một nhóm (:teamId). Controller phải có @RequireLogin (guard đăng nhập chạy trước).
 * @param check             hàm kiểm quyền của shared, vd canManageTeam; bỏ trống = chỉ cần là thành viên
 * @param forbiddenMessage  câu báo khi thiếu quyền (403)
 * @returns                 decorator gắn vào route
 */
export function RequireTeam(check?: (access: TeamAccess) => boolean, forbiddenMessage?: string): MethodDecorator {
  return applyDecorators(SetMetadata(REQUIRED_TEAM_ACCESS_KEY, { check, forbiddenMessage } satisfies RequiredTeamAccess), UseGuards(TeamAccessGuard));
}

/** Lấy nhóm và quyền của người đang đăng nhập trong controller; chỉ dùng ở route có @RequireTeam. */
export const CurrentTeam = createParamDecorator((_data: unknown, context: ExecutionContext): TeamContext =>
  context.switchToHttp().getRequest<TeamRequest>().teamContext,
);
