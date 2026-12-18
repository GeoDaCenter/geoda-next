"""Independent Guerry CSV fixture, with reversed order and projected vertices."""
import csv
import json
import math
from pathlib import Path
import sys

folder = Path(sys.argv[1])
features = json.loads(Path("assets/demo/Guerry.geojson").read_bytes())["features"]
assert len(features) == 85
with (folder / "Guerry-points.csv").open("w", encoding="utf-8-sig", newline="") as out:
    w = csv.writer(out, delimiter=";")
    w.writerow([*features[0]["properties"], "East", "North", "Optional", "Note"])
    for i, f in enumerate(reversed(features)):
        p = f["geometry"]["coordinates"]
        while isinstance(p[0], list):
            p = p[0]
        x, y = map(math.radians, p)
        w.writerow([*f["properties"].values(), 6378137 * x, 6378137 * math.asinh(math.tan(y)),
                    i if i % 3 else None, 'source; "Guerry"\n' + f["properties"]["CODE_DE"]])
