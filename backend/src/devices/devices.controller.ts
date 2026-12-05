import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  UseGuards,
} from '@nestjs/common';

import { AccessTokenGuard } from '../auth/guards/access-token.guard';
import {
  AuthenticatedUser,
  CurrentUser,
} from '../auth/decorators/current-user.decorator';

import { DevicesService } from './devices.service';
import { RegisterDeviceDto } from './dto/register-device.dto';
import { DeviceAccessGuard } from './guards/device-access.guard';
import {
  AuthenticatedDevice,
  CurrentDevice,
} from './decorators/current-device.decorator';

@Controller('devices')
@UseGuards(AccessTokenGuard)
export class DevicesController {
  constructor(private readonly devicesService: DevicesService) {}

  /**
   * Registration authenticates with the user JWT + activation key.
   * Returns the raw device credential ONCE; the client must store it in
   * Android Keystore-backed storage and present it on subsequent requests.
   */
  @Post('register')
  register(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: RegisterDeviceDto,
  ) {
    return this.devicesService.register(user.id, dto);
  }

  @Get('me')
  @UseGuards(DeviceAccessGuard)
  getMyDevice(@CurrentUser() user: AuthenticatedUser) {
    return this.devicesService.getMyDevice(user.id);
  }

  @Get('authorization')
  @UseGuards(DeviceAccessGuard)
  getAuthorization(@CurrentUser() user: AuthenticatedUser) {
    return this.devicesService.getAuthorization(user.id);
  }

  @Post('heartbeat')
  @HttpCode(HttpStatus.OK)
  @UseGuards(DeviceAccessGuard)
  heartbeat(
    @CurrentUser() user: AuthenticatedUser,
    @CurrentDevice() device: AuthenticatedDevice,
  ) {
    return this.devicesService.heartbeat(user.id, device.id);
  }

  /**
   * Rotate the device credential. Requires a currently valid credential.
   * Returns the new raw credential ONCE. Old hash is replaced atomically.
   */
  @Post('credential/renew')
  @HttpCode(HttpStatus.OK)
  @UseGuards(DeviceAccessGuard)
  renewCredential(
    @CurrentUser() user: AuthenticatedUser,
    @CurrentDevice() device: AuthenticatedDevice,
  ) {
    return this.devicesService.renewCredential(user.id, device.id);
  }
}