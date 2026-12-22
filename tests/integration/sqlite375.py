"""Start from the two spatial layers in spatialite207.py."""
from pathlib import Path
import shutil
import sqlite3
import sys

out = Path(sys.argv[1])
for label in ('Mixed', 'Records'):
    target = out / (label + '375.sqlite')
    if target.exists():
        continue
    if label == 'Mixed':
        shutil.copyfile(out / 'towns207.sqlite', target)
    with sqlite3.connect(target) as db:
        db.execute('CREATE TABLE "Annual totals" (code TEXT, title TEXT, n INTEGER, average REAL)')
        db.executemany('INSERT INTO "Annual totals" VALUES(?,?,?,?)',
                       [('007','West',30,2.5),('008','East',20,None),('009','市中心',15,-0.7)])
        db.execute('CREATE VIEW annual_view AS SELECT * FROM "Annual totals"')
