import { Body, Controller, Get, Param, Post, UseGuards } from "@nestjs/common";
import type { AuthContext } from "../../common/auth.types";
import { CurrentAuth } from "../../common/current-auth.decorator";
import { JwtOrAgentGuard } from "../../common/jwt-or-agent.guard";
import { Roles } from "../../common/roles.decorator";
import { RolesGuard } from "../../common/roles.guard";
import { StreamersService } from "./streamers.service";

@Controller("streamers")
export class StreamersController {
  constructor(private readonly streamersService: StreamersService) {}

  @UseGuards(JwtOrAgentGuard, RolesGuard)
  @Roles("STREAMER", "ADMIN")
  @Get("my-profile")
  myProfile(@CurrentAuth() auth: { kind: "user"; userId: string }) {
    return this.streamersService.findByUserId(auth.userId);
  }

  @UseGuards(JwtOrAgentGuard, RolesGuard)
  @Roles("STREAMER", "ADMIN")
  @Post("my-profile/rotate-agent-token")
  rotateToken(@CurrentAuth() auth: { kind: "user"; userId: string }) {
    return this.streamersService.rotateAgentToken(auth.userId);
  }

  @Get(":id")
  getById(@Param("id") streamerId: string) {
    return this.streamersService.getPublicProfile(streamerId);
  }

  @UseGuards(JwtOrAgentGuard)
  @Post(":id/heartbeat")
  heartbeat(
    @Param("id") streamerId: string,
    @Body() body: { status: "ONLINE" | "OFFLINE" | "BUSY" },
    @CurrentAuth() auth: AuthContext
  ) {
    return this.streamersService.updateAgentStatus(streamerId, body.status, auth);
  }
}
