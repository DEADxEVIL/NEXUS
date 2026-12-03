import {
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { createHash, randomBytes } from 'crypto';

import { PrismaService } from '../database/prisma.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';

interface RequestMetadata {
  userAgent?: string;
  ipAddress?: string;
}

@Injectable()
export class AuthService {
  private readonly refreshTokenLifetimeMs =
    30 * 24 * 60 * 60 * 1000;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
  ) {}

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }

  private generateRefreshToken(): string {
    return randomBytes(48).toString('base64url');
  }

  private async createAccessToken(user: {
    id: string;
    email: string;
  }): Promise<string> {
    return this.jwtService.signAsync({
      sub: user.id,
      email: user.email,
    });
  }

  private async createSession(
    user: { id: string; email: string },
    metadata: RequestMetadata = {},
  ) {
    const refreshToken = this.generateRefreshToken();

    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: this.hashToken(refreshToken),
        expiresAt: new Date(
          Date.now() + this.refreshTokenLifetimeMs,
        ),
        userAgent: metadata.userAgent,
        ipAddress: metadata.ipAddress,
      },
    });

    const accessToken = await this.createAccessToken(user);

    return {
      accessToken,
      refreshToken,
      tokenType: 'Bearer',
      expiresIn: 900,
      user,
    };
  }

  async register(
    dto: RegisterDto,
    metadata: RequestMetadata = {},
  ) {
    const email = dto.email.trim().toLowerCase();

    const existingUser = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existingUser) {
      throw new ConflictException('Email is already registered');
    }

    const passwordHash = await argon2.hash(dto.password, {
      type: argon2.argon2id,
    });

    try {
      const user = await this.prisma.user.create({
        data: {
          email,
          passwordHash,
          displayName: dto.displayName?.trim() || null,
        },
        select: {
          id: true,
          email: true,
          displayName: true,
        },
      });

      return await this.createSession(user, metadata);
    } catch (error) {
      if (
        typeof error === 'object' &&
        error !== null &&
        'code' in error &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Email is already registered');
      }

      throw error;
    }
  }

  async login(
    dto: LoginDto,
    metadata: RequestMetadata = {},
  ) {
    const email = dto.email.trim().toLowerCase();

    const user = await this.prisma.user.findUnique({
      where: { email },
    });

    if (!user || user.status !== 'ACTIVE') {
      throw new UnauthorizedException('Invalid email or password');
    }

    const passwordValid = await argon2.verify(
      user.passwordHash,
      dto.password,
    );

    if (!passwordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    return this.createSession(
      {
        id: user.id,
        email: user.email,
      },
      metadata,
    );
  }

  async refresh(
    rawToken: string,
    metadata: RequestMetadata = {},
  ) {
    const tokenHash = this.hashToken(rawToken);

    const result = await this.prisma.$transaction(async (tx) => {
      const storedToken = await tx.refreshToken.findUnique({
        where: { tokenHash },
        include: { user: true },
      });

      if (!storedToken) {
        return { status: 'INVALID' as const };
      }

      if (storedToken.revokedAt) {
        return {
          status: 'REUSED' as const,
          familyId: storedToken.familyId,
        };
      }

      if (storedToken.expiresAt <= new Date()) {
        return { status: 'EXPIRED' as const };
      }

      if (storedToken.user.status !== 'ACTIVE') {
        return { status: 'INVALID' as const };
      }

      const updated = await tx.refreshToken.updateMany({
        where: {
          id: storedToken.id,
          revokedAt: null,
        },
        data: {
          revokedAt: new Date(),
        },
      });

      if (updated.count !== 1) {
        return {
          status: 'REUSED' as const,
          familyId: storedToken.familyId,
        };
      }

      const newRefreshToken = this.generateRefreshToken();

      await tx.refreshToken.create({
        data: {
          userId: storedToken.userId,
          familyId: storedToken.familyId,
          tokenHash: this.hashToken(newRefreshToken),
          expiresAt: new Date(
            Date.now() + this.refreshTokenLifetimeMs,
          ),
          userAgent: metadata.userAgent,
          ipAddress: metadata.ipAddress,
        },
      });

      return {
        status: 'SUCCESS' as const,
        refreshToken: newRefreshToken,
        user: {
          id: storedToken.user.id,
          email: storedToken.user.email,
          displayName: storedToken.user.displayName,
        },
      };
    });

    if (result.status === 'REUSED') {
      await this.prisma.refreshToken.updateMany({
        where: {
          familyId: result.familyId,
          revokedAt: null,
        },
        data: {
          revokedAt: new Date(),
        },
      });

      throw new UnauthorizedException(
        'Refresh token reuse detected. Please log in again.',
      );
    }

    if (result.status !== 'SUCCESS') {
      throw new UnauthorizedException(
        'Invalid or expired refresh token',
      );
    }

    return {
      accessToken: await this.createAccessToken(result.user),
      refreshToken: result.refreshToken,
      tokenType: 'Bearer',
      expiresIn: 900,
      user: result.user,
    };
  }

  async logout(rawToken: string) {
    const tokenHash = this.hashToken(rawToken);

    await this.prisma.refreshToken.updateMany({
      where: {
        tokenHash,
        revokedAt: null,
      },
      data: {
        revokedAt: new Date(),
      },
    });

    return { message: 'Logged out successfully' };
  }

  async getProfile(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        displayName: true,
        status: true,
        createdAt: true,
      },
    });

    if (!user) {
      throw new UnauthorizedException('User not found');
    }

    return user;
  }
}
