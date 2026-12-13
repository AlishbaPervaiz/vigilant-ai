// Purpose: IncidentsController. Incident CRUD, assignment and comments (Admin/Analyst write, all roles read).
// Connects to: IncidentsService, frontend Incidents + IncidentDetailsPage.
import {
  Body,
  Controller,
  Get,
  Ip,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { IncidentsService } from './incidents.service';
import { CreateIncidentDto } from './dto/create-incident.dto';
import { UpdateIncidentDto } from './dto/update-incident.dto';
import { AssignIncidentDto } from './dto/assign-incident.dto';
import { CreateCommentDto } from './dto/create-comment.dto';
import { IncidentFilterDto } from './dto/incident-filter.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../roles/guards/roles.guard';
import { Roles } from '../roles/decorators/roles.decorator';
import { ROLE_ADMIN, ROLE_ANALYST } from '../common/constants';
import { CurrentUser, type AuthenticatedUser } from '../common/decorators/current-user.decorator';

@Controller('incidents')
@UseGuards(JwtAuthGuard, RolesGuard)
export class IncidentsController {
  constructor(private readonly incidentsService: IncidentsService) {}

  @Post()
  @Roles(ROLE_ADMIN, ROLE_ANALYST)
  create(@Body() dto: CreateIncidentDto, @CurrentUser() user: AuthenticatedUser, @Ip() ip: string) {
    return this.incidentsService.create(dto, user, ip);
  }

  @Get()
  list(@Query() query: IncidentFilterDto) {
    return this.incidentsService.list(query);
  }

  @Get(':id')
  details(@Param('id', ParseUUIDPipe) id: string) {
    return this.incidentsService.getDetails(id);
  }

  @Patch(':id')
  @Roles(ROLE_ADMIN, ROLE_ANALYST)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateIncidentDto,
    @CurrentUser() user: AuthenticatedUser,
    @Ip() ip: string,
  ) {
    return this.incidentsService.update(id, dto, user, ip);
  }

  @Post(':id/assignments')
  @Roles(ROLE_ADMIN, ROLE_ANALYST)
  assign(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AssignIncidentDto,
    @CurrentUser() user: AuthenticatedUser,
    @Ip() ip: string,
  ) {
    return this.incidentsService.assign(id, dto, user, ip);
  }

  @Post(':id/comments')
  @Roles(ROLE_ADMIN, ROLE_ANALYST)
  comment(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateCommentDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.incidentsService.addComment(id, dto, user);
  }
}
