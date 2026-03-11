import { Body, Controller, Get, Post, UnauthorizedException, UseGuards } from "@nestjs/common";
import type { AuthContext } from "../../common/auth.types";
import { CurrentAuth } from "../../common/current-auth.decorator";
import { JwtOrAgentGuard } from "../../common/jwt-or-agent.guard";
import { LoginDto } from "./dto/login.dto";
import { OAuthLoginDto } from "./dto/oauth-login.dto";
import { RefreshTokenDto } from "./dto/refresh-token.dto";
import { RegisterDto } from "./dto/register.dto";
import { AuthService } from "./auth.service";

@Controller("auth")
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post("register")
  register(@Body() body: RegisterDto) {
    return this.authService.register(body);
  }

  @Post("login")
  login(@Body() body: LoginDto) {
    return this.authService.login(body.email, body.password);
  }

  @Post("oauth")
  oauth(@Body() body: OAuthLoginDto) {
    return this.authService.oauthLogin(body);
  }

  @Post("refresh")
  refresh(@Body() body: RefreshTokenDto) {
    return this.authService.refresh(body.refreshToken);
  }

  @Post("logout")
  logout(@Body() body: RefreshTokenDto) {
    return this.authService.logout(body.refreshToken);
  }

  @UseGuards(JwtOrAgentGuard)
  @Get("me")
  me(@CurrentAuth() auth: AuthContext) {
    if (!auth || auth.kind !== "user") {
      throw new UnauthorizedException("User auth required");
    }

    return this.authService.me(auth.userId);
  }
}
