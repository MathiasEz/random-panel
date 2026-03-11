import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { randomUUID } from "node:crypto";
import { PrismaService } from "../../common/prisma.service";

@Injectable()
export class SessionsService {
  constructor(private readonly prisma: PrismaService) {}

  async createOrGetActive(streamerId: string, operatorUserId: string) {
    const existing = await this.prisma.remoteSession.findFirst({
      where: { streamerId, operatorUserId, status: "ACTIVE" }
    });

    if (existing) {
      return existing;
    }

    return this.prisma.remoteSession.create({
      data: {
        streamerId,
        operatorUserId,
        sessionToken: randomUUID(),
        status: "REQUESTED"
      }
    });
  }

  async requestSession(streamerId: string, operatorUserId: string) {
    const latest = await this.prisma.remoteSession.findFirst({
      where: {
        streamerId,
        operatorUserId,
        status: { in: ["REQUESTED", "APPROVED", "ACTIVE"] }
      },
      orderBy: { createdAt: "desc" }
    });

    if (latest) {
      return latest;
    }

    return this.prisma.remoteSession.create({
      data: {
        streamerId,
        operatorUserId,
        status: "REQUESTED",
        sessionToken: randomUUID()
      }
    });
  }

  async approveSession(sessionId: string, actorUserId: string) {
    const session = await this.prisma.remoteSession.findUnique({
      where: { id: sessionId },
      include: { streamer: true }
    });

    if (!session) {
      throw new NotFoundException("Session not found");
    }

    if (session.streamer.userId !== actorUserId) {
      throw new ForbiddenException("Not allowed");
    }

    return this.prisma.remoteSession.update({
      where: { id: sessionId },
      data: {
        status: "ACTIVE",
        startedAt: new Date()
      }
    });
  }

  async denySession(sessionId: string, actorUserId: string) {
    const session = await this.prisma.remoteSession.findUnique({
      where: { id: sessionId },
      include: { streamer: true }
    });

    if (!session) {
      throw new NotFoundException("Session not found");
    }

    if (session.streamer.userId !== actorUserId) {
      throw new ForbiddenException("Not allowed");
    }

    return this.prisma.remoteSession.update({
      where: { id: sessionId },
      data: {
        status: "DENIED",
        endedAt: new Date()
      }
    });
  }

  async listPending(streamerId: string, actorUserId: string) {
    const streamer = await this.prisma.streamerProfile.findUnique({ where: { id: streamerId } });
    if (!streamer) {
      throw new NotFoundException("Streamer not found");
    }

    if (streamer.userId !== actorUserId) {
      throw new ForbiddenException("Not allowed");
    }

    return this.prisma.remoteSession.findMany({
      where: {
        streamerId,
        status: "REQUESTED"
      },
      include: {
        operator: {
          select: { id: true, name: true, email: true }
        }
      },
      orderBy: { createdAt: "desc" }
    });
  }

  async ensureSessionExecutable(streamerId: string, operatorUserId: string) {
    const active = await this.prisma.remoteSession.findFirst({
      where: {
        streamerId,
        operatorUserId,
        status: "ACTIVE"
      }
    });

    if (active) {
      return active;
    }

    throw new ForbiddenException("No active approved session");
  }

  async markEmergencyStop(sessionId: string) {
    return this.prisma.remoteSession.update({
      where: { id: sessionId },
      data: { emergencyStopUsed: true, status: "ENDED", endedAt: new Date() }
    });
  }
}
