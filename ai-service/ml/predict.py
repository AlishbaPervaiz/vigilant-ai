# Purpose: CLI prediction helper. Loads the trained artifact and prints predicted labels for a CSV file.
# Example: python -m ml.predict (defaults to ../sample-data/sample-network-events.csv)
# Connects to: ml/data.py (header normalization), app/utils/preprocessing.py (same cleaning as the service).
import argparse
from collections import Counter
from pathlib import Path

import joblib
import pandas as pd

from ml.data import AI_SERVICE_ROOT, _normalize_columns
from app.utils.preprocessing import clean_feature_frame

MODEL_PATH = AI_SERVICE_ROOT / "ml" / "models" / "vigilant_model.joblib"
DEFAULT_INPUT = AI_SERVICE_ROOT.parent / "sample-data" / "sample-network-events.csv"


def main() -> None:
    parser = argparse.ArgumentParser(description="Predict traffic labels for a CSV using the trained model.")
    parser.add_argument("--input", default=str(DEFAULT_INPUT), help="CSV file with the model feature columns.")
    args = parser.parse_args()

    if not MODEL_PATH.exists():
        raise SystemExit(f"Model file not found: {MODEL_PATH}. Run `python -m ml.train` first.")
    artifact = joblib.load(MODEL_PATH)
    pipeline = artifact["pipeline"] if isinstance(artifact, dict) else artifact
    feature_names = list(artifact.get("feature_names") or getattr(pipeline, "feature_names_in_", []))
    model_version = artifact.get("model_version", "unknown") if isinstance(artifact, dict) else "unknown"

    frame = _normalize_columns(pd.read_csv(args.input, low_memory=False))
    cleaned = clean_feature_frame(frame, feature_names)
    predictions = [str(v) for v in pipeline.predict(cleaned)]

    print(f"Model version: {model_version}")
    print(f"Predictions for {len(predictions)} rows from {args.input}:")
    for label, count in Counter(predictions).most_common():
        print(f"  {label}: {count}")


if __name__ == "__main__":
    main()
