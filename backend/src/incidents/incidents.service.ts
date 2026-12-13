// Purpose: IncidentsService. Incident CRUD, status workflow, assignment history, comments.
// Connects to: IncidentsController, NotificationsService, AuditService, frontend Incidents pages.
// Multi-record operations (incident + assignment + notification) run in database transactions.
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, Repository } from "typeorm";
import {
  Incident,
  IncidentSeverity,
  IncidentStatus,
} from "./entities/incident.entity";
import { IncidentAssignment } from "./entities/incident-assignment.entity";
import { IncidentComment } from "./entities/incident-comment.entity";
import { NetworkEvent } from "../network-events/entities/network-event.entity";
import { Prediction } from "../analysis/entities/prediction.entity";
import { User } from "../users/entities/user.entity";
import { CreateIncidentDto } from "./dto/create-incident.dto";
import { UpdateIncidentDto } from "./dto/update-incident.dto";
import { AssignIncidentDto } from "./dto/assign-incident.dto";
import { CreateCommentDto } from "./dto/create-comment.dto";
import { IncidentFilterDto } from "./dto/incident-filter.dto";
import { NotificationsService } from "../notifications/notifications.service";
import { AuditService } from "../audit/audit.service";
import { ROLE_ADMIN, ROLE_ANALYST } from "../common/constants";
import type { AuthenticatedUser } from "../common/decorators/current-user.decorator";

// Status workflow: open -> investigating -> resolved -> closed, plus reopened from resolved/closed.
export const ALLOWED_TRANSITIONS: Record<IncidentStatus, IncidentStatus[]> = {
  [IncidentStatus.OPEN]: [
    IncidentStatus.INVESTIGATING,
    IncidentStatus.RESOLVED,
    IncidentStatus.CLOSED,
  ],
  [IncidentStatus.INVESTIGATING]: [
    IncidentStatus.OPEN,
    IncidentStatus.RESOLVED,
    IncidentStatus.CLOSED,
  ],
  [IncidentStatus.RESOLVED]: [IncidentStatus.CLOSED, IncidentStatus.REOPENED],
  [IncidentStatus.CLOSED]: [IncidentStatus.REOPENED],
  [IncidentStatus.REOPENED]: [
    IncidentStatus.INVESTIGATING,
    IncidentStatus.RESOLVED,
    IncidentStatus.CLOSED,
  ],
};

export function assertStatusTransition(
  from: IncidentStatus,
  to: IncidentStatus,
): void {
  if (from === to) return;
  const allowed = ALLOWED_TRANSITIONS[from] || [];
  if (!allowed.includes(to)) {
    throw new BadRequestException(
      `Invalid incident status transition from "${from}" to "${to}". ` +
        `Allowed next statuses from ${from}: ${allowed.join(", ") || "none"}.`,
    );
  }
}

@Injectable()
export class IncidentsService {
  constructor(
    @InjectRepository(Incident)
    private readonly incidentsRepo: Repository<Incident>,
    @InjectRepository(IncidentAssignment)
    private readonly assignmentsRepo: Repository<IncidentAssignment>,
    @InjectRepository(IncidentComment)
    private readonly commentsRepo: Repository<IncidentComment>,
    @InjectRepository(User) private readonly usersRepo: Repository<User>,
    @InjectRepository(NetworkEvent)
    private readonly eventsRepo: Repository<NetworkEvent>,
    @InjectRepository(Prediction)
    private readonly predictionsRepo: Repository<Prediction>,
    private readonly dataSource: DataSource,
    private readonly notifications: NotificationsService,
    private readonly audit: AuditService,
  ) {}

  private async assertAssignable(userId: string): Promise<User> {
    const user = await this.usersRepo.findOne({
      where: { id: userId },
      relations: { role: true },
    });
    if (!user) throw new NotFoundException("Assignee user not found.");
    if (!user.isActive)
      throw new BadRequestException("Assignee must be an active user.");
    if (![ROLE_ADMIN, ROLE_ANALYST].includes(user.role.name)) {
      throw new BadRequestException(
        "Incidents can only be assigned to Security Analysts or Administrators.",
      );
    }
    return user;
  }

  private async currentAssignees(
    incidentIds: string[],
  ): Promise<Map<string, IncidentAssignment>> {
    const map = new Map<string, IncidentAssignment>();
    if (incidentIds.length === 0) return map;
    const rows = await this.assignmentsRepo.find({
      where: incidentIds.map((id) => ({ incidentId: id })),
      relations: { assignee: true },
      order: { assignedAt: "DESC" },
    });
    for (const row of rows) {
      if (!map.has(row.incidentId)) map.set(row.incidentId, row);
    }
    return map;
  }

  private present(
    incident: Incident,
    currentAssignment?: IncidentAssignment | null,
  ) {
    return {
      ...incident,
      creator: incident.creator
        ? {
            id: incident.creator.id,
            fullName: incident.creator.fullName,
            email: incident.creator.email,
          }
        : undefined,
      currentAssignee: currentAssignment
        ? {
            assigneeId: currentAssignment.assigneeId,
            assignee: currentAssignment.assignee
              ? {
                  id: currentAssignment.assignee.id,
                  fullName: currentAssignment.assignee.fullName,
                  email: currentAssignment.assignee.email,
                }
              : undefined,
            assignedBy: currentAssignment.assignedBy,
            assignedAt: currentAssignment.assignedAt,
          }
        : null,
    };
  }

  async create(
    dto: CreateIncidentDto,
    actor: AuthenticatedUser,
    ipAddress?: string | null,
  ) {
    if (dto.eventId) {
      const event = await this.eventsRepo.findOne({
        where: { id: dto.eventId },
      });
      if (!event)
        throw new NotFoundException("Linked network event not found.");
    }
    if (dto.predictionId) {
      const prediction = await this.predictionsRepo.findOne({
        where: { id: dto.predictionId },
      });
      if (!prediction)
        throw new NotFoundException("Linked prediction not found.");
    }
    let assignee: User | null = null;
    if (dto.assigneeId) assignee = await this.assertAssignable(dto.assigneeId);

    const incident = await this.dataSource.transaction(async (manager) => {
      const saved = await manager.save(
        manager.create(Incident, {
          title: dto.title.trim(),
          description: dto.description?.trim() || null,
          severity: dto.severity,
          status: IncidentStatus.OPEN,
          eventId: dto.eventId || null,
          predictionId: dto.predictionId || null,
          createdBy: actor.userId,
        }),
      );
      if (assignee) {
        await manager.save(
          manager.create(IncidentAssignment, {
            incidentId: saved.id,
            assigneeId: assignee.id,
            assignedBy: actor.userId,
            note: null,
          }),
        );
        await this.notifications.createForUser(
          assignee.id,
          "incident.assigned",
          `Incident "${saved.title}" was assigned to you.`,
          saved.id,
          manager,
        );
      }
      return saved;
    });

    await this.audit.record({
      actorId: actor.userId,
      action: "incident.created",
      entityType: "incident",
      entityId: incident.id,
      metadata: {
        title: incident.title,
        severity: incident.severity,
        assigneeId: dto.assigneeId || null,
      },
      ipAddress,
    });
    return this.getDetails(incident.id);
  }

  async list(query: IncidentFilterDto) {
    const page = Math.max(1, query.page || 1);
    const limit = Math.min(100, Math.max(1, query.limit || 20));
    const qb = this.incidentsRepo
      .createQueryBuilder("incident")
      .leftJoinAndSelect("incident.creator", "creator")
      // .orderBy('incident.created_at', 'DESC');
      .orderBy("incident.createdAt", "DESC");
    if (query.status)
      qb.andWhere("incident.status = :status", { status: query.status });
    if (query.severity)
      qb.andWhere("incident.severity = :severity", {
        severity: query.severity,
      });
    if (query.dateFrom)
      qb.andWhere("incident.created_at >= :dateFrom", {
        dateFrom: query.dateFrom,
      });
    if (query.dateTo)
      qb.andWhere("incident.created_at <= :dateTo", { dateTo: query.dateTo });
    if (query.search) {
      qb.andWhere(
        "(incident.title ILIKE :s OR incident.description ILIKE :s)",
        { s: `%${query.search}%` },
      );
    }
    if (query.assigneeId) {
      qb.andWhere(
        `incident.id IN (
           SELECT ia.incident_id FROM incident_assignments ia
           WHERE ia.assignee_id = :assigneeId
             AND ia.assigned_at = (SELECT MAX(ia2.assigned_at) FROM incident_assignments ia2 WHERE ia2.incident_id = ia.incident_id)
         )`,
        { assigneeId: query.assigneeId },
      );
    }

    const [rows, total] = await qb
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();
    const assignees = await this.currentAssignees(rows.map((r) => r.id));
    return {
      data: rows.map((r) => this.present(r, assignees.get(r.id) || null)),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async getDetails(id: string) {
    const incident = await this.incidentsRepo.findOne({
      where: { id },
      relations: { creator: true, event: true, prediction: true },
    });
    if (!incident) throw new NotFoundException("Incident not found.");

    const assignments = await this.assignmentsRepo.find({
      where: { incidentId: id },
      relations: { assignee: true, assigner: true },
      order: { assignedAt: "DESC" },
    });
    const comments = await this.commentsRepo.find({
      where: { incidentId: id },
      relations: { author: true },
      order: { createdAt: "ASC" },
    });

    return {
      ...this.present(incident, assignments[0] || null),
      assignments: assignments.map((a) => ({
        ...a,
        assignee: a.assignee
          ? {
              id: a.assignee.id,
              fullName: a.assignee.fullName,
              email: a.assignee.email,
            }
          : undefined,
        assigner: a.assigner
          ? {
              id: a.assigner.id,
              fullName: a.assigner.fullName,
              email: a.assigner.email,
            }
          : undefined,
      })),
      comments: comments.map((c) => ({
        ...c,
        author: c.author
          ? {
              id: c.author.id,
              fullName: c.author.fullName,
              email: c.author.email,
            }
          : undefined,
      })),
    };
  }

  async update(
    id: string,
    dto: UpdateIncidentDto,
    actor: AuthenticatedUser,
    ipAddress?: string | null,
  ) {
    const incident = await this.incidentsRepo.findOne({ where: { id } });
    if (!incident) throw new NotFoundException("Incident not found.");

    if (dto.status && dto.status !== incident.status) {
      assertStatusTransition(incident.status, dto.status);
    }
    const previousStatus = incident.status;
    if (dto.title) incident.title = dto.title.trim();
    if (dto.description !== undefined)
      incident.description = dto.description.trim() || null;
    if (dto.severity) incident.severity = dto.severity as IncidentSeverity;
    if (dto.status) {
      incident.status = dto.status;
      if (dto.status === IncidentStatus.RESOLVED)
        incident.resolvedAt = new Date();
      if (
        dto.status === IncidentStatus.REOPENED ||
        dto.status === IncidentStatus.INVESTIGATING
      ) {
        incident.resolvedAt = null;
      }
    }
    await this.incidentsRepo.save(incident);

    if (dto.status && dto.status !== previousStatus) {
      await this.audit.record({
        actorId: actor.userId,
        action: "incident.status_changed",
        entityType: "incident",
        entityId: id,
        metadata: { from: previousStatus, to: dto.status },
        ipAddress,
      });
    }
    return this.getDetails(id);
  }

  async assign(
    id: string,
    dto: AssignIncidentDto,
    actor: AuthenticatedUser,
    ipAddress?: string | null,
  ) {
    const incident = await this.incidentsRepo.findOne({ where: { id } });
    if (!incident) throw new NotFoundException("Incident not found.");
    const assignee = await this.assertAssignable(dto.assigneeId);

    const assignment = await this.dataSource.transaction(async (manager) => {
      const saved = await manager.save(
        manager.create(IncidentAssignment, {
          incidentId: id,
          assigneeId: assignee.id,
          assignedBy: actor.userId,
          note: dto.note?.trim() || null,
        }),
      );
      await this.notifications.createForUser(
        assignee.id,
        "incident.assigned",
        `Incident "${incident.title}" was assigned to you.`,
        id,
        manager,
      );
      return saved;
    });

    await this.audit.record({
      actorId: actor.userId,
      action: "incident.assigned",
      entityType: "incident",
      entityId: id,
      metadata: { assigneeId: assignee.id, assignmentId: assignment.id },
      ipAddress,
    });
    return this.getDetails(id);
  }

  async addComment(
    id: string,
    dto: CreateCommentDto,
    actor: AuthenticatedUser,
  ) {
    const incident = await this.incidentsRepo.findOne({ where: { id } });
    if (!incident) throw new NotFoundException("Incident not found.");

    const comment = await this.commentsRepo.save(
      this.commentsRepo.create({
        incidentId: id,
        authorId: actor.userId,
        body: dto.body.trim(),
      }),
    );

    // Notify the current assignee (if someone else) that there is new investigation activity.
    const assignees = await this.currentAssignees([id]);
    const current = assignees.get(id);
    if (current && current.assigneeId !== actor.userId) {
      await this.notifications.createForUser(
        current.assigneeId,
        "incident.comment",
        `New comment on incident "${incident.title}".`,
        id,
      );
    }

    const saved = await this.commentsRepo.findOne({
      where: { id: comment.id },
      relations: { author: true },
    });
    return saved
      ? {
          ...saved,
          author: saved.author
            ? {
                id: saved.author.id,
                fullName: saved.author.fullName,
                email: saved.author.email,
              }
            : undefined,
        }
      : comment;
  }
}
