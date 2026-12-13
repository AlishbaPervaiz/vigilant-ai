// Purpose: Update-incident DTO for PATCH /incidents/:id (title/description/severity/status).
// Status transitions are validated in IncidentsService (invalid transition -> 400).
// Connects to: IncidentsController, IncidentsService.update.
import { IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { IncidentSeverity, IncidentStatus } from '../entities/incident.entity';

export class UpdateIncidentDto {
  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(200)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(5000)
  description?: string;

  @IsOptional()
  @IsEnum(IncidentSeverity)
  severity?: IncidentSeverity;

  @IsOptional()
  @IsEnum(IncidentStatus)
  status?: IncidentStatus;
}
