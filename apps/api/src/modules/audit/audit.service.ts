import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../common/prisma.service";

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async log(actorUserId: string, eventType: string, metadata: Record<string, unknown>, targetStreamerId?: string) {
    return this.prisma.auditEvent.create({
      data: {
        actorUserId,
        eventType,
        metadata,
        targetStreamerId
      }
    });
  }
}
