import { IsEnum, IsOptional, IsString } from "class-validator";

const OAuthProviderEnum = {
  GOOGLE: "GOOGLE",
  TWITCH: "TWITCH",
  KICK: "KICK"
} as const;

export class OAuthLoginDto {
  @IsEnum(OAuthProviderEnum)
  provider!: "GOOGLE" | "TWITCH" | "KICK";

  @IsOptional()
  @IsString()
  idToken?: string;

  @IsOptional()
  @IsString()
  code?: string;

  @IsOptional()
  @IsString()
  redirectUri?: string;
}
