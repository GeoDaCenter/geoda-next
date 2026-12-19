"""Format twins of the shipped GeoDa data. No download or generated attributes."""
import sys
from pathlib import Path
import subprocess
import tempfile
import json

out = Path(sys.argv[1])
out.mkdir(exist_ok=True, parents=True)
source = Path("assets/demo/Guerry.geojson")
geo = json.loads(source.read_bytes())
assert len(geo["features"]) == 85
for driver, name in (("FlatGeobuf", "regions.fgb"), ("GPKG", "regions.gpkg")):
    # FlatGeobuf has no DeleteLayer. Stage a fresh file for repeatable reruns.
    with tempfile.TemporaryDirectory(dir=out) as tmp:
        dest = Path(tmp) / name
        subprocess.run(["ogr2ogr", "-f", driver, dest, source,
                        "-nln", "regions", "-t_srs", "EPSG:4326"], check=True)
        dest.replace(out / name)
