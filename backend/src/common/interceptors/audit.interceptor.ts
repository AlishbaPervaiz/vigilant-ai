// Purpose: AuditInterceptor. Records successful mutating HTTP requests (POST/PATCH/PUT/DELETE)
// as generic audit entries. Controllers/services add richer explicit entries via AuditService.record().
// It never logs request bodies, so passwords/tokens can never leak into audit_logs.
// Connects to: AuditService, AuditModule (registered as APP_INTERCEPTOR).
import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { Observable, tap } from 'rxjs';
import { AuditService } from '../../audit/audit.service';
import type { AuthenticatedUser } from '../decorators/current-user.decorator';

const MUTATING_METHODS = new Set(['POST', 'PATCH', 'PUT', 'DELETE']);

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(private readonly auditService: AuditService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = context.switchToHttp().getRequest();
    const method: string = request.method || 'GET';
    const url: string = request.originalUrl || request.url || '';

    // Auth endpoints are audited explicitly in AuthService with the real outcome; skip them here.
    if (!MUTATING_METHODS.has(method) || url.includes('/auth/')) {
      return next.handle();
    }

    return next.handle().pipe(
      tap(async () => {
        const user = request.user as AuthenticatedUser | undefined;
        await this.auditService.record({
          actorId: user?.userId ?? null,
          action: `http.${method.toLowerCase()}`,
          entityType: 'http_request',
          entityId: null,
          metadata: { method, path: url.split('?')[0] },
          ipAddress: request.ip || null,
        });
      }),
    );
  }
}
