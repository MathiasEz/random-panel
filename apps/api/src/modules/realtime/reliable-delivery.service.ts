import { Injectable, Logger } from "@nestjs/common";
import { RedisService } from "../redis/redis.service";

type PendingEnvelope = {
  commandId: string;
  streamerId: string;
  commandType: string;
  payload: Record<string, unknown>;
  sessionId: string;
  operatorUserId: string;
  createdAt: string;
  attempts: number;
};

@Injectable()
export class ReliableDeliveryService {
  private readonly logger = new Logger(ReliableDeliveryService.name);
  private readonly maxAttempts = 3;
  private readonly ackTimeoutMs = 2500;
  private readonly timers = new Map<string, NodeJS.Timeout>();

  constructor(private readonly redisService: RedisService) {}

  async trackAndDispatch(
    envelope: Omit<PendingEnvelope, "attempts">,
    send: (message: PendingEnvelope) => Promise<void> | void,
    markFailed: (commandId: string, reason: string) => Promise<void>
  ) {
    const pending: PendingEnvelope = { ...envelope, attempts: 1 };
    await this.storePending(pending);
    await send(pending);
    this.scheduleRetry(pending, send, markFailed);
  }

  async ack(commandId: string) {
    const timer = this.timers.get(commandId);
    if (timer) {
      clearTimeout(timer);
      this.timers.delete(commandId);
    }

    await this.redisService.del(`cmd:pending:${commandId}`);
  }

  private scheduleRetry(
    pending: PendingEnvelope,
    send: (message: PendingEnvelope) => Promise<void> | void,
    markFailed: (commandId: string, reason: string) => Promise<void>
  ) {
    const timer = setTimeout(async () => {
      const current = await this.getPending(pending.commandId);
      if (!current) {
        return;
      }

      if (current.attempts >= this.maxAttempts) {
        await this.redisService.del(`cmd:pending:${current.commandId}`);
        this.timers.delete(current.commandId);
        await markFailed(current.commandId, "Agent ACK timeout");
        this.logger.warn(`Command ${current.commandId} failed by timeout`);
        return;
      }

      const retried = { ...current, attempts: current.attempts + 1 };
      await this.storePending(retried);
      await send(retried);
      this.scheduleRetry(retried, send, markFailed);
    }, this.ackTimeoutMs);

    this.timers.set(pending.commandId, timer);
  }

  private async storePending(pending: PendingEnvelope) {
    await this.redisService.set(`cmd:pending:${pending.commandId}`, JSON.stringify(pending), 20);
  }

  private async getPending(commandId: string): Promise<PendingEnvelope | null> {
    const raw = await this.redisService.get(`cmd:pending:${commandId}`);
    if (!raw) {
      return null;
    }

    return JSON.parse(raw) as PendingEnvelope;
  }
}
