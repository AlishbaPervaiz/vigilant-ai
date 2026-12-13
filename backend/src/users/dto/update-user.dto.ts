// Purpose: Update-user DTOs for PATCH /users/:id (info), PATCH /users/:id/role and PATCH /users/:id/status.
// The last two are ADDED endpoints (documented in docs/api-documentation.md).
// Connects to: UsersController, UsersService.
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEmail,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateIf,
} from 'class-validator';

export class UpdateUserDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  fullName?: string;

  @IsOptional()
  @IsEmail()
  @MaxLength(255)
  email?: string;
}

export class UpdateRoleDto {
  @ValidateIf((o: UpdateRoleDto) => o.roleId === undefined)
  @IsString()
  @MaxLength(100)
  roleName?: string;

  @ValidateIf((o: UpdateRoleDto) => o.roleName === undefined)
  @Type(() => Number)
  @IsInt()
  roleId?: number;
}

export class UpdateStatusDto {
  @IsBoolean()
  isActive: boolean;
}
