// Purpose: AnalysisController. POST /analysis/:batchId (trigger, Admin/Analyst) and GET /predictions (all roles).
// Connects to: AnalysisService, frontend ThreatAnalysis page.
import {
  Controller,
  Get,
  Ip,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { AnalysisService } from './analysis.service';
import { PredictionFilterDto } from './dto/prediction-filter.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../roles/guards/roles.guard';
import { Roles } from '../roles/decorators/roles.decorator';
import { ROLE_ADMIN, ROLE_ANALYST } from '../common/constants';
import { CurrentUser, type AuthenticatedUser } from '../common/decorators/current-user.decorator';

@Controller()
@UseGuards(JwtAuthGuard, RolesGuard)
export class AnalysisController {
  constructor(private readonly analysisService: AnalysisService) {}

  @Post('analysis/:batchId')
  @Roles(ROLE_ADMIN, ROLE_ANALYST)
  trigger(
    @Param('batchId', ParseUUIDPipe) batchId: string,
    @CurrentUser() user: AuthenticatedUser,
    @Ip() ip: string,
  ) {
    return this.analysisService.triggerAnalysis(batchId, user, ip);
  }

  @Get('predictions')
  list(@Query() query: PredictionFilterDto) {
    return this.analysisService.listPredictions(query);
  }
}
