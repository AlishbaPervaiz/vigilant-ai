# Purpose: Dataset loading for training/evaluation (ADDED shared helper used by train.py, evaluate.py, predict.py).
# Real-data path: any CSVs placed in ml/data/raw/ are treated as the real dataset (e.g. CIC-IDS2017
# MachineLearningCVE exports). Their headers are inspected and normalized (leading/trailing spaces
# stripped) instead of assumed. If no usable real CSV exists, a small SYNTHETIC demo dataset is
# generated deterministically and clearly labeled - its metrics must never be presented as CIC-IDS2017 results.
from pathlib import Path
from typing import Dict, List, Tuple

import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split

AI_SERVICE_ROOT = Path(__file__).resolve().parents[1]
RAW_DIR = AI_SERVICE_ROOT / "ml" / "data" / "raw"

SYNTHETIC_MODEL_VERSION = "random-forest-synthetic-demo-v1"
REAL_MODEL_VERSION = "random-forest-cicids2017-v1"
# Real CIC-IDS2017 label names -> the application classes used by the backend/frontend.
LABEL_MAP = {"DDoS": "DoS", "Bot": "Botnet", "Infilteration": "Infiltration"}
# Keeps training small and fast: at most this many rows per label from each CSV file.
MAX_ROWS_PER_CLASS_PER_FILE = 10000
SYNTHETIC_DATASET_NAME = (
    "SYNTHETIC DEMO DATASET (labeled synthetic-demo; replace with real CIC-IDS2017 CSVs "
    "in ai-service/ml/data/raw and re-run training)"
)

# Ordered synthetic-demo feature schema. This is the schema train.py writes to BOTH
# ml/models/feature_schema.json and backend/.../dataset-schema.json when training on synthetic data.
SYNTHETIC_FEATURES: List[str] = [
    "FlowDuration",
    "TotalFwdPackets",
    "TotalBackwardPackets",
    "TotalLengthFwdPackets",
    "TotalLengthBwdPackets",
    "FlowBytesPerSec",
    "FlowPacketsPerSec",
    "FlowIATMean",
    "FlowIATStd",
    "FwdPSHFlags",
    "BwdPSHFlags",
    "FwdUrgFlags",
    "BwdUrgFlags",
    "PSHFlagCount",
    "URGFlagCount",
    "InitWinBytesForward",
    "InitWinBytesBackward",
    "ActiveMean",
    "IdleMean",
]

FLAG_FEATURES = {"FwdPSHFlags", "BwdPSHFlags", "FwdUrgFlags", "BwdUrgFlags", "PSHFlagCount", "URGFlagCount"}

CORE_COLUMNS: Dict[str, str] = {
    "source_ip": "Source IP",
    "destination_ip": "Destination IP",
    "source_port": "Source Port",
    "destination_port": "Destination Port",
    "protocol": "ProtocolName",
    "event_timestamp": "Timestamp",
}

# Human-recognizable aliases used when inspecting a real CSV header (matched case-insensitively, stripped).
CORE_ALIASES: Dict[str, List[str]] = {
    "source_ip": ["source ip", "src ip", "sourceip"],
    "destination_ip": ["destination ip", "dst ip", "dest ip", "destinationip"],
    "source_port": ["source port", "src port", "sourceport"],
    "destination_port": ["destination port", "dst port", "dest port", "destinationport"],
    "protocol": ["protocolname", "protocol", "proto"],
    "event_timestamp": ["timestamp", "flow start", "start time", "time"],
}

IDENTIFIER_COLUMNS = {
    "flow id",
    "flowid",
    "id",
    "source ip",
    "src ip",
    "destination ip",
    "dst ip",
    "dest ip",
    "timestamp",
    "flow start",
    "start time",
    "time",
}

# Benign baseline (mean, std) per synthetic feature, then per-class multipliers/probabilities.
_BASE_STATS: Dict[str, Tuple[float, float]] = {
    "FlowDuration": (120000.0, 60000.0),
    "TotalFwdPackets": (24.0, 10.0),
    "TotalBackwardPackets": (20.0, 9.0),
    "TotalLengthFwdPackets": (8500.0, 3200.0),
    "TotalLengthBwdPackets": (7200.0, 2800.0),
    "FlowBytesPerSec": (95000.0, 30000.0),
    "FlowPacketsPerSec": (180.0, 60.0),
    "FlowIATMean": (5200.0, 1800.0),
    "FlowIATStd": (2100.0, 900.0),
    "InitWinBytesForward": (29000.0, 6000.0),
    "InitWinBytesBackward": (31000.0, 6000.0),
    "ActiveMean": (18000.0, 7000.0),
    "IdleMean": (9000.0, 3500.0),
}

_CLASS_MULTIPLIERS: Dict[str, Dict[str, float]] = {
    "BENIGN": {},
    "DoS": {
        "FlowDuration": 0.35,
        "TotalFwdPackets": 3.4,
        "TotalBackwardPackets": 0.7,
        "TotalLengthFwdPackets": 2.6,
        "FlowBytesPerSec": 4.2,
        "FlowPacketsPerSec": 4.5,
        "FlowIATMean": 0.18,
        "FlowIATStd": 0.3,
        "ActiveMean": 0.4,
        "IdleMean": 0.25,
    },
    "PortScan": {
        "FlowDuration": 0.15,
        "TotalFwdPackets": 0.25,
        "TotalBackwardPackets": 0.2,
        "TotalLengthFwdPackets": 0.2,
        "TotalLengthBwdPackets": 0.15,
        "FlowBytesPerSec": 0.5,
        "FlowPacketsPerSec": 2.2,
        "FlowIATMean": 0.08,
        "FlowIATStd": 0.15,
        "InitWinBytesForward": 0.05,
        "InitWinBytesBackward": 0.05,
    },
    "Botnet": {
        "FlowDuration": 1.7,
        "TotalFwdPackets": 1.5,
        "TotalBackwardPackets": 1.4,
        "FlowIATMean": 0.045,
        "FlowIATStd": 0.12,
        "ActiveMean": 1.6,
        "IdleMean": 0.5,
    },
    "Infiltration": {
        "FlowDuration": 2.1,
        "TotalFwdPackets": 1.9,
        "TotalBackwardPackets": 0.55,
        "TotalLengthFwdPackets": 2.9,
        "TotalLengthBwdPackets": 0.4,
        "FlowBytesPerSec": 1.5,
        "FlowPacketsPerSec": 0.9,
        "IdleMean": 1.8,
    },
}

_FLAG_PROBS: Dict[str, Dict[str, float]] = {
    "BENIGN": {"FwdPSHFlags": 0.25, "BwdPSHFlags": 0.2, "FwdUrgFlags": 0.01, "BwdUrgFlags": 0.01, "PSHFlagCount": 0.3, "URGFlagCount": 0.01},
    "DoS": {"FwdPSHFlags": 0.15, "BwdPSHFlags": 0.1, "FwdUrgFlags": 0.02, "BwdUrgFlags": 0.01, "PSHFlagCount": 0.2, "URGFlagCount": 0.02},
    "PortScan": {"FwdPSHFlags": 0.7, "BwdPSHFlags": 0.65, "FwdUrgFlags": 0.25, "BwdUrgFlags": 0.2, "PSHFlagCount": 0.75, "URGFlagCount": 0.3},
    "Botnet": {"FwdPSHFlags": 0.45, "BwdPSHFlags": 0.4, "FwdUrgFlags": 0.08, "BwdUrgFlags": 0.05, "PSHFlagCount": 0.5, "URGFlagCount": 0.08},
    "Infiltration": {"FwdPSHFlags": 0.4, "BwdPSHFlags": 0.15, "FwdUrgFlags": 0.03, "BwdUrgFlags": 0.01, "PSHFlagCount": 0.45, "URGFlagCount": 0.03},
}


def generate_synthetic_dataframe(n_total: int = 3000, seed: int = 42) -> pd.DataFrame:
    """Deterministic, clearly-labeled SYNTHETIC demo data (only used when no real CSV is present)."""
    rng = np.random.default_rng(seed)
    class_mix = [("BENIGN", 0.50), ("DoS", 0.15), ("PortScan", 0.15), ("Botnet", 0.10), ("Infiltration", 0.10)]
    labels: List[str] = []
    for label, share in class_mix:
        labels.extend([label] * int(round(n_total * share)))
    while len(labels) < n_total:
        labels.append("BENIGN")
    labels_arr = np.array(labels[:n_total])
    rng.shuffle(labels_arr)

    data: Dict[str, object] = {}
    for feature in SYNTHETIC_FEATURES:
        if feature in FLAG_FEATURES:
            probs = np.array([_FLAG_PROBS[label][feature] for label in labels_arr])
            data[feature] = (rng.random(n_total) < probs).astype(float)
        else:
            mean, std = _BASE_STATS[feature]
            values = np.empty(n_total, dtype=float)
            for label in _FLAG_PROBS:
                mask = labels_arr == label
                multiplier = _CLASS_MULTIPLIERS.get(label, {}).get(feature, 1.0)
                values[mask] = rng.normal(loc=mean * multiplier, scale=std * multiplier * 0.35 + 1.0, size=int(mask.sum()))
            data[feature] = np.clip(values, 0.0, None)

    def pick(choices_by_label: Dict[str, List[object]], default: List[object]) -> List[object]:
        out: List[object] = []
        pools: Dict[str, List[object]] = {}
        for label in np.unique(labels_arr):
            pool = choices_by_label.get(str(label), default)
            pools[str(label)] = pool
        for label in labels_arr:
            pool = pools[str(label)]
            out.append(pool[int(rng.integers(0, len(pool)))])
        return out

    data[CORE_COLUMNS["source_ip"]] = [f"192.168.1.{int(v)}" for v in rng.integers(2, 250, n_total)]
    data[CORE_COLUMNS["destination_ip"]] = [f"10.0.0.{int(v)}" for v in rng.integers(2, 250, n_total)]
    data[CORE_COLUMNS["source_port"]] = rng.integers(1024, 65000, n_total)
    data[CORE_COLUMNS["destination_port"]] = pick(
        {
            "BENIGN": [80, 443, 53, 8080, 22],
            "PortScan": [22, 80, 443, 21, 25, 8080, 3389],
            "DoS": [80, 443],
            "Botnet": [443, 8443, 80],
            "Infiltration": [21, 80, 443, 8080],
        },
        [80, 443],
    )
    data[CORE_COLUMNS["protocol"]] = pick(
        {"BENIGN": ["TCP", "TCP", "UDP"], "DoS": ["TCP", "UDP"], "PortScan": ["TCP"], "Botnet": ["TCP", "UDP"], "Infiltration": ["TCP"]},
        ["TCP"],
    )
    base = pd.Timestamp("2024-01-01T00:00:00")
    offsets = rng.integers(0, 60 * 24 * 30, n_total)
    data[CORE_COLUMNS["event_timestamp"]] = [(base + pd.Timedelta(minutes=int(m))).isoformat() for m in offsets]
    data["Label"] = labels_arr

    frame = pd.DataFrame(data)
    ordered = [
        CORE_COLUMNS["source_ip"],
        CORE_COLUMNS["destination_ip"],
        CORE_COLUMNS["source_port"],
        CORE_COLUMNS["destination_port"],
        CORE_COLUMNS["protocol"],
        CORE_COLUMNS["event_timestamp"],
        *SYNTHETIC_FEATURES,
        "Label",
    ]
    return frame[ordered]


def _normalize_columns(frame: pd.DataFrame) -> pd.DataFrame:
    frame = frame.copy()
    frame.columns = [str(c).strip() for c in frame.columns]
    return frame


def _find_label_column(frame: pd.DataFrame) -> str:
    for column in frame.columns:
        if str(column).strip().lower() == "label":
            return str(column)
    raise ValueError("No label column found (expected a column named 'Label').")


def load_real_dataset(raw_dir: Path = RAW_DIR) -> Tuple[pd.DataFrame, Dict]:
    """Inspect and load real CSVs from ml/data/raw. Raises ValueError if none are usable."""
    csvs = sorted(raw_dir.glob("*.csv")) if raw_dir.exists() else []
    frames: List[pd.DataFrame] = []
    for path in csvs:
        frame = _normalize_columns(pd.read_csv(path, low_memory=False))
        label_col = _find_label_column(frame)
        frame = frame.rename(columns={label_col: "Label"})
        frame["Label"] = frame["Label"].astype(str).str.strip().replace(LABEL_MAP)
        frame = pd.concat(
            [g.sample(n=min(len(g), MAX_ROWS_PER_CLASS_PER_FILE), random_state=42) for _, g in frame.groupby("Label")],
            ignore_index=True,
        )
        frames.append(frame)
    if not frames:
        raise ValueError("No CSV files in ml/data/raw.")

    combined = pd.concat(frames, ignore_index=True, sort=False)

    # Map recognized core columns to canonical names; everything else numeric becomes a feature
    # unless it is an identifier column (flow id / IPs / timestamps / ports are core, not features).
    rename: Dict[str, str] = {}
    lower_to_actual = {str(c).strip().lower(): str(c) for c in combined.columns}
    core_canonical_present: Dict[str, str] = {}
    for key, aliases in CORE_ALIASES.items():
        for alias in aliases:
            if alias in lower_to_actual:
                actual = lower_to_actual[alias]
                if actual != "Label":
                    rename[actual] = CORE_COLUMNS[key]
                    core_canonical_present[key] = CORE_COLUMNS[key]
                break
    combined = combined.rename(columns=rename)

    feature_columns: List[str] = []
    for column in combined.columns:
        name = str(column)
        if name == "Label" or name in CORE_COLUMNS.values() or name.strip().lower() in IDENTIFIER_COLUMNS:
            continue
        numeric = pd.to_numeric(combined[name], errors="coerce")
        if numeric.notna().sum() >= max(10, len(combined) * 0.5):
            feature_columns.append(name)
            combined[name] = numeric
    if not feature_columns:
        raise ValueError("No usable numeric feature columns found in the real CSVs.")

    combined["Label"] = combined["Label"].astype(str).str.strip()
    combined = combined[combined["Label"] != ""]
    if len(combined) < 50:
        raise ValueError("Real dataset has too few labeled rows (< 50).")

    info = {
        "dataset_name": "CIC-IDS2017 (MachineLearningCVE CSVs in ai-service/ml/data/raw)",
        "model_version": REAL_MODEL_VERSION,
        "is_synthetic": False,
        "source_files": [p.name for p in csvs],
        "label_column": "Label",
        "feature_columns": feature_columns,
        "core_columns": core_canonical_present,
        "classes": sorted(combined["Label"].unique().tolist()),
    }
    return combined, info


def load_dataset() -> Tuple[pd.DataFrame, Dict]:
    """Prefer a real dataset placed in ml/data/raw/; otherwise fall back to the labeled synthetic demo."""
    try:
        return load_real_dataset()
    except Exception as exc:
        frame = generate_synthetic_dataframe()
        info = {
            "dataset_name": SYNTHETIC_DATASET_NAME,
            "model_version": SYNTHETIC_MODEL_VERSION,
            "is_synthetic": True,
            "fallback_reason": f"No usable real CSV in ml/data/raw ({exc}). Synthetic demo data was generated.",
            "label_column": "Label",
            "feature_columns": list(SYNTHETIC_FEATURES),
            "core_columns": dict(CORE_COLUMNS),
            "classes": sorted(frame["Label"].unique().tolist()),
        }
        return frame, info


def stratified_split(frame: pd.DataFrame, feature_columns: List[str], label_column: str = "Label"):
    """Stratified 80/20 split (falls back to a plain split if a class has a single row).

    Transformations are NOT fitted here: the imputer/scaler fitting happens inside the sklearn
    Pipeline on the training split only (see ml/train.py), which prevents data leakage.
    """
    from app.utils.preprocessing import clean_feature_frame

    x = clean_feature_frame(frame, feature_columns)
    y = frame[label_column].astype(str)
    try:
        return train_test_split(x, y, test_size=0.2, random_state=42, stratify=y)
    except ValueError:
        return train_test_split(x, y, test_size=0.2, random_state=42)
