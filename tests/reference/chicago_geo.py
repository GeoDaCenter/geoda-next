"""Rebuild the small teaching extract from the original sample (Shapely 2)."""
from pathlib import Path
import json
import sqlite3
import sys
import shapely

db = Path(sys.argv[1]).resolve()
with sqlite3.connect(db.as_uri() + '?mode=ro', uri=True) as connection:
    query = connection.execute('SELECT ogc_fid,community,medinc,unemprt,lt_high,'
                               'noveh,med_rent,geometry FROM "Chicago Community Areas" ORDER BY ogc_fid')
    columns = [x[0] for x in query.description[:-1]]
    features = [dict(type="Feature", id=str(row[0]), properties=dict(zip(columns, row[:-1])),
                     geometry=shapely.geometry.mapping(shapely.from_wkb(row[-1]))) for row in query]
assert len(features) == 77
Path(sys.argv[2]).write_text(json.dumps(dict(type="FeatureCollection", features=features),
                                      separators=(',', ':'), allow_nan=False) + '\n')
