import { ConflictException, Injectable, UnauthorizedException } from "@nestjs/common";
import { OAuthProvider, UserRole } from "@prisma/client";
import { JwtService } from "@nestjs/jwt";
import { compare, hash } from "bcryptjs";
import { OAuth2Client } from "google-auth-library";
import { randomBytes } from "node:crypto";
import { PrismaService } from "../../common/prisma.service";
import { RegisterDto } from "./dto/register.dto";

@Injectable()
export class AuthService {
  private readonly googleClient = new OAuth2Client();

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService
  ) {}

  async register(input: RegisterDto) {
    const existing = await this.prisma.user.findUnique({ where: { email: input.email } });
    if (existing) {
      throw new ConflictException("Email already registered");
    }

    const passwordHash = await hash(input.password, 10);
    const user = await this.prisma.user.create({
      data: {
        name: input.name,
        email: input.email,
        passwordHash,
        role: input.role
      }
    });

    if (input.role === "STREAMER") {
      await this.prisma.streamerProfile.create({
        data: {
          userId: user.id,
          displayName: input.displayName ?? input.name,
          platform: input.platform ?? "Twitch",
          agentBindingToken: this.randomToken()
        }
      });
    }

    return this.issueTokens(user.id, user.role, user.email, user.name);
  }

  async login(email: string, password: string) {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (!user) {
      throw new UnauthorizedException("Invalid credentials");
    }

    const valid = await compare(password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException("Invalid credentials");
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() }
    });

    return this.issueTokens(user.id, user.role, user.email, user.name);
  }

  async me(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { streamerProfiles: true }
    });
    return user;
  }

  async oauthLogin(input: {
    provider: "GOOGLE" | "TWITCH" | "KICK";
    idToken?: string;
    code?: string;
    redirectUri?: string;
  }) {
    if (input.provider === "GOOGLE") {
      return this.oauthWithGoogle(input.idToken);
    }

    if (input.provider === "TWITCH") {
      return this.oauthWithTwitch(input.code, input.redirectUri);
    }

    return this.oauthWithKick(input.code, input.redirectUri);
  }

  private async oauthWithGoogle(idToken?: string) {
    if (!idToken) {
      throw new UnauthorizedException("Missing Google idToken");
    }

    const googleClientId = process.env.GOOGLE_CLIENT_ID;
    if (!googleClientId) {
      throw new UnauthorizedException("GOOGLE_CLIENT_ID not configured");
    }

    const ticket = await this.googleClient.verifyIdToken({
      idToken,
      audience: googleClientId
    });

    const payload = ticket.getPayload();
    if (!payload?.sub || !payload.email) {
      throw new UnauthorizedException("Invalid Google token");
    }

    return this.findOrCreateOAuthUser({
      provider: OAuthProvider.GOOGLE,
      providerAccountId: payload.sub,
      email: payload.email,
      name: payload.name ?? payload.email.split("@")[0]
    });
  }

  private async oauthWithTwitch(code?: string, redirectUri?: string) {
    if (!code || !redirectUri) {
      throw new UnauthorizedException("Missing Twitch code or redirectUri");
    }

    const clientId = process.env.TWITCH_CLIENT_ID;
    const clientSecret = process.env.TWITCH_CLIENT_SECRET;
    if (!clientId || !clientSecret) {
      throw new UnauthorizedException("Twitch OAuth not configured");
    }

    const tokenResponse = await fetch("https://id.twitch.tv/oauth2/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        grant_type: "authorization_code",
        redirect_uri: redirectUri
      })
    });

    if (!tokenResponse.ok) {
      throw new UnauthorizedException("Invalid Twitch OAuth code");
    }

    const tokenPayload = (await tokenResponse.json()) as { access_token?: string };
    if (!tokenPayload.access_token) {
      throw new UnauthorizedException("Missing Twitch access token");
    }

    const meResponse = await fetch("https://api.twitch.tv/helix/users", {
      headers: {
        Authorization: `Bearer ${tokenPayload.access_token}`,
        "Client-Id": clientId
      }
    });

    if (!meResponse.ok) {
      throw new UnauthorizedException("Cannot fetch Twitch profile");
    }

    const me = (await meResponse.json()) as {
      data?: Array<{ id: string; login: string; display_name: string; email?: string }>;
    };
    const profile = me.data?.[0];
    if (!profile) {
      throw new UnauthorizedException("Invalid Twitch profile");
    }

    const email = profile.email ?? `${profile.login}@twitch.local`;
    return this.findOrCreateOAuthUser({
      provider: OAuthProvider.TWITCH,
      providerAccountId: profile.id,
      email,
      name: profile.display_name || profile.login
    });
  }

  private async oauthWithKick(code?: string, redirectUri?: string) {
    if (!code || !redirectUri) {
      throw new UnauthorizedException("Missing Kick code or redirectUri");
    }

    const clientId = process.env.KICK_CLIENT_ID;
    const clientSecret = process.env.KICK_CLIENT_SECRET;
    const tokenUrl = process.env.KICK_TOKEN_URL ?? "https://id.kick.com/oauth/token";
    const userinfoUrl = process.env.KICK_USERINFO_URL ?? "https://api.kick.com/public/v1/users";

    if (!clientId || !clientSecret) {
      throw new UnauthorizedException("Kick OAuth not configured");
    }

    const tokenResponse = await fetch(tokenUrl, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        grant_type: "authorization_code",
        redirect_uri: redirectUri
      })
    });

    if (!tokenResponse.ok) {
      throw new UnauthorizedException("Invalid Kick OAuth code");
    }

    const tokenPayload = (await tokenResponse.json()) as { access_token?: string };
    if (!tokenPayload.access_token) {
      throw new UnauthorizedException("Missing Kick access token");
    }

    const profileResponse = await fetch(userinfoUrl, {
      headers: {
        Authorization: `Bearer ${tokenPayload.access_token}`,
        "Client-Id": clientId
      }
    });

    if (!profileResponse.ok) {
      throw new UnauthorizedException("Cannot fetch Kick profile");
    }

    const body = (await profileResponse.json()) as {
      data?: Array<{ id: string | number; username?: string; name?: string; email?: string }>;
    };

    const profile = body.data?.[0];
    if (!profile) {
      throw new UnauthorizedException("Invalid Kick profile");
    }

    const username = profile.username ?? `kick_${String(profile.id)}`;
    const email = profile.email ?? `${username}@kick.local`;

    return this.findOrCreateOAuthUser({
      provider: OAuthProvider.KICK,
      providerAccountId: String(profile.id),
      email,
      name: profile.name ?? username
    });
  }

  async refresh(refreshToken: string) {
    const parsed = this.parseRefreshToken(refreshToken);
    if (!parsed) {
      throw new UnauthorizedException("Invalid refresh token");
    }

    const matched = await this.prisma.refreshToken.findFirst({
      where: {
        id: parsed.tokenId,
        revokedAt: null,
        expiresAt: { gt: new Date() }
      },
      include: { user: true }
    });

    if (!matched) {
      throw new UnauthorizedException("Invalid refresh token");
    }

    const valid = await compare(parsed.secret, matched.tokenHash);
    if (!valid) {
      throw new UnauthorizedException("Invalid refresh token");
    }

    const rotated = await this.issueTokens(matched.user.id, matched.user.role, matched.user.email, matched.user.name);
    await this.prisma.refreshToken.update({
      where: { id: matched.id },
      data: { revokedAt: new Date() }
    });

    return rotated;
  }

  async logout(refreshToken: string) {
    const parsed = this.parseRefreshToken(refreshToken);
    if (!parsed) {
      return { ok: true };
    }

    const matched = await this.prisma.refreshToken.findFirst({
      where: {
        id: parsed.tokenId,
        revokedAt: null,
        expiresAt: { gt: new Date() }
      }
    });

    if (!matched) {
      return { ok: true };
    }

    const valid = await compare(parsed.secret, matched.tokenHash);
    if (!valid) {
      return { ok: true };
    }

    await this.prisma.refreshToken.update({
      where: { id: matched.id },
      data: { revokedAt: new Date() }
    });
    return { ok: true };
  }

  private async findOrCreateOAuthUser(input: {
    provider: OAuthProvider;
    providerAccountId: string;
    email: string;
    name: string;
  }) {
    const account = await this.prisma.oauthAccount.findUnique({
      where: {
        provider_providerAccountId: {
          provider: input.provider,
          providerAccountId: input.providerAccountId
        }
      },
      include: {
        user: true
      }
    });

    if (account?.user) {
      return this.issueTokens(account.user.id, account.user.role, account.user.email, account.user.name);
    }

    let user = await this.prisma.user.findUnique({ where: { email: input.email } });
    if (!user) {
      user = await this.prisma.user.create({
        data: {
          email: input.email,
          name: input.name,
          role: UserRole.OPERATOR,
          passwordHash: this.randomToken()
        }
      });
    }

    await this.prisma.oauthAccount.upsert({
      where: {
        provider_providerAccountId: {
          provider: input.provider,
          providerAccountId: input.providerAccountId
        }
      },
      update: {
        userId: user.id
      },
      create: {
        userId: user.id,
        provider: input.provider,
        providerAccountId: input.providerAccountId
      }
    });

    return this.issueTokens(user.id, user.role, user.email, user.name);
  }

  private async issueTokens(userId: string, role: "STREAMER" | "OPERATOR" | "ADMIN", email: string, name: string) {
    const token = this.jwtService.sign({ sub: userId, role, email, name });
    const refreshSecret = randomBytes(48).toString("hex");
    const tokenHash = await hash(refreshSecret, 10);
    const refreshTokenRecord = await this.prisma.refreshToken.create({
      data: {
        userId,
        tokenHash,
        expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 24 * 30)
      }
    });
    const refreshToken = `${refreshTokenRecord.id}.${refreshSecret}`;

    return {
      accessToken: token,
      refreshToken,
      user: {
        id: userId,
        email,
        name,
        role
      }
    };
  }

  private randomToken() {
    return randomBytes(24).toString("hex");
  }

  private parseRefreshToken(raw: string): { tokenId: string; secret: string } | null {
    const [tokenId, secret] = raw.split(".");
    if (!tokenId || !secret) {
      return null;
    }

    return { tokenId, secret };
  }
}
