"""Regenerate the frozen Guerry reference from an existing GeoDa CMake/Ninja build.

Nothing under GEODA_SOURCE is written. Only the test process links GeoDa.
"""
from pathlib import Path
import hashlib
import json
import os
import shlex
import subprocess
import sys

root = Path(__file__).resolve().parents[2]
old = Path(os.environ.get("GEODA_SOURCE", root.parent / "geoda")).resolve()
build = Path(os.environ.get("GEODA_BUILD", old / "build")).resolve()
if __name__=="__main__":
    tmp = Path(sys.argv[1]).resolve()
    tmp.mkdir(parents=True, exist_ok=True)
source = root / "assets/demo/Guerry.geojson"
cases = dict(queen=("Litercy","queen",12345,.05), rook=("Crm_prs","rook",54321,.01),
             main=("MainCty","queen",12345,.05))


def digest(file):
    return hashlib.sha256(file.read_bytes()).hexdigest()


def once(src, old_text, new_text):
    if src.count(old_text) != 1:
        raise RuntimeError("GeoDa source changed at " + old_text)
    return src.replace(old_text, new_text)


def require_source(*files):
    """Fail before any live-reference setup when the original build is absent."""
    for path in (old/'Explore/LisaCoordinator.cpp', old/'DialogTools/RandomizationDlg.cpp',
                 build/'build.ninja', build/'compile_commands.json', *(old/f for f in files)):
        if not path.is_file():
            name=Path(sys.argv[0]).stem
            raise SystemExit(f"Original GeoDa unavailable ({path}). Set GEODA_SOURCE and GEODA_BUILD for a live C++ check or run node tests/integration/{name}.cjs <out> for the frozen reference.")


def compile_reference(driver=None):
    # Keep the same CMake compile and link options, with no bundle/copy steps.
    commands = json.loads((build / "compile_commands.json").read_text())
    entry = next(c for c in commands if c["file"].endswith("/Explore/LisaCoordinator.cpp"))
    options = shlex.split(entry["command"])
    opts = options[:options.index("-o")] + ["-I"+str(old/"Explore"), "-ffp-contract=off"]
    def compile_file(name, text):
        path = tmp / name
        path.write_text(text)
        obj = str(path)+".o"
        subprocess.run([*opts,"-c",str(path),"-o",obj],cwd=build,check=True)
        return obj
    # Initialize the otherwise uninitialized headless median option. Dispatch
    # one deterministic CPU range from the driver instead of spawning workers.
    code = (old / "Explore/LisaCoordinator.cpp").read_text()
    code = once(code,"num_obs = n;", "using_median = false;\n    num_obs = n;")
    code = once(code,"void LisaCoordinator::CalcPseudoP()\n{","void LisaCoordinator::CalcPseudoP()\n{ return;")
    lisa = compile_file("LisaCoordinator.cpp", code)
    panel = (old / "DialogTools/RandomizationDlg.cpp").read_text()
    parts = []
    for method in ["CalcMoran","Init","RunRandomTrials","UpdateStatistics"]:
        start = panel.index("void RandomizationPanel::"+method+"()")
        end = panel.index("\n}",start)+2
        parts.append(panel[start:end].replace("RandomizationPanel::",""))
    call = "rng->Perm(undefs, num_obs, perm, theRands);"
    methods = once("\n".join(parts),call,call+"\nfor(int j=0;j<num_obs;j++) fingerprint(hash,perm[j]);")
    driver = driver or Path(__file__).with_name("legacy.cpp.in").read_text()
    ref = compile_file("reference.cpp",once(driver,"// ORIGINAL_PANEL_METHODS",methods))
    cmds = subprocess.check_output(["ninja","-C",str(build),"-t","commands","geoda"],text=True)
    link = shlex.split(cmds.splitlines()[-1].split("&&")[1])
    exe = tmp/"reference"
    link[link.index("-o")+1] = str(exe)
    link[link.index(entry["output"])] = lisa
    subprocess.run([*link,ref,"-Wl,-e,_geoda_reference"],cwd=build,check=True)
    return exe


def run(exe,name,field,method,seed,alpha,permutations=999):
    data = tmp/(name+".txt")
    rows = json.loads(source.read_bytes())["features"]
    with data.open("w") as f:
        print(len(rows),file=f)
        for row in rows:
            props = row["properties"]
            geometry = row["geometry"]
            polys = geometry["coordinates"]
            if geometry["type"]=="Polygon":
                polys = [polys]
            rings = [ring for poly in polys for ring in poly]
            print(props["CODE_DE"],props[field],len(rings),file=f)
            for ring in rings:
                print(len(ring),file=f)
                for x,y in ring:
                    print(x,y,file=f)
    out = tmp/(name+".out")
    subprocess.run([exe,data,method,str(permutations),str(seed),str(alpha),tmp/(name+".gal"),out],
                   cwd=tmp,timeout=60,check=True)
    lines = out.read_text().splitlines()
    if len(lines)!=86:
        raise ValueError("incomplete original output")
    m,p,le,gh,lh = lines[0].split()
    stats = dict(moran=float(m),global_p=float(p),global_le=int(le),global_hash=gh,local_hash=lh)
    keys,neighbors=[],[]
    for line in lines[1:]:
        cells=line.split()
        keys.append(cells[0])
        neighbors.append(cells[9:])
        for i,key in enumerate(["z","lag","local","p","quadrant","cluster","significance","exceed"],1):
            stats.setdefault(key,[]).append((float if i<=4 else int)(cells[i]))
    print(name, m,p,gh,lh, sum(map(len,neighbors)))
    return dict(keys=keys,neighbors=neighbors,stats=stats,
                config=dict(field=field,method=method,permutations=permutations,seed=seed,alpha=alpha))


if __name__=="__main__":
    exe=compile_reference()
    files=["Explore/LisaCoordinator.cpp","Explore/AbstractCoordinator.cpp","ShapeOperations/Randik.cpp",
           "ShapeOperations/PolysToContigWeights.cpp","ShapeOperations/GalWeight.cpp",
           "GenUtils.cpp","DialogTools/RandomizationDlg.cpp"]
    result=dict(sourceSHA256=digest(source),revision=subprocess.check_output(
        ["git","-C",str(old),"rev-parse","HEAD"],text=True).strip(),
        files={f:digest(old/f) for f in files},
        cases={name:run(exe,name,*args) for name,args in cases.items()})
    (tmp/"original.json").write_text(json.dumps(result,indent=2)+"\n")
