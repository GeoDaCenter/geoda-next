"""M3 A3 kickoff. Build a lossless attribute CSV and a keyed restoration fixture."""
import csv
import hashlib
import json
from pathlib import Path
import sys


def prepare(folder):
    accepted = json.loads((folder / "m2.json").read_bytes())
    if accepted.get("passed") is not True:
        raise ValueError("M2 acceptance required")
    original = Path("assets/demo/Guerry.geojson")
    features = json.loads(original.read_bytes())["features"]
    rows = [f["properties"] for f in features]
    columns = list(rows[0])
    if len(rows) != 85 or len(columns) != 26 or len({r["CODE_DE"] for r in rows}) != 85:
        raise ValueError("Guerry columns or row identity changed")
    types = {}
    for field in columns:
        values = [r[field] for r in rows if r[field] is not None]
        if not values or any(isinstance(v, str) != isinstance(values[0], str) for v in values):
            raise ValueError("ambiguous field: " + field)
        types[field] = "text" if isinstance(values[0], str) else "number"
    # Reverse file order to expose importers that attach values by position.
    target = folder / "M3"
    target.mkdir(exist_ok=True)
    csv_file = target / "Guerry.csv"
    with csv_file.open("w", encoding="utf-8", newline="") as fp:
        writer = csv.DictWriter(fp, fieldnames=columns)
        writer.writeheader()
        writer.writerows(rows[::-1])
    with csv_file.open(encoding="utf-8", newline="") as fp:
        restored = {r["CODE_DE"]: r for r in csv.DictReader(fp)}
    if len(restored) != len(rows):
        raise ValueError("duplicate or missing CSV key")
    for row in rows:
        for field, value in row.items():
            cell = restored[row["CODE_DE"]][field]
            decoded = None if cell == "" else cell if types[field] == "text" else float(cell)
            restored[row["CODE_DE"]][field] = decoded
            if decoded != value:
                raise ValueError("CSV round trip mismatch at " + field)
    for feature in features:
        feature["properties"] = restored[feature["properties"]["CODE_DE"]]
    joined = {"type": "FeatureCollection", "features": features}
    (target / "joined.geojson").write_text(json.dumps(joined, ensure_ascii=False), encoding="utf-8")
    checkpoint = json.loads((folder / "desktop.json").read_bytes())["new axes"]
    fixture = dict(stage="M3", task="A3", source=original.name,
                   sourceSHA256=hashlib.sha256(original.read_bytes()).hexdigest(),
                   attributes=csv_file.name, csvSHA256=hashlib.sha256(csv_file.read_bytes()).hexdigest(),
                   key="CODE_DE", rows=len(rows), fields=types, theme=checkpoint["theme"],
                   selected=checkpoint["keys"], histogram=checkpoint["bins"], statistics=checkpoint["statistics"])
    (target / "fixture.json").write_text(json.dumps(fixture, indent=2, ensure_ascii=False) + "\n")
    print(f"PASS M3 CSV fixture: {len(rows)} rows, {len(columns)} fields, {len(restored)} distinct keys")


if __name__ == "__main__":
    prepare(Path(sys.argv[1]))
