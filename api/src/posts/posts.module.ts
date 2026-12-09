import { Module } from '@nestjs/common';
import { FilesModule } from '../files/files.module';
import { NotifyModule } from '../notify/notify.module';
import { TeamsModule } from '../teams/teams.module';
import { PostsController } from './posts.controller';
import { PostsService } from './posts.service';

@Module({ imports: [FilesModule, TeamsModule, NotifyModule], controllers: [PostsController], providers: [PostsService] })
export class PostsModule {}
