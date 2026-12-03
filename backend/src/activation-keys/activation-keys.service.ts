import {
  Injectable,
  NotFoundException,
  ConflictException,
  InternalServerErrorException,
} from '@nestjs/common';
import { createHash, randomBytes } from 'crypto';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class ActivationKeysService {
  constructor(private readonly prisma: PrismaService) {}

  hashKey(key: string): string {
    return createHash('sha256')
      .update(key.trim().toUpperCase())
      .digest('hex');
  }

  private createRawKey(): string {
    return `NEXUS-${randomBytes(32).toString('hex').toUpperCase()}`;
  }

  private expiryDate(days?: number): Date | null {
    return days ? new Date(Date.now() + days * 86400000) : null;
  }

  async generateKey(adminId: string, expiresInDays?: number) {
    const rawKey = this.createRawKey();
    const expiresAt = this.expiryDate(expiresInDays);

    try {
      await this.prisma.$transaction(async (tx) => {
        const created = await tx.activationKey.create({
          data: {
            keyHash: this.hashKey(rawKey),
            expiresAt,
            createdByAdminId: adminId,
          },
          select: { id: true },
        });

        await tx.auditLog.create({
          data: {
            adminId,
            action: 'ACTIVATION_KEY_CREATED',
            entityType: 'ACTIVATION_KEY',
            entityId: created.id,
            metadata: { expiresAt: expiresAt?.toISOString() ?? null },
          },
        });
      });

      return {
        activationKey: rawKey,
        expiresAt,
        message: 'Save this key securely. It cannot be retrieved later.',
      };
    } catch {
      throw new InternalServerErrorException(
        'Unable to generate activation key',
      );
    }
  }

  async generateBulk(
    adminId: string,
    count: number,
    expiresInDays?: number,
  ) {
    const expiresAt = this.expiryDate(expiresInDays);
    const keys = Array.from({ length: count }, () => ({
      activationKey: this.createRawKey(),
      keyHash: '',
    }));

    for (const key of keys) {
      key.keyHash = this.hashKey(key.activationKey);
    }

    try {
      await this.prisma.$transaction(async (tx) => {
        const result = await tx.activationKey.createMany({
          data: keys.map((key) => ({
            keyHash: key.keyHash,
            expiresAt,
            createdByAdminId: adminId,
          })),
        });

        if (result.count !== count) {
          throw new Error('Not all activation keys were created');
        }

        await tx.auditLog.create({
          data: {
            adminId,
            action: 'ACTIVATION_KEYS_BULK_CREATED',
            entityType: 'ACTIVATION_KEY',
            metadata: { count, expiresAt: expiresAt?.toISOString() ?? null },
          },
        });
      });

      return {
        count,
        expiresAt,
        keys: keys.map((key) => key.activationKey),
        message: 'Save these keys securely. They cannot be retrieved later.',
      };
    } catch {
      throw new InternalServerErrorException(
        'Unable to generate activation keys',
      );
    }
  }

  async listKeys(take = 50, skip = 0) {
    const safeTake = Math.min(Math.max(take, 1), 100);
    const safeSkip = Math.max(skip, 0);

    const [items, total] = await this.prisma.$transaction([
      this.prisma.activationKey.findMany({
        skip: safeSkip,
        take: safeTake,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          expiresAt: true,
          redeemedAt: true,
          revokedAt: true,
          createdByAdminId: true,
          redeemedByUserId: true,
          redeemedByDeviceId: true,
          createdAt: true,
        },
      }),
      this.prisma.activationKey.count(),
    ]);

    const now = new Date();

    return {
      items: items.map((item) => ({
        ...item,
        status: item.revokedAt
          ? 'REVOKED'
          : item.redeemedAt
            ? 'REDEEMED'
            : item.expiresAt && item.expiresAt <= now
              ? 'EXPIRED'
              : 'AVAILABLE',
      })),
      pagination: {
        total,
        take: safeTake,
        skip: safeSkip,
      },
    };
  }

  async getKey(id: string) {
    const key = await this.prisma.activationKey.findUnique({
      where: { id },
      select: {
        id: true,
        expiresAt: true,
        redeemedAt: true,
        revokedAt: true,
        createdByAdminId: true,
        redeemedByUserId: true,
        redeemedByDeviceId: true,
        createdAt: true,
      },
    });

    if (!key) {
      throw new NotFoundException('Activation key not found');
    }

    const status = key.revokedAt
      ? 'REVOKED'
      : key.redeemedAt
        ? 'REDEEMED'
        : key.expiresAt && key.expiresAt <= new Date()
          ? 'EXPIRED'
          : 'AVAILABLE';

    return { ...key, status };
  }

  async revokeKey(adminId: string, id: string) {
    const result = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.activationKey.updateMany({
        where: {
          id,
          redeemedAt: null,
          revokedAt: null,
          OR: [
            { expiresAt: null },
            { expiresAt: { gt: new Date() } },
          ],
        },
        data: { revokedAt: new Date() },
      });

      if (updated.count !== 1) {
        const existing = await tx.activationKey.findUnique({
          where: { id },
          select: { id: true },
        });

        if (!existing) {
          throw new NotFoundException('Activation key not found');
        }

        throw new ConflictException(
          'Key is already redeemed, revoked or expired',
        );
      }

      await tx.auditLog.create({
        data: {
          adminId,
          action: 'ACTIVATION_KEY_REVOKED',
          entityType: 'ACTIVATION_KEY',
          entityId: id,
        },
      });

      return { id, revoked: true };
    });

    return result;
  }
}
