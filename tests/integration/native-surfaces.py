"""Compare 23 actual macOS swapchain textures against independent redraws."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT/"tools"))
from benchmark import check
from sustained import save


def verify(path):
    hashes = []
    for variant, copies in [("shared", 19), ("independent", 0)]:
        folder = path/variant
        trace = json.loads((folder/"desktop-1"/"trace.json").read_bytes())
        check(trace["visible"] and trace["rows"] == 100000 and len(set(trace["windowIds"])) == 23,
              "window count or fixture")
        check({s["copied"] for s in trace["samples"]} == {copies}, "incorrect swapchain reuse")
        hashes.append([])
        for i in range(23):
            raw = (folder/f"window-{i:02d}.bgra").read_bytes()
            w,h = (1168,656) if i==1 else (570,398)
            check(len(raw) == w*h*4, "bad readback extent")
            check(raw.count(bytes([19,99,255,255])) > 0 or
                  any(r>225 and 83<=g<=117 and b<53 for b,g,r,a in memoryview_chunks(raw)),
                  "no orange highlight")
            hashes[-1].append(hashlib.sha256(raw).hexdigest())
    check(hashes[0] == hashes[1] and len(set(hashes[0])) == 4, "surface output mismatch")
    return dict(passed=True, rows=100000, surfaces=23, copied=19, independentCopies=0,
                frame="First warmup selection", bgraSHA256=hashes[0])


def memoryview_chunks(raw):
    import struct
    return struct.iter_unpack("BBBB",raw)


if __name__ == "__main__":
    out = Path(os.environ.get("GEODA_RESULTS", ROOT/"runs")).resolve()
    out.mkdir(parents=True, exist_ok=True)
    path = Path(tempfile.mkdtemp(dir=out,prefix="native-pixels-"))
    print(path,flush=True)
    cargo = ["bash","tools/cargo.sh","build","--release","--locked"]
    try:
        subprocess.run(cargo+["--features","pixel-probe"],cwd=ROOT,check=True)
        for variant, flag in [("shared","0"),("independent","1")]:
            folder = path/variant
            folder.mkdir()
            env = dict(os.environ, GEODA_CAPTURE_MULTI=str(folder), GEODA_MULTI="1",
                       GEODA_RESULTS=str(folder), GEODA_DISTINCT=flag)
            subprocess.run([sys.executable,"tools/sustained.py","--host","desktop","--frames","120"],
                           cwd=ROOT,env=env,check=True)
        result = verify(path)
    finally:
        subprocess.run(cargo,cwd=ROOT,check=True)
    save(out/"native-surfaces.json",result)
    print("PASS all 23 actual surfaces pixel-identical with and without frame reuse")
