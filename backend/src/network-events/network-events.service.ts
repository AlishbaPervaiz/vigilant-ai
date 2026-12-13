// Purpose: NetworkEventsService. Secure CSV upload (size/type/header/row validation against
// dataset-schema.json), transactional bulk storage, event listing and upload-batch history.
// Connects to: NetworkEventsController (upload/list), AnalysisService (reads stored features),
// frontend CSVUpload + EventTable. Uploads are NEVER lost: a batch row is created first and
// updated with counts/rejections; valid rows are stored even if the AI service is later down.
import {
  BadRequestException,
  Injectable,
  NotFoundException,
  PayloadTooLargeException,
  UnsupportedMediaTypeException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, Repository } from "typeorm";
import { parse } from "csv-parse/sync";
import { NetworkEvent } from "./entities/network-event.entity";
import { AnalysisStatus, UploadBatch } from "./entities/upload-batch.entity";
import { Prediction } from "../analysis/entities/prediction.entity";
import { EventFilterDto } from "./dto/event-filter.dto";
import { AuditService } from "../audit/audit.service";
import type { AuthenticatedUser } from "../common/decorators/current-user.decorator";
import schemaJson from "./schema/dataset-schema.json";

interface DatasetSchema {
  label_column: string;
  classes: string[];
  core_columns: Record<string, string>;
  feature_columns: Array<{ name: string; dtype: string }>;
}

export const DATASET_SCHEMA = schemaJson as unknown as DatasetSchema;
const MAX_FEATURE_ABS = 1e12;
const MAX_REJECTION_REASONS_KEPT = 10;

type CsvRow = Record<string, unknown>;

function normalizeHeader(name: string): string {
  return name.replace(/^\uFEFF/, "").trim();
}

function parseOptionalPort(raw: unknown): number | null | "INVALID" {
  if (raw === undefined || raw === null || String(raw).trim() === "")
    return null;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < 0 || n > 65535) return "INVALID";
  return n;
}

@Injectable()
export class NetworkEventsService {
  constructor(
    @InjectRepository(NetworkEvent)
    private readonly eventsRepo: Repository<NetworkEvent>,
    @InjectRepository(UploadBatch)
    private readonly batchesRepo: Repository<UploadBatch>,
    @InjectRepository(Prediction)
    private readonly predictionsRepo: Repository<Prediction>,
    private readonly dataSource: DataSource,
    private readonly audit: AuditService,
  ) {}

  private maxUploadSize(): number {
    const parsed = Number(process.env.MAX_UPLOAD_SIZE || 10485760);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 10485760;
  }

  async uploadCsv(
    file: Express.Multer.File,
    actor: AuthenticatedUser,
    ipAddress?: string | null,
  ): Promise<Record<string, unknown>> {
    if (!file)
      throw new BadRequestException(
        "A CSV file is required (form field name: file).",
      );
    if (file.buffer.length > this.maxUploadSize()) {
      throw new PayloadTooLargeException(
        `File exceeds the maximum upload size of ${this.maxUploadSize()} bytes.`,
      );
    }
    if (file.buffer.includes(0)) {
      throw new UnsupportedMediaTypeException(
        "File appears to be binary, not a CSV text file.",
      );
    }

    const schema = DATASET_SCHEMA;
    const featureNames = schema.feature_columns.map((f) => f.name);
    const labelColumn = schema.label_column;
    const core = schema.core_columns;

    const batch = await this.batchesRepo.save(
      this.batchesRepo.create({
        fileName: file.originalname || "upload.csv",
        uploadedBy: actor.userId,
        totalRows: 0,
        validRows: 0,
        rejectedRows: 0,
        rejectionSummary: null,
        analysisStatus: AnalysisStatus.PENDING,
        analysisError: null,
      }),
    );

    let records: CsvRow[];
    try {
      records = parse(file.buffer.toString("utf8"), {
        columns: (header: string[]) => header.map(normalizeHeader),
        skip_empty_lines: true,
        trim: true,
      }) as CsvRow[];
    } catch {
      batch.rejectionSummary = { reasons: ["CSV could not be parsed."] };
      await this.batchesRepo.save(batch);
      throw new BadRequestException(
        "CSV could not be parsed. Check the file format and try again.",
      );
    }

    const headers = records.length > 0 ? Object.keys(records[0]) : [];
    const required = [...featureNames, labelColumn];
    const missingColumns = required.filter((c) => !headers.includes(c));
    if (missingColumns.length > 0) {
      batch.rejectionSummary = {
        missingColumns,
        reasons: [`Missing required columns: ${missingColumns.join(", ")}`],
      };
      await this.batchesRepo.save(batch);
      await this.audit.record({
        actorId: actor.userId,
        action: "events.upload_rejected",
        entityType: "upload_batch",
        entityId: batch.id,
        metadata: { fileName: batch.fileName, missingColumns },
        ipAddress,
      });
      throw new BadRequestException(
        `Missing required columns: ${missingColumns.join(", ")}`,
      );
    }

    const valid: Partial<NetworkEvent>[] = [];
    const reasons: string[] = [];
    let rejected = 0;

    records.forEach((row, index) => {
      const rowNumber = index + 2; // CSV line number (header is line 1), human-friendly for analysts.
      const rowReasons: string[] = [];
      const features: Record<string, number> = {};

      for (const name of featureNames) {
        const raw = row[name];
        if (raw === undefined || raw === null || String(raw).trim() === "") {
          rowReasons.push(`Row ${rowNumber}: missing value for ${name}`);
          continue;
        }
        const value = Number(raw);
        if (!Number.isFinite(value))
          rowReasons.push(`Row ${rowNumber}: ${name} is not a finite number`);
        else if (Math.abs(value) > MAX_FEATURE_ABS)
          rowReasons.push(`Row ${rowNumber}: ${name} exceeds allowed range`);
        else features[name] = value;
      }

      const labelRaw = row[labelColumn];
      const originalLabel =
        labelRaw === undefined ||
        labelRaw === null ||
        String(labelRaw).trim() === ""
          ? null
          : String(labelRaw).trim().slice(0, 100);
      if (!originalLabel) rowReasons.push(`Row ${rowNumber}: missing label`);
      else if (!schema.classes.includes(originalLabel)) {
        rowReasons.push(`Row ${rowNumber}: unknown label "${originalLabel}"`);
      }

      const sourcePort = parseOptionalPort(row[core.source_port]);
      const destinationPort = parseOptionalPort(row[core.destination_port]);
      if (sourcePort === "INVALID")
        rowReasons.push(`Row ${rowNumber}: invalid Source Port`);
      if (destinationPort === "INVALID")
        rowReasons.push(`Row ${rowNumber}: invalid Destination Port`);

      let eventTimestamp: Date | null = null;
      const tsRaw = core.event_timestamp
        ? row[core.event_timestamp]
        : undefined;
      if (
        tsRaw !== undefined &&
        tsRaw !== null &&
        String(tsRaw).trim() !== ""
      ) {
        const parsedTs = new Date(String(tsRaw).trim());
        if (Number.isNaN(parsedTs.getTime()))
          rowReasons.push(`Row ${rowNumber}: invalid Timestamp`);
        else eventTimestamp = parsedTs;
      }

      if (rowReasons.length > 0) {
        rejected += 1;
        for (const r of rowReasons) {
          if (reasons.length < MAX_REJECTION_REASONS_KEPT) reasons.push(r);
        }
        return;
      }

      valid.push({
        batchId: batch.id,
        rowNumber,
        sourceIp: core.source_ip
          ? String(row[core.source_ip] ?? "")
              .trim()
              .slice(0, 45) || null
          : null,
        destinationIp: core.destination_ip
          ? String(row[core.destination_ip] ?? "")
              .trim()
              .slice(0, 45) || null
          : null,
        sourcePort: sourcePort === "INVALID" ? null : sourcePort,
        destinationPort: destinationPort === "INVALID" ? null : destinationPort,
        protocol: core.protocol
          ? String(row[core.protocol] ?? "")
              .trim()
              .slice(0, 20) || null
          : null,
        eventTimestamp,
        originalLabel,
        features,
      });
    });

    // Bulk insert in one transaction: either all valid rows are stored or none are.
    await this.dataSource.transaction(async (manager) => {
      for (let i = 0; i < valid.length; i += 500) {
        const chunk = valid
          .slice(i, i + 500)
          .map((v) => manager.create(NetworkEvent, v));
        await manager.save(NetworkEvent, chunk);
      }
    });

    batch.totalRows = records.length;
    batch.validRows = valid.length;
    batch.rejectedRows = rejected;
    batch.rejectionSummary = rejected > 0 ? { reasons } : null;
    await this.batchesRepo.save(batch);

    await this.audit.record({
      actorId: actor.userId,
      action: "events.upload",
      entityType: "upload_batch",
      entityId: batch.id,
      metadata: {
        fileName: batch.fileName,
        totalRows: records.length,
        validRows: valid.length,
        rejectedRows: rejected,
      },
      ipAddress,
    });

    return {
      batchId: batch.id,
      fileName: batch.fileName,
      totalRows: records.length,
      validRows: valid.length,
      rejectedRows: rejected,
      rejectionReasons: reasons,
      analysisStatus: batch.analysisStatus,
    };
  }

  async listEvents(query: EventFilterDto) {
    const page = Math.max(1, query.page || 1);
    const limit = Math.min(100, Math.max(1, query.limit || 20));
    const qb = this.eventsRepo.createQueryBuilder("event");

    if (query.batchId)
      qb.andWhere("event.batch_id = :batchId", { batchId: query.batchId });
    if (query.protocol)
      qb.andWhere("event.protocol ILIKE :protocol", {
        protocol: `%${query.protocol}%`,
      });
    if (query.destinationPort !== undefined) {
      qb.andWhere("event.destination_port = :dp", {
        dp: query.destinationPort,
      });
    }
    if (query.sourceIp)
      qb.andWhere("event.source_ip ILIKE :sip", { sip: `%${query.sourceIp}%` });
    if (query.destinationIp)
      qb.andWhere("event.destination_ip ILIKE :dip", {
        dip: `%${query.destinationIp}%`,
      });
    if (query.dateFrom)
      qb.andWhere(
        "COALESCE(event.event_timestamp, event.created_at) >= :dateFrom",
        { dateFrom: query.dateFrom },
      );
    if (query.dateTo)
      qb.andWhere(
        "COALESCE(event.event_timestamp, event.created_at) <= :dateTo",
        { dateTo: query.dateTo },
      );
    if (query.predictedLabel) {
      qb.andWhere(
        `EXISTS (SELECT 1 FROM predictions p WHERE p.event_id = event.id AND p.predicted_label = :pl)`,
        { pl: query.predictedLabel },
      );
    }
    if (query.search) {
      qb.andWhere(
        `(event.source_ip ILIKE :s OR event.destination_ip ILIKE :s OR event.original_label ILIKE :s OR event.protocol ILIKE :s)`,
        { s: `%${query.search}%` },
      );
    }

    const sortMap: Record<string, string> = {
      createdAt: "event.createdAt",
      eventTimestamp: "event.eventTimestamp",
      destinationPort: "event.destinationPort",
      sourcePort: "event.sourcePort",
      rowNumber: "event.rowNumber",
    };
    const sortDir = query.sortDir === "ASC" ? "ASC" : "DESC";
    qb.orderBy(
      sortMap[query.sortBy || "createdAt"] || "event.createdAt",
      sortDir,
    );

    const [events, total] = await qb
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    // Attach the newest prediction per event (if any) for display/filter context.
    const ids = events.map((e) => e.id);
    const latestByEvent = new Map<string, Prediction>();
    if (ids.length > 0) {
      const preds = await this.predictionsRepo
        .createQueryBuilder("p")
        .where("p.event_id IN (:...ids)", { ids })
        .orderBy("p.createdAt", "DESC")
        .getMany();
      for (const p of preds) {
        if (!latestByEvent.has(p.eventId)) latestByEvent.set(p.eventId, p);
      }
    }

    return {
      data: events.map((e) => ({
        ...e,
        latestPrediction: latestByEvent.get(e.id) || null,
      })),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async listBatches(query: { page?: number; limit?: number; search?: string }) {
    const page = Math.max(1, query.page || 1);
    const limit = Math.min(100, Math.max(1, query.limit || 20));
    const qb = this.batchesRepo
      .createQueryBuilder("batch")
      .leftJoinAndSelect("batch.uploadedByUser", "uploader")
      .orderBy("batch.uploadedAt", "DESC");
    if (query.search)
      qb.andWhere("batch.file_name ILIKE :s", { s: `%${query.search}%` });
    const [data, total] = await qb
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();
    return {
      data: data.map((b) => ({
        ...b,
        uploadedByUser: b.uploadedByUser
          ? {
              id: b.uploadedByUser.id,
              fullName: b.uploadedByUser.fullName,
              email: b.uploadedByUser.email,
            }
          : null,
      })),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async getBatch(id: string): Promise<UploadBatch> {
    const batch = await this.batchesRepo.findOne({
      where: { id },
      relations: { uploadedByUser: true },
    });
    if (!batch) throw new NotFoundException("Upload batch not found.");
    return batch;
  }
}
