"""Original GeoDa on the repository's Natural Earth places (>1,024 rows)."""
from pathlib import Path
import hashlib
import json
import math
import os
import shlex
import statistics
import subprocess
import tempfile

from spectral import ROOT, REVISION, compile_legacy

SAMPLE = ROOT / "assets/demo/populated_places_simple.geojson"
FIELDS = ["longitude", "latitude"]


def diagnostic(tmp):
    """Reuse the original solver object, instrument only the test driver."""
    old = Path(os.environ.get("GEODA_SOURCE", ROOT.parent / "geoda")).resolve()
    build = Path(os.environ.get("GEODA_BUILD", old / "build")).resolve()
    commands = json.loads((build / "compile_commands.json").read_text())
    entry = next(c for c in commands if c["file"].endswith("/Algorithms/spectral.cpp"))
    flags = shlex.split(entry["command"])
    flags = flags[:flags.index("-o")] + ["-g0", "-O2", "-c"]
    solver, harness = tmp / "spectral.o", tmp / "diagnostic.o"
    original = Path(__file__).with_name("spectral.cpp").read_text()
    source = original.replace("EigenvaluesOnly", "ComputeEigenvectors")
    source = source.replace("    std::cout << std::endl;", r"""
    // Only used for Mutual K-NN. Every nonzero off-diagonal represents
    // one undirected edge. Recover the original (pre-scaled) eigenvectors
    // without accessing GeoDa private fields.
    MatrixXd q = z;
    MatrixXd exact = eig.eigenvectors().rightCols(k);
    MatrixXd centers = MatrixXd::Zero(k,k);
    for (int i=0; i<n; ++i) {
        int deg=0;
        for (int j=0; j<n; ++j) if (i!=j && solver.K(i,j)!=0) ++deg;
        double scale = std::sqrt(std::max(1, deg));
        q.row(i) *= scale;
        exact.row(i) /= scale;
        centers.row(groups[i]-1) += exact.row(i);
    }
    for (int j=0; j<k; ++j) centers.row(j) /= counts[j];
    double ss=0;
    for (int i=0; i<n; ++i) ss += (exact.row(i)-centers.row(groups[i]-1)).squaredNorm();
    std::cout << "\nfullSS " << ss << "\nrayleigh";
    for (int j=0; j<k; ++j) std::cout << ' ' << -q.col(j).dot(solver.K*q.col(j))/q.col(j).squaredNorm();
    std::cout << std::endl;
""")
    driver = tmp / "diagnostic.cpp"
    driver.write_text(source)
    subprocess.run([*flags, driver, "-o", harness], cwd=build, check=True)
    cmds = subprocess.check_output(["ninja", "-C", build, "-t", "commands", "geoda"], text=True)
    link = shlex.split(cmds.splitlines()[-1].split("&&")[1])
    exe = tmp / "diagnostic"
    link[link.index("-o") + 1] = str(exe)
    link[link.index(entry["output"])] = str(solver)
    subprocess.run([*link, harness, "-Wl,-e,_spectral_reference"], cwd=build, check=True)
    return exe


def reference():
    rows = json.loads(SAMPLE.read_bytes())["features"]
    defaults = dict(k=3, affinity="knn", neighbors=16, sigma=1, transform="zscore",
                    init="kmeans++", starts=20, iterations=300, distance="euclidean", seed=12345)
    cases = []
    with tempfile.TemporaryDirectory() as work:
        exe = compile_legacy(Path(work))
        diag = diagnostic(Path(work))
        for change in [{}, dict(k=4, affinity="mutual", neighbors=32),
                       dict(k=3, affinity="gaussian", sigma=0.75),
                       dict(k=4, affinity="mutual", neighbors=128)]:
            options = {**defaults, **change}
            args = [options[k] for k in ("k", "affinity", "neighbors", "sigma", "starts", "iterations", "seed")]
            data = Path(work) / "rows.txt"
            with data.open("w") as f:
                print(len(rows), len(FIELDS), *args, file=f)
                for row in rows:
                    print(*[row["properties"][x] for x in FIELDS], file=f)
            test = diag if options["affinity"] == "mutual" else exe
            output = subprocess.check_output([test, data], cwd=work, timeout=180, text=True)
            measurements = {key: list(map(float, v)) for line in output.splitlines()
                            for key, *v in [line.split()] if key in ("labels", "eigenvalues", "within", "fullSS", "rayleigh")}
            labels = list(map(int, measurements["labels"]))
            if len(labels) != len(rows) or len(set(labels)) != options["k"]:
                raise ValueError("GeoDa did not return all labels")
            cases.append(dict(x=FIELDS, options=options, values=labels,
                              eigenvalues=measurements["eigenvalues"], within=measurements["within"][0]))
            if test == diag:
                cases[-1].update(fullSS=measurements["fullSS"][0], rayleigh=measurements["rayleigh"])
    return dict(revision=REVISION, sha256=hashlib.sha256(SAMPLE.read_bytes()).hexdigest(), cases=cases)


def check(case, result):
    """Strict original map numbering, within SS, spectrum and independent cut."""
    rows = json.loads(SAMPLE.read_bytes())["features"]
    columns = []
    for field in FIELDS:
        raw = [row["properties"][field] for row in rows]
        mean, sd = statistics.mean(raw), statistics.stdev(raw)
        columns.append([(x-mean)/sd for x in raw])
    xy = list(zip(*columns))
    options = case["options"]
    k = options["k"]
    labels = result["values"]
    metrics = result["metrics"]
    if len(labels) != len(rows) or labels != case["values"]:
        raise ValueError("Different Natural Earth spectral labels")
    if metrics["sizes"] != [labels.count(i+1) for i in range(k)] or len(metrics["eigenvalues"]) != k:
        raise ValueError("Different Natural Earth group sizes or dimensions")
    eigen = max(abs(x-y) for x, y in zip(metrics["eigenvalues"], case["eigenvalues"]))
    # GeoDa's iterative solver can skip a repeated zero mode. Distinguish
    # that case via its measured Rayleigh quotients, independently of Next.
    legacy = abs(metrics["within"] - case["within"])
    exact = abs(metrics["within"] - case.get("fullSS", case["within"]))
    multiplicity = sum(abs(x) < 1e-12 for x in case["eigenvalues"])
    observed = sum(abs(x) < 1e-12 for x in case.get("rayleigh", case["eigenvalues"]))
    skipped = multiplicity > observed
    within = exact if skipped else max(legacy, exact)
    if not (eigen < 1e-9 and within < 1e-9):
        raise ValueError("Different Natural Earth spectrum or embedding objective")
    # Independent exhaustive neighbor enumeration, without a k-d tree.
    n = len(xy)
    affinity = options["affinity"]
    if affinity != "gaussian":
        directed = [set(sorted((j for j in range(n) if j != i),
                               key=lambda j: math.dist(v, xy[j]))[:options["neighbors"]])
                    for i, v in enumerate(xy)]
    cuts, volumes = [0.]*k, [0.]*k
    isolates = 0
    for i, v in enumerate(xy):
        degree = 0.
        g = labels[i] - 1
        for j, w in enumerate(xy):
            if i == j:
                continue
            if affinity == "gaussian":
                weight = math.exp(-0.5 * (math.dist(v, w)/options["sigma"])**2)
            elif affinity == "mutual":
                weight = float(j in directed[i] and i in directed[j])
            else:
                weight = 0.5 * ((j in directed[i]) + (i in directed[j]))
            degree += weight
            if labels[j] != labels[i]:
                cuts[g] += weight
        volumes[g] += degree
        isolates += degree == 0
    cut = abs(metrics["ncut"] - sum(c/v for c, v in zip(cuts, volumes) if v))
    if not cut < 1e-9 or metrics["isolates"] != isolates:
        raise ValueError("Different Natural Earth cut or isolate count")
    return dict(matched=n, eigenvalueMaxError=eigen, withinError=within, cutError=cut,
                legacyWithin=case["within"], legacyWithinError=legacy, zeroModes=multiplicity,
                legacyZeroModes=observed, objectiveReference="full" if skipped else "original")


if __name__ == '__main__':
    print(json.dumps(reference(), allow_nan=False, indent=2))
