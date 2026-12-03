import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { DeviceStatus, UserStatus } from '@prisma/client';

import { PrismaService } from '../../database/prisma.service';
import { DeviceCredentialsService } from '../services/device-credentials.service';

export const DEVICE_ID_HEADER = 'x-device-id';
export const DEVICE_TOKEN_HEADER = 'x-device-token';

/**
 * Requires:
 *   Authorization: Bearer <user access token>  (already validated by AccessTokenGuard)
 *   X-Device-Id: <device uuid>
 *   X-Device-Token: <raw device credential>
 *
 * Places the resolved device on request.device.
 */
@Injectable()
export class DeviceAccessGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    private readonly credentials: DeviceCredentialsService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const user = request.user as { id: string } | undefined;

    if (!user?.id) {
      throw new UnauthorizedException('Authentication required');
    }

    const deviceIdHeader = request.headers?.[DEVICE_ID_HEADER];
    const tokenHeader = request.headers?.[DEVICE_TOKEN_HEADER];

    const deviceId = Array.isArray(deviceIdHeader) ? deviceIdHeader[0] : deviceIdHeader;
    const rawCredential = Array.isArray(tokenHeader) ? tokenHeader[0] : tokenHeader;

    if (!deviceId || typeof deviceId !== 'string') {
      throw new UnauthorizedException('Device identifier missing');
    }
    if (!rawCredential || typeof rawCredential !== 'string') {
      throw new UnauthorizedException('Device credential missing');
    }

    const device = await this.credentials.verify(deviceId, rawCredential);

    if (!device) {
      throw new UnauthorizedException('Invalid device credential');
    }

    if (device.userId !== user.id) {
      throw new ForbiddenException('Device does not belong to this account');
    }

    if (device.status !== DeviceStatus.ACTIVE) {
      throw new ForbiddenException('Device is not authorized');
    }

    const account = await this.prisma.user.findUnique({
      where: { id: user.id },
      select: { status: true },
    });

    if (!account || account.status !== UserStatus.ACTIVE) {
      throw new ForbiddenException('Account is unavailable');
    }

    request.device = device;
    return true;
  }
}