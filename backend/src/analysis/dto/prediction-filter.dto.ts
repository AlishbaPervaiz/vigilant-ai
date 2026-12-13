// Purpose: Query DTO for GET /predictions (ADDED helper file).
// Connects to: AnalysisController, AnalysisService.listPredictions.
import { IsDateString, IsOptional, IsString, IsUUID } from 'class-validator';
import { PaginationQueryDto } from '../../common/dto/pagination-query.dto';

export class PredictionFilterDto extends PaginationQueryDto {
  @IsOptional()
  @IsString()
  predictedLabel?: string;

  @IsOptional()
  @IsUUID()
  batchId?: string;

  @IsOptional()
  @IsUUID()
  eventId?: string;

  @IsOptional()
  @IsDateString()
  dateFrom?: string;

  @IsOptional()
  @IsDateString()
  dateTo?: string;
}
