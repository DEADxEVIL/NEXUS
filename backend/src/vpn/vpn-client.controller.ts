import {
  ConflictException,
  Controller,
  Get,
  NotFoundException,
  Param,
  ParseUUIDPipe,
  Post,
  Body,
  UseGuards,
} from '@nestjs/common';
import { Prisma, VpnPeerStatus } from '@prisma/client';

import { PrismaService } from '../database/prisma.service';
import { AccessTokenGuard } from '../auth/guards/access-token.guard';
import { DeviceAccessGuard } from '../devices/guards/device-access.guard';
import {
  AuthenticatedDevice,
  CurrentDevice,
} from '../devices/decorators/current-device.decorator';

import { RegisterVpnPeerDto } from './dto/register-vpn-peer.dto';

@Controller('vpn')
@UseGuards(AccessTokenGuard, DeviceAccessGuard)
export class VpnClientController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('servers')
  async getAvailableServers() {
    return this.prisma.vpnServer.findMany({
      where: { isEnabled: true },
      select: {
        id: true,
        name: true,
        country: true,
        city: true,
      },
      orderBy: [
        { country: 'asc' },
        { city: 'asc' },
        { name: 'asc' },
      ],
    });
  }

  @Post('servers/:serverId/peer')
  async registerPeer(
    @Param('serverId', ParseUUIDPipe) serverId: string,
    @Body() dto: RegisterVpnPeerDto,
    @CurrentDevice() device: AuthenticatedDevice,
  ) {
    const server = await this.prisma.vpnServer.findFirst({
      where: {
        id: serverId,
        isEnabled: true,
      },
      select: { id: true },
    });

    if (!server) {
      throw new NotFoundException('VPN server is unavailable');
    }

    try {
      const peer = await this.prisma.$transaction(async (tx) => {
        const existing = await tx.vpnPeer.findUnique({
          where: {
            deviceId_serverId: {
              deviceId: device.id,
              serverId,
            },
          },
        });

        if (existing) {
          if (existing.publicKey === dto.publicKey) {
            return existing;
          }

          if (existing.status !== VpnPeerStatus.REVOKED) {
            throw new ConflictException(
              'This device already has a peer registration for this server',
            );
          }

          return tx.vpnPeer.update({
            where: { id: existing.id },
            data: {
              publicKey: dto.publicKey,
              status: VpnPeerStatus.PENDING,
              assignedAddress: null,
              provisionedAt: null,
              revokedAt: null,
            },
          });
        }

        const created = await tx.vpnPeer.create({
          data: {
            userId: device.userId,
            deviceId: device.id,
            serverId,
            publicKey: dto.publicKey,
            status: VpnPeerStatus.PENDING,
          },
        });

        await tx.auditLog.create({
          data: {
            action: 'VPN_PEER_REGISTERED',
            entityType: 'VPN_PEER',
            entityId: created.id,
            metadata: {
              deviceId: device.id,
              serverId,
            },
          },
        });

        return created;
      });

      return {
        message: 'Public key registered. Server provisioning is pending.',
        peer: {
          id: peer.id,
          status: peer.status,
          assignedAddress: peer.assignedAddress,
        },
      };
    } catch (error) {
      if (error instanceof ConflictException) {
        throw error;
      }

      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'This WireGuard public key is already registered',
        );
      }

      throw error;
    }
  }
}