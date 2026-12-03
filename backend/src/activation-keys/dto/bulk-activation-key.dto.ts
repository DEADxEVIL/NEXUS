import { IsInt, IsOptional, Max, Min } from 'class-validator';

export class BulkActivationKeyDto {
  @IsInt()
  @Min(1)
  @Max(100)
  count!: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(3650)
  expiresInDays?: number;
}
