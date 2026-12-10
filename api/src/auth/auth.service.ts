/* Đăng nhập: tạo, tìm, xóa phiên trong database; tìm / tạo tài khoản theo email Google; đổi người dùng thành Session theo hợp đồng. */
import { Injectable } from '@nestjs/common';
import type { DemoUser, Session } from '@qlcv/shared';
import { isUniqueViolation } from '../common/prisma-errors';
import { PrismaService } from '../common/prisma.service';
import type { User } from '../generated/prisma/client';
import { createUser } from '../users/create-user';
import type { GoogleIdentity } from './google-oauth';
import { generateSessionToken, hashSessionToken, sessionExpiry } from './session-cookie';

@Injectable()
export class AuthService {
  /**
   * @param prisma  kết nối database
   */
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Đổi một người dùng trong database thành phiên theo hợp đồng AUTH.
   * @param user  dòng User
   * @returns     người dùng, vai trò ứng dụng, đã bổ sung thông tin chưa
   */
  toSession(user: User): Session {
    return { user: { id: user.id, email: user.email, name: user.name }, role: user.role, profileCompleted: user.completed };
  }

  /**
   * Tìm tài khoản theo email Google; chưa có thì tạo (docs 10): họ tên để trống, chưa bổ sung thông tin (người dùng tự nhập
   * ở màn Bổ sung thông tin), vai trò Người dùng, kèm hai trường cố định của hồ sơ và nhóm cá nhân.
   * @param identity  email Google đã xác minh (viết thường)
   * @returns         tài khoản đã có (Admin tạo sẵn, hoặc đã đăng nhập trước đó), hoặc vừa tạo
   */
  async findOrCreateGoogleUser(identity: GoogleIdentity): Promise<User> {
    const existing = await this.prisma.user.findUnique({ where: { email: identity.email } });
    if (existing) return existing;

    // Hai lần đăng nhập cùng lúc với cùng email: ràng buộc duy nhất chặn lần sau, lần sau dùng tài khoản lần trước vừa tạo
    try {
      const userId = await this.prisma.$transaction((transaction) =>
        createUser(transaction, { email: identity.email, name: '', role: 'user', completed: false }),
      );
      return await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      const created = await this.prisma.user.findUnique({ where: { email: identity.email } });
      if (!created) throw error;
      return created;
    }
  }

  /**
   * Tạo phiên đăng nhập mới cho một người dùng. Nhân tiện xóa mọi phiên đã hết hạn (cookie hết hạn thì trình duyệt không
   * gửi lại nữa, nên không có cách nào khác để những dòng đó bị xóa).
   * @param userId  id người dùng đã được kiểm tra
   * @returns       mã phiên để đặt vào cookie (database chỉ giữ bản băm)
   */
  async createSession(userId: string): Promise<string> {
    const token = generateSessionToken();
    const now = new Date();
    await this.prisma.authSession.deleteMany({ where: { expiresAt: { lte: now } } });
    await this.prisma.authSession.create({
      data: { tokenHash: hashSessionToken(token), userId, createdAt: now, expiresAt: sessionExpiry(now) },
    });
    return token;
  }

  /**
   * Tìm người đang đăng nhập theo mã phiên. Phiên hết hạn thì xóa luôn.
   * Vai trò lấy từ database mỗi lần, nên Admin đổi vai trò là có hiệu lực ngay.
   * @param token  mã phiên trong cookie
   * @returns      người dùng; mã sai, hết hạn hoặc người dùng đã bị xóa thì null
   */
  async findUserBySessionToken(token: string): Promise<User | null> {
    const tokenHash = hashSessionToken(token);
    const session = await this.prisma.authSession.findUnique({ where: { tokenHash }, include: { user: true } });
    if (!session) return null;
    if (session.expiresAt <= new Date()) {
      await this.prisma.authSession.deleteMany({ where: { tokenHash } });
      return null;
    }
    return session.user;
  }

  /**
   * Xóa phiên (đăng xuất). Mã không có trong database thì không làm gì.
   * @param token  mã phiên trong cookie
   */
  async destroySession(token: string): Promise<void> {
    await this.prisma.authSession.deleteMany({ where: { tokenHash: hashSessionToken(token) } });
  }

  /* JUST FOR DEMO: START · chọn tài khoản để đăng nhập thử, bản thật thay bằng Google OAuth */
  /**
   * Tìm tài khoản để đăng nhập thử.
   * @param userId  id tài khoản
   * @returns       người dùng; không có thì null
   */
  findDemoUser(userId: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { id: userId } });
  }

  /**
   * Mọi tài khoản, để chọn khi đăng nhập thử.
   * @returns  xếp theo họ tên A → Z (theo tiếng Việt)
   */
  async listDemoUsers(): Promise<DemoUser[]> {
    const users = await this.prisma.user.findMany();
    return users
      .map((user) => ({ id: user.id, email: user.email, name: user.name, role: user.role }))
      .sort((first, second) => first.name.localeCompare(second.name, 'vi'));
  }
  /* JUST FOR DEMO: END */
}
