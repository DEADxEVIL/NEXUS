
import {
  Controller,
  Get,
  ServiceUnavailableException
} from '@nestjs/common';

import { PrismaService } from '../database/prisma.service';
import { RedisService } from '../redis/redis.service';

@Controller('health')
export class HealthController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService
  ) {}

  @Get()
  async check() {
    let database = 'connected';
    let redis = 'connected';

    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      database = 'unavailable';
    }

    const redisHealthy = await this.redis.isHealthy();

    if (!redisHealthy) {
      redis = 'unavailable';
    }

    const healthy =
      database === 'connected' &&
      redis === 'connected';

    const response = {
      status: healthy ? 'ok' : 'error',
      service: 'nexus-api',
      database,
      redis,
      timestamp: new Date().toISOString()
    };

    if (!healthy) {
      throw new ServiceUnavailableException(response);
    }

    return response;
  }
}
