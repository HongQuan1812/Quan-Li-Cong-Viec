/* Khai báo route cần đăng nhập, hoặc cần là Admin của ứng dụng. Quyền theo nhóm thêm ở bước Nhóm. */
import { SetMetadata, UseGuards, applyDecorators, createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { User } from '../generated/prisma/client';
import { AuthGuard, type AuthenticatedRequest } from './auth.guard';

/** Khóa lưu khai báo quyền trên route. */
export const REQUIRED_ACCESS_KEY = 'requiredAccess';

/** Điều kiện của route: có phải Admin không (không có = chỉ cần đăng nhập) và câu báo khi thiếu quyền (403). */
export interface RequiredAccess {
  admin?: boolean;
  forbiddenMessage: string;
}

/**
 * Route chỉ cần đăng nhập. Chưa đăng nhập thì 401.
 * @returns  decorator gắn vào route hoặc controller
 */
export function RequireLogin(): MethodDecorator & ClassDecorator {
  return applyDecorators(SetMetadata(REQUIRED_ACCESS_KEY, { forbiddenMessage: '' } satisfies RequiredAccess), UseGuards(AuthGuard));
}

/**
 * Route chỉ Admin dùng được. Chưa đăng nhập thì 401, không phải Admin thì 403.
 * @param forbiddenMessage  câu báo khi không phải Admin, lấy từ hợp đồng của nhóm, vd ACCOUNT_MESSAGES[403]
 * @returns                 decorator gắn vào route hoặc controller
 */
export function RequireAdmin(forbiddenMessage: string): MethodDecorator & ClassDecorator {
  return applyDecorators(
    SetMetadata(REQUIRED_ACCESS_KEY, { admin: true, forbiddenMessage } satisfies RequiredAccess),
    UseGuards(AuthGuard),
  );
}

/** Lấy người đang đăng nhập (dòng User) trong controller; chỉ dùng ở route có @RequireLogin hoặc @RequireAdmin. */
export const CurrentUser = createParamDecorator((_data: unknown, context: ExecutionContext): User =>
  context.switchToHttp().getRequest<AuthenticatedRequest>().authUser,
);
