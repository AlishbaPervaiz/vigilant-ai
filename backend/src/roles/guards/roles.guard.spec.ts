// Purpose: Unit tests for RolesGuard (role matrix enforcement).
// Connects to: roles.guard.ts. Run with `npm test` in backend/.
import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RolesGuard } from './roles.guard';

function contextWithUser(roleName?: string) {
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => ({ user: roleName ? { roleName } : undefined }),
    }),
  } as never;
}

describe('RolesGuard', () => {
  const reflector = { getAllAndOverride: jest.fn() } as unknown as Reflector;
  const guard = new RolesGuard(reflector);

  beforeEach(() => jest.clearAllMocks());

  it('allows any authenticated user when no roles are required', () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(undefined);
    expect(guard.canActivate(contextWithUser('Viewer'))).toBe(true);
  });

  it('allows a user whose role is listed', () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(['Administrator']);
    expect(guard.canActivate(contextWithUser('Administrator'))).toBe(true);
  });

  it('forbids a Viewer from an Administrator-only route', () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(['Administrator']);
    expect(() => guard.canActivate(contextWithUser('Viewer'))).toThrow(ForbiddenException);
  });

  it('forbids requests without a user', () => {
    (reflector.getAllAndOverride as jest.Mock).mockReturnValue(['Administrator']);
    expect(() => guard.canActivate(contextWithUser(undefined))).toThrow(ForbiddenException);
  });
});
