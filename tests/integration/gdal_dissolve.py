from pathlib import Path
import json
import subprocess

# After verify-dissolve.cjs has saved the returned files, read them outside GeoDa.
for host in ("desktop", "web"):
    files = sorted(Path("runs/phase341").glob(host + "-Areas341_*"))
    assert len(files) == 13
    reference = json.loads(Path(f"runs/phase341/{host}.json").read_text())["reference"]
    for path in files:
        fmt = path.stem.split("_")[-1]
        src = str(path)
        if path.suffix == ".zip":
            src = f"/vsizip/{path.resolve()}/features.{fmt}"
        result = subprocess.check_output(["ogrinfo", "-ro", "-json", "-al", "-features", src])
        layer, = json.loads(result)["layers"]
        features = layer["features"]
        assert len(features) == 9, path
        for i, feature in enumerate(features):
            attrs = {k.upper(): v for k, v in feature["properties"].items()}
            assert int(attrs["DISTRICTNO"]) == i + 1, (path, attrs.keys())
            assert int(attrs["AGG_COUNT"]) == reference[i][1], path
            pops = [int(v) for k,v in attrs.items() if k.endswith("_POP")]
            assert pops == reference[i][2:], (path, pops)
            if fmt not in ("ods", "dbf"):
                g = feature["geometry"]
                assert g["type"] in ("Polygon", "MultiPolygon"), path
                ring = g["coordinates"][0]
                if g["type"] == "MultiPolygon":
                    ring = ring[0]
                assert len(ring) > 4 and ring[0] == ring[-1]
                x,y = ring[0][:2]
                if fmt in ("geojson","kml","csv"):
                    assert -88 < x < -87 and 41 < y < 43, path
                else:
                    assert -9900000 < x < -9600000 and 4900000 < y < 5400000, path
        print(host, fmt, len(features), "OK")
