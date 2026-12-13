// Purpose: Create-user DTO used by the Administrator-only POST /users endpoint (ADDED endpoint).
// Unlike public registration, an Administrator may choose the initial role here.
// Connects to: UsersController, UsersService.createByAdmin.
import { Type } from 'class-transformer';
import { IsEmail, IsInt, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class CreateUserDto {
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

  @Type(() => Number)
  @IsInt()
  roleId: number;
}
