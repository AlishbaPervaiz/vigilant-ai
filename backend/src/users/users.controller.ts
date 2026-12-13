// Purpose: UsersController. Thin HTTP layer for profile + Administrator user management.
// Business logic lives in UsersService. Guards enforce the Section 3 permission matrix server-side.
// Connects to: UsersService, JwtAuthGuard, RolesGuard, frontend UserManagement page.
import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { UsersService } from './users.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../roles/guards/roles.guard';
import { Roles } from '../roles/decorators/roles.decorator';
import { ROLE_ADMIN, ROLE_ANALYST } from '../common/constants';
import { CurrentUser, type AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateRoleDto, UpdateStatusDto, UpdateUserDto } from './dto/update-user.dto';

@Controller('users')
@UseGuards(JwtAuthGuard, RolesGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get('me')
  getMe(@CurrentUser() user: AuthenticatedUser) {
    return this.usersService.getProfile(user.userId);
  }

  @Get('assignable')
  @Roles(ROLE_ADMIN, ROLE_ANALYST)
  assignable() {
    return this.usersService.assignable();
  }

  @Get()
  @Roles(ROLE_ADMIN)
  list(@Query() query: PaginationQueryDto) {
    return this.usersService.list(query);
  }

  @Post()
  @Roles(ROLE_ADMIN)
  create(@Body() dto: CreateUserDto, @CurrentUser() user: AuthenticatedUser) {
    return this.usersService.createByAdmin(dto, user);
  }

  @Patch(':id/role')
  @Roles(ROLE_ADMIN)
  changeRole(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateRoleDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.usersService.changeRole(id, dto, user);
  }

  @Patch(':id/status')
  @Roles(ROLE_ADMIN)
  setStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateStatusDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.usersService.setStatus(id, dto, user);
  }

  @Patch(':id')
  @Roles(ROLE_ADMIN)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.usersService.updateInfo(id, dto, user);
  }
}
