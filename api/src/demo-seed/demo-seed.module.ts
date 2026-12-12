/* JUST FOR DEMO: START · cả file: module Khôi phục dữ liệu mẫu (dev-reseed). Bản thật: API trả 404. */
import { Module } from '@nestjs/common';
import { DemoSeedController } from './demo-seed.controller';

@Module({ controllers: [DemoSeedController] })
export class DemoSeedModule {}
/* JUST FOR DEMO: END */
