import { IsEmail, IsEnum, IsOptional, IsString, MinLength } from "class-validator";
import { UserRole } from "@prisma/client";

export class RegisterDto {
  @IsString()
  @MinLength(2)
  name!: string;

  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(8)
  password!: string;

  @IsEnum(UserRole)
  role!: "STREAMER" | "OPERATOR" | "ADMIN";

  @IsOptional()
  @IsString()
  displayName?: string;

  @IsOptional()
  @IsString()
  platform?: string;
}
