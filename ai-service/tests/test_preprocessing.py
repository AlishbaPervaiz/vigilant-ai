# Purpose: Pytest checks for shared preprocessing and for TRAINING-path vs SERVICE-path prediction identity.
# The consistency test trains the real pipeline on a small slice of the synthetic demo data and proves
# the HTTP service's prediction function returns identical labels for identical inputs.
# Run from ai-service/:  python -m pytest
import numpy as np
import pandas as pd

from app.services.prediction_service import PredictionService
from app.utils.preprocessing import clean_feature_frame, predict_with_pipeline, records_to_frame
from ml.data import SYNTHETIC_FEATURES, generate_synthetic_dataframe, stratified_split
from ml.train import train_pipeline


def test_clean_feature_frame_replaces_infinity_and_coerces():
    frame = pd.DataFrame(
        {
            "FlowDuration": [1.0, np.inf, "bad"],
            "TotalFwdPackets": [2.0, 3.0, 4.0],
        }
    )
    cleaned = clean_feature_frame(frame, ["FlowDuration", "TotalFwdPackets", "MissingColumn"])
    assert cleaned.loc[0, "FlowDuration"] == 1.0
    assert np.isnan(cleaned.loc[1, "FlowDuration"])  # inf -> NaN (imputer handles it inside the pipeline)
    assert np.isnan(cleaned.loc[2, "FlowDuration"])  # non-numeric -> NaN
    assert cleaned["MissingColumn"].isna().all()


def test_training_path_and_service_path_agree():
    frame = generate_synthetic_dataframe(n_total=600, seed=7)
    x_train, _x_test, y_train, _y_test = stratified_split(frame, SYNTHETIC_FEATURES, "Label")
    pipeline = train_pipeline(x_train, y_train)

    sample_records = [
        {name: float(abs(hash((name, i)) % 1000) / 10.0) for name in SYNTHETIC_FEATURES} for i in range(5)
    ]
    # Training code path:
    training_frame = records_to_frame(sample_records, SYNTHETIC_FEATURES)
    training_labels = predict_with_pipeline(pipeline, training_frame)

    # Service code path (same PredictionService.predict logic, with the pipeline injected):
    service = PredictionService.__new__(PredictionService)
    service.pipeline = pipeline
    service.feature_names = list(SYNTHETIC_FEATURES)
    service.model_name = "RandomForestClassifier"
    service.model_version = "test"
    service.classes = sorted(set(y_train))
    service.load_error = None
    service_items = service.predict(
        [{"id": str(i), "features": record} for i, record in enumerate(sample_records)]
    )
    service_labels = [item.predictedLabel for item in service_items]

    assert training_labels == service_labels


def test_evaluate_writes_metrics_file(tmp_path):
    """compute_metrics + write_evaluation_outputs produce real files from real predictions."""
    from ml.evaluate import compute_metrics, write_evaluation_outputs

    y_true = ["BENIGN", "BENIGN", "DoS", "PortScan"]
    y_pred = ["BENIGN", "DoS", "DoS", "PortScan"]
    metrics = compute_metrics(y_true, y_pred, ["BENIGN", "DoS", "PortScan"], 1.23)
    assert metrics["accuracy"] == 0.75
    write_evaluation_outputs(metrics, "random-forest-synthetic-demo-v1", "SYNTHETIC DEMO", True, out_dir=tmp_path)
    assert (tmp_path / "metrics.json").exists()
    report = (tmp_path / "evaluation_report.md").read_text(encoding="utf-8")
    assert "SYNTHETIC DEMO" in report
