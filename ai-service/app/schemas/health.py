# Purpose: Response schema for GET /health (status + whether the model is actually loaded).
# Connects to: app/api/routes.py, backend health diagnostics.
from pydantic import BaseModel


class HealthResponse(BaseModel):
    status: str
    modelLoaded: bool
    modelStatus: str  # "loaded" | "model_missing"
    modelName: str | None = None
    modelVersion: str | None = None
