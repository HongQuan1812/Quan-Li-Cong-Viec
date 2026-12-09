import { Module } from '@nestjs/common';
import { FilesModule } from '../files/files.module';
import { TeamsModule } from '../teams/teams.module';
import { SourcesController } from './sources.controller';
import { SourcesService } from './sources.service';

@Module({ imports: [FilesModule, TeamsModule], controllers: [SourcesController], providers: [SourcesService], exports: [SourcesService] })
export class SourcesModule {}
