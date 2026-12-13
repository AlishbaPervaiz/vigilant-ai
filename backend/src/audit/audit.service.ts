// Purpose: AuditService. Writes one audit_logs row per security-relevant action with sanitized metadata.
// Connects to: AuditInterceptor (generic HTTP actions), Auth/Users/Events/Analysis/Incidents services (explicit actions).
import { Injectable, Logger } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { AuditLog } from "./entities/audit-log.entity";
import { sanitizeAuditMetadata } from "../common/constants";

export interface AuditRecordInput {
  actorId?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Record<string, unknown> | null;
  ipAddress?: string | null;
}

@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(
    @InjectRepository(AuditLog)
    private readonly auditRepo: Repository<AuditLog>,
  ) {}

  async record(input: AuditRecordInput): Promise<void> {
    try {
      const log = this.auditRepo.create({
        actorId: input.actorId ?? null,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        metadata: sanitizeAuditMetadata(input.metadata),
        ipAddress: input.ipAddress ?? null,
      });
      await this.auditRepo.save(log);
    } catch (error) {
      // Auditing must never break the main operation, but failures are visible in server logs.
      this.logger.error(
        `Failed to write audit log (${input.action}): ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  async list(filters: {
    page?: number;
    limit?: number;
    actorId?: string;
    action?: string;
    entityType?: string;
    dateFrom?: string;
    dateTo?: string;
  }): Promise<{
    data: AuditLog[];
    meta: { page: number; limit: number; total: number; totalPages: number };
  }> {
    const qb = this.auditRepo
      .createQueryBuilder("log")
      .leftJoinAndSelect("log.actor", "actor")
      .orderBy("log.createdAt", "DESC");

    if (filters.actorId)
      qb.andWhere("log.actor_id = :actorId", { actorId: filters.actorId });
    if (filters.action)
      qb.andWhere("log.action ILIKE :action", {
        action: `%${filters.action}%`,
      });
    if (filters.entityType)
      qb.andWhere("log.entity_type = :entityType", {
        entityType: filters.entityType,
      });
    if (filters.dateFrom)
      qb.andWhere("log.created_at >= :dateFrom", {
        dateFrom: filters.dateFrom,
      });
    if (filters.dateTo)
      qb.andWhere("log.created_at <= :dateTo", { dateTo: filters.dateTo });

    const page = Math.max(1, filters.page || 1);
    const limit = Math.min(100, Math.max(1, filters.limit || 20));
    const [data, total] = await qb
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();
    return {
      data,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }
}
