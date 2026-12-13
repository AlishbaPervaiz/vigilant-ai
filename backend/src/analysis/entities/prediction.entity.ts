// Purpose: Prediction entity (predictions table). One row per AI classification of a network event.
// An event can have many predictions over time (re-analysis).
// Connects to: AnalysisService (saves them), Incident entity (incidents may link a prediction).
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { NetworkEvent } from '../../network-events/entities/network-event.entity';

@Entity('predictions')
export class Prediction {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column({ name: 'event_id', type: 'uuid' })
  eventId: string;

  @ManyToOne(() => NetworkEvent, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'event_id' })
  event: NetworkEvent;

  @Index()
  @Column({ name: 'predicted_label', length: 100 })
  predictedLabel: string;

  // numeric(5,4) comes back as a string from pg; the transformer converts it to a JS number.
  @Column({
    type: 'numeric',
    precision: 5,
    scale: 4,
    nullable: true,
    transformer: {
      from: (value: string | null) => (value === null ? null : Number(value)),
      to: (value: number | null) => value,
    },
  })
  confidence: number | null;

  @Column({ name: 'model_name', length: 150 })
  modelName: string;

  @Column({ name: 'model_version', length: 150 })
  modelVersion: string;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
