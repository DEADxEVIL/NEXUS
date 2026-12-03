import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../database/prisma.service';
import { AdminLoginDto } from './dto/admin-login.dto';
import * as argon2 from 'argon2';

@Injectable()
export class AdminsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async login(dto: AdminLoginDto) {
    const email = dto.email.trim().toLowerCase();

    const admin = await this.prisma.adminUser.findUnique({
      where: { email },
    });

    if (!admin || !admin.isEnabled) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const valid = await argon2.verify(admin.passwordHash, dto.password);

    if (!valid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const secret = this.config.get<string>('JWT_ADMIN_SECRET');

    if (!secret || secret.length < 32) {
      throw new Error('JWT_ADMIN_SECRET is not configured correctly');
    }

    const accessToken = await this.jwt.signAsync(
      {
        sub: admin.id,
        type: 'admin',
        role: admin.role,
      },
      {
        secret,
        issuer: 'nexus-admin-api',
        audience: 'nexus-admin-panel',
        expiresIn: '15m',
      },
    );

    await this.prisma.auditLog.create({
      data: {
        adminId: admin.id,
        action: 'ADMIN_LOGIN',
        entityType: 'ADMIN',
        entityId: admin.id,
      },
    });

    return {
      accessToken,
      tokenType: 'Bearer',
      expiresIn: 900,
      admin: {
        id: admin.id,
        email: admin.email,
        displayName: admin.displayName,
        role: admin.role,
      },
    };
  }

  async getProfile(adminId: string) {
    const admin = await this.prisma.adminUser.findUnique({
      where: { id: adminId },
      select: {
        id: true,
        email: true,
        displayName: true,
        role: true,
        isEnabled: true,
        createdAt: true,
      },
    });

    if (!admin || !admin.isEnabled) {
      throw new UnauthorizedException('Administrator account unavailable');
    }

    return admin;
  }
}
