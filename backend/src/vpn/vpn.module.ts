import { Module } from '@nestjs/common';

import { AdminsModule } from '../admins/admins.module';
import { AuthModule } from '../auth/auth.module';
import { DevicesModule } from '../devices/devices.module';

import { VpnController } from './vpn.controller';
import { VpnClientController } from './vpn-client.controller';

@Module({
  imports: [AdminsModule, AuthModule, DevicesModule],
  controllers: [
    VpnController,
    VpnClientController,
  ],
})
export class VpnModule {}