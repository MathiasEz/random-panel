import { Body, Controller, Get, Param, Post, UseGuards } from "@nestjs/common";
import { CurrentAuth } from "../../common/current-auth.decorator";
import { JwtOrAgentGuard } from "../../common/jwt-or-agent.guard";
import { Roles } from "../../common/roles.decorator";
import { RolesGuard } from "../../common/roles.guard";
import { SessionsService } from "./sessions.service";

@Controller("sessions")
@UseGuards(JwtOrAgentGuard, RolesGuard)
export class SessionsController {
  constructor(private readonly sessionsService: SessionsService) {}

  @Roles("OPERATOR", "ADMIN")
  @Post("request")
  request(
    @CurrentAuth() auth: { kind: "user"; userId: string },
    @Body() body: { streamerId: string }
  ) {
    return this.sessionsService.requestSession(body.streamerId, auth.userId);
  }

  @Roles("STREAMER", "ADMIN")
  @Post(":sessionId/approve")
  approve(@Param("sessionId") sessionId: string, @CurrentAuth() auth: { kind: "user"; userId: string }) {
    return this.sessionsService.approveSession(sessionId, auth.userId);
  }

  @Roles("STREAMER", "ADMIN")
  @Post(":sessionId/deny")
  deny(@Param("sessionId") sessionId: string, @CurrentAuth() auth: { kind: "user"; userId: string }) {
    return this.sessionsService.denySession(sessionId, auth.userId);
  }

  @Roles("STREAMER", "ADMIN")
  @Get("streamer/:streamerId/pending")
  pending(@Param("streamerId") streamerId: string, @CurrentAuth() auth: { kind: "user"; userId: string }) {
    return this.sessionsService.listPending(streamerId, auth.userId);
  }
}
