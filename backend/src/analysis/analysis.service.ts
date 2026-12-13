// Purpose: AnalysisService. Triggers AI analysis for an upload batch by calling the FastAPI service
// in chunks, validates every returned prediction, and saves predictions atomically per chunk.
// Connects to: AnalysisController, NetworkEvents (stored features), ai-service POST /predict,
// frontend ThreatAnalysis page. If the AI service is down the batch is marked failed and the
// stored events are untouched (never lost, never partially corrupted for a chunk).
import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import axios, { AxiosError } from 'axios';
import { Prediction } from './entities/prediction.entity';
import { AnalysisStatus, UploadBatch } from '../network-events/entities/upload-batch.entity';
import { NetworkEvent } from '../network-events/entities/network-event.entity';
import { DATASET_SCHEMA } from '../network-events/network-events.service';
import type { AiPredictResponse } from './dto/prediction-response.dto';
import { PredictionFilterDto } from './dto/prediction-filter.dto';
import { AuditService } from '../audit/audit.service';
import type { AuthenticatedUser } from '../common/decorators/current-user.decorator';

const MAX_RETRIES = 2; // additional attempts after the first, only for network/502/503 failures

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

@Injectable()
export class AnalysisService {
  private readonly logger = new Logger(AnalysisService.name);

  constructor(
    @InjectRepository(Prediction) private readonly predictionsRepo: Repository<Prediction>,
    @InjectRepository(UploadBatch) private readonly batchesRepo: Repository<UploadBatch>,
    @InjectRepository(NetworkEvent) private readonly eventsRepo: Repository<NetworkEvent>,
    private readonly dataSource: DataSource,
    private readonly audit: AuditService,
  ) {}

  private aiBaseUrl(): string {
    return (process.env.AI_SERVICE_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '');
  }

  private aiTimeoutMs(): number {
    const v = Number(process.env.AI_REQUEST_TIMEOUT_MS || 30000);
    return Number.isFinite(v) && v > 0 ? v : 30000;
  }

  private batchSize(): number {
    const v = Number(process.env.AI_BATCH_SIZE || 500);
    return Number.isFinite(v) && v > 0 ? Math.min(v, 5000) : 500;
  }

  /** POST one chunk to FastAPI, retrying only transient failures (network error / 502 / 503). */
  private async callAiPredict(
    records: Array<{ id: string; features: Record<string, number> }>,
  ): Promise<AiPredictResponse> {
    let lastError: unknown = null;
    for (let attempt = 0; attempt <= MAX_RETRIES; attempt += 1) {
      try {
        const response = await axios.post(`${this.aiBaseUrl()}/predict`, { records }, {
          timeout: this.aiTimeoutMs(),
          headers: { 'Content-Type': 'application/json' },
        });
        return response.data as AiPredictResponse;
      } catch (error) {
        lastError = error;
        const status = error instanceof AxiosError ? error.response?.status : undefined;
        const retryable = status === undefined || status === 502 || status === 503;
        if (!retryable || attempt === MAX_RETRIES) {
          const detail =
            status === 503
              ? 'AI model is not loaded on the AI service (HTTP 503). Train the model (python -m ml.train) and restart the AI service.'
              : status
                ? `AI service returned HTTP ${status}.`
                : 'Could not reach the AI service.';
          throw new BadGatewayException(detail);
        }
        await sleep(400 * (attempt + 1));
      }
    }
    throw lastError instanceof Error ? lastError : new BadGatewayException('AI service unavailable.');
  }

  /** Validate shape/count/ids/labels/scores of the AI response before anything is saved. */
  private validateAiResponse(
    data: AiPredictResponse,
    expectedIds: string[],
  ): Array<{ eventId: string; predictedLabel: string; confidence: number | null }> {
    if (!data || !Array.isArray(data.predictions)) {
      throw new BadGatewayException('AI service returned an invalid response (missing predictions).');
    }
    if (data.predictions.length !== expectedIds.length) {
      throw new BadGatewayException(
        `AI service returned ${data.predictions.length} predictions for ${expectedIds.length} records.`,
      );
    }
    const expected = new Set(expectedIds);
    const seen = new Set<string>();
    const knownLabels = new Set(DATASET_SCHEMA.classes as unknown as string[]);
    const results: Array<{ eventId: string; predictedLabel: string; confidence: number | null }> = [];

    for (const p of data.predictions) {
      if (!p || typeof p.id !== 'string' || !expected.has(p.id) || seen.has(p.id)) {
        throw new BadGatewayException('AI service returned a prediction with an unknown or duplicate id.');
      }
      seen.add(p.id);
      if (typeof p.predictedLabel !== 'string' || p.predictedLabel.trim() === '') {
        throw new BadGatewayException('AI service returned an empty predicted label.');
      }
      if (knownLabels.size > 0 && !knownLabels.has(p.predictedLabel)) {
        throw new BadGatewayException(`AI service returned an unknown label "${p.predictedLabel}".`);
      }
      let confidence: number | null = null;
      if (p.confidence !== null && p.confidence !== undefined) {
        const c = Number(p.confidence);
        if (!Number.isFinite(c) || c < 0 || c > 1) {
          throw new BadGatewayException('AI service returned a confidence outside the 0..1 range.');
        }
        confidence = c;
      }
      results.push({ eventId: p.id, predictedLabel: p.predictedLabel, confidence });
    }
    return results;
  }

  async triggerAnalysis(batchId: string, actor: AuthenticatedUser, ipAddress?: string | null) {
    const batch = await this.batchesRepo.findOne({ where: { id: batchId } });
    if (!batch) throw new NotFoundException('Upload batch not found.');
    if (batch.analysisStatus === AnalysisStatus.RUNNING) {
      throw new ConflictException('Analysis is already running for this batch.');
    }

    const events = await this.eventsRepo.find({
      where: { batchId },
      order: { rowNumber: 'ASC' },
    });
    if (events.length === 0) {
      throw new BadRequestException('This batch has no valid network events to analyse.');
    }

    batch.analysisStatus = AnalysisStatus.RUNNING;
    batch.analysisStartedAt = new Date();
    batch.analysisCompletedAt = null;
    batch.analysisError = null;
    await this.batchesRepo.save(batch);

    await this.audit.record({
      actorId: actor.userId, action: 'analysis.requested', entityType: 'upload_batch', entityId: batchId,
      metadata: { eventCount: events.length }, ipAddress,
    });

    const chunkSize = this.batchSize();
    let savedCount = 0;
    try {
      for (let i = 0; i < events.length; i += chunkSize) {
        const chunk = events.slice(i, i + chunkSize);
        const records = chunk.map((e) => ({ id: e.id, features: e.features }));
        const aiResponse = await this.callAiPredict(records);
        const validated = this.validateAiResponse(aiResponse, chunk.map((e) => e.id));

        // Atomic per chunk: all predictions of this chunk are saved in one transaction.
        await this.dataSource.transaction(async (manager) => {
          const rows = validated.map((v) =>
            manager.create(Prediction, {
              eventId: v.eventId,
              predictedLabel: v.predictedLabel,
              confidence: v.confidence,
              modelName: aiResponse.modelName || 'unknown',
              modelVersion: aiResponse.modelVersion || 'unknown',
            }),
          );
          await manager.save(Prediction, rows);
        });
        savedCount += validated.length;
      }
    } catch (error) {
      batch.analysisStatus = AnalysisStatus.FAILED;
      batch.analysisCompletedAt = new Date();
      batch.analysisError = (error instanceof Error ? error.message : String(error)).slice(0, 500);
      await this.batchesRepo.save(batch);
      await this.audit.record({
        actorId: actor.userId, action: 'analysis.failed', entityType: 'upload_batch', entityId: batchId,
        metadata: { error: batch.analysisError, savedBeforeFailure: savedCount }, ipAddress,
      });
      if (error instanceof BadGatewayException) throw error;
      throw new BadGatewayException('AI analysis failed. Stored events were kept; see batch analysis_error.');
    }

    batch.analysisStatus = AnalysisStatus.COMPLETED;
    batch.analysisCompletedAt = new Date();
    batch.analysisError = null;
    await this.batchesRepo.save(batch);
    await this.audit.record({
      actorId: actor.userId, action: 'analysis.completed', entityType: 'upload_batch', entityId: batchId,
      metadata: { predictionsSaved: savedCount }, ipAddress,
    });

    return {
      batchId,
      status: batch.analysisStatus,
      predictionsSaved: savedCount,
      analysisStartedAt: batch.analysisStartedAt,
      analysisCompletedAt: batch.analysisCompletedAt,
    };
  }

  async listPredictions(query: PredictionFilterDto) {
    const page = Math.max(1, query.page || 1);
    const limit = Math.min(100, Math.max(1, query.limit || 20));
    const qb = this.predictionsRepo
      .createQueryBuilder('prediction')
      .leftJoinAndSelect('prediction.event', 'event')
      // .orderBy('prediction.created_at', 'DESC');
            .orderBy('prediction.createdAt', 'DESC');
    if (query.predictedLabel) qb.andWhere('prediction.predicted_label = :label', { label: query.predictedLabel });
    if (query.eventId) qb.andWhere('prediction.event_id = :eventId', { eventId: query.eventId });
    if (query.batchId) qb.andWhere('event.batch_id = :batchId', { batchId: query.batchId });
    if (query.dateFrom) qb.andWhere('prediction.created_at >= :dateFrom', { dateFrom: query.dateFrom });
    if (query.dateTo) qb.andWhere('prediction.created_at <= :dateTo', { dateTo: query.dateTo });
    if (query.search) {
      qb.andWhere(
        `(prediction.predicted_label ILIKE :s OR event.source_ip ILIKE :s OR event.destination_ip ILIKE :s)`,
        { s: `%${query.search}%` },
      );
    }

    const [rows, total] = await qb.skip((page - 1) * limit).take(limit).getManyAndCount();
    return {
      data: rows.map((p) => ({
        id: p.id,
        eventId: p.eventId,
        predictedLabel: p.predictedLabel,
        confidence: p.confidence,
        modelName: p.modelName,
        modelVersion: p.modelVersion,
        createdAt: p.createdAt,
        event: p.event
          ? {
              id: p.event.id,
              batchId: p.event.batchId,
              rowNumber: p.event.rowNumber,
              sourceIp: p.event.sourceIp,
              destinationIp: p.event.destinationIp,
              destinationPort: p.event.destinationPort,
              protocol: p.event.protocol,
              originalLabel: p.event.originalLabel,
              eventTimestamp: p.event.eventTimestamp,
            }
          : null,
      })),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }
}
