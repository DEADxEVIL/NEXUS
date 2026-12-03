
import {
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class RedeemActivationKeyDto {
  @IsString()
  @MinLength(20)
  @MaxLength(100)
  @Matches(/^[A-Za-z0-9-]+$/, {
    message: 'Invalid activation key format',
  })
  activationKey!: string;
}
