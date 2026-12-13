# Purpose: Pytest checks for GET /health (service readiness + model-loaded reporting).
# Run from ai-service/:  python -m pytest
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_health_ok_and_reports_model_state():
    response = client.get("/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["modelStatus"] in ("loaded", "model_missing")
    assert body["modelLoaded"] is (body["modelStatus"] == "loaded")
    if body["modelLoaded"]:
        assert body["modelVersion"]


def test_schema_endpoint_responds():
    response = client.get("/schema")
    # Either the shipped schema file is served, or a clear 404 before training.
    assert response.status_code in (200, 404)
    if response.status_code == 200:
        assert "feature_columns" in response.json()
