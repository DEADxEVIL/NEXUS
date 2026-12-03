import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../../database/prisma.service';

@Injectable()
export class AdminJwtStrategy extends PassportStrategy(Strategy, 'admin-jwt') {
  constructor(
    config: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    const secret = config.get<string>('JWT_ADMIN_SECRET');

    if (!secret || secret.length < 32) {
      throw new Error('JWT_ADMIN_SECRET must be configured with at least 32 characters');
    }

    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: secret,
      issuer: 'nexus-admin-api',
      audience: 'nexus-admin-panel',
    });
  }

  async validate(payload: { sub?: string; type?: string }) {
    if (!payload.sub || payload.type !== 'admin') {
      throw new UnauthorizedException('Invalid administrator token');
    }

    const admin = await this.prisma.adminUser.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        email: true,
        role: true,
        isEnabled: true,
      },
    });

    if (!admin || !admin.isEnabled) {
      throw new UnauthorizedException('Administrator account is disabled');
    }

    return {
      id: admin.id,
      email: admin.email,
      role: admin.role,
    };
  }
}
