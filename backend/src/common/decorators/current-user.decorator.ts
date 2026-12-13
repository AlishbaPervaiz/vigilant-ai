// Purpose: @CurrentUser() parameter decorator. Returns the authenticated user attached by JwtStrategy.
// Connects to: JwtStrategy (request.user), every controller method that needs the actor.
import { createParamDecorator, ExecutionContext } from '@nestjs/common';

export interface AuthenticatedUser {
  userId: string;
  email: string;
  fullName: string;
  roleId: number;
  roleName: string;
  isActive: boolean;
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthenticatedUser => {
    const request = ctx.switchToHttp().getRequest();
    return request.user as AuthenticatedUser;
  },
);
