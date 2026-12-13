// Purpose: UploadBatch entity (upload_batches table). Tracks every CSV upload and its analysis status
// so events are never lost when the AI service is down.
// Connects to: NetworkEventsService (creates/fills it), AnalysisService (updates analysis_status).
import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from '../../users/entities/user.entity';

export enum AnalysisStatus {
  PENDING = 'pending',
  RUNNING = 'running',
  COMPLETED = 'completed',
  FAILED = 'failed',
}

@Entity('upload_batches')
export class UploadBatch {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'file_name', length: 255 })
  fileName: string;

  @Column({ name: 'uploaded_by', type: 'uuid' })
  uploadedBy: string;

  @ManyToOne(() => User, { onDelete: 'RESTRICT' })
  @JoinColumn({ name: 'uploaded_by' })
  uploadedByUser: User;

  @Column({ name: 'total_rows', type: 'int', default: 0 })
  totalRows: number;

  @Column({ name: 'valid_rows', type: 'int', default: 0 })
  validRows: number;

  @Column({ name: 'rejected_rows', type: 'int', default: 0 })
  rejectedRows: number;

  @Column({ name: 'rejection_summary', type: 'jsonb', nullable: true })
  rejectionSummary: Record<string, unknown> | null;

  @Column({
    name: 'analysis_status',
    type: 'varchar',
    length: 20,
    default: AnalysisStatus.PENDING,
  })
  analysisStatus: AnalysisStatus;

  @Column({ name: 'analysis_error', type: 'text', nullable: true })
  analysisError: string | null;

  @CreateDateColumn({ name: 'uploaded_at' })
  uploadedAt: Date;

  @Column({ name: 'analysis_started_at', type: 'timestamptz', nullable: true })
  analysisStartedAt: Date | null;

  @Column({ name: 'analysis_completed_at', type: 'timestamptz', nullable: true })
  analysisCompletedAt: Date | null;
}
