import { IsBoolean, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class UpdateVpnServerDto {
  @IsOptional() @IsString() @MinLength(2) @MaxLength(80)
  name?: string;

  @IsOptional() @IsString() @MinLength(2) @MaxLength(80)
  country?: string;

  @IsOptional() @IsString() @MaxLength(80)
  city?: string;

  @IsOptional() @IsString() @MinLength(3) @MaxLength(255)
  endpoint?: string;

  @IsOptional() @IsString() @MinLength(20) @MaxLength(100)
  publicKey?: string;

  @IsOptional() @IsBoolean()
  isEnabled?: boolean;
}
