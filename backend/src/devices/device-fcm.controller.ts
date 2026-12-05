import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { IsString, MaxLength, MinLength } from 'class-validator';
import { AccessTokenGuard } from '../auth/guards/access-token.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { CurrentDevice } from './decorators/current-device.decorator';
import { DeviceAccessGuard } from './guards/device-access.guard';
import { PrismaService } from '../database/prisma.service';

class RegisterFcmTokenDto {
  @IsString() @MinLength(20) @MaxLength(4096)
  token!: string;
}

@Controller('devices/fcm-token')
@UseGuards(AccessTokenGuard, DeviceAccessGuard)
export class DeviceFcmController {
  constructor(private readonly prisma: PrismaService) {}
  @Post()
  async register(@CurrentUser() user: { id: string }, @CurrentDevice() device: { id: string }, @Body() dto: RegisterFcmTokenDto) {
    await this.prisma.deviceFcmToken.upsert({
      where: { deviceId_platform: { deviceId: device.id, platform: 'android' } },
      create: { userId: user.id, deviceId: device.id, token: dto.token, platform: 'android' },
      update: { userId: user.id, token: dto.token },
    });
    return { success: true };
  }
}
