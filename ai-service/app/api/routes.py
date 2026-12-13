# Purpose: HTTP routes for the AI service: GET /health, POST /predict, GET /schema (ADDED endpoint).
# Connects to: app/main.py (router mounted at root), PredictionService, schemas/*.
# /predict returns HTTP 503 when the model file is missing (service still started successfully).
import json
import time
from pathlib import Path

from fastapi import APIRouter, HTTPException

from app.core.config import AI_SERVICE_ROOT, get_settings
from app.schemas.health import HealthResponse
from app.schemas.prediction import PredictRequest, PredictResponse
from app.services.prediction_service import ModelMissingError, get_prediction_service

router = APIRouter()


@router.get("/health", response_model=HealthResponse)
def health() -> HealthResponse:
    service = get_prediction_service()
    return HealthResponse(
        status="ok",
        modelLoaded=service.model_loaded,
        modelStatus="loaded" if service.model_loaded else "model_missing",
        modelName=service.model_name,
        modelVersion=service.model_version,
    )


@router.get("/schema")
def schema():
    """Return the trained model's feature schema (ai-service copy written by ml/train.py)."""
    service = get_prediction_service()
    schema_path = AI_SERVICE_ROOT / "ml" / "models" / "feature_schema.json"
    if schema_path.exists():
        return json.loads(schema_path.read_text(encoding="utf-8"))
    if service.model_loaded:
        return {
            "feature_columns": [{"name": name, "dtype": "float"} for name in service.feature_names],
            "model_name": service.model_name,
            "model_version": service.model_version,
            "classes": service.classes,
        }
    raise HTTPException(status_code=404, detail="Feature schema not found. Run: python -m ml.train")


@router.post("/predict", response_model=PredictResponse)
def predict(payload: PredictRequest) -> PredictResponse:
    service = get_prediction_service()
    settings = get_settings()
    if not service.model_loaded:
        raise HTTPException(
            status_code=503,
            detail={
                "error": "model_missing",
                "message": f"Model file not loaded ({settings.model_path}). Run: python -m ml.train, then restart the AI service.",
            },
        )
    started = time.perf_counter()
    try:
        records = [{"id": r.id, "features": r.features} for r in payload.records]
        predictions = service.predict(records)
    except ModelMissingError as exc:
        raise HTTPException(status_code=503, detail={"error": "model_missing", "message": str(exc)})
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc))

    elapsed_ms = (time.perf_counter() - started) * 1000
    return PredictResponse(
        predictions=predictions,
        modelName=service.model_name or "unknown",
        modelVersion=service.model_version or "unknown",
        recordCount=len(predictions),
        processingTimeMs=round(elapsed_ms, 3),
    )
