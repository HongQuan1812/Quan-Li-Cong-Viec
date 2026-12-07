/* Module gốc: gom cấu hình, database và các nhóm API. Thêm nhóm API mới thì thêm module vào imports. */
import { Module } from '@nestjs/common';
import { AccountsModule } from './accounts/accounts.module';
import { AuthModule } from './auth/auth.module';
import { PrismaModule } from './common/prisma.module';
import { ConfigModule } from './config/config.module';
import { HealthModule } from './health/health.module';
import { ProfileModule } from './profile/profile.module';
import { TasksModule } from './tasks/tasks.module';
import { TeamsModule } from './teams/teams.module';

@Module({ imports: [ConfigModule, PrismaModule, AuthModule, AccountsModule, ProfileModule, TeamsModule, TasksModule, HealthModule] })
export class AppModule {}
