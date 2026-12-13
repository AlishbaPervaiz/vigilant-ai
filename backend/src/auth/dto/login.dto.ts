// Purpose: Login DTO for POST /auth/login (email + password).
// Connects to: AuthController, AuthService.validateLogin.
import { IsEmail, IsString, MaxLength } from 'class-validator';

export class LoginDto {
  @IsEmail()
  @MaxLength(255)
  email: string;

  @IsString()
  @MaxLength(72)
  password: string;
}
