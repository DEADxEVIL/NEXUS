import { Module } from '@nestjs/common';
import { AdminsModule } from '../admins/admins.module';
import { AuditLogsController } from './audit-logs.controller';

@Module({
  imports: [AdminsModule],
  controllers: [AuditLogsController],
})
export class AuditLogsModule {}
