/* Module đoạn trích: đọc việc mình xem được qua TasksService; kho tạm DemoCiteStore của API demo dev-cites. */
import { Module } from '@nestjs/common';
import { TasksModule } from '../tasks/tasks.module';
import { CitesController } from './cites.controller';
import { CitesService } from './cites.service';
import { DemoCiteStore } from './demo-cite-store';

@Module({ imports: [TasksModule], controllers: [CitesController], providers: [CitesService, DemoCiteStore] })
export class CitesModule {}
