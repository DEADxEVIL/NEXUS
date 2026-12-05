import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import {
  DeviceStatus,
  Prisma,
  UserStatus,
  VpnSessionStatus,
} from '@prisma/client';
import { randomUUID } from 'crypto';

import { PrismaService } from '../database/prisma.service';
import { ActivationKeysService } from '../activation-keys/activation-keys.service';
import { DeviceCredentialsService } from './services/device-credentials.service';
import { RegisterDeviceDto } from './dto/register-device.dto';
import { DeviceActionDto } from './dto/device-action.dto';

@Injectable()
export class DevicesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly activationKeys: ActivationKeysService,
    private readonly credentials: DeviceCredentialsService,
  ) {}

  async register(userId: string, dto: RegisterDeviceDto) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, status: true },
    });

    if (!user || user.status !== UserStatus.ACTIVE) {
      throw new UnauthorizedException('Account is unavailable');
    }

    const keyHash = this.activationKeys.hashKey(dto.activationKey);
    const now = new Date();
    const deviceId = randomUUID();
    const issued = this.credentials.generate();

    try {
      const device = await this.prisma.$transaction(
        async (tx) => {
          const keyResult = await tx.activationKey.updateMany({
            where: {
              keyHash,
              redeemedAt: null,
              revokedAt: null,
              OR: [
                { expiresAt: null },
                { expiresAt: { gt: now } },
              ],
            },
            data: {
              redeemedAt: now,
              redeemedByUserId: userId,
              redeemedByDeviceId: deviceId,
            },
          });

          if (keyResult.count !== 1) {
            throw new UnauthorizedException(
              'Activation key is invalid, expired, revoked or already used',
            );
          }

          const createdDevice = await tx.device.create({
            data: {
              id: deviceId,
              userId,
              installationId: dto.installationId,
              deviceName: dto.deviceName,
              manufacturer: dto.manufacturer,
              model: dto.model,
              androidVersion: dto.androidVersion,
              appVersion: dto.appVersion,
              status: DeviceStatus.PENDING,
              credentialHash: issued.hash,
              credentialIssuedAt: issued.issuedAt,
              credentialExpiresAt: issued.expiresAt,
            },
            select: {
              id: true,
              userId: true,
              installationId: true,
              deviceName: true,
              manufacturer: true,
              model: true,
              androidVersion: true,
              appVersion: true,
              status: true,
              registeredAt: true,
            },
          });

          await tx.deviceEvent.create({
            data: {
              deviceId,
              eventType: 'DEVICE_REGISTERED',
              metadata: {
                status: DeviceStatus.PENDING,
                registrationMethod: 'ACTIVATION_KEY',
                credentialIssued: true,
              },
            },
          });

          return createdDevice;
        },
        {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        },
      );

      return {
        message:
          'Device registered. Store the device credential securely; it will not be shown again.',
        device,
        deviceCredential: issued.rawCredential,
        authorized: false,
      };
    } catch (error) {
      if (
        error instanceof UnauthorizedException ||
        error instanceof ConflictException
      ) {
        throw error;
      }

      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === 'P2002' || error.code === 'P2034')
      ) {
        throw new ConflictException(
          'This account already has a registered device, or this installation is already registered',
        );
      }

      throw error;
    }
  }

  async getMyDevice(userId: string) {
    const device = await this.prisma.device.findFirst({
      where: {
        userId,
        status: { not: DeviceStatus.REVOKED },
      },
      select: {
        id: true,
        installationId: true,
        deviceName: true,
        manufacturer: true,
        model: true,
        androidVersion: true,
        appVersion: true,
        status: true,
        registeredAt: true,
        lastOnlineAt: true,
      },
    });

    if (!device) {
      throw new NotFoundException('No registered device found');
    }

    return {
      device,
      authorized: device.status === DeviceStatus.ACTIVE,
    };
  }

  async getAuthorization(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { status: true },
    });

    if (!user || user.status !== UserStatus.ACTIVE) {
      throw new UnauthorizedException('Account is unavailable');
    }

    const device = await this.prisma.device.findFirst({
      where: {
        userId,
        status: { not: DeviceStatus.REVOKED },
      },
      select: { id: true, status: true },
    });

    if (!device) {
      return {
        authorized: false,
        status: 'NOT_REGISTERED',
        message: 'No device is registered for this account',
      };
    }

    const authorized = device.status === DeviceStatus.ACTIVE;

    return {
      authorized,
      deviceId: device.id,
      status: device.status,
      message: authorized
        ? 'Device is authorized'
        : 'Device requires administrator approval or review',
    };
  }

  async heartbeat(userId: string) {
    const device = await this.prisma.device.findFirst({
      where: { userId, status: DeviceStatus.ACTIVE },
      select: { id: true },
    });

    if (!device) {
      throw new ForbiddenException('No active authorized device found');
    }

    const now = new Date();

    await this.prisma.device.update({
      where: { id: device.id },
      data: { lastOnlineAt: now, lastActivityAt: now },
    });

    return { success: true, lastOnlineAt: now };
  }

  async renewCredential(userId: string, deviceId: string) {
    const device = await this.prisma.device.findFirst({
      where: { id: deviceId, userId },
      select: { id: true, status: true },
    });

    if (!device) {
      throw new NotFoundException('Device not found');
    }

    if (device.status !== DeviceStatus.ACTIVE) {
      throw new ForbiddenException(
        'Only active devices can rotate credentials',
      );
    }

    const issued = this.credentials.generate();

    await this.prisma.$transaction(async (tx) => {
      await tx.device.update({
        where: { id: deviceId },
        data: {
          credentialHash: issued.hash,
          credentialIssuedAt: issued.issuedAt,
          credentialExpiresAt: issued.expiresAt,
        },
      });

      await tx.deviceEvent.create({
        data: {
          deviceId,
          eventType: 'DEVICE_CREDENTIAL_ROTATED',
          metadata: { rotatedAt: issued.issuedAt.toISOString() },
        },
      });
    });

    return {
      message:
        'Device credential rotated. Store the new credential securely; it will not be shown again.',
      deviceCredential: issued.rawCredential,
      rotatedAt: issued.issuedAt,
    };
  }

  async adminList(status?: string, take?: string, skip?: string) {
    const limit = Math.min(Math.max(Number(take) || 25, 1), 100);
    const offset = Math.max(Number(skip) || 0, 0);
    const allowedStatuses = Object.values(DeviceStatus);

    if (status && !allowedStatuses.includes(status as DeviceStatus)) {
      throw new BadRequestException('Invalid device status');
    }

    const where: Prisma.DeviceWhereInput = status
      ? { status: status as DeviceStatus }
      : {};

    const [items, total] = await this.prisma.$transaction([
      this.prisma.device.findMany({
        where,
        skip: offset,
        take: limit,
        orderBy: { registeredAt: 'desc' },
        select: {
          id: true,
          userId: true,
          deviceName: true,
          manufacturer: true,
          model: true,
          androidVersion: true,
          appVersion: true,
          status: true,
          registeredAt: true,
          lastOnlineAt: true,
          user: {
            select: { email: true, displayName: true, status: true },
          },
        },
      }),
      this.prisma.device.count({ where }),
    ]);

    return {
      items,
      pagination: {
        total,
        take: limit,
        skip: offset,
        hasMore: offset + items.length < total,
      },
    };
  }

  async adminGet(id: string) {
    const device = await this.prisma.device.findUnique({
      where: { id },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            displayName: true,
            status: true,
            createdAt: true,
          },
        },
        events: { orderBy: { createdAt: 'desc' }, take: 50 },
        bans: { orderBy: { createdAt: 'desc' } },
        vpnSessions: {
          orderBy: { startedAt: 'desc' },
          take: 20,
          select: {
            id: true,
            status: true,
            startedAt: true,
            endedAt: true,
            lastHeartbeat: true,
            server: { select: { name: true, country: true, city: true } },
          },
        },
      },
    });

    if (!device) {
      throw new NotFoundException('Device not found');
    }

    // Strip any credential material from the admin projection.
    const { credentialHash, credentialIssuedAt, credentialExpiresAt, ...safe } =
      device as typeof device & {
        credentialHash?: string | null;
        credentialIssuedAt?: Date | null;
        credentialExpiresAt?: Date | null;
      };

    return safe;
  }

  private async recordAdminDeviceAction(
    tx: Prisma.TransactionClient,
    deviceId: string,
    adminId: string,
    action: string,
    metadata: Prisma.InputJsonValue = {},
  ) {
    await tx.deviceEvent.create({
      data: { deviceId, eventType: action, metadata },
    });

    await tx.auditLog.create({
      data: {
        adminId,
        action,
        entityType: 'DEVICE',
        entityId: deviceId,
        metadata,
      },
    });
  }

  private async revokeDeviceSessions(
    tx: Prisma.TransactionClient,
    deviceId: string,
  ) {
    await tx.vpnSession.updateMany({
      where: {
        deviceId,
        status: {
          in: [VpnSessionStatus.CONNECTING, VpnSessionStatus.CONNECTED],
        },
      },
      data: { status: VpnSessionStatus.REVOKED, endedAt: new Date() },
    });
  }

  private async revokeDeviceCredential(
    tx: Prisma.TransactionClient,
    deviceId: string,
  ) {
    await tx.device.update({
      where: { id: deviceId },
      data: {
        credentialHash: null,
        credentialIssuedAt: null,
        credentialExpiresAt: null,
      },
    });
  }

  async approve(id: string, adminId: string) {
    return this.prisma.$transaction(async (tx) => {
      const result = await tx.device.updateMany({
        where: { id, status: DeviceStatus.PENDING },
        data: { status: DeviceStatus.ACTIVE },
      });

      if (result.count !== 1) {
        throw new ConflictException(
          'Device does not exist or is not pending approval',
        );
      }

      await this.recordAdminDeviceAction(
        tx, id, adminId, 'DEVICE_APPROVED',
        { status: DeviceStatus.ACTIVE },
      );

      return { success: true, deviceId: id, status: DeviceStatus.ACTIVE };
    });
  }

  async block(id: string, adminId: string, reason?: string) {
    return this.prisma.$transaction(async (tx) => {
      const result = await tx.device.updateMany({
        where: {
          id,
          status: { in: [DeviceStatus.PENDING, DeviceStatus.ACTIVE] },
        },
        data: { status: DeviceStatus.BLOCKED },
      });

      if (result.count !== 1) {
        throw new ConflictException(
          'Device cannot be blocked in its current state',
        );
      }

      await this.revokeDeviceSessions(tx, id);
      await this.revokeDeviceCredential(tx, id);

      await this.recordAdminDeviceAction(
        tx, id, adminId, 'DEVICE_BLOCKED',
        { reason: reason || 'No reason provided' },
      );

      return { success: true, deviceId: id, status: DeviceStatus.BLOCKED };
    });
  }

  async unblock(id: string, adminId: string) {
    return this.prisma.$transaction(async (tx) => {
      const result = await tx.device.updateMany({
        where: { id, status: DeviceStatus.BLOCKED },
        data: { status: DeviceStatus.ACTIVE },
      });

      if (result.count !== 1) {
        throw new ConflictException('Device is not in a blocked state');
      }

      // Unblock requires the client to re-enroll for a new credential;
      // the old credential was revoked on block and remains null here.
      await this.recordAdminDeviceAction(
        tx, id, adminId, 'DEVICE_UNBLOCKED',
        { status: DeviceStatus.ACTIVE },
      );

      return { success: true, deviceId: id, status: DeviceStatus.ACTIVE };
    });
  }

  async temporaryBan(id: string, adminId: string, dto: DeviceActionDto) {
    if (!dto.durationHours) {
      throw new BadRequestException('durationHours is required');
    }

    const expiresAt = new Date(
      Date.now() + dto.durationHours * 60 * 60 * 1000,
    );

    return this.prisma.$transaction(async (tx) => {
      const device = await tx.device.findUnique({ where: { id } });

      if (!device) {
        throw new NotFoundException('Device not found');
      }

      if (
        device.status === DeviceStatus.REVOKED ||
        device.status === DeviceStatus.PERMANENTLY_BANNED
      ) {
        throw new ConflictException(
          'This device cannot be temporarily banned',
        );
      }

      await tx.device.update({
        where: { id },
        data: { status: DeviceStatus.TEMP_BANNED },
      });

      await tx.deviceBan.create({
        data: {
          deviceId: id,
          reason: dto.reason || 'Temporary administrative ban',
          isPermanent: false,
          expiresAt,
          createdBy: adminId,
        },
      });

      await this.revokeDeviceSessions(tx, id);
      await this.revokeDeviceCredential(tx, id);

      await this.recordAdminDeviceAction(
        tx, id, adminId, 'DEVICE_TEMPORARILY_BANNED',
        { reason: dto.reason || null, expiresAt: expiresAt.toISOString() },
      );

      return {
        success: true,
        deviceId: id,
        status: DeviceStatus.TEMP_BANNED,
        expiresAt,
      };
    });
  }

  async permanentBan(id: string, adminId: string, reason?: string) {
    return this.prisma.$transaction(async (tx) => {
      const device = await tx.device.findUnique({ where: { id } });

      if (!device) {
        throw new NotFoundException('Device not found');
      }

      if (device.status === DeviceStatus.PERMANENTLY_BANNED) {
        throw new ConflictException('Device is already permanently banned');
      }

      await tx.device.update({
        where: { id },
        data: { status: DeviceStatus.PERMANENTLY_BANNED },
      });

      await tx.deviceBan.create({
        data: {
          deviceId: id,
          reason: reason || 'Permanent administrative ban',
          isPermanent: true,
          createdBy: adminId,
        },
      });

      await this.revokeDeviceSessions(tx, id);
      await this.revokeDeviceCredential(tx, id);

      await this.recordAdminDeviceAction(
        tx, id, adminId, 'DEVICE_PERMANENTLY_BANNED',
        { reason: reason || null },
      );

      return {
        success: true,
        deviceId: id,
        status: DeviceStatus.PERMANENTLY_BANNED,
      };
    });
  }

  async revoke(id: string, adminId: string, reason?: string) {
    return this.prisma.$transaction(async (tx) => {
      const device = await tx.device.findUnique({ where: { id } });

      if (!device) {
        throw new NotFoundException('Device not found');
      }

      if (device.status === DeviceStatus.REVOKED) {
        throw new ConflictException('Device is already revoked');
      }

      await tx.device.update({
        where: { id },
        data: { status: DeviceStatus.REVOKED },
      });

      await this.revokeDeviceSessions(tx, id);
      await this.revokeDeviceCredential(tx, id);

      await this.recordAdminDeviceAction(
        tx, id, adminId, 'DEVICE_AUTHORIZATION_REVOKED',
        { reason: reason || null },
      );

      return { success: true, deviceId: id, status: DeviceStatus.REVOKED };
    });
  }

  async reauthorize(id: string, adminId: string) {
    return this.prisma.$transaction(async (tx) => {
      const device = await tx.device.findUnique({ where: { id } });

      if (!device) {
        throw new NotFoundException('Device not found');
      }

      if (device.status === DeviceStatus.PERMANENTLY_BANNED) {
        throw new ForbiddenException(
          'Permanently banned devices require a separate review process',
        );
      }

      if (device.status === DeviceStatus.ACTIVE) {
        throw new ConflictException('Device is already authorized');
      }

      if (device.status === DeviceStatus.TEMP_BANNED) {
        const activeBan = await tx.deviceBan.findFirst({
          where: {
            deviceId: id,
            isPermanent: false,
            revokedAt: null,
            expiresAt: { gt: new Date() },
          },
        });

        if (activeBan) {
          throw new ForbiddenException('The temporary ban has not expired');
        }
      }

      await tx.device.update({
        where: { id },
        data: { status: DeviceStatus.ACTIVE },
      });

      await tx.deviceBan.updateMany({
        where: { deviceId: id, revokedAt: null, isPermanent: false },
        data: { revokedAt: new Date() },
      });

      await this.recordAdminDeviceAction(
        tx, id, adminId, 'DEVICE_REAUTHORIZED',
        { previousStatus: device.status, status: DeviceStatus.ACTIVE },
      );

      // Reauthorization also requires a fresh credential.
      // The client must call POST /devices/credential/renew once status is ACTIVE
      // — but renew itself requires a valid credential. To avoid a deadlock,
      // reauthorize is a deliberate operator action that resets to a re-enrollment
      // window: we issue NO credential here. The client will be prompted to
      // re-register (activation key flow) on next launch.
      return { success: true, deviceId: id, status: DeviceStatus.ACTIVE };
    });
  }
}