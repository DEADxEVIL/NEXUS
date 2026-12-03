import { Module } from '@nestjs/common';
import { AdminsModule } from '../admins/admins.module';
import { AnalyticsController } from './analytics.controller';

@Module({
  imports: [AdminsModule],
  controllers: [AnalyticsController],
})
export class AnalyticsModule {}
