import {
  Body,
  Controller,
  Get,
  Param,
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
  AuthenticatedAdmin,
  CurrentAdmin,
} from '../admins/decorators/current-admin.decorator';

import { DevicesService } from './devices.service';
import { DeviceActionDto } from './dto/device-action.dto';

@Controller('admin/devices')
@UseGuards(AdminJwtGuard, AdminRolesGuard)
export class AdminDevicesController {
  constructor(private readonly devicesService: DevicesService) {}

  @Get()
  @AdminRoles(
    AdminRole.SUPER_ADMIN,
    AdminRole.DEVICE_ADMIN,
    AdminRole.ANALYST,
  )
  list(
    @Query('status') status?: string,
    @Query('take') take?: string,
    @Query('skip') skip?: string,
  ) {
    return this.devicesService.adminList(status, take, skip);
  }

  @Get(':id')
  @AdminRoles(
    AdminRole.SUPER_ADMIN,
    AdminRole.DEVICE_ADMIN,
    AdminRole.ANALYST,
  )
  get(@Param('id', ParseUUIDPipe) id: string) {
    return this.devicesService.adminGet(id);
  }

  @Post(':id/approve')
  @AdminRoles(AdminRole.SUPER_ADMIN, AdminRole.DEVICE_ADMIN)
  approve(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentAdmin() admin: AuthenticatedAdmin,
  ) {
    return this.devicesService.approve(id, admin.id);
  }

  @Post(':id/block')
  @AdminRoles(AdminRole.SUPER_ADMIN, AdminRole.DEVICE_ADMIN)
  block(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Body() dto: DeviceActionDto,
  ) {
    return this.devicesService.block(id, admin.id, dto.reason);
  }

  @Post(':id/unblock')
  @AdminRoles(AdminRole.SUPER_ADMIN, AdminRole.DEVICE_ADMIN)
  unblock(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentAdmin() admin: AuthenticatedAdmin,
  ) {
    return this.devicesService.unblock(id, admin.id);
  }

  @Post(':id/temporary-ban')
  @AdminRoles(AdminRole.SUPER_ADMIN, AdminRole.DEVICE_ADMIN)
  temporaryBan(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Body() dto: DeviceActionDto,
  ) {
    return this.devicesService.temporaryBan(id, admin.id, dto);
  }

  @Post(':id/permanent-ban')
  @AdminRoles(AdminRole.SUPER_ADMIN, AdminRole.DEVICE_ADMIN)
  permanentBan(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Body() dto: DeviceActionDto,
  ) {
    return this.devicesService.permanentBan(id, admin.id, dto.reason);
  }

  @Post(':id/revoke')
  @AdminRoles(AdminRole.SUPER_ADMIN, AdminRole.DEVICE_ADMIN)
  revoke(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Body() dto: DeviceActionDto,
  ) {
    return this.devicesService.revoke(id, admin.id, dto.reason);
  }

  @Post(':id/reauthorize')
  @AdminRoles(AdminRole.SUPER_ADMIN, AdminRole.DEVICE_ADMIN)
  reauthorize(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentAdmin() admin: AuthenticatedAdmin,
  ) {
    return this.devicesService.reauthorize(id, admin.id);
  }
}
