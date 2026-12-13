# Purpose: Loads the trained pipeline once at startup and serves batch predictions.
# If the model file is missing the service still starts: /health reports model_missing and
# /predict returns HTTP 503 (handled in app/api/routes.py). Connects to: routes.py, preprocessing.py.
import logging
from pathlib import Path
from typing import Dict, List, Optional

import joblib
import numpy as np

from app.core.config import get_settings
from app.schemas.prediction import PredictionItem
from app.utils.preprocessing import predict_proba_with_pipeline, predict_with_pipeline, records_to_frame

logger = logging.getLogger(__name__)


class ModelMissingError(RuntimeError):
    """Raised when prediction is requested but no model artifact is loaded."""


class PredictionService:
    def __init__(self, model_path: Optional[Path] = None):
        self.model_path = model_path or get_settings().resolved_model_path()
        self.pipeline = None
        self.feature_names: List[str] = []
        self.model_name: Optional[str] = None
        self.model_version: Optional[str] = None
        self.classes: List[str] = []
        self.load_error: Optional[str] = None

    @property
    def model_loaded(self) -> bool:
        return self.pipeline is not None

    def load(self) -> bool:
        """Load the joblib artifact. Supports an artifact dict (preferred) or a bare pipeline."""
        if not self.model_path.exists():
            self.load_error = f"Model file not found: {self.model_path}"
            logger.warning(self.load_error)
            return False
        try:
            artifact = joblib.load(self.model_path)
        except Exception as exc:  # corrupt file / version mismatch -> report missing, keep serving /health
            self.load_error = f"Could not load model file {self.model_path}: {exc}"
            logger.error(self.load_error)
            return False

        if isinstance(artifact, dict) and "pipeline" in artifact:
            self.pipeline = artifact["pipeline"]
            self.feature_names = list(artifact.get("feature_names") or [])
            self.model_name = artifact.get("model_name")
            self.model_version = artifact.get("model_version")
            self.classes = list(artifact.get("classes") or [])
        else:
            self.pipeline = artifact
            self.feature_names = list(getattr(artifact, "feature_names_in_", []) or [])
        if not self.feature_names and hasattr(self.pipeline, "feature_names_in_"):
            self.feature_names = list(self.pipeline.feature_names_in_)
        logger.info("Loaded model %s (%s) with %d features", self.model_name, self.model_version, len(self.feature_names))
        return True

    def validate_features(self, features: Dict[str, float]) -> None:
        """Reject missing or non-finite feature values before they reach the model."""
        missing = [name for name in self.feature_names if name not in features]
        if missing:
            raise ValueError(f"Missing required features: {', '.join(missing[:10])}")
        for name in self.feature_names:
            value = features[name]
            if value is None or not np.isfinite(value):
                raise ValueError(f"Feature '{name}' must be a finite number.")

    def predict(self, records: List[Dict]) -> List[PredictionItem]:
        """Predict labels (+ model confidence where available) for records shaped {id, features}."""
        if not self.model_loaded:
            raise ModelMissingError(self.load_error or "Model is not loaded.")
        for record in records:
            self.validate_features(record["features"])
        frame = records_to_frame([r["features"] for r in records], self.feature_names)
        labels = predict_with_pipeline(self.pipeline, frame)
        probabilities = predict_proba_with_pipeline(self.pipeline, frame)

        items: List[PredictionItem] = []
        for index, record in enumerate(records):
            confidence = None
            if probabilities is not None:
                confidence = float(np.max(probabilities[index]))
                confidence = min(max(confidence, 0.0), 1.0)
            items.append(
                PredictionItem(id=str(record["id"]), predictedLabel=labels[index], confidence=confidence)
            )
        return items


_service: Optional[PredictionService] = None


def get_prediction_service() -> PredictionService:
    """Process-wide singleton: the model is loaded once, at first use/startup."""
    global _service
    if _service is None:
        _service = PredictionService()
        _service.load()
    return _service
