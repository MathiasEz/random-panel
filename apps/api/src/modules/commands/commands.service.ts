import { Injectable } from "@nestjs/common";
import { PrismaService } from "../../common/prisma.service";

@Injectable()
export class CommandsService {
  constructor(private readonly prisma: PrismaService) {}

  async logQueued(sessionId: string, commandType: string, payload: unknown) {
    return this.prisma.commandLog.create({
      data: {
        sessionId,
        commandType,
        payload: payload as object,
        executionStatus: "QUEUED"
      }
    });
  }

  async markSent(commandId: string) {
    return this.prisma.commandLog.update({
      where: { id: commandId },
      data: {
        executionStatus: "SENT"
      }
    });
  }

  async markFailed(commandId: string, message: string) {
    return this.prisma.commandLog.update({
      where: { id: commandId },
      data: {
        executionStatus: "FAILED",
        responseMessage: message,
        executedAt: new Date()
      }
    });
  }

  async markResult(commandId: string, ok: boolean, responseMessage?: string) {
    return this.prisma.commandLog.update({
      where: { id: commandId },
      data: {
        executionStatus: ok ? "SUCCESS" : "FAILED",
        responseMessage,
        executedAt: new Date()
      }
    });
  }
}
