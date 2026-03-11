import { CanActivate, ExecutionContext, Injectable, UnauthorizedException } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import type { Socket } from "socket.io";
import { PrismaService } from "./prisma.service";
import type { AuthContext } from "./auth.types";

type JwtPayload = {
  sub: string;
  role: "STREAMER" | "OPERATOR" | "ADMIN";
};

@Injectable()
export class JwtOrAgentGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly prisma: PrismaService
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (context.getType() === "http") {
      const request = context.switchToHttp().getRequest();
      const authHeader = request.headers.authorization;
      const token = this.extractBearer(authHeader);
      if (token) {
        const payload = await this.verifyJwt(token);
        request.auth = { kind: "user", userId: payload.sub, role: payload.role } as AuthContext;
        return true;
      }

      const agentToken = request.headers["x-agent-token"] as string | undefined;
      const streamerId = request.headers["x-streamer-id"] as string | undefined;
      if (!agentToken || !streamerId) {
        throw new UnauthorizedException("Missing token");
      }

      const profile = await this.prisma.streamerProfile.findUnique({ where: { id: streamerId } });
      if (!profile || profile.agentBindingToken !== agentToken) {
        throw new UnauthorizedException("Invalid agent token");
      }

      request.auth = { kind: "agent", streamerId } as AuthContext;
      return true;
    }

    const client = context.switchToWs().getClient<Socket>();
    const auth = client.handshake.auth as Record<string, string | undefined>;

    const token = auth?.token ?? this.extractBearer(client.handshake.headers.authorization);
    if (token) {
      const payload = await this.verifyJwt(token);
      client.data.auth = { kind: "user", userId: payload.sub, role: payload.role } as AuthContext;
      return true;
    }

    const agentToken = auth?.agentToken;
    const streamerId = auth?.streamerId;
    if (!agentToken || !streamerId) {
      throw new UnauthorizedException("Missing auth credentials");
    }

    const profile = await this.prisma.streamerProfile.findUnique({
      where: { id: streamerId }
    });

    if (!profile || profile.agentBindingToken !== agentToken) {
      throw new UnauthorizedException("Invalid agent token");
    }

    client.data.auth = { kind: "agent", streamerId } as AuthContext;
    return true;
  }

  private extractBearer(value?: string): string | null {
    if (!value) {
      return null;
    }

    if (value.startsWith("Bearer ")) {
      return value.slice(7);
    }

    return null;
  }

  private async verifyJwt(token: string): Promise<JwtPayload> {
    try {
      return await this.jwtService.verifyAsync<JwtPayload>(token);
    } catch {
      throw new UnauthorizedException("Invalid token");
    }
  }
}
