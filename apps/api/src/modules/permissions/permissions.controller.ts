import { Body, Controller, Delete, Get, Param, Post, UseGuards } from "@nestjs/common";
import { CurrentAuth } from "../../common/current-auth.decorator";
import { JwtOrAgentGuard } from "../../common/jwt-or-agent.guard";
import { Roles } from "../../common/roles.decorator";
import { RolesGuard } from "../../common/roles.guard";
import { PermissionsService } from "./permissions.service";

@Controller("permissions")
@UseGuards(JwtOrAgentGuard, RolesGuard)
export class PermissionsController {
  constructor(private readonly permissionsService: PermissionsService) {}

  @Roles("STREAMER", "ADMIN")
  @Post(":streamerId/grant")
  grant(
    @Param("streamerId") streamerId: string,
    @CurrentAuth() auth: { kind: "user"; userId: string },
    @Body() body: { operatorUserId: string; permissions: Record<string, boolean>; expiresAt?: string }
  ) {
    return this.permissionsService.grant(streamerId, auth.userId, body.operatorUserId, body.permissions, body.expiresAt);
  }

  @Roles("STREAMER", "ADMIN")
  @Delete(":streamerId/:operatorUserId")
  revoke(
    @Param("streamerId") streamerId: string,
    @Param("operatorUserId") operatorUserId: string,
    @CurrentAuth() auth: { kind: "user"; userId: string }
  ) {
    return this.permissionsService.revoke(streamerId, auth.userId, operatorUserId);
  }

  @Roles("STREAMER", "ADMIN")
  @Get(":streamerId")
  list(@Param("streamerId") streamerId: string, @CurrentAuth() auth: { kind: "user"; userId: string }) {
    return this.permissionsService.listByStreamer(streamerId, auth.userId);
  }
}
