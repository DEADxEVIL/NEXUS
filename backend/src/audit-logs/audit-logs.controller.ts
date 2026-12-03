import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { AdminRole, Prisma } from '@prisma/client';
import { AdminJwtGuard } from '../admins/guards/admin-jwt.guard';
import { AdminRolesGuard } from '../admins/guards/admin-roles.guard';
import { AdminRoles } from '../admins/decorators/admin-roles.decorator';
import { PrismaService } from '../database/prisma.service';

@Controller('admin/audit-logs')
@UseGuards(AdminJwtGuard, AdminRolesGuard)
export class AuditLogsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @AdminRoles(AdminRole.SUPER_ADMIN, AdminRole.ANALYST)
  async list(
    @Query('action') action?: string,
    @Query('entityType') entityType?: string,
    @Query('entityId') entityId?: string,
    @Query('take') take?: string,
    @Query('skip') skip?: string,
  ) {
    const limit = Math.min(Math.max(Number(take) || 50, 1), 100);
    const offset = Math.max(Number(skip) || 0, 0);
    const where: Prisma.AuditLogWhereInput = {
      ...(action ? { action: { contains: action, mode: 'insensitive' } } : {}),
      ...(entityType ? { entityType: entityType.toUpperCase() } : {}),
      ...(entityId ? { entityId } : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.auditLog.findMany({
        where, skip: offset, take: limit,
        orderBy: { createdAt: 'desc' },
        select: {
          id: true, action: true, entityType: true, entityId: true,
          ipAddress: true, metadata: true, createdAt: true,
          admin: { select: { id: true, email: true, displayName: true, role: true } },
        },
      }),
      this.prisma.auditLog.count({ where }),
    ]);

    return {
      items,
      pagination: { total, take: limit, skip: offset, hasMore: offset + items.length < total },
    };
  }
}
