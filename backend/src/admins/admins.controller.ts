import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { AdminsService } from './admins.service';
import { AdminLoginDto } from './dto/admin-login.dto';
import { AdminJwtGuard } from './guards/admin-jwt.guard';
import { CurrentAdmin, AuthenticatedAdmin } from './decorators/current-admin.decorator';

@Controller('admin/auth')
export class AdminsController {
  constructor(private readonly admins: AdminsService) {}

  @Post('login')
  login(@Body() dto: AdminLoginDto) {
    return this.admins.login(dto);
  }

  @Get('me')
  @UseGuards(AdminJwtGuard)
  me(@CurrentAdmin() admin: AuthenticatedAdmin) {
    return this.admins.getProfile(admin.id);
  }
}
