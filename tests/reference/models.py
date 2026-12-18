"""Run the original C++ estimators in a separate macOS Ninja build."""
from pathlib import Path
import json
import subprocess
import shlex
from legacy import tmp, old, build, once, digest

here = Path(__file__).parent.resolve()
sample = here.parents[1] / "assets/demo/Chicago.geojson"
tmp.mkdir(parents=True, exist_ok=True)
fixture = tmp / "models.txt"
with fixture.open("w") as f:
    rows = json.loads(sample.read_bytes())["features"]
    print(len(rows), file=f)
    for row in rows:
        g, p = row["geometry"], row["properties"]
        polygons = g["coordinates"]
        if g["type"] == "Polygon":
            polygons = [polygons]
        rings = [r for poly in polygons for r in poly]
        print(row["id"], p["medinc"], p["unemprt"], p["lt_high"], len(rings), file=f)
        for r in rings:
            print(len(r), file=f)
            for x,y in r:
                print(x,y,file=f)
bridge = (here / "legacy.cpp.in").read_text()
bridge = bridge[bridge.index("    std::vector<double> values(n);"):bridge.index("    std::ofstream gal")]
bridge = once(bridge,"values[i]>>count", "values[i]>>x1[i]>>x2[i]>>count")
src = tmp / "models.cpp"
src.write_text(once((here / "models.cpp.in").read_text(),"// INPUT_BRIDGE",bridge))
entries = json.loads((build / "compile_commands.json").read_text())
args = shlex.split(next(c["command"] for c in entries if c["file"].endswith("/Regression/smile2.cpp")))
obj, exe = tmp / "models.o", tmp / "models"
subprocess.run([*args[:args.index("-o")],"-I"+str(here),"-c",src,"-o",obj],cwd=build,check=True)
cmds = subprocess.check_output(["ninja","-C",str(build),"-t","commands","geoda"], text=True)
link = shlex.split(cmds.splitlines()[-1].split("&&")[1])
link[link.index("-o")+1] = str(exe)
subprocess.run([*link,obj,"-Wl,-e,_geoda_reference"],cwd=build,check=True)
lines = subprocess.check_output([exe,fixture],text=True,cwd=tmp,timeout=60).splitlines()
ref = {"sha256":digest(sample), "revision":subprocess.check_output(["git","-C",old,"rev-parse","HEAD"],text=True).strip()}
for l in lines:
    key,*values=l.split()
    if key not in ("edges","ward","kmeans","box","lowess") and not key.startswith(("ols.","lag.","error.")):
        continue
    ref[key]=list(map(float,values))
assert ref["edges"] == [394]
for name in ("ward","kmeans","lowess","ols.fitted","lag.fitted","error.fitted"):
    assert len(ref[name])==77
(tmp/"models.json").write_text(json.dumps(ref,indent=2,allow_nan=False)+"\n")
print("Original Chicago CPU",ref["ols.summary"],ref["lag.coef3"],ref["error.coef3"])
