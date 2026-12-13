// Purpose: Register DTO for POST /auth/register. Intentionally has NO role field:
// public registration always creates a Viewer (ValidationPipe forbids extra fields).
// Connects to: AuthController, AuthService.
import { IsEmail, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class RegisterDto {
  @IsEmail()
  @MaxLength(255)
  email: string;

  @IsString()
  @MinLength(2)
  @MaxLength(150)
  fullName: string;

  @IsString()
  @MinLength(8)
  @MaxLength(72)
  @Matches(/^(?=.*[A-Za-z])(?=.*\d).+$/, {
    message: 'Password must be at least 8 characters and contain letters and digits.',
  })
  password: string;
}
