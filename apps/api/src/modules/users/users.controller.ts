import { Body, Controller, Get, Param, Post, UseGuards } from "@nestjs/common";
import { JwtOrAgentGuard } from "../../common/jwt-or-agent.guard";
import { Roles } from "../../common/roles.decorator";
import { RolesGuard } from "../../common/roles.guard";
import { SetRoleDto } from "./dto/set-role.dto";
import { UsersService } from "./users.service";

@Controller("users")
@UseGuards(JwtOrAgentGuard, RolesGuard)
@Roles("ADMIN")
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  list() {
    return this.usersService.list();
  }

  @Post(":id/role")
  setRole(@Param("id") userId: string, @Body() body: SetRoleDto) {
    return this.usersService.setRole(userId, body.role);
  }
}
