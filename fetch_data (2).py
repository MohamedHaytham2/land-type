"""Download the Statlog Landsat Satellite files used by train.py."""
import io
import sys
import urllib.request
import zipfile
from pathlib import Path

URL = "https://archive.ics.uci.edu/static/public/146/statlog+landsat+satellite.zip"
ROOT = Path(__file__).resolve().parent


def main():
    if (ROOT / "sat.trn").exists() and (ROOT / "sat.tst").exists():
        print("sat.trn and sat.tst already here")
        return
    print("downloading ...")
    raw = urllib.request.urlopen(URL, timeout=60).read()
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        for name in ("sat.trn", "sat.tst"):
            (ROOT / name).write_bytes(z.read(name))
            print(f"wrote {name}")


if __name__ == "__main__":
    sys.exit(main())
