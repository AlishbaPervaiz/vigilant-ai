// Purpose: DTO interfaces for the FastAPI /predict response contract (NestJS -> Python).
// AnalysisService validates every field before saving anything (see validateAiResponse).
// Connects to: ai-service/app/schemas/prediction.py (same JSON shape), AnalysisService.
export interface AiPredictionItem {
  id: string;
  predictedLabel: string;
  confidence: number | null;
}

export interface AiPredictResponse {
  predictions: AiPredictionItem[];
  modelName: string;
  modelVersion: string;
  recordCount: number;
  processingTimeMs: number;
}

export interface AiPredictRequestRecord {
  id: string;
  features: Record<string, number>;
}
