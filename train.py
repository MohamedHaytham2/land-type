"""Fit the land-type model on the Statlog Landsat satellite data.

The official split is used as it ships: 4,435 training pixels and 2,000 test
pixels, so the test rows are ones the model never sees.
"""
import json
from pathlib import Path

import joblib
import pandas as pd
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.metrics import accuracy_score, confusion_matrix, f1_score

ROOT = Path(__file__).resolve().parent
COLS = [f"b{i}" for i in range(1, 37)] + ["label"]
# The data ships seven documented classes, but class 6 (very damp grey soil)
# has no rows in either file, so the model is fitted on the six that exist.
NAMES = {
    1: "red soil", 2: "cotton crop", 3: "grey soil", 4: "damp grey soil",
    5: "soil with vegetation stubble", 7: "mixture",
}


def load(path):
    df = pd.read_csv(path, sep=r"\s+", header=None, names=COLS)
    return df.dropna()


def main():
    tr = load(ROOT / "sat.trn")
    te = load(ROOT / "sat.tst")
    X_tr, y_tr = tr[COLS[:-1]], tr["label"].astype(int)
    X_te, y_te = te[COLS[:-1]], te["label"].astype(int)

    model = HistGradientBoostingClassifier(max_iter=400, learning_rate=0.1,
                                           max_depth=8, random_state=11)
    model.fit(X_tr, y_tr)
    pred = model.predict(X_te)

    cm = confusion_matrix(y_te, pred, labels=sorted(NAMES))
    pairs = []
    for i, a in enumerate(sorted(NAMES)):
        for j, b in enumerate(sorted(NAMES)):
            if i != j and cm[i][j] > 0:
                pairs.append({"from": NAMES[a], "to": NAMES[b], "n": int(cm[i][j])})
    pairs.sort(key=lambda p: -p["n"])

    per_class, absent = {}, []
    for k in sorted(NAMES):
        mask = y_te == k
        if not mask.any():
            absent.append(NAMES[k])
            continue
        per_class[NAMES[k]] = round(100 * float((pred[mask] == k).mean()), 1)

    results = {
        "train_rows": int(len(tr)),
        "test_rows": int(len(te)),
        "features": 36,
        "classes": len(NAMES),
        "classes_missing": ["very damp grey soil (class 6, no rows in either file)"],
        "accuracy": round(100 * float(accuracy_score(y_te, pred)), 1),
        "macro_f1": round(100 * float(f1_score(y_te, pred, average="macro")), 1),
        "per_class": per_class,
        "top_confusions": pairs[:4],
        "absent_in_test": absent,
        "majority_baseline": round(100 * float((y_te == y_tr.mode()[0]).mean()), 1),
    }
    (ROOT / "results.json").write_text(json.dumps(results, indent=2) + "\n")
    joblib.dump({"model": model, "columns": COLS[:-1], "names": NAMES}, ROOT / "model.joblib")
    print(json.dumps(results, indent=2))


if __name__ == "__main__":
    main()
