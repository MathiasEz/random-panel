import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { randomBytes } from "node:crypto";
import type { AuthContext } from "../../common/auth.types";
import { PrismaService } from "../../common/prisma.service";

@Injectable()
export class StreamersService {
  constructor(private readonly prisma: PrismaService) {}

  async findByUserId(userId: string) {
    const profile = await this.prisma.streamerProfile.findFirst({
      where: { userId }
    });

    if (!profile) {
      throw new NotFoundException("Streamer profile not found");
    }

    return profile;
  }

  async rotateAgentToken(userId: string) {
    const profile = await this.findByUserId(userId);
    return this.prisma.streamerProfile.update({
      where: { id: profile.id },
      data: { agentBindingToken: this.randomToken() },
      select: { id: true, agentBindingToken: true }
    });
  }

  async getPublicProfile(streamerId: string) {
    const profile = await this.prisma.streamerProfile.findUnique({
      where: { id: streamerId },
      select: {
        id: true,
        displayName: true,
        platform: true,
        agentStatus: true
      }
    });

    if (!profile) {
      throw new NotFoundException("Streamer not found");
    }

    return profile;
  }

  async updateAgentStatus(streamerId: string, status: "ONLINE" | "OFFLINE" | "BUSY", auth: AuthContext) {
    const profile = await this.prisma.streamerProfile.findUnique({ where: { id: streamerId } });
    if (!profile) {
      throw new NotFoundException("Streamer not found");
    }

    if (auth.kind === "agent" && auth.streamerId !== streamerId) {
      throw new ForbiddenException("Agent not allowed on this streamer");
    }

    if (auth.kind === "user" && auth.userId !== profile.userId && auth.role !== "ADMIN") {
      throw new ForbiddenException("Not allowed");
    }

    return this.prisma.streamerProfile.update({
      where: { id: streamerId },
      data: { agentStatus: status }
    });
  }

  private randomToken() {
    return randomBytes(24).toString("hex");
  }
}
