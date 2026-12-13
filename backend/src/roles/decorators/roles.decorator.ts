// Purpose: @Roles('Administrator', ...) decorator. Marks a route with the roles allowed to use it.
// Connects to: RolesGuard (reads this metadata), controllers in every feature module.
import { SetMetadata } from '@nestjs/common';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);
