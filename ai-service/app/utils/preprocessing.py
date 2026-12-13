# Purpose: Shared preprocessing used by BOTH training (ml/train.py) and inference (prediction_service.py),
# so the service can never drift from the training pipeline. Handles infinite values, non-numeric
# coercion and missing-value imputation (imputer is fitted on training data only, inside the Pipeline).
from typing import Dict, Iterable, List

import numpy as np
import pandas as pd


def clean_feature_frame(frame: pd.DataFrame, feature_columns: List[str]) -> pd.DataFrame:
    """Return a numeric DataFrame with exactly `feature_columns` (in order).

    - infinite values -> NaN (later imputed by the fitted SimpleImputer)
    - non-numeric strings -> NaN via coercion
    - missing columns -> all-NaN column (the caller validates presence separately)
    """
    cleaned = pd.DataFrame(index=frame.index)
    for column in feature_columns:
        if column in frame.columns:
            values = pd.to_numeric(frame[column], errors="coerce")
        else:
            values = pd.Series(np.nan, index=frame.index, dtype=float)
        cleaned[column] = values.replace([np.inf, -np.inf], np.nan)
    return cleaned


def records_to_frame(records: Iterable[Dict[str, float]], feature_columns: List[str]) -> pd.DataFrame:
    """Build the model input frame from validated API feature dicts, in the training column order."""
    rows = []
    for record in records:
        rows.append({column: record.get(column, np.nan) for column in feature_columns})
    frame = pd.DataFrame(rows, columns=feature_columns)
    return clean_feature_frame(frame, feature_columns)


def predict_with_pipeline(pipeline, frame: pd.DataFrame) -> List[str]:
    """Single prediction path shared by ml training code and the HTTP service (tested for identity)."""
    return [str(label) for label in pipeline.predict(frame)]


def predict_proba_with_pipeline(pipeline, frame: pd.DataFrame):
    """Return predict_proba if the fitted pipeline supports it, else None (confidence stays null)."""
    if hasattr(pipeline, "predict_proba"):
        probabilities = pipeline.predict_proba(frame)
        return probabilities
    return None
