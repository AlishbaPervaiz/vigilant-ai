// Purpose: Shared pagination query DTO (ADDED helper, used by every list endpoint).
// Connects to: Users/Audit/Events/Predictions/Incidents list endpoints. Response meta matches docs (page/limit/total/totalPages).
import { Type } from 'class-transformer';
import { IsInt, IsOptional, Max, Min } from 'class-validator';

export class PaginationQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;

  @IsOptional()
  search?: string;
}
