"""Field: a pixel from a Landsat scene, named by the model.

Standard library server. Routes:
  GET  /                 the page
  GET  /static/<file>    css, js, the Arabic font
  GET  /api/meta         measured numbers
  GET  /api/scene        every held-out pixel, with its truth and its top three
  POST /api/predict      thirty-six band values in, six class scores out
"""
from __future__ import annotations

import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

import joblib
import pandas as pd

ROOT = Path(__file__).parent
STATIC = ROOT / "static"
PORT = 8090

BUNDLE = joblib.load(ROOT / "model.joblib")
MODEL = BUNDLE["model"]
COLUMNS = BUNDLE["columns"]
NAMES = {int(k): v for k, v in BUNDLE["names"].items()}
RESULTS = json.loads((ROOT / "results.json").read_text(encoding="utf-8"))

# A fixed set of test pixels, four per class, so the page always opens on real data.
SAMPLES = []


def load_samples():
    frame = pd.read_csv(ROOT / "sat.tst", sep=r"\s+", header=None,
                        names=COLUMNS + ["label"]).dropna()
    for label, group in frame.groupby("label"):
        for _, row in group.head(4).iterrows():
            SAMPLES.append({
                "bands": [int(v) for v in row[COLUMNS].tolist()],
                "truth": NAMES[int(label)],
            })


load_samples()


def scores(bands: list[int]) -> list[dict]:
    frame = pd.DataFrame([bands], columns=COLUMNS)
    proba = MODEL.predict_proba(frame)[0]
    out = []
    for cls, p in zip(MODEL.classes_, proba):
        out.append({"name": NAMES[int(cls)], "p": round(100 * float(p), 2)})
    out.sort(key=lambda d: -d["p"])
    return out


SCENE = []


def build_scene():
    """Every held-out pixel once, scored, then laid out by class and brightness."""
    frame = pd.read_csv(ROOT / "sat.tst", sep=r"\s+", header=None,
                        names=COLUMNS + ["label"]).dropna()
    proba = MODEL.predict_proba(frame[COLUMNS])
    classes = [NAMES[int(c)] for c in MODEL.classes_]
    for i in range(len(frame)):
        row = frame.iloc[i]
        p = proba[i]
        order = p.argsort()[::-1][:3]
        bands = [int(v) for v in row[COLUMNS].tolist()]
        SCENE.append({
            "b": bands,
            "t": NAMES[int(row["label"])],
            "p": classes[order[0]],
            "c": round(100 * float(p[order[0]]), 1),
            "top": [[classes[o], round(100 * float(p[o]), 1)] for o in order],
            "k": classes[order[0]] == NAMES[int(row["label"])],
            "l": sum(bands[:6]) / 6.0,
        })
    order = {n: i for i, n in enumerate(sorted({r["t"] for r in SCENE}))}
    SCENE.sort(key=lambda r: (order[r["t"]], r["l"]))
    for i, r in enumerate(SCENE):
        r["i"] = i
        del r["l"]


build_scene()


class Field(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *args):
        pass

    def send(self, body, status=200, ctype="application/json; charset=utf-8"):
        if isinstance(body, (dict, list)):
            body = json.dumps(body, ensure_ascii=False)
        if isinstance(body, str):
            body = body.encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        url = urlparse(self.path)
        if url.path in ("/", "/index.html"):
            return self.send((STATIC / "index.html").read_text(encoding="utf-8"),
                             ctype="text/html; charset=utf-8")
        if url.path.startswith("/static/"):
            name = url.path.split("/")[-1]
            target = STATIC / name
            if not target.exists():
                target = ROOT / "fonts" / name
            if not target.exists():
                return self.send({"error": "not found"}, 404)
            if target.suffix == ".ttf":
                return self.send(target.read_bytes(), ctype="font/ttf")
            kind = {"css": "text/css; charset=utf-8",
                    "js": "application/javascript; charset=utf-8"}.get(
                name.rsplit(".", 1)[-1], "text/plain; charset=utf-8")
            return self.send(target.read_text(encoding="utf-8"), ctype=kind)
        if url.path == "/api/meta":
            return self.send({"results": RESULTS})
        if url.path == "/api/scene":
            return self.send({"pixels": SCENE, "names": NAMES})
        return self.send({"error": "not found"}, 404)

    def do_POST(self):
        url = urlparse(self.path)
        if url.path != "/api/predict":
            return self.send({"error": "not found"}, 404)
        length = int(self.headers.get("Content-Length") or 0)
        try:
            payload = json.loads(self.rfile.read(length) or b"{}")
        except json.JSONDecodeError:
            return self.send({"error": "bad json"}, 400)
        bands = payload.get("bands") or []
        if len(bands) != len(COLUMNS):
            return self.send({"error": f"need {len(COLUMNS)} band values"}, 400)
        rows = scores([int(b) for b in bands])
        return self.send({"scores": rows, "top": rows[0], "truth": payload.get("truth")})


def main():
    print(f"Field on http://127.0.0.1:{PORT}")
    ThreadingHTTPServer(("127.0.0.1", PORT), Field).serve_forever()


if __name__ == "__main__":
    main()
