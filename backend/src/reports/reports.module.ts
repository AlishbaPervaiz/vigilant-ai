// Purpose: ReportsModule. Registers read repositories for the summary queries.
// Connects to: AppModule.
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { NetworkEvent } from '../network-events/entities/network-event.entity';
import { Prediction } from '../analysis/entities/prediction.entity';
import { Incident } from '../incidents/entities/incident.entity';
import { AuditLog } from '../audit/entities/audit-log.entity';
import { UploadBatch } from '../network-events/entities/upload-batch.entity';
import { ReportsController } from './reports.controller';
import { ReportsService } from './reports.service';

@Module({
  imports: [TypeOrmModule.forFeature([NetworkEvent, Prediction, Incident, AuditLog, UploadBatch])],
  controllers: [ReportsController],
  providers: [ReportsService],
})
export class ReportsModule {}
