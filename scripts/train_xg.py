"""Train a small, transparent non-penalty xG model from StatsBomb Euro 2024 events.

Raw provider data is fetched directly and cached locally (gitignored), never shipped.
Only analytic model coefficients and aggregate evaluation are written to src/data.
"""
from concurrent.futures import ThreadPoolExecutor
import json
import argparse
import csv
import math
from pathlib import Path
from urllib.request import urlopen, Request
import time
import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.model_selection import GroupShuffleSplit
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import brier_score_loss, log_loss, roc_auc_score

ROOT = Path(__file__).resolve().parents[1]
COMMIT = "4b73468fc5b0f1950f9f66fada70ad3a4f9327cb"
BASE = f"https://raw.githubusercontent.com/hudl/open-data/{COMMIT}/data/"
FEATURES = ["distance_yards", "angle_radians", "header", "open_play"]
CACHE = ROOT / ".cache"

def fetch(path):
    local = CACHE / path
    if local.exists():
        return json.loads(local.read_text(encoding="utf-8"))
    for attempt in range(3):
        try:
            with urlopen(Request(BASE + path, headers={"User-Agent": "MatchLens-educational"}), timeout=45) as response:
                content = response.read()
            parsed = json.loads(content)
            local.parent.mkdir(parents=True, exist_ok=True)
            local.write_bytes(content)
            return parsed
        except (OSError, ValueError):
            if attempt == 2:
                raise
            time.sleep(attempt + 1)

def features(event):
    shot = event["shot"]
    x, y = event["location"][:2]
    # StatsBomb pitch is 120x80 yards; goal center (120,40), posts (120,36)/(120,44).
    dx = max(0.01, 120 - x)
    distance = math.hypot(dx, 40 - y)
    angle = abs(math.atan2(44 - y, dx) - math.atan2(36 - y, dx))
    return [distance, angle, float(shot.get("body_part", {}).get("name") == "Head"),
            float(shot.get("type", {}).get("name") == "Open Play")]

def shot_rows(match):
    events = fetch(f"events/{match['match_id']}.json")
    rows = []
    for e in events:
        if e.get("type", {}).get("name") != "Shot" or e.get("period", 0) >= 5:
            continue
        if len(e.get("location", [])) < 2 or "shot" not in e:
            continue
        x, y = e["location"][:2]
        if not (0 <= x <= 120 and 0 <= y <= 80):
            continue
        s = e["shot"]
        if s.get("type", {}).get("name") == "Penalty":
            continue
        rows.append((features(e), int(s.get("outcome", {}).get("name") == "Goal"), f"statsbomb-euro2024:{match['match_id']}"))
    return rows

def load_licensed_shots(path, dataset, source):
    """Accept explicit, normalized licensed/user-authorized shot data. No raw rows are exported."""
    if not dataset.strip() or not source.strip():
        raise ValueError("Dataset name and source/license citation are required.")
    rows = []
    required = {"match_id", "x", "y", "body_part", "shot_type", "outcome", "is_shootout"}
    with Path(path).open(newline="", encoding="utf-8-sig") as stream:
        reader = csv.DictReader(stream)
        if not required.issubset(reader.fieldnames or []):
            raise ValueError(f"CSV must include {sorted(required)}")
        for i, row in enumerate(reader, 2):
            try:
                x, y = float(row["x"]), float(row["y"])
                if not row["match_id"].strip() or not (0 <= x <= 120 and 0 <= y <= 80):
                    raise ValueError("invalid match ID or location")
                if row["is_shootout"].lower() not in {"true","false","1","0"}:
                    raise ValueError("invalid shootout flag")
                if row["body_part"] not in {"Head","Left Foot","Right Foot","Other"}:
                    raise ValueError("unknown body part")
                if row["shot_type"] not in {"Open Play","Free Kick","Corner","Penalty","Other Set Piece"}:
                    raise ValueError("unknown shot type")
                if row["outcome"] not in {"Goal","Saved","Blocked","Off Target","Post","Other Non-Goal"}:
                    raise ValueError("unknown outcome")
                if row["is_shootout"].lower() in {"true","1"} or row["shot_type"] == "Penalty":
                    continue
                event={"location":[x,y],"shot":{"type":{"name":row["shot_type"]},"body_part":{"name":row["body_part"]}}}
                rows.append((features(event),int(row["outcome"]=="Goal"),f"{dataset}:{row['match_id']}"))
            except (ValueError, KeyError, TypeError) as exc:
                raise ValueError(f"{path}, row {i}: {exc}") from exc
    if not rows:
        raise ValueError("No valid non-penalty shots.")
    return rows

def train(extra=()):
    matches = sorted(fetch("matches/55/282.json"), key=lambda m: m["match_id"])
    with ThreadPoolExecutor(max_workers=8) as ex:
        rows = [row for batch in ex.map(shot_rows, matches) for row in batch]
    sources = [{"dataset":"UEFA Euro 2024","source":"StatsBomb Open Data","shots":len(rows)}]
    for path, dataset, source in extra:
        added = load_licensed_shots(path, dataset, source)
        rows.extend(added)
        sources.append({"dataset":dataset,"source":source,"shots":len(added)})
    x = np.array([r[0] for r in rows])
    y = np.array([r[1] for r in rows])
    groups = np.array([r[2] for r in rows])
    train_idx, test_idx = next(GroupShuffleSplit(n_splits=1, test_size=.25, random_state=42).split(x, y, groups))
    assert not set(groups[train_idx]) & set(groups[test_idx])
    pipeline = make_pipeline(StandardScaler(), LogisticRegression(max_iter=1000, random_state=42))
    pipeline.fit(x[train_idx], y[train_idx])
    preds = pipeline.predict_proba(x[test_idx])[:,1]
    baseline = np.full(len(test_idx), y[train_idx].mean())
    def evaluate(p):
        return {"brier": round(float(brier_score_loss(y[test_idx],p)),5),
                "log_loss": round(float(log_loss(y[test_idx],p,labels=[0,1])),5),
                "roc_auc": round(float(roc_auc_score(y[test_idx],p)),5)}
    scaler, model = pipeline.steps[0][1], pipeline.steps[1][1]
    artifact = {"source_commit": COMMIT, "dataset": " + ".join(s["dataset"] for s in sources), "sources": sources,
        "features": FEATURES, "mean": scaler.mean_.tolist(), "scale": scaler.scale_.tolist(),
        "coef": model.coef_[0].tolist(), "intercept": float(model.intercept_[0]),
        "sample": {"matches":len(set(groups)),"shots":len(rows),"train_matches":len(set(groups[train_idx])),
            "test_matches":len(set(groups[test_idx])),"train_shots":len(train_idx),"test_shots":len(test_idx),
            "train_goals":int(y[train_idx].sum()),"test_goals":int(y[test_idx].sum())},
        "evaluation": {"model":evaluate(preds), "constant_baseline":evaluate(baseline)},
        "split":"GroupShuffleSplit by match, seed=42; penalties, shootouts and out-of-bounds locations excluded.",
        "limitations":"Educational logistic regression, not StatsBomb's proprietary model. No defensive pressure, goalkeeper positioning or tracking. Model evaluated on held-out matches, not external competitions."}
    out = ROOT / "src/data/xg-model.json"
    out.parent.mkdir(parents=True,exist_ok=True)
    out.write_text(json.dumps(artifact, indent=2) + "\n",encoding="utf-8")
    print(json.dumps({"sample":artifact["sample"],"evaluation":artifact["evaluation"]},indent=2))

if __name__ == "__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--extra-shots", nargs=3, action="append", default=[],
        metavar=("CSV","DATASET_NAME","SOURCE_LICENSE"), help="Licensed shots already normalized to StatsBomb 120×80; repeat for each dataset.")
    train(parser.parse_args().extra_shots)
