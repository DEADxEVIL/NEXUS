import { Controller, Get, UseGuards } from '@nestjs/common';
import { AdminRole, DeviceStatus, UserStatus, VpnSessionStatus } from '@prisma/client';
import { AdminJwtGuard } from '../admins/guards/admin-jwt.guard';
import { AdminRolesGuard } from '../admins/guards/admin-roles.guard';
import { AdminRoles } from '../admins/decorators/admin-roles.decorator';
import { PrismaService } from '../database/prisma.service';

@Controller('admin/analytics')
@UseGuards(AdminJwtGuard, AdminRolesGuard)
export class AnalyticsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('overview')
  @AdminRoles(AdminRole.SUPER_ADMIN, AdminRole.ANALYST)
  async overview() {
    const [
      totalUsers, activeUsers, suspendedUsers,
      totalDevices, pendingDevices, activeDevices,
      blockedDevices, connectedVpnSessions,
      totalVpnServers, enabledVpnServers,
      availableKeys, redeemedKeys,
    ] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.user.count({ where: { status: UserStatus.ACTIVE } }),
      this.prisma.user.count({ where: { status: UserStatus.SUSPENDED } }),
      this.prisma.device.count(),
      this.prisma.device.count({ where: { status: DeviceStatus.PENDING } }),
      this.prisma.device.count({ where: { status: DeviceStatus.ACTIVE } }),
      this.prisma.device.count({
        where: { status: { in: [DeviceStatus.BLOCKED, DeviceStatus.TEMP_BANNED, DeviceStatus.PERMANENTLY_BANNED] } },
      }),
      this.prisma.vpnSession.count({ where: { status: VpnSessionStatus.CONNECTED } }),
      this.prisma.vpnServer.count(),
      this.prisma.vpnServer.count({ where: { isEnabled: true } }),
      this.prisma.activationKey.count({
        where: { redeemedAt: null, revokedAt: null, OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] },
      }),
      this.prisma.activationKey.count({ where: { redeemedAt: { not: null } } }),
    ]);

    return {
      generatedAt: new Date().toISOString(),
      users: { total: totalUsers, active: activeUsers, suspended: suspendedUsers },
      devices: {
        total: totalDevices,
        pending: pendingDevices,
        active: activeDevices,
        blockedOrBanned: blockedDevices,
      },
      vpn: {
        connectedSessions: connectedVpnSessions,
        totalServers: totalVpnServers,
        enabledServers: enabledVpnServers,
      },
      activationKeys: { available: availableKeys, redeemed: redeemedKeys },
    };
  }
}
