# Purpose: Request/response schemas for POST /predict (the NestJS <-> FastAPI contract).
# Field names are camelCase on purpose: they must match backend/src/analysis/dto/prediction-response.dto.ts.
# "confidence" is the model's own confidence score, NOT a guaranteed probability of malicious activity.
from typing import Dict, List, Optional

from pydantic import BaseModel, Field

MAX_RECORDS_PER_REQUEST = 1000


class PredictionRecord(BaseModel):
    id: str
    features: Dict[str, float]


class PredictRequest(BaseModel):
    records: List[PredictionRecord] = Field(max_length=MAX_RECORDS_PER_REQUEST)


class PredictionItem(BaseModel):
    id: str
    predictedLabel: str
    confidence: Optional[float] = None


class PredictResponse(BaseModel):
    predictions: List[PredictionItem]
    modelName: str
    modelVersion: str
    recordCount: int
    processingTimeMs: float
