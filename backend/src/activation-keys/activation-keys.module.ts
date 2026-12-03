import { Module } from '@nestjs/common';
import { DatabaseModule } from '../database/database.module';
import { AdminsModule } from '../admins/admins.module';
import { ActivationKeysController } from './activation-keys.controller';
import { ActivationKeysService } from './activation-keys.service';

@Module({
  imports: [DatabaseModule, AdminsModule],
  controllers: [ActivationKeysController],
  providers: [ActivationKeysService],
  exports: [ActivationKeysService],
})
export class ActivationKeysModule {}
