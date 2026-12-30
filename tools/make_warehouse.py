"""Puts the simulator in one file for the browser. Run this after every change in warehouse/:

    python3 tools/make_warehouse.py
"""
import json
from pathlib import Path

ROOT = Path(__file__).parent.parent
FILES = ["__init__", "config", "simulate", "catalog", "layout", "schema", "story"]


def bundle():
    rows = [json.dumps([f + ".py", (ROOT / "warehouse" / (f + ".py")).read_text()]) for f in FILES]
    return "[\n" + ",\n".join(rows) + "\n]\n"


if __name__ == "__main__":
    (ROOT / "public/warehouse.json").write_text(bundle())
    print("public/warehouse.json is up to date")
