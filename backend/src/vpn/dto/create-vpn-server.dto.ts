import { IsBoolean, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateVpnServerDto {
  @IsString() @MinLength(2) @MaxLength(80)
  name!: string;

  @IsString() @MinLength(2) @MaxLength(80)
  country!: string;

  @IsOptional() @IsString() @MaxLength(80)
  city?: string;

  @IsString() @MinLength(3) @MaxLength(255)
  endpoint!: string;

  @IsString() @MinLength(20) @MaxLength(100)
  publicKey!: string;

  @IsOptional() @IsBoolean()
  isEnabled?: boolean;
}
