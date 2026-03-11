import { ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../../common/prisma.service";

@Injectable()
export class PermissionsService {
  constructor(private readonly prisma: PrismaService) {}

  async grant(
    streamerId: string,
    actorUserId: string,
    operatorUserId: string,
    permissions: Record<string, boolean>,
    expiresAt?: string
  ) {
    await this.assertStreamerOwnership(streamerId, actorUserId);

    return this.prisma.operatorPermission.upsert({
      where: { streamerId_operatorUserId: { streamerId, operatorUserId } },
      update: {
        permissions,
        status: "ACTIVE",
        grantedBy: actorUserId,
        expiresAt: expiresAt ? new Date(expiresAt) : null
      },
      create: {
        streamerId,
        operatorUserId,
        permissions,
        status: "ACTIVE",
        grantedBy: actorUserId,
        expiresAt: expiresAt ? new Date(expiresAt) : null
      }
    });
  }

  async revoke(streamerId: string, actorUserId: string, operatorUserId: string) {
    await this.assertStreamerOwnership(streamerId, actorUserId);

    return this.prisma.operatorPermission.update({
      where: { streamerId_operatorUserId: { streamerId, operatorUserId } },
      data: { status: "REVOKED" }
    });
  }

  async listByStreamer(streamerId: string, actorUserId: string) {
    await this.assertStreamerOwnership(streamerId, actorUserId);
    return this.prisma.operatorPermission.findMany({
      where: { streamerId },
      include: {
        operator: {
          select: { id: true, name: true, email: true }
        }
      }
    });
  }

  async canExecute(streamerId: string, operatorUserId: string, action: string): Promise<boolean> {
    const permission = await this.prisma.operatorPermission.findUnique({
      where: {
        streamerId_operatorUserId: { streamerId, operatorUserId }
      }
    });

    if (!permission || permission.status !== "ACTIVE") {
      return false;
    }

    if (permission.expiresAt && permission.expiresAt < new Date()) {
      return false;
    }

    const rules = permission.permissions as Record<string, boolean>;
    return Boolean(rules[action] || rules["*"]);
  }

  private async assertStreamerOwnership(streamerId: string, actorUserId: string) {
    const profile = await this.prisma.streamerProfile.findUnique({ where: { id: streamerId } });
    if (!profile) {
      throw new NotFoundException("Streamer not found");
    }

    if (profile.userId !== actorUserId) {
      throw new ForbiddenException("Not owner of streamer profile");
    }
  }
}
