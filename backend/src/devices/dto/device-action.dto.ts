import { IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';

export class DeviceActionDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(8760)
  durationHours?: number;
}
