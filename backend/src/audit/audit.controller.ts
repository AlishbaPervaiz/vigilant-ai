// Purpose: AuditController. GET /audit-logs (Administrator only), filterable and paginated.
// Connects to: AuditService, frontend AuditLogs page.
import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { AuditService } from './audit.service';
import { AuditFilterDto } from './dto/audit-filter.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../roles/guards/roles.guard';
import { Roles } from '../roles/decorators/roles.decorator';
import { ROLE_ADMIN } from '../common/constants';

@Controller('audit-logs')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(ROLE_ADMIN)
export class AuditController {
  constructor(private readonly auditService: AuditService) {}

  @Get()
  list(@Query() query: AuditFilterDto) {
    return this.auditService.list(query);
  }
}
