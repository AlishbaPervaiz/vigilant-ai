// Purpose: IncidentsModule. Registers incident/event/prediction/user repositories + notifications.
// Connects to: AppModule, NotificationsModule, AuditModule.
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Incident } from './entities/incident.entity';
import { IncidentAssignment } from './entities/incident-assignment.entity';
import { IncidentComment } from './entities/incident-comment.entity';
import { NetworkEvent } from '../network-events/entities/network-event.entity';
import { Prediction } from '../analysis/entities/prediction.entity';
import { User } from '../users/entities/user.entity';
import { IncidentsController } from './incidents.controller';
import { IncidentsService } from './incidents.service';
import { NotificationsModule } from '../notifications/notifications.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([Incident, IncidentAssignment, IncidentComment, NetworkEvent, Prediction, User]),
    NotificationsModule,
  ],
  controllers: [IncidentsController],
  providers: [IncidentsService],
  exports: [IncidentsService],
})
export class IncidentsModule {}
