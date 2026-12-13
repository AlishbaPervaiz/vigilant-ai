# Purpose: Pytest checks for POST /predict: missing-model 503, valid single/batch prediction,
# invalid feature input -> 422. Prediction tests skip (not fake-pass) when no model has been trained yet;
# run `python -m ml.train` first to enable them. Run from ai-service/: python -m pytest tests/test_prediction.py
# Feature names are read from ml/models/feature_schema.json so the tests follow whichever model was trained.
import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.services.prediction_service import PredictionService

client = TestClient(app)
ROOT = Path(__file__).resolve().parents[1]
MODEL_PATH = ROOT / "ml" / "models" / "vigilant_model.joblib"
SCHEMA_PATH = ROOT / "ml" / "models" / "feature_schema.json"
model_exists = MODEL_PATH.exists() and SCHEMA_PATH.exists()

FEATURE_NAMES = (
    [f["name"] for f in json.loads(SCHEMA_PATH.read_text(encoding="utf-8"))["feature_columns"]]
    if SCHEMA_PATH.exists()
    else []
)


def sample_features(overrides=None):
    features = {name: 1.0 for name in FEATURE_NAMES}
    features.update(overrides or {})
    return features


def test_prediction_service_reports_missing_model(tmp_path):
    service = PredictionService(model_path=tmp_path / "does-not-exist.joblib")
    assert service.load() is False
    assert service.model_loaded is False
    with pytest.raises(Exception):
        service.predict([{"id": "x", "features": sample_features()}])


@pytest.mark.skipif(not model_exists, reason="No trained model yet - run `python -m ml.train` first.")
def test_predict_single_record():
    response = client.post("/predict", json={"records": [{"id": "evt-1", "features": sample_features()}]})
    assert response.status_code == 200
    body = response.json()
    assert body["recordCount"] == 1
    assert body["predictions"][0]["id"] == "evt-1"
    assert body["predictions"][0]["predictedLabel"]
    assert body["modelVersion"]


@pytest.mark.skipif(not model_exists, reason="No trained model yet - run `python -m ml.train` first.")
def test_predict_batch_records():
    records = [
        {"id": "a", "features": sample_features()},
        {"id": "b", "features": sample_features({FEATURE_NAMES[1]: 900000.0, FEATURE_NAMES[2]: 4000.0})},
        {"id": "c", "features": sample_features({FEATURE_NAMES[3]: 2.0})},
    ]
    response = client.post("/predict", json={"records": records})
    assert response.status_code == 200
    body = response.json()
    assert body["recordCount"] == 3
    assert [p["id"] for p in body["predictions"]] == ["a", "b", "c"]
    for prediction in body["predictions"]:
        if prediction["confidence"] is not None:
            assert 0.0 <= prediction["confidence"] <= 1.0


@pytest.mark.skipif(not model_exists, reason="No trained model yet - run `python -m ml.train` first.")
def test_predict_missing_feature_is_rejected():
    features = sample_features()
    features.pop(FEATURE_NAMES[0])
    response = client.post("/predict", json={"records": [{"id": "bad", "features": features}]})
    assert response.status_code == 422


@pytest.mark.skipif(not model_exists, reason="No trained model yet - run `python -m ml.train` first.")
def test_predict_non_numeric_feature_is_rejected():
    response = client.post(
        "/predict",
        json={"records": [{"id": "bad", "features": sample_features({FEATURE_NAMES[0]: "not-a-number"})}]},
    )
    assert response.status_code == 422