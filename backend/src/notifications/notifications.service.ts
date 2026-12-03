import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { UserStatus } from '@prisma/client';

import { PrismaService } from '../database/prisma.service';
import { CreateNotificationDto } from './dto/create-notification.dto';

@Injectable()
export class NotificationsService {
  constructor(private readonly prisma: PrismaService) {}

  async list(take?: string, skip?: string) {
    const limit = Math.min(Math.max(Number(take) || 25, 1), 100);
    const offset = Math.max(Number(skip) || 0, 0);

    const where = {};

    const [items, total] = await this.prisma.$transaction([
      this.prisma.notification.findMany({
        where,
        skip: offset,
        take: limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true,
          userId: true,
          title: true,
          message: true,
          isRead: true,
          createdAt: true,
          user: {
            select: {
              email: true,
              displayName: true,
              status: true,
            },
          },
        },
      }),
      this.prisma.notification.count({ where }),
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

  async sendToUser(
    userId: string,
    adminId: string,
    dto: CreateNotificationDto,
  ) {
    const title = dto.title.trim();
    const message = dto.message.trim();

    if (!title || !message) {
      throw new BadRequestException('Title and message are required');
    }

    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, status: true },
    });

    if (!user || user.status !== UserStatus.ACTIVE) {
      throw new NotFoundException('Active user not found');
    }

    const notification = await this.prisma.$transaction(async (tx) => {
      const created = await tx.notification.create({
        data: {
          userId,
          title,
          message,
        },
      });

      await tx.auditLog.create({
        data: {
          adminId,
          action: 'NOTIFICATION_SENT',
          entityType: 'NOTIFICATION',
          entityId: created.id,
          metadata: {
            userId,
            title,
            deliveryType: 'SINGLE_USER',
          },
        },
      });

      return created;
    });

    return {
      success: true,
      count: 1,
      notification,
    };
  }

  async broadcast(adminId: string, dto: CreateNotificationDto) {
    const title = dto.title.trim();
    const message = dto.message.trim();

    if (!title || !message) {
      throw new BadRequestException('Title and message are required');
    }

    return this.prisma.$transaction(async (tx) => {
      const activeUsers = await tx.user.findMany({
        where: { status: UserStatus.ACTIVE },
        select: { id: true },
      });

      if (activeUsers.length === 0) {
        return {
          success: true,
          count: 0,
          message: 'No active users found',
        };
      }

      const result = await tx.notification.createMany({
        data: activeUsers.map((user) => ({
          userId: user.id,
          title,
          message,
        })),
      });

      await tx.auditLog.create({
        data: {
          adminId,
          action: 'NOTIFICATION_BROADCAST',
          entityType: 'NOTIFICATION',
          metadata: {
            title,
            recipientCount: result.count,
            deliveryType: 'BROADCAST',
          },
        },
      });

      return {
        success: true,
        count: result.count,
        message: 'Notification broadcast created',
      };
    });
  }
}