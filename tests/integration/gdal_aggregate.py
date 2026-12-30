from pathlib import Path
import json
import subprocess

# After verify-aggregate.cjs has saved the returned files, read them outside GeoDa.
for host in ("desktop", "web"):
    files = sorted(Path("runs/phase342").glob(host + "-Totals342_*"))
    assert len(files) == 6
    reference = json.loads(Path(f"runs/phase342/{host}.json").read_text())["reference"]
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
            assert feature["geometry"] is None
        print(host, fmt, len(features), "OK")
