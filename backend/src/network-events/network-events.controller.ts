// Purpose: NetworkEventsController. CSV upload (multipart, Admin/Analyst) + event/batch listing (all roles).
// Connects to: NetworkEventsService, frontend NetworkEvents page + CSVUpload component.
import {
  BadRequestException,
  Controller,
  Get,
  Ip,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { NetworkEventsService } from './network-events.service';
import { EventFilterDto } from './dto/event-filter.dto';
import { PaginationQueryDto } from '../common/dto/pagination-query.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../roles/guards/roles.guard';
import { Roles } from '../roles/decorators/roles.decorator';
import { ROLE_ADMIN, ROLE_ANALYST } from '../common/constants';
import { CurrentUser, type AuthenticatedUser } from '../common/decorators/current-user.decorator';

const ALLOWED_MIME_TYPES = new Set([
  'text/csv',
  'application/csv',
  'text/plain',
  'application/vnd.ms-excel',
]);

@Controller('network-events')
@UseGuards(JwtAuthGuard, RolesGuard)
export class NetworkEventsController {
  constructor(private readonly eventsService: NetworkEventsService) {}

  @Post('upload')
  @Roles(ROLE_ADMIN, ROLE_ANALYST)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: Number(process.env.MAX_UPLOAD_SIZE || 10485760) },
      fileFilter: (_req, file, cb) => {
        const name = (file.originalname || '').toLowerCase();
        const okExt = name.endsWith('.csv');
        const okMime = ALLOWED_MIME_TYPES.has(file.mimetype);
        if (okExt && okMime) cb(null, true);
        else cb(new BadRequestException('Only .csv files are allowed.'), false);
      },
    }),
  )
  upload(
    @UploadedFile() file: Express.Multer.File,
    @CurrentUser() user: AuthenticatedUser,
    @Ip() ip: string,
  ) {
    return this.eventsService.uploadCsv(file, user, ip);
  }

  @Get('batches')
  listBatches(@Query() query: PaginationQueryDto) {
    return this.eventsService.listBatches(query);
  }

  @Get('batches/:id')
  getBatch(@Param('id', ParseUUIDPipe) id: string) {
    return this.eventsService.getBatch(id);
  }

  @Get()
  list(@Query() query: EventFilterDto) {
    return this.eventsService.listEvents(query);
  }
}
