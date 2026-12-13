// Purpose: NetworkEventsModule. Registers event/batch/prediction repositories for upload + listing.
// Connects to: AppModule, AnalysisModule (shares the same entities via TypeOrmModule forFeature).
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { NetworkEvent } from './entities/network-event.entity';
import { UploadBatch } from './entities/upload-batch.entity';
import { Prediction } from '../analysis/entities/prediction.entity';
import { NetworkEventsController } from './network-events.controller';
import { NetworkEventsService } from './network-events.service';

@Module({
  imports: [TypeOrmModule.forFeature([NetworkEvent, UploadBatch, Prediction])],
  controllers: [NetworkEventsController],
  providers: [NetworkEventsService],
  exports: [NetworkEventsService],
})
export class NetworkEventsModule {}
