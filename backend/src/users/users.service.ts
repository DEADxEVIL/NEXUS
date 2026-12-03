import {
  ConflictException, Injectable, NotFoundException,
} from '@nestjs/common';
import { AdminRole, Prisma, UserStatus, VpnSessionStatus } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { UpdateUserStatusDto } from './dto/update-user-status.dto';

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async list(status?: string, search?: string, take = 25, skip = 0) {
    const limit = Math.min(Math.max(take || 25, 1), 100);
    const offset = Math.max(skip || 0, 0);

    if (status && !Object.values(UserStatus).includes(status as UserStatus)) {
      throw new ConflictException('Invalid user status');
    }

    const where: Prisma.UserWhereInput = {
      ...(status ? { status: status as UserStatus } : {}),
      ...(search?.trim() ? {
        OR: [
          { email: { contains: search.trim(), mode: 'insensitive' } },
          { displayName: { contains: search.trim(), mode: 'insensitive' } },
        ],
      } : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where, skip: offset, take: limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true, email: true, displayName: true, status: true, createdAt: true,
          _count: { select: { devices: true, vpnSessions: true } },
        },
      }),
      this.prisma.user.count({ where }),
    ]);

    return {
      items,
      pagination: { total, take: limit, skip: offset, hasMore: offset + items.length < total },
    };
  }

  async get(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: {
        id: true, email: true, displayName: true, status: true, createdAt: true, updatedAt: true,
        devices: {
          orderBy: { registeredAt: 'desc' },
          select: {
            id: true, deviceName: true, manufacturer: true, model: true,
            appVersion: true, androidVersion: true, status: true,
            registeredAt: true, lastOnlineAt: true,
          },
        },
        vpnSessions: {
          orderBy: { startedAt: 'desc' }, take: 20,
          select: {
            id: true, status: true, startedAt: true, endedAt: true,
            server: { select: { name: true, country: true, city: true } },
          },
        },
      },
    });

    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async updateStatus(id: string, adminId: string, dto: UpdateUserStatusDto) {
    return this.prisma.$transaction(async (tx) => {
      const user = await tx.user.findUnique({
        where: { id }, select: { id: true, status: true },
      });
      if (!user) throw new NotFoundException('User not found');
      if (user.status === dto.status) {
        throw new ConflictException('User already has this status');
      }

      await tx.user.update({ where: { id }, data: { status: dto.status } });

      if (dto.status !== UserStatus.ACTIVE) {
        await tx.refreshToken.updateMany({
          where: { userId: id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
        await tx.vpnSession.updateMany({
          where: {
            userId: id,
            status: { in: [VpnSessionStatus.CONNECTING, VpnSessionStatus.CONNECTED] },
          },
          data: { status: VpnSessionStatus.REVOKED, endedAt: new Date() },
        });
      }

      await tx.auditLog.create({
        data: {
          adminId,
          action: dto.status === UserStatus.ACTIVE ? 'USER_REACTIVATED' : 'USER_SUSPENDED',
          entityType: 'USER',
          entityId: id,
          metadata: {
            previousStatus: user.status,
            status: dto.status,
            reason: dto.reason || null,
          },
        },
      });

      return { success: true, userId: id, previousStatus: user.status, status: dto.status };
    });
  }
}
