import {
  Body,
  Controller,
  Get,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';

import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { RefreshTokenDto } from './dto/refresh-token.dto';
import { AccessTokenGuard } from './guards/access-token.guard';
import { CurrentUser, AuthenticatedUser } from './decorators/current-user.decorator';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  private getMetadata(request: any) {
    return {
      userAgent: request.headers?.['user-agent'],
      ipAddress: request.ip,
    };
  }

  @Post('register')
  register(
    @Body() dto: RegisterDto,
    @Req() request: any,
  ) {
    return this.authService.register(
      dto,
      this.getMetadata(request),
    );
  }

  @Post('login')
  login(
    @Body() dto: LoginDto,
    @Req() request: any,
  ) {
    return this.authService.login(
      dto,
      this.getMetadata(request),
    );
  }

  @Post('refresh')
  refresh(
    @Body() dto: RefreshTokenDto,
    @Req() request: any,
  ) {
    return this.authService.refresh(
      dto.refreshToken,
      this.getMetadata(request),
    );
  }

  @Post('logout')
  logout(@Body() dto: RefreshTokenDto) {
    return this.authService.logout(dto.refreshToken);
  }

  @Get('me')
  @UseGuards(AccessTokenGuard)
  getProfile(@CurrentUser() user: AuthenticatedUser) {
    return this.authService.getProfile(user.id);
  }
}
