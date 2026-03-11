import { Module } from "@nestjs/common";
import { ConfigModule, ConfigService } from "@nestjs/config";
import { JwtModule } from "@nestjs/jwt";
import { JwtOrAgentGuard } from "../common/jwt-or-agent.guard";
import { PrismaService } from "../common/prisma.service";
import { RolesGuard } from "../common/roles.guard";
import { AuthController } from "./auth/auth.controller";
import { AuthService } from "./auth/auth.service";
import { AuditService } from "./audit/audit.service";
import { CommandsService } from "./commands/commands.service";
import { MetricsService } from "./observability/metrics.service";
import { ObservabilityController } from "./observability/observability.controller";
import { PermissionsService } from "./permissions/permissions.service";
import { PermissionsController } from "./permissions/permissions.controller";
import { RedisService } from "./redis/redis.service";
import { RealtimeGateway } from "./realtime/realtime.gateway";
import { ReliableDeliveryService } from "./realtime/reliable-delivery.service";
import { SessionsService } from "./sessions/sessions.service";
import { SessionsController } from "./sessions/sessions.controller";
import { StreamersController } from "./streamers/streamers.controller";
import { StreamersService } from "./streamers/streamers.service";
import { UsersController } from "./users/users.controller";
import { UsersService } from "./users/users.service";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    JwtModule.registerAsync({
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.get<string>("JWT_SECRET") ?? "change-me",
        signOptions: { expiresIn: "7d" }
      })
    })
  ],
  controllers: [AuthController, StreamersController, PermissionsController, SessionsController, ObservabilityController, UsersController],
  providers: [
    PrismaService,
    RedisService,
    MetricsService,
    ReliableDeliveryService,
    AuthService,
    StreamersService,
    UsersService,
    PermissionsService,
    SessionsService,
    CommandsService,
    AuditService,
    RealtimeGateway,
    JwtOrAgentGuard,
    RolesGuard
  ]
})
export class AppModule {}
