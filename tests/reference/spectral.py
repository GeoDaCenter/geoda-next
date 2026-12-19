"""Rebuild Chicago spectral partitions using the unmodified GeoDa C++ solver.

Use the sibling CMake/Ninja macOS build for ANN, clusters, GenUtils and link
flags. Compile spectral.cpp and this driver under a temporary directory.
"""
from pathlib import Path
import hashlib
import json
import math
import os
import shlex
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[2]
SAMPLE = ROOT / "assets/demo/Chicago.geojson"
REVISION = "4052f761b8c694d9a40d3902f6bed6c926881c95"


def compile_legacy(tmp, driver=None):
    old = Path(os.environ.get("GEODA_SOURCE", ROOT.parent / "geoda")).resolve()
    build = Path(os.environ.get("GEODA_BUILD", old / "build")).resolve()
    subprocess.run(["git", "-C", old, "diff", "--exit-code", REVISION, "--",
                    "Algorithms/spectral.cpp", "Algorithms/spectral.h", "Algorithms/cluster.cpp",
                    "Weights/DistUtils.cpp", "GenUtils.cpp", "kNN"], check=True)
    commands = json.loads((build / "compile_commands.json").read_text())
    entry = next(c for c in commands if c["file"].endswith("/Algorithms/spectral.cpp"))
    flags = shlex.split(entry["command"])
    flags = flags[:flags.index("-o")] + ["-g0", "-c"]
    solver, harness = tmp / "spectral.o", tmp / "driver.o"
    subprocess.run([*flags, entry["file"], "-o", solver], cwd=build, check=True)
    subprocess.run([*flags, driver or Path(__file__).with_suffix(".cpp"), "-o", harness], cwd=build, check=True)
    cmds = subprocess.check_output(["ninja", "-C", build, "-t", "commands", "geoda"], text=True)
    link = shlex.split(cmds.splitlines()[-1].split("&&")[1])
    exe = tmp / "spectral"
    link[link.index("-o") + 1] = str(exe)
    link[link.index(entry["output"])] = str(solver)
    subprocess.run([*link, harness, "-Wl,-e,_spectral_reference"], cwd=build, check=True)
    return exe


def reference():
    rows = json.loads(SAMPLE.read_bytes())["features"]
    fields = ["unemprt", "lt_high", "medinc"]
    defaults = dict(k=3, affinity="knn", neighbors=8, sigma=1, transform="zscore",
                    init="kmeans++", starts=150, iterations=300, distance="euclidean", seed=12345)
    cases = []
    with tempfile.TemporaryDirectory() as work:
        exe = compile_legacy(Path(work))
        for change in [{}, dict(k=4, affinity="gaussian", sigma=0.75, seed=2026),
                       dict(k=2, affinity="mutual", neighbors=14, seed=8192)]:
            opts = {**defaults, **change}
            args = [opts[k] for k in ("k", "affinity", "neighbors", "sigma", "starts", "iterations", "seed")]
            data = Path(work) / "rows.txt"
            with data.open("w") as f:
                print(len(rows), len(fields), *args, file=f)
                for row in rows:
                    print(*[row["properties"][x] for x in fields], file=f)
            output = subprocess.check_output([exe, data], cwd=work, timeout=60, text=True)
            measurements = {key: list(map(float, v)) for line in output.splitlines()
                            for key, *v in [line.split()] if key in ("labels", "eigenvalues", "within")}
            labels = list(map(int, measurements["labels"]))
            assert len(labels) == 77 and len(set(labels)) == opts["k"]
            cases.append(dict(x=fields, options=opts, values=labels,
                              eigenvalues=measurements["eigenvalues"], within=measurements["within"][0]))
    return dict(revision=REVISION, sha256=hashlib.sha256(SAMPLE.read_bytes()).hexdigest(), cases=cases)


def normalized_cut(case, labels):
    """Independently reconstruct Chicago's weighted graph from raw fields."""
    rows = json.loads(SAMPLE.read_bytes())["features"]
    n = len(rows)
    columns = []
    for name in case["x"]:
        raw = [row["properties"][name] for row in rows]
        mu = math.fsum(raw) / n
        sd = math.sqrt(math.fsum((v - mu)**2 for v in raw) / (n - 1))
        columns.append([(v - mu) / sd for v in raw])
    z = list(zip(*columns))
    opts = case["options"]
    distances = [[math.dist(x, y) for y in z] for x in z]
    edges = [set(sorted((j for j in range(n) if i != j), key=row.__getitem__)[:opts["neighbors"]])
             for i, row in enumerate(distances)]
    cuts = [0.] * opts["k"]
    volumes = [0.] * opts["k"]
    isolates = 0
    for i, row in enumerate(distances):
        degree = 0.
        for j, distance in enumerate(row):
            if i == j:
                continue
            if opts["affinity"] == "gaussian":
                w = math.exp(-0.5 * (distance / opts["sigma"])**2)
            elif opts["affinity"] == "mutual":
                w = float(j in edges[i] and i in edges[j])
            else:
                w = ((j in edges[i]) + (i in edges[j])) * 0.5
            degree += w
            if labels[i] != labels[j]:
                cuts[labels[i] - 1] += w
        volumes[labels[i] - 1] += degree
        isolates += degree == 0.
    return sum(c / v for c, v in zip(cuts, volumes) if v), isolates


def check(case, result):
    """Match rendered map numbers in the original dialog order."""
    metrics = result["metrics"]
    if set(result["values"]) != set(range(1, case["options"]["k"] + 1)):
        raise ValueError("invalid spectral labels")
    labels = result["values"]
    same = sum(a == b for a, b in zip(labels, case["values"]))
    if labels != case["values"]:
        raise ValueError(f"spectral partition mismatch: {same}/{len(labels)} in dialog order")
    expected_sizes = [labels.count(g) for g in range(1, case["options"]["k"] + 1)]
    if metrics["sizes"] != expected_sizes or len(metrics["eigenvalues"]) != len(expected_sizes):
        raise ValueError("spectral cluster cardinality")
    delta = max(abs(a - b) for a, b in zip(metrics["eigenvalues"], case["eigenvalues"]))
    if not delta < 1e-8 or not math.isclose(metrics["within"], case["within"], rel_tol=1e-7, abs_tol=1e-9):
        raise ValueError(f"spectral eigenvalue or embedding objective mismatch: {metrics}")
    cut, isolates = normalized_cut(case, labels)
    if not abs(metrics["ncut"] - cut) < 1e-8 or metrics["isolates"] != isolates:
        raise ValueError("spectral normalized cut or isolated vertices")
    return dict(matched=same, cutError=abs(metrics["ncut"] - cut), eigenvalueMaxError=delta, withinError=abs(metrics["within"] - case["within"]))


if __name__ == "__main__":
    print(json.dumps(reference(), allow_nan=False, indent=2))
