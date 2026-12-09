import { Module } from '@nestjs/common';
import { FilesModule } from '../files/files.module';
import { TeamsModule } from '../teams/teams.module';
import { PostsController } from './posts.controller';
import { PostsService } from './posts.service';

@Module({ imports: [FilesModule, TeamsModule], controllers: [PostsController], providers: [PostsService] })
export class PostsModule {}
