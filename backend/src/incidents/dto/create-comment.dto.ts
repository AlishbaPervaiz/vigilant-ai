// Purpose: Create-comment DTO for POST /incidents/:id/comments.
// Connects to: IncidentsController, IncidentsService.addComment, frontend CommentSection.
import { IsString, MaxLength, MinLength } from 'class-validator';

export class CreateCommentDto {
  @IsString()
  @MinLength(1)
  @MaxLength(5000)
  body: string;
}
