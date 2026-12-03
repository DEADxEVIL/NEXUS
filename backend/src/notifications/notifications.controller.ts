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

import { CreateNotificationDto } from './dto/create-notification.dto';
import { NotificationsService } from './notifications.service';

@Controller('admin/notifications')
@UseGuards(AdminJwtGuard, AdminRolesGuard)
export class NotificationsController {
  constructor(
    private readonly notificationsService: NotificationsService,
  ) {}

  @Get()
  @AdminRoles(
    AdminRole.SUPER_ADMIN,
    AdminRole.CONTENT_ADMIN,
    AdminRole.ANALYST,
  )
  list(
    @Query('take') take?: string,
    @Query('skip') skip?: string,
  ) {
    return this.notificationsService.list(take, skip);
  }

  @Post('user/:userId')
  @AdminRoles(
    AdminRole.SUPER_ADMIN,
    AdminRole.CONTENT_ADMIN,
  )
  sendToUser(
    @Param('userId', ParseUUIDPipe) userId: string,
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Body() dto: CreateNotificationDto,
  ) {
    return this.notificationsService.sendToUser(
      userId,
      admin.id,
      dto,
    );
  }

  @Post('broadcast')
  @AdminRoles(
    AdminRole.SUPER_ADMIN,
    AdminRole.CONTENT_ADMIN,
  )
  broadcast(
    @CurrentAdmin() admin: AuthenticatedAdmin,
    @Body() dto: CreateNotificationDto,
  ) {
    return this.notificationsService.broadcast(admin.id, dto);
  }
}