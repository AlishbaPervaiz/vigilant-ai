// Purpose: Incident entity (incidents table). Created by analysts from events/predictions.
// The current assignee is NOT stored here; it is derived from the newest incident_assignments row.
// Connects to: IncidentsService, IncidentAssignment, IncidentComment, Notification, AuditLog.
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { NetworkEvent } from '../../network-events/entities/network-event.entity';
import { Prediction } from '../../analysis/entities/prediction.entity';

export enum IncidentStatus {
  OPEN = 'open',
  INVESTIGATING = 'investigating',
  RESOLVED = 'resolved',
  CLOSED = 'closed',
  REOPENED = 'reopened',
}

export enum IncidentSeverity {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical',
}

@Entity('incidents')
export class Incident {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ length: 200 })
  title: string;

  @Column({ type: 'text', nullable: true })
  description: string | null;

  @Index()
  @Column({ type: 'varchar', length: 20 })
  severity: IncidentSeverity;

  @Index()
  @Column({ type: 'varchar', length: 20, default: IncidentStatus.OPEN })
  status: IncidentStatus;

  @Column({ name: 'event_id', type: 'uuid', nullable: true })
  eventId: string | null;

  @ManyToOne(() => NetworkEvent, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'event_id' })
  event: NetworkEvent | null;

  @Column({ name: 'prediction_id', type: 'uuid', nullable: true })
  predictionId: string | null;

  @ManyToOne(() => Prediction, { onDelete: 'SET NULL', nullable: true })
  @JoinColumn({ name: 'prediction_id' })
  prediction: Prediction | null;

  @Column({ name: 'created_by', type: 'uuid' })
  createdBy: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'created_by' })
  creator: User;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;

  @Column({ name: 'resolved_at', type: 'timestamptz', nullable: true })
  resolvedAt: Date | null;
}
