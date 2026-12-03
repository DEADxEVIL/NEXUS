
import {
  IsInt,
  IsOptional,
  Max,
  Min,
} from 'class-validator';

export class GenerateActivationKeyDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(3650)
  expiresInDays?: number;
}
