import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { ROLES_KEY } from "./roles.decorator";
import type { AuthContext } from "./auth.types";

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const required = this.reflector.getAllAndOverride<Array<"STREAMER" | "OPERATOR" | "ADMIN">>(ROLES_KEY, [
      context.getHandler(),
      context.getClass()
    ]);

    if (!required || required.length === 0) {
      return true;
    }

    const auth = context.switchToHttp().getRequest().auth as AuthContext | undefined;
    if (!auth || auth.kind !== "user") {
      throw new ForbiddenException("User auth required");
    }

    if (!required.includes(auth.role)) {
      throw new ForbiddenException("Insufficient role");
    }

    return true;
  }
}
