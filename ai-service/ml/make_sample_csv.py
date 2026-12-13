# Purpose: build sample-data/sample-network-events.csv from the real CIC-IDS2017 CSVs in ml/data/raw.
# Run from ai-service/:  python -m ml.make_sample_csv
import json

import numpy as np
import pandas as pd

from ml.data import AI_SERVICE_ROOT, RAW_DIR, LABEL_MAP

SCHEMA_PATH = AI_SERVICE_ROOT / "ml" / "models" / "feature_schema.json"
OUT_PATH = AI_SERVICE_ROOT.parent / "sample-data" / "sample-network-events.csv"
PER_CLASS = 10

schema = json.loads(SCHEMA_PATH.read_text(encoding="utf-8"))
features = [f["name"] for f in schema["feature_columns"]]
core = list(schema["core_columns"].values())

frames = []
for path in sorted(RAW_DIR.glob("*.csv")):
    df = pd.read_csv(path, low_memory=False)
    df.columns = [str(c).strip() for c in df.columns]
    df["Label"] = df["Label"].astype(str).str.strip().replace(LABEL_MAP)
    frames.append(df)

data = pd.concat(frames, ignore_index=True)
data = data[core + features + ["Label"]]
data = data.replace([np.inf, -np.inf], np.nan).dropna()

parts = [g.sample(n=min(len(g), PER_CLASS), random_state=7) for _, g in data.groupby("Label")]
out = pd.concat(parts).sample(frac=1, random_state=7)

OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
out.to_csv(OUT_PATH, index=False)
print(f"Wrote {len(out)} rows, {len(out.columns)} columns to {OUT_PATH}")
print(out["Label"].value_counts().to_string())