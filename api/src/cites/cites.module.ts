/* Module đoạn trích: đọc việc mình xem được qua TasksService; đoạn trích ở bảng TaskCite. */
import { Module } from '@nestjs/common';
import { TasksModule } from '../tasks/tasks.module';
import { CitesController } from './cites.controller';
import { CitesService } from './cites.service';

@Module({ imports: [TasksModule], controllers: [CitesController], providers: [CitesService] })
export class CitesModule {}
