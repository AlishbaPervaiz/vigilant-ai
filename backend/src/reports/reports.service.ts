// Purpose: ReportsService. Database-driven summary used by both the Dashboard and Reports page.
// Connects to: ReportsController, all repositories. No hardcoded numbers: every value is a live query.
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, ObjectLiteral} from 'typeorm';
import { NetworkEvent } from '../network-events/entities/network-event.entity';
import { Prediction } from '../analysis/entities/prediction.entity';
import { Incident } from '../incidents/entities/incident.entity';
import { AuditLog } from '../audit/entities/audit-log.entity';
import { UploadBatch } from '../network-events/entities/upload-batch.entity';


@Injectable()
export class ReportsService {
  constructor(
    @InjectRepository(NetworkEvent) private readonly eventsRepo: Repository<NetworkEvent>,
    @InjectRepository(Prediction) private readonly predictionsRepo: Repository<Prediction>,
    @InjectRepository(Incident) private readonly incidentsRepo: Repository<Incident>,
    @InjectRepository(AuditLog) private readonly auditRepo: Repository<AuditLog>,
    @InjectRepository(UploadBatch) private readonly batchesRepo: Repository<UploadBatch>,
  ) {}

  private rangeQb<T extends ObjectLiteral>(repo: Repository<T>, alias: string, dateField: string, from?: string, to?: string) {
    const qb = repo.createQueryBuilder(alias);
    if (from) qb.andWhere(`${alias}.${dateField} >= :from`, { from });
    if (to) qb.andWhere(`${alias}.${dateField} <= :to`, { to });
    return qb;
  }

  async summary(query: { dateFrom?: string; dateTo?: string }) {
    const { dateFrom, dateTo } = query;

    const totalEvents = await this.rangeQb(this.eventsRepo, 'e', 'created_at', dateFrom, dateTo).getCount();
    const totalPredictions = await this.rangeQb(this.predictionsRepo, 'p', 'created_at', dateFrom, dateTo).getCount();
    const threatDetections = await this.rangeQb(this.predictionsRepo, 'p', 'created_at', dateFrom, dateTo)
      .andWhere("p.predicted_label != 'BENIGN'")
      .getCount();
    const totalIncidents = await this.rangeQb(this.incidentsRepo, 'i', 'created_at', dateFrom, dateTo).getCount();
    const openIncidents = await this.rangeQb(this.incidentsRepo, 'i', 'created_at', dateFrom, dateTo)
      .andWhere("i.status IN ('open','investigating','reopened')")
      .getCount();
    const resolvedIncidents = await this.rangeQb(this.incidentsRepo, 'i', 'created_at', dateFrom, dateTo)
      .andWhere("i.status IN ('resolved','closed')")
      .getCount();
    const totalBatches = await this.rangeQb(this.batchesRepo, 'b', 'uploaded_at', dateFrom, dateTo).getCount();

    const threatRows = await this.rangeQb(this.predictionsRepo, 'p', 'created_at', dateFrom, dateTo)
      .select('p.predicted_label', 'label')
      .addSelect('COUNT(*)', 'count')
      .groupBy('p.predicted_label')
      .orderBy('count', 'DESC')
      .getRawMany<{ label: string; count: string }>();

    const statusRows = await this.rangeQb(this.incidentsRepo, 'i', 'created_at', dateFrom, dateTo)
      .select('i.status', 'status')
      .addSelect('COUNT(*)', 'count')
      .groupBy('i.status')
      .getRawMany<{ status: string; count: string }>();

    const severityRows = await this.rangeQb(this.incidentsRepo, 'i', 'created_at', dateFrom, dateTo)
      .select('i.severity', 'severity')
      .addSelect('COUNT(*)', 'count')
      .groupBy('i.severity')
      .getRawMany<{ severity: string; count: string }>();

    const labelRows = await this.rangeQb(this.eventsRepo, 'e', 'created_at', dateFrom, dateTo)
      .select('e.original_label', 'label')
      .addSelect('COUNT(*)', 'count')
      .andWhere('e.original_label IS NOT NULL')
      .groupBy('e.original_label')
      .orderBy('count', 'DESC')
      .getRawMany<{ label: string; count: string }>();

    const recentEvents = await this.eventsRepo.find({ order: { createdAt: 'DESC' }, take: 10 });
    const recentAudit = await this.auditRepo.find({
      relations: { actor: true },
      order: { createdAt: 'DESC' },
      take: 10,
    });
    const recentBatches = await this.batchesRepo.find({ order: { uploadedAt: 'DESC' }, take: 5 });

    return {
      totals: {
        networkEvents: totalEvents,
        predictions: totalPredictions,
        threatDetections,
        totalIncidents,
        openIncidents,
        resolvedIncidents,
        uploadBatches: totalBatches,
      },
      threatCategories: threatRows.map((r) => ({ label: r.label, count: Number(r.count) })),
      originalLabelCounts: labelRows.map((r) => ({ label: r.label, count: Number(r.count) })),
      incidentsByStatus: statusRows.map((r) => ({ status: r.status, count: Number(r.count) })),
      incidentsBySeverity: severityRows.map((r) => ({ severity: r.severity, count: Number(r.count) })),
      recentEvents: recentEvents.map((e) => ({
        id: e.id,
        sourceIp: e.sourceIp,
        destinationIp: e.destinationIp,
        protocol: e.protocol,
        originalLabel: e.originalLabel,
        createdAt: e.createdAt,
      })),
      recentBatches: recentBatches.map((b) => ({
        id: b.id,
        fileName: b.fileName,
        validRows: b.validRows,
        analysisStatus: b.analysisStatus,
        uploadedAt: b.uploadedAt,
      })),
      recentActivity: recentAudit.map((a) => ({
        id: a.id,
        action: a.action,
        entityType: a.entityType,
        entityId: a.entityId,
        actor: a.actor ? { id: a.actor.id, fullName: a.actor.fullName } : null,
        createdAt: a.createdAt,
      })),
    };
  }
}
