import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { AdminRole, Prisma, VpnSessionStatus } from '@prisma/client';
import { AdminJwtGuard } from '../admins/guards/admin-jwt.guard';
import { AdminRolesGuard } from '../admins/guards/admin-roles.guard';
import { AdminRoles } from '../admins/decorators/admin-roles.decorator';
import { CurrentAdmin, AuthenticatedAdmin } from '../admins/decorators/current-admin.decorator';
import { PrismaService } from '../database/prisma.service';
import { CreateVpnServerDto } from './dto/create-vpn-server.dto';
import { UpdateVpnServerDto } from './dto/update-vpn-server.dto';

@Controller('admin/vpn')
@UseGuards(AdminJwtGuard, AdminRolesGuard)
export class VpnController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('servers')
  @AdminRoles(AdminRole.SUPER_ADMIN, AdminRole.VPN_ADMIN, AdminRole.ANALYST)
  listServers() {
    return this.prisma.vpnServer.findMany({
      orderBy: [{ country: 'asc' }, { name: 'asc' }],
      select: {
        id: true, name: true, country: true, city: true, endpoint: true,
        publicKey: true, isEnabled: true, createdAt: true, updatedAt: true,
        _count: { select: { sessions: true } },
      },
    });
  }

  @Post('servers')
  @AdminRoles(AdminRole.SUPER_ADMIN, AdminRole.VPN_ADMIN)
  async createServer(
    @Body() dto: CreateVpnServerDto,
    @CurrentAdmin() admin: AuthenticatedAdmin,
  ) {
    const server = await this.prisma.vpnServer.create({
      data: {
        name: dto.name.trim(),
        country: dto.country.trim(),
        city: dto.city?.trim() || null,
        endpoint: dto.endpoint.trim(),
        publicKey: dto.publicKey.trim(),
        isEnabled: dto.isEnabled ?? true,
      },
    });
    await this.prisma.auditLog.create({
      data: {
        adminId: admin.id, action: 'VPN_SERVER_CREATED',
        entityType: 'VPN_SERVER', entityId: server.id,
        metadata: { name: server.name, country: server.country },
      },
    });
    return server;
  }

  @Patch('servers/:id')
  @AdminRoles(AdminRole.SUPER_ADMIN, AdminRole.VPN_ADMIN)
  async updateServer(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateVpnServerDto,
    @CurrentAdmin() admin: AuthenticatedAdmin,
  ) {
    const data: Prisma.VpnServerUpdateInput = {
      ...(dto.name !== undefined ? { name: dto.name.trim() } : {}),
      ...(dto.country !== undefined ? { country: dto.country.trim() } : {}),
      ...(dto.city !== undefined ? { city: dto.city.trim() || null } : {}),
      ...(dto.endpoint !== undefined ? { endpoint: dto.endpoint.trim() } : {}),
      ...(dto.publicKey !== undefined ? { publicKey: dto.publicKey.trim() } : {}),
      ...(dto.isEnabled !== undefined ? { isEnabled: dto.isEnabled } : {}),
    };
    const server = await this.prisma.vpnServer.update({ where: { id }, data });
    await this.prisma.auditLog.create({
      data: {
        adminId: admin.id, action: 'VPN_SERVER_UPDATED',
        entityType: 'VPN_SERVER', entityId: id,
        metadata: { changedFields: Object.keys(dto) },
      },
    });
    return server;
  }

  @Get('sessions')
  @AdminRoles(AdminRole.SUPER_ADMIN, AdminRole.VPN_ADMIN, AdminRole.ANALYST)
  async listSessions(
    @Query('status') status?: string,
    @Query('take') take?: string,
    @Query('skip') skip?: string,
  ) {
    if (status && !Object.values(VpnSessionStatus).includes(status as VpnSessionStatus)) {
      return { items: [], pagination: { total: 0, take: 0, skip: 0, hasMore: false } };
    }
    const limit = Math.min(Math.max(Number(take) || 50, 1), 100);
    const offset = Math.max(Number(skip) || 0, 0);
    const where: Prisma.VpnSessionWhereInput = status
      ? { status: status as VpnSessionStatus }
      : {};
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.vpnSession.findMany({
        where, skip: offset, take: limit,
        orderBy: { startedAt: 'desc' },
        select: {
          id: true, status: true, startedAt: true, endedAt: true,
          lastHeartbeat: true, bytesReceived: true, bytesSent: true,
          user: { select: { id: true, email: true } },
          device: { select: { id: true, deviceName: true, model: true } },
          server: { select: { id: true, name: true, country: true, city: true } },
        },
      }),
      this.prisma.vpnSession.count({ where }),
    ]);
    const items = rows.map(row => ({
      ...row,
      bytesReceived: row.bytesReceived.toString(),
      bytesSent: row.bytesSent.toString(),
    }));
    return {
      items,
      pagination: { total, take: limit, skip: offset, hasMore: offset + items.length < total },
    };
  }

  @Post('sessions/:id/revoke')
  @AdminRoles(AdminRole.SUPER_ADMIN, AdminRole.VPN_ADMIN)
  async revokeSession(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentAdmin() admin: AuthenticatedAdmin,
  ) {
    return this.prisma.$transaction(async tx => {
      const session = await tx.vpnSession.findUnique({
        where: { id }, select: { id: true, status: true },
      });
      if (!session) {
        return { success: false, message: 'VPN session not found' };
      }
      if (session.status === VpnSessionStatus.DISCONNECTED || session.status === VpnSessionStatus.REVOKED) {
        return { success: true, sessionId: id, status: session.status };
      }
      await tx.vpnSession.update({
        where: { id },
        data: { status: VpnSessionStatus.REVOKED, endedAt: new Date() },
      });
      await tx.auditLog.create({
        data: {
          adminId: admin.id, action: 'VPN_SESSION_REVOKED',
          entityType: 'VPN_SESSION', entityId: id,
        },
      });
      return { success: true, sessionId: id, status: VpnSessionStatus.REVOKED };
    });
  }
}

