"""Run the original C++ estimators in a separate macOS Ninja build."""
from pathlib import Path
import json
import subprocess
import shlex
import argparse
from legacy import old, build, once, digest

parser = argparse.ArgumentParser()
parser.add_argument("output_directory")
parser.add_argument("fields", nargs="*", help="optional dependent and two explanatory fields")
parser.add_argument("--sample", choices=("Chicago", "Guerry"), default="Chicago")
parser.add_argument("--neighbors", action="store_true", help="also export every Queen adjacency row")
opts = parser.parse_args()
if len(opts.fields) not in (0, 3):
    parser.error("provide either no fields or Y X1 X2")
tmp = Path(opts.output_directory).resolve()
defaults = ("medinc", "unemprt", "lt_high") if opts.sample == "Chicago" else ("Crm_prs", "Litercy", "Wealth")
yname, x1name, x2name = opts.fields if opts.fields else defaults
sample_n, expected_links = (77, 394) if opts.sample == "Chicago" else (85, 420)
here = Path(__file__).parent.resolve()
sample = here.parents[1] / f"assets/demo/{opts.sample}.geojson"
tmp.mkdir(parents=True, exist_ok=True)
fixture = tmp / "models.txt"
with fixture.open("w") as f:
    rows = json.loads(sample.read_bytes())["features"]
    print(len(rows), file=f)
    for i, row in enumerate(rows):
        g, p = row["geometry"], row["properties"]
        polygons = g["coordinates"]
        if g["type"] == "Polygon":
            polygons = [polygons]
        rings = [r for poly in polygons for r in poly]
        print(row.get("id", i + 1), p[yname], p[x1name], p[x2name], len(rings), file=f)
        for r in rings:
            print(len(r), file=f)
            for x,y in r:
                print(x,y,file=f)
bridge = (here / "legacy.cpp.in").read_text()
bridge = bridge[bridge.index("    std::vector<double> values(n);"):bridge.index("    std::ofstream gal")]
bridge = once(bridge,"values[i]>>count", "values[i]>>x1[i]>>x2[i]>>count")
src = tmp / "models.cpp"
source = once((here / "models.cpp.in").read_text(), "constexpr int N = 77;", f"constexpr int N = {sample_n};")
if opts.neighbors:
    marker = '    std::cout<<"edges "<<links<<std::endl;'
    adjacency = r'''
    for (int i=0; i<N; ++i) {
        auto ids = w[i].GetNbrs();
        std::sort(ids.begin(), ids.end());
        std::cout << "adj." << i;
        for (auto id : ids) std::cout << " " << id;
        std::cout << std::endl;
    }'''
    source = once(source, marker, marker + adjacency)
src.write_text(once(source, "// INPUT_BRIDGE", bridge))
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
if opts.fields or opts.sample != "Chicago":
    ref["spec"] = {"y": yname, "x": [x1name, x2name]}
if opts.sample != "Chicago":
    ref["sample"] = opts.sample
for l in lines:
    key,*values=l.split()
    if key not in ("edges","ward","kmeans","box","lowess") and not key.startswith(("ols.","lag.","error.","adj.")):
        continue
    ref[key]=list(map(float,values))
if ref["edges"] != [expected_links]:
    raise ValueError("Unexpected number of Queen links")
for name in ("ward", "kmeans", "lowess", "ols.fitted", "lag.fitted", "error.fitted",
             "ols.residuals", "lag.residuals", "error.residuals"):
    if len(ref[name]) != sample_n:
        raise ValueError(f"Unexpected shape for {name}")
if opts.neighbors:
    neighbors = [[int(j) for j in ref.pop(f"adj.{i}")] for i in range(sample_n)]
    if any(not 0 <= j < sample_n for row in neighbors for j in row):
        raise ValueError("GeoDa returned an out-of-range neighbor")
    weights = {"sha256": ref["sha256"], "revision": ref["revision"], "neighbors": neighbors}
    lines = ['{', f'  "sha256": {json.dumps(weights["sha256"])},',
             f'  "revision": {json.dumps(weights["revision"])},', '  "neighbors": [']
    lines.extend('    ' + json.dumps(row) + (',' if i + 1 < len(neighbors) else '')
                 for i, row in enumerate(neighbors))
    lines.extend(['  ]', '}'])
    (tmp/"queen-neighbors.json").write_text("\n".join(lines) + "\n")
(tmp / "models.json").write_text(json.dumps(ref, indent=2, allow_nan=False) + "\n")
print(f"Original {opts.sample} CPU",ref["ols.summary"],ref["lag.coef3"],ref["error.coef3"])
