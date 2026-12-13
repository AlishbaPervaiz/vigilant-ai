# Purpose: Model evaluation. Computes accuracy/precision/recall/F1 (macro AND weighted), per-class
# performance, confusion matrix, benign false-positive behaviour and inference time from REAL runs
# only, then writes ml/models/metrics.json + evaluation_report.md. Connects to: train.py, data.py.
import json
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, List

import joblib
from sklearn.metrics import accuracy_score, classification_report, confusion_matrix, precision_recall_fscore_support

AI_SERVICE_ROOT = Path(__file__).resolve().parents[1]
MODELS_DIR = AI_SERVICE_ROOT / "ml" / "models"
MODEL_PATH = MODELS_DIR / "vigilant_model.joblib"


def compute_metrics(y_true, y_pred, labels: List[str], inference_time_ms: float) -> Dict:
    """All metrics are computed from the given predictions - nothing is invented or hard-coded."""
    precision_macro, recall_macro, f1_macro, _ = precision_recall_fscore_support(
        y_true, y_pred, labels=labels, average="macro", zero_division=0
    )
    precision_w, recall_w, f1_w, _ = precision_recall_fscore_support(
        y_true, y_pred, labels=labels, average="weighted", zero_division=0
    )
    report = classification_report(y_true, y_pred, labels=labels, zero_division=0, output_dict=True)
    matrix = confusion_matrix(y_true, y_pred, labels=labels)

    benign_fp_rate = None
    if "BENIGN" in labels:
        benign_index = labels.index("BENIGN")
        benign_total = int(matrix[benign_index].sum())
        if benign_total > 0:
            benign_fp_rate = float(benign_total - int(matrix[benign_index][benign_index])) / float(benign_total)

    return {
        "accuracy": float(accuracy_score(y_true, y_pred)),
        "precision_macro": float(precision_macro),
        "recall_macro": float(recall_macro),
        "f1_macro": float(f1_macro),
        "precision_weighted": float(precision_w),
        "recall_weighted": float(recall_w),
        "f1_weighted": float(f1_w),
        "per_class": {
            label: {
                "precision": float(report[label]["precision"]),
                "recall": float(report[label]["recall"]),
                "f1": float(report[label]["f1-score"]),
                "support": int(report[label]["support"]),
            }
            for label in labels
        },
        "confusion_matrix": {
            "labels": labels,
            "matrix": [[int(v) for v in row] for row in matrix.tolist()],
        },
        "benign_false_positive_rate": benign_fp_rate,
        "inference_time_ms_for_test_set": float(inference_time_ms),
        "test_set_size": int(len(y_true)),
    }


def write_evaluation_outputs(metrics: Dict, model_version: str, dataset_name: str, is_synthetic: bool, out_dir: Path = MODELS_DIR) -> None:
    out_dir.mkdir(parents=True, exist_ok=True)
    payload = {
        "model_version": model_version,
        "dataset_name": dataset_name,
        "synthetic_demo": bool(is_synthetic),
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "metrics": metrics,
    }
    (out_dir / "metrics.json").write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")

    warning = ""
    if is_synthetic:
        warning = (
            "> **SYNTHETIC DEMO RESULTS** - produced from the labeled synthetic demo dataset, "
            "NOT from CIC-IDS2017. Do not present these numbers as real dataset performance.\n\n"
        )
    lines = [
        "# Vigilant AI model evaluation report",
        "",
        warning.rstrip(),
        f"- Model version: `{model_version}`",
        f"- Dataset: {dataset_name}",
        f"- Test set size: {metrics['test_set_size']}",
        f"- Inference time for the whole test set: {metrics['inference_time_ms_for_test_set']:.1f} ms",
        "",
        "## Headline metrics",
        "",
        "| Metric | Value |",
        "| --- | --- |",
        f"| Accuracy | {metrics['accuracy']:.4f} |",
        f"| Precision (macro) | {metrics['precision_macro']:.4f} |",
        f"| Recall (macro) | {metrics['recall_macro']:.4f} |",
        f"| F1 (macro) | {metrics['f1_macro']:.4f} |",
        f"| Precision (weighted) | {metrics['precision_weighted']:.4f} |",
        f"| Recall (weighted) | {metrics['recall_weighted']:.4f} |",
        f"| F1 (weighted) | {metrics['f1_weighted']:.4f} |",
        f"| Benign false-positive rate | {metrics['benign_false_positive_rate'] if metrics['benign_false_positive_rate'] is None else format(metrics['benign_false_positive_rate'], '.4f')} |",
        "",
        "## Per-class performance",
        "",
        "| Class | Precision | Recall | F1 | Support |",
        "| --- | --- | --- | --- | --- |",
    ]
    for label, values in metrics["per_class"].items():
        lines.append(
            f"| {label} | {values['precision']:.4f} | {values['recall']:.4f} | {values['f1']:.4f} | {values['support']} |"
        )
    lines += [
        "",
        "## Confusion matrix (rows = actual, columns = predicted)",
        "",
        "| Actual \\ Predicted | " + " | ".join(metrics["confusion_matrix"]["labels"]) + " |",
        "| --- | " + " | ".join("---" for _ in metrics["confusion_matrix"]["labels"]) + " |",
    ]
    for label, row in zip(metrics["confusion_matrix"]["labels"], metrics["confusion_matrix"]["matrix"]):
        lines.append(f"| {label} | " + " | ".join(str(int(v)) for v in row) + " |")
    lines += [
        "",
        "Generated by `python -m ml.evaluate` / `python -m ml.train` from a real model run.",
        "",
    ]
    (out_dir / "evaluation_report.md").write_text("\n".join(lines), encoding="utf-8")


def evaluate_saved_model() -> Dict:
    """Re-evaluate the saved artifact on the same deterministic held-out split used in training."""
    from ml.data import load_dataset, stratified_split

    if not MODEL_PATH.exists():
        raise FileNotFoundError(f"Model file not found: {MODEL_PATH}. Run `python -m ml.train` first.")
    artifact = joblib.load(MODEL_PATH)
    pipeline = artifact["pipeline"] if isinstance(artifact, dict) else artifact
    frame, info = load_dataset()
    _x_train, x_test, _y_train, y_test = stratified_split(frame, info["feature_columns"], info["label_column"])
    started = time.perf_counter()
    y_pred = [str(v) for v in pipeline.predict(x_test)]
    elapsed_ms = (time.perf_counter() - started) * 1000
    metrics = compute_metrics(list(y_test), y_pred, info["classes"], elapsed_ms)
    write_evaluation_outputs(metrics, info["model_version"], info["dataset_name"], bool(info["is_synthetic"]))
    return metrics


def main() -> None:
    metrics = evaluate_saved_model()
    print(f"Accuracy: {metrics['accuracy']:.4f} | F1 macro: {metrics['f1_macro']:.4f} | F1 weighted: {metrics['f1_weighted']:.4f}")
    print(f"Wrote {MODELS_DIR / 'metrics.json'} and {MODELS_DIR / 'evaluation_report.md'}")


if __name__ == "__main__":
    main()
