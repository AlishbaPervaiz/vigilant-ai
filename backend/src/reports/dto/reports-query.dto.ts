// Purpose: Query DTO for GET /reports/summary (optional date range; ADDED helper file).
// Connects to: ReportsController, ReportsService.summary.
import { IsDateString, IsOptional } from 'class-validator';

export class ReportsQueryDto {
  @IsOptional()
  @IsDateString()
  dateFrom?: string;

  @IsOptional()
  @IsDateString()
  dateTo?: string;
}
