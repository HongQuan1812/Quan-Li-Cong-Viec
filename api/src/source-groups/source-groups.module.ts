import { Module } from '@nestjs/common';
import { FilesModule } from '../files/files.module';
import { SourcesModule } from '../sources/sources.module';
import { TeamsModule } from '../teams/teams.module';
import { SourceGroupsController } from './source-groups.controller';
import { SourceGroupsService } from './source-groups.service';

@Module({ imports: [FilesModule, SourcesModule, TeamsModule], controllers: [SourceGroupsController], providers: [SourceGroupsService], exports: [SourceGroupsService] })
export class SourceGroupsModule {}
