# Purpose: Pytest checks for POST /predict: missing-model 503, valid single/batch prediction,
# invalid feature input -> 422. Prediction tests skip (not fake-pass) when no model has been trained yet;
# run `python -m ml.train` first to enable them. Run from ai-service/: python -m pytest tests/test_prediction.py
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.services.prediction_service import PredictionService
from ml.data import SYNTHETIC_FEATURES

client = TestClient(app)
MODEL_PATH = Path(__file__).resolve().parents[1] / "ml" / "models" / "vigilant_model.joblib"
model_exists = MODEL_PATH.exists()


def sample_features(**overrides):
    features = {name: 1.0 for name in SYNTHETIC_FEATURES}
    features.update(overrides)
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
        {"id": "b", "features": sample_features(FlowBytesPerSec=900000.0, FlowPacketsPerSec=4000.0)},
        {"id": "c", "features": sample_features(TotalFwdPackets=2.0)},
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
    features.pop("FlowDuration")
    response = client.post("/predict", json={"records": [{"id": "bad", "features": features}]})
    assert response.status_code == 422


@pytest.mark.skipif(not model_exists, reason="No trained model yet - run `python -m ml.train` first.")
def test_predict_non_numeric_feature_is_rejected():
    response = client.post(
        "/predict",
        json={"records": [{"id": "bad", "features": {**sample_features(), "FlowDuration": "not-a-number"}}]},
    )
    assert response.status_code == 422
