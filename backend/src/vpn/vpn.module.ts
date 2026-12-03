import { Module } from '@nestjs/common';
import { AdminsModule } from '../admins/admins.module';
import { VpnController } from './vpn.controller';

@Module({
  imports: [AdminsModule],
  controllers: [VpnController],
})
export class VpnModule {}
