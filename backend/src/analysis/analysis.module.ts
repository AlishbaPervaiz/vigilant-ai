// Purpose: AnalysisModule. Registers Prediction/Batch/Event repositories for AI triggering + history.
// Connects to: AppModule, NetworkEventsModule (same entities), AuditModule.
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Prediction } from './entities/prediction.entity';
import { UploadBatch } from '../network-events/entities/upload-batch.entity';
import { NetworkEvent } from '../network-events/entities/network-event.entity';
import { AnalysisController } from './analysis.controller';
import { AnalysisService } from './analysis.service';

@Module({
  imports: [TypeOrmModule.forFeature([Prediction, UploadBatch, NetworkEvent])],
  controllers: [AnalysisController],
  providers: [AnalysisService],
  exports: [AnalysisService],
})
export class AnalysisModule {}
