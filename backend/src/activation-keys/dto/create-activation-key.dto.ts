import { IsInt, IsOptional, Max, Min } from 'class-validator';

export class CreateActivationKeyDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(3650)
  expiresInDays?: number;
}
