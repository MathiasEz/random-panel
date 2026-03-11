import { createParamDecorator, ExecutionContext } from "@nestjs/common";
import type { AuthContext } from "./auth.types";

export const CurrentAuth = createParamDecorator((_data: unknown, ctx: ExecutionContext): AuthContext | undefined => {
  if (ctx.getType() === "http") {
    return ctx.switchToHttp().getRequest().auth as AuthContext | undefined;
  }

  return ctx.switchToWs().getClient().data.auth as AuthContext | undefined;
});
