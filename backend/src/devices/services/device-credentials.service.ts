import { Injectable } from '@nestjs/common';
import { createHash, randomBytes, timingSafeEqual } from 'crypto';
import { PrismaService } from '../../database/prisma.service';

export interface IssuedCredential {
  rawCredential: string;
  hash: string;
  issuedAt: Date;
  expiresAt: Date | null;
}

/**
 * Centralized device credential logic.
 * - Raw credential is 32 random bytes (base64url, ~43 chars).
 * - Only SHA-256 hex hash is persisted.
 * - Constant-time comparison on verify.
 */
@Injectable()
export class DeviceCredentialsService {
  constructor(private readonly prisma: PrismaService) {}

  private hash(raw: string): string {
    return createHash('sha256').update(raw, 'utf8').digest('hex');
  }

  private constantTimeEqualHex(aHex: string, bHex: string): boolean {
    if (aHex.length !== bHex.length) return false;
    try {
      return timingSafeEqual(Buffer.from(aHex, 'hex'), Buffer.from(bHex, 'hex'));
    } catch {
      return false;
    }
  }

  generate(): IssuedCredential {
    const rawCredential = randomBytes(32).toString('base64url');
    const issuedAt = new Date();
    return {
      rawCredential,
      hash: this.hash(rawCredential),
      issuedAt,
      expiresAt: null,
    };
  }

  /**
   * Persist a freshly generated credential on an existing device.
   * Caller is responsible for placing this inside a transaction when required.
   */
  async persist(deviceId: string, issued: IssuedCredential): Promise<void> {
    await this.prisma.device.update({
      where: { id: deviceId },
      data: {
        credentialHash: issued.hash,
        credentialIssuedAt: issued.issuedAt,
        credentialExpiresAt: issued.expiresAt,
      },
    });
  }

  /**
   * Verify a presented raw credential against the stored hash for a device.
   * Returns the device row (id, userId, status) on success, null on any failure.
   */
  async verify(deviceId: string, rawCredential: string) {
    if (!deviceId || !rawCredential) return null;

    const device = await this.prisma.device.findUnique({
      where: { id: deviceId },
      select: {
        id: true,
        userId: true,
        status: true,
        credentialHash: true,
        credentialExpiresAt: true,
      },
    });

    if (!device || !device.credentialHash) return null;

    if (device.credentialExpiresAt && device.credentialExpiresAt <= new Date()) {
      return null;
    }

    const presentedHash = this.hash(rawCredential);
    if (!this.constantTimeEqualHex(presentedHash, device.credentialHash)) {
      return null;
    }

    return {
      id: device.id,
      userId: device.userId,
      status: device.status,
    };
  }

  /**
   * Revoke any stored credential on a device (used on block/ban/revoke).
   */
  async revoke(deviceId: string): Promise<void> {
    await this.prisma.device.update({
      where: { id: deviceId },
      data: {
        credentialHash: null,
        credentialIssuedAt: null,
        credentialExpiresAt: null,
      },
    });
  }
}