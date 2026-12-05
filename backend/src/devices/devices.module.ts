import { DeviceFcmController } from './device-fcm.controller';
import { Module } from '@nestjs/common';

import { DatabaseModule } from '../database/database.module';
import { AuthModule } from '../auth/auth.module';
import { AdminsModule } from '../admins/admins.module';
import { ActivationKeysModule } from '../activation-keys/activation-keys.module';

import { DevicesController } from './devices.controller';
import { AdminDevicesController } from './admin-devices.controller';
import { DevicesService } from './devices.service';
import { DeviceCredentialsService } from './services/device-credentials.service';
import { DeviceAccessGuard } from './guards/device-access.guard';

@Module({
  imports: [
    DatabaseModule,
    AuthModule,
    AdminsModule,
    ActivationKeysModule,
  ],
  controllers: [DeviceFcmController, 
    DevicesController,
    AdminDevicesController,
  ],
  providers: [
    DevicesService,
    DeviceCredentialsService,
    DeviceAccessGuard,
  ],
  exports: [
    DevicesService,
    DeviceCredentialsService,
    DeviceAccessGuard,
  ],
})
export class DevicesModule {}
