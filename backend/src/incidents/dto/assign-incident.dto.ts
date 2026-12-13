// Purpose: Assign-incident DTO for POST /incidents/:id/assignments.
// Connects to: IncidentsController, IncidentsService.assign (validates assignee is an active Analyst/Admin).
import { IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class AssignIncidentDto {
  @IsUUID()
  assigneeId: string;

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;
}
