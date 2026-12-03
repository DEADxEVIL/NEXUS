
import {
  IsOptional,
  IsString,
  IsUUID,
  MaxLength,
  MinLength,
  Matches,
} from 'class-validator';

export class RegisterDeviceDto {
  @IsUUID()
  installationId!: string;

  @IsString()
  @MinLength(20)
  @MaxLength(100)
  @Matches(/^[A-Za-z0-9-]+$/)
  activationKey!: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  deviceName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  manufacturer?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  model?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  androidVersion?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  appVersion?: string;
}
