// Purpose: ReportsController. GET /reports/summary (all authenticated roles), optional date range.
// Connects to: ReportsService, frontend Dashboard + Reports pages.
import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ReportsService } from './reports.service';
import { ReportsQueryDto } from './dto/reports-query.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@Controller('reports')
@UseGuards(JwtAuthGuard)
export class ReportsController {
  constructor(private readonly reportsService: ReportsService) {}

  @Get('summary')
  summary(@Query() query: ReportsQueryDto) {
    return this.reportsService.summary(query);
  }
}
