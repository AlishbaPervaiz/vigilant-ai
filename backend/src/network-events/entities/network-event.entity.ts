// Purpose: NetworkEvent entity (network_events table). One row per valid CSV record.
// Core columns are queryable; the full model feature vector lives in the `features` JSONB column.
// Connects to: NetworkEventsService (bulk insert), AnalysisService (reads features), Prediction entity.
import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { UploadBatch } from './upload-batch.entity';

@Entity('network_events')
@Unique(['batchId', 'rowNumber'])
export class NetworkEvent {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column({ name: 'batch_id', type: 'uuid' })
  batchId: string;

  @ManyToOne(() => UploadBatch, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'batch_id' })
  batch: UploadBatch;

  @Column({ name: 'row_number', type: 'int' })
  rowNumber: number;

  @Column({ name: 'source_ip', type: 'varchar', length: 45, nullable: true })
  sourceIp: string | null;

  @Column({ name: 'destination_ip', type: 'varchar', length: 45, nullable: true })
  destinationIp: string | null;

  @Column({ name: 'source_port', type: 'int', nullable: true })
  sourcePort: number | null;

  @Index()
  @Column({ name: 'destination_port', type: 'int', nullable: true })
  destinationPort: number | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  protocol: string | null;

  @Index()
  @Column({ name: 'event_timestamp', type: 'timestamptz', nullable: true })
  eventTimestamp: Date | null;

  @Column({ name: 'original_label', type: 'varchar', length: 100, nullable: true })
  originalLabel: string | null;

  @Column({ type: 'jsonb' })
  features: Record<string, number>;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;
}
