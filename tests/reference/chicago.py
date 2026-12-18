"""Extract only columns used by the original Chicago regression example."""
from pathlib import Path
import sqlite3
import csv
import sys

db = Path(sys.argv[1]).resolve()
with sqlite3.connect(db.as_uri() + "?mode=ro", uri=True) as connection:
    rows = connection.execute('SELECT ogc_fid, medinc, unemprt, lt_high '
                              'FROM "Chicago Community Areas" ORDER BY ogc_fid').fetchall()
if len(rows) != 77:
    raise ValueError("Expected 77 Chicago areas")
with Path(sys.argv[2]).open("w", newline="") as out:
    writer = csv.writer(out, lineterminator="\n")
    writer.writerow(["ogc_fid","medinc","unemprt","lt_high"])
    writer.writerows(rows)
