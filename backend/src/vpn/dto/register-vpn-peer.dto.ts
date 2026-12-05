import { IsString, Length, Matches } from 'class-validator';

export class RegisterVpnPeerDto {
  @IsString()
  @Length(44, 44)
  @Matches(/^[A-Za-z0-9+/]{43}=$/, {
    message: 'A valid WireGuard public key is required',
  })
  publicKey!: string;
}