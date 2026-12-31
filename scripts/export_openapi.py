"""Write the OpenAPI snapshot. CI fails if the committed file drifts. Run from backend/:
   .venv/bin/python ../scripts/export_openapi.py [--check]"""
import json
import sys
from pathlib import Path

from app.main import app

OUT = Path(__file__).resolve().parents[1] / "packages" / "contracts" / "openapi.json"
text = json.dumps(app.openapi(), indent=2, sort_keys=True) + "\n"
if "--check" in sys.argv:
    if not OUT.exists() or OUT.read_text() != text:
        sys.exit("openapi.json is out of date; run scripts/export_openapi.py")
else:
    OUT.write_text(text)
