// Purpose: JwtAuthGuard. Standard Passport guard that runs JwtStrategy for protected routes.
// Connects to: JwtStrategy, controllers (@UseGuards(JwtAuthGuard, RolesGuard)).
import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {}
