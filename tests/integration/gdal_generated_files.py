from pathlib import Path
import json
import subprocess

# After verify-generated-files.cjs has saved the returned files, read them outside GeoDa.
for host in ("desktop", "web"):
    files = sorted(Path("runs/phase338").glob(host + "-Cells338_*"))
    assert len(files) == 12
    for path in files:
        fmt = path.stem.split("_")[-1]
        src = str(path)
        if path.suffix == ".zip":
            src = f"/vsizip/{path.resolve()}/features.{fmt}"
        result = subprocess.check_output(["ogrinfo", "-ro", "-json", "-al", "-features", src])
        layer, = json.loads(result)["layers"]
        features = layer["features"]
        assert len(features) == 6, path
        for i, feature in enumerate(features):
            attrs = {k.upper(): v for k, v in feature["properties"].items()}
            assert int(attrs["POLY_ID"]) == i + 1, (path, attrs)
            assert int(attrs["ROW"]) == i // 3 + 1 and int(attrs["COL"]) == i % 3 + 1
            if fmt not in ("ods", "dbf"):
                g = feature["geometry"]
                assert g["type"] in ("Polygon", "MultiPolygon"), path
                ring = g["coordinates"][0]
                if g["type"] == "MultiPolygon":
                    ring = ring[0]
                assert len(ring) == 5 and ring[0] == ring[-1]
                scale = 111319.49079327357 if fmt == "kml" else 1
                assert abs(min(p[0] for p in ring)*scale-i%3*1000) < .1, path
                assert abs(max(p[1] for p in ring)*scale-(2-i//3)*1000) < .1, path
        print(host, fmt, len(features), "OK")
