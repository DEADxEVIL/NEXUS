import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';

import { AdminRole } from '@prisma/client';
import { AdminJwtGuard } from '../admins/guards/admin-jwt.guard';
import { AdminRolesGuard } from '../admins/guards/admin-roles.guard';
import { AdminRoles } from '../admins/decorators/admin-roles.decorator';
import {
  CurrentAdmin,
  AuthenticatedAdmin,
} from '../admins/decorators/current-admin.decorator';

import { ActivationKeysService } from './activation-keys.service';
import { CreateActivationKeyDto } from './dto/create-activation-key.dto';
import { BulkActivationKeyDto } from './dto/bulk-activation-key.dto';

@Controller('admin/activation-keys')
@UseGuards(AdminJwtGuard, AdminRolesGuard)
export class ActivationKeysController {
  constructor(
    private readonly activationKeys: ActivationKeysService,
  ) {}

  @Post()
  @AdminRoles(AdminRole.SUPER_ADMIN, AdminRole.DEVICE_ADMIN)
  generate(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Body() dto: CreateActivationKeyDto,
  ) {
    return this.activationKeys.generateKey(admin.id, dto.expiresInDays);
  }

  @Post('bulk')
  @AdminRoles(AdminRole.SUPER_ADMIN, AdminRole.DEVICE_ADMIN)
  generateBulk(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Body() dto: BulkActivationKeyDto,
  ) {
    return this.activationKeys.generateBulk(
      admin.id,
      dto.count,
      dto.expiresInDays,
    );
  }

  @Get()
  @AdminRoles(
    AdminRole.SUPER_ADMIN,
    AdminRole.DEVICE_ADMIN,
    AdminRole.ANALYST,
  )
  list(
    @Query('take') take?: string,
    @Query('skip') skip?: string,
  ) {
    const parsedTake = take ? Number(take) : 50;
    const parsedSkip = skip ? Number(skip) : 0;

    return this.activationKeys.listKeys(
      Number.isFinite(parsedTake) ? parsedTake : 50,
      Number.isFinite(parsedSkip) ? parsedSkip : 0,
    );
  }

  @Get(':id')
  @AdminRoles(
    AdminRole.SUPER_ADMIN,
    AdminRole.DEVICE_ADMIN,
    AdminRole.ANALYST,
  )
  getOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.activationKeys.getKey(id);
  }

  @Post(':id/revoke')
  @AdminRoles(AdminRole.SUPER_ADMIN, AdminRole.DEVICE_ADMIN)
  revoke(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.activationKeys.revokeKey(admin.id, id);
  }
}
