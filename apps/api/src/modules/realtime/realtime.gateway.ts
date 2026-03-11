import { Logger, UnauthorizedException, UseGuards, UsePipes, ValidationPipe } from "@nestjs/common";
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer
} from "@nestjs/websockets";
import { Server, Socket } from "socket.io";
import type { AuthContext } from "../../common/auth.types";
import { JwtOrAgentGuard } from "../../common/jwt-or-agent.guard";
import { AuditService } from "../audit/audit.service";
import { CommandsService } from "../commands/commands.service";
import { MetricsService } from "../observability/metrics.service";
import { PermissionsService } from "../permissions/permissions.service";
import { ReliableDeliveryService } from "./reliable-delivery.service";
import { SessionsService } from "../sessions/sessions.service";

type ExecuteCommandBody = {
  streamerId: string;
  commandType: string;
  payload: Record<string, unknown>;
};

@WebSocketGateway({ namespace: "/realtime", cors: { origin: "*" } })
@UseGuards(JwtOrAgentGuard)
@UsePipes(new ValidationPipe({ transform: true, whitelist: true }))
export class RealtimeGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server!: Server;

  private readonly logger = new Logger(RealtimeGateway.name);

  constructor(
    private readonly permissionsService: PermissionsService,
    private readonly sessionsService: SessionsService,
    private readonly commandsService: CommandsService,
    private readonly auditService: AuditService,
    private readonly metricsService: MetricsService,
    private readonly deliveryService: ReliableDeliveryService
  ) {}

  handleConnection(client: Socket): void {
    this.logger.log(`Socket connected: ${client.id}`);
    this.metricsService.onConnect();
  }

  handleDisconnect(client: Socket): void {
    this.logger.log(`Socket disconnected: ${client.id}`);
    this.metricsService.onDisconnect();
  }

  @SubscribeMessage("session:join")
  async joinSession(
    @MessageBody() body: { streamerId: string },
    @ConnectedSocket() client: Socket
  ) {
    const auth = this.getUserAuth(client);
    const session = await this.sessionsService.requestSession(body.streamerId, auth.userId);
    client.join(`streamer:${body.streamerId}`);
    client.emit("session:status", session);
  }

  @SubscribeMessage("agent:register")
  registerAgent(@ConnectedSocket() client: Socket) {
    const auth = this.getAgentAuth(client);
    client.join(`agent:${auth.streamerId}`);
    client.join(`streamer:${auth.streamerId}`);
    client.emit("agent:registered", { streamerId: auth.streamerId });
  }

  @SubscribeMessage("command:execute")
  async execute(@MessageBody() body: ExecuteCommandBody, @ConnectedSocket() client: Socket) {
    const auth = this.getUserAuth(client);

    const session = await this.sessionsService.ensureSessionExecutable(body.streamerId, auth.userId);
    const allowed = await this.permissionsService.canExecute(body.streamerId, auth.userId, body.commandType);
    if (!allowed) {
      client.emit("command:rejected", { reason: "not_allowed", commandType: body.commandType });
      this.metricsService.countCommand("rejected", body.commandType);
      return;
    }

    const command = await this.commandsService.logQueued(session.id, body.commandType, body.payload);
    this.metricsService.countCommand("queued", body.commandType);

    await this.deliveryService.trackAndDispatch(
      {
        commandId: command.id,
        sessionId: session.id,
        streamerId: body.streamerId,
        operatorUserId: auth.userId,
        commandType: body.commandType,
        payload: body.payload,
        createdAt: new Date().toISOString()
      },
      async (envelope) => {
        await this.commandsService.markSent(envelope.commandId);
        this.server.to(`agent:${body.streamerId}`).emit("agent:command", envelope);
      },
      async (commandId, reason) => {
        await this.commandsService.markFailed(commandId, reason);
        this.metricsService.countCommand("failed", body.commandType);
        this.server.to(`streamer:${body.streamerId}`).emit("command:result", {
          commandId,
          status: "FAILED",
          message: reason
        });
      }
    );

    await this.auditService.log(auth.userId, "COMMAND_DISPATCHED", {
      sessionId: session.id,
      commandId: command.id,
      commandType: body.commandType
    }, body.streamerId);

    client.emit("command:queued", { commandId: command.id });
  }

  @SubscribeMessage("agent:ack")
  async agentAck(@MessageBody() body: { commandId: string; ok: boolean; message?: string; commandType?: string }) {
    const updated = await this.commandsService.markResult(body.commandId, body.ok, body.message);
    await this.deliveryService.ack(body.commandId);
    this.metricsService.countCommand(body.ok ? "success" : "failed", body.commandType ?? updated.commandType);
    this.server.emit("command:result", {
      commandId: updated.id,
      status: updated.executionStatus,
      message: updated.responseMessage,
      executedAt: updated.executedAt
    });
  }

  @SubscribeMessage("session:emergency-stop")
  async emergencyStop(@MessageBody() body: { sessionId: string; streamerId: string }, @ConnectedSocket() client: Socket) {
    const auth = this.getUserAuth(client);
    await this.sessionsService.markEmergencyStop(body.sessionId);
    await this.auditService.log(auth.userId, "EMERGENCY_STOP", { sessionId: body.sessionId }, body.streamerId);
    this.server.to(`streamer:${body.streamerId}`).emit("session:stopped", { sessionId: body.sessionId });
  }

  private getUserAuth(client: Socket): Extract<AuthContext, { kind: "user" }> {
    const auth = client.data.auth as AuthContext | undefined;
    if (!auth || auth.kind !== "user") {
      throw new UnauthorizedException("User auth required for this action");
    }

    return auth;
  }

  private getAgentAuth(client: Socket): Extract<AuthContext, { kind: "agent" }> {
    const auth = client.data.auth as AuthContext | undefined;
    if (!auth || auth.kind !== "agent") {
      throw new UnauthorizedException("Agent auth required for this action");
    }

    return auth;
  }
}
