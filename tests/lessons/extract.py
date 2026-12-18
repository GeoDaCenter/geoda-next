"""Optional independent reproduction from the original GeoDa samples.sqlite."""

import csv
import json
from pathlib import Path
import sqlite3
import sys
import shapely

db, target = map(Path, sys.argv[1:])
target.mkdir(parents=True, exist_ok=True)
with sqlite3.connect(db.resolve().as_uri() + "?mode=ro", uri=True) as con:
    rows = con.execute(
        'SELECT fips,name,bir74,sid74,bir79,sid79,geometry FROM "SIDS NC" ORDER BY ogc_fid'
    )
    names = [c[0] for c in rows.description[:-1]]
    features = [
        dict(
            type="Feature",
            id=row[0],
            properties=dict(zip(names, row[:-1])),
            geometry=shapely.geometry.mapping(shapely.from_wkb(row[-1])),
        )
        for row in rows
    ]
    (target / "sids.geojson").write_text(
        json.dumps(
            dict(type="FeatureCollection", features=features), separators=(",", ":"), allow_nan=False
        )
        + "\n"
    )
    with (target / "spirals.csv").open("w", newline="") as f:
        writer = csv.writer(f, lineterminator="\n")
        writer.writerow(["id", "x", "y", "cl"])
        writer.writerows(con.execute('SELECT ogc_fid,x,y,cl FROM "spirals" ORDER BY ogc_fid'))
