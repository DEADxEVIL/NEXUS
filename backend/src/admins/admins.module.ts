import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { DatabaseModule } from '../database/database.module';
import { AdminsController } from './admins.controller';
import { AdminsService } from './admins.service';
import { AdminJwtStrategy } from './strategies/admin-jwt.strategy';
import { AdminJwtGuard } from './guards/admin-jwt.guard';
import { AdminRolesGuard } from './guards/admin-roles.guard';

@Module({
  imports: [
    ConfigModule,
    DatabaseModule,
    JwtModule.register({}),
  ],
  controllers: [AdminsController],
  providers: [
    AdminsService,
    AdminJwtStrategy,
    AdminJwtGuard,
    AdminRolesGuard,
  ],
  exports: [AdminsService, AdminJwtGuard, AdminRolesGuard],
})
export class AdminsModule {}
