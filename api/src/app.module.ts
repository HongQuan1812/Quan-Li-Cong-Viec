/* Module gốc: gom cấu hình, database và các nhóm API. Thêm nhóm API mới thì thêm module vào imports. */
import { Module } from '@nestjs/common';
import { AccountsModule } from './accounts/accounts.module';
import { AuthModule } from './auth/auth.module';
import { PrismaModule } from './common/prisma.module';
import { ConfigModule } from './config/config.module';
import { HealthModule } from './health/health.module';
import { PostsModule } from './posts/posts.module';
import { ProfileModule } from './profile/profile.module';
import { TagsModule } from './tags/tags.module';
import { TasksModule } from './tasks/tasks.module';
import { TeamsModule } from './teams/teams.module';
import { FilesModule } from './files/files.module';
import { SourceGroupsModule } from './source-groups/source-groups.module';
import { SourcesModule } from './sources/sources.module';
import { CitesModule } from './cites/cites.module';
import { DriveModule } from './drive/drive.module';
import { NotifyModule } from './notify/notify.module';
import { CalendarModule } from './calendar/calendar.module';
import { BackupsModule } from './backups/backups.module';
import { DemoSeedModule } from './demo-seed/demo-seed.module';

@Module({ imports: [ConfigModule, PrismaModule, AuthModule, AccountsModule, ProfileModule, TeamsModule, TasksModule, TagsModule, FilesModule, SourcesModule, SourceGroupsModule, CitesModule, DriveModule, PostsModule, NotifyModule, CalendarModule, BackupsModule, DemoSeedModule, HealthModule] })
export class AppModule {}
