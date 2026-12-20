"""Validate the Next application path against GeoDa C++ and live PySAL spreg."""
import argparse
import hashlib
import importlib.metadata
import inspect
import json
from pathlib import Path
import platform
import subprocess
import sys
import tempfile

import numpy as np
from libpysal.weights import W
from scipy.stats import norm

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
LIMITS = json.loads((HERE / "regression-tolerances.json").read_bytes())
CASES = {
    "income": ("Chicago", 77, 394, "chicago"),
    "rent": ("Chicago", 77, 394, "chicago-rent"),
    "guerry": ("Guerry", 85, 420, "guerry-regression"),
}


def load_spreg(source):
    if source:
        source = source.expanduser().resolve()
        sys.path.insert(0, str(source))
        package = source / "spreg"
        revision = subprocess.check_output(["git", "-C", source, "rev-parse", "HEAD"], text=True).strip()
        dirty = subprocess.check_output(["git", "-C", source, "status", "--porcelain"], text=True)
        origin = {"revision": revision, "dirty": bool(dirty)}
    else:
        dist = importlib.metadata.distribution("spreg")
        package = Path(dist.locate_file("spreg")).resolve()
        origin = {"installed": dist.version}

    import spreg
    # A source checkout may report the installed distribution's __version__.
    if Path(spreg.__file__).resolve() != package / "__init__.py":
        raise RuntimeError(f"Expected {package}, loaded {spreg.__file__}")
    for cls in (spreg.OLS, spreg.ML_Lag, spreg.ML_Error):
        if Path(inspect.getfile(cls)).resolve().parent != package:
            raise RuntimeError(f"Unexpected source for {cls}")
    return spreg, origin


def close(metrics, label, actual, expected, *, atol=LIMITS["atol"], rtol=LIMITS["rtol"]):
    a, b = (np.asarray(v, dtype=float) for v in (actual, expected))
    if a.shape != b.shape or not a.size or not np.isfinite(a).all() or not np.isfinite(b).all():
        raise AssertionError(f"{label}: invalid shape {a.shape} / {b.shape} or non-finite result")
    error = np.abs(a - b)
    tolerance = atol + rtol * np.abs(b)
    ratio = error / tolerance
    i = int(np.argmax(ratio))
    if ratio.flat[i] > 1:
        raise AssertionError(f"{label}[{i}]: {a.flat[i]} vs {b.flat[i]} (limit {tolerance.flat[i]})")
    metrics[label] = {"count": int(a.size), "max_abs": float(error.max()),
                      "max_fraction_of_tolerance": float(ratio.max())}


def queen(features):
    vertices = []
    for feature in features:
        g = feature["geometry"]
        if g["type"] not in ("Polygon", "MultiPolygon"):
            raise ValueError("Expected polygon geometry")
        polygons = [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]
        vertices.append({tuple(point) for polygon in polygons for ring in polygon for point in ring})
    return [[j for j, other in enumerate(vertices) if i != j and not row.isdisjoint(other)]
            for i, row in enumerate(vertices)]


def live_geoda(sample, fields, neighbors, digest):
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run([sys.executable, "-B", HERE / "models.py", tmp, *fields,
                        "--sample", sample, "--neighbors"], cwd=ROOT, check=True)
        ref = json.loads((Path(tmp) / "models.json").read_bytes())
        adj = json.loads((Path(tmp) / "queen-neighbors.json").read_bytes())
    if (ref["sha256"] != digest or adj["neighbors"] != neighbors
            or ref["spec"] != {"y": fields[0], "x": fields[1:]}):
        raise ValueError("Live GeoDa input mismatch")
    return ref


def compare_cpp(metrics, prefix, name, rust, ref):
    def check(field, a, b):
        if field in ("fitted", "residuals"):
            opts = dict(atol=LIMITS["observation_atol"][name], rtol=0)
        else:
            key = f"{rust['y']}.{name}.{field}"
            opts = dict(atol=LIMITS["classic_atol"].get(key, LIMITS["atol"]))
        close(metrics, f"{prefix}.{field}", a, b, **opts)

    for i in range(len(rust["beta"])):
        row = ref[f"{name}.coef{i}"]
        if len(row) != 4:
            raise ValueError("Expected four coefficient statistics")
        for j, key in enumerate(("beta", "se", "stat", "p")):
            check(f"{key}[{i}]", rust[key][i], row[j])
    if name == "ols":
        for key, index in (("condition", 0), ("adjusted_r2", 3), ("sse", 4)):
            check(key, rust[key], ref["ols.other"][index])
    for i, field in enumerate(("r2", "loglik", "sigma2", "aic", "bic")):
        check(field, rust[field], ref[f"{name}.summary"][i])
    for field in ("fitted", "residuals"):
        check(field, rust[field], ref[f"{name}.{field}"])
    for d in rust["diagnostics"]:
        key = d["id"]
        expected = ref[f"{name}.{'other' if key == 'f' else key}"]
        check(key + ".stat", d["stat"], expected[1])
        check(key + ".p", d["p"], expected[2])
        if key == "moran":
            check("moran.I", d["value"], expected[0])


def ols_diagnostics(metrics, rust, m, weights):
    diag = {d["id"]: d for d in rust["diagnostics"]}
    pairs = {"f": m.f_stat, "lmlag": m.lm_lag, "lmerr": m.lm_error,
             "rlmlag": m.rlm_lag, "rlmerr": m.rlm_error, "sarma": m.lm_sarma}
    for key, test in [("jb", m.jarque_bera), ("bp", m.breusch_pagan),
                      ("kb", m.koenker_bassett), ("white", m.white)]:
        pairs[key] = (test["wh" if key == "white" else key], test["pvalue"])
    for key, expected in pairs.items():
        close(metrics, "spreg." + key, [diag[key]["stat"], diag[key]["p"]], expected)
    moran = diag["moran"]
    close(metrics, "spreg.moran.I", moran["value"], m.moran_res[0])
    # Check each engine's trace convention independently in an orthonormal basis.
    w = weights.sparse.toarray()
    sym = (w + w.T) / 2
    q = np.linalg.qr(m.x)[0]
    df = m.n - m.k
    for label, operator, actual in [
        ("next", w, [moran["stat"], moran["p"]]), ("spreg", sym, m.moran_res[1:])
    ]:
        a = q.T @ operator @ q
        var = (weights.s1 + 2 * np.trace(a @ a) - 4 * np.sum((sym @ q)**2)
               - 2 * np.trace(a)**2 / df) / (df * (df + 2))
        z = (m.moran_res[0] + np.trace(a) / df) / np.sqrt(var)
        close(metrics, label + ".moran.z_p", actual, [z, 2 * norm.sf(abs(z))])


def check_profile(metrics, source, name, data, w, beta, loglik):
    """Recompute conditional coefficients and log likelihood at each reported optimum."""
    n = len(data)
    y = data[:, 0]
    design = np.column_stack((np.ones(n), data[:, 1:]))
    theta = 0 if name == "ols" else beta[-1]
    transform = np.eye(n) - theta * w
    if name == "error":
        design = transform @ design
    outcome = transform @ y
    conditional = np.linalg.lstsq(design, outcome, rcond=None)[0]
    innovations = outcome - design @ conditional
    sign, logdet = np.linalg.slogdet(transform)
    if sign <= 0:
        raise AssertionError(f"{name}: invalid filter determinant")
    ll = logdet - n / 2 * (np.log(2 * np.pi) + 1 + np.log(innovations @ innovations / n))
    close(metrics, source + ".conditional_beta", beta[:len(conditional)], conditional, rtol=1e-9)
    close(metrics, source + ".profile_loglik", loglik, ll, rtol=0)


def compare_spreg(metrics, name, rust, m, snapshot, weights):
    estimates = {"beta": m.betas[:, 0], "se": m.std_err, "loglik": m.logll,
                 "sigma2": np.asarray(m.sig2).item()}
    stats, p = np.asarray(m.t_stat if name == "ols" else m.z_stat).T
    innovations = m.e_filtered if name == "error" else m.u
    sse = np.sum(innovations**2)
    estimates.update(stat=stats, p=p, aic=m.aic, bic=m.schwarz, sse=sse,
                     r2=1 - sse / np.sum((m.y - m.y.mean())**2))
    estimates.update(fitted=m.predy_e[:, 0] if name == "lag" else m.predy[:, 0],
                     pred_error=m.e_pred[:, 0] if name == "lag" else m.u[:, 0],
                     residuals=innovations[:, 0])
    for field, value in estimates.items():
        rows = field in ("fitted", "pred_error", "residuals")
        opts = dict(atol=LIMITS["observation_atol"][name], rtol=0) if rows else {}
        close(metrics, "spreg." + field, rust[field], value, **opts)
        close(metrics, "frozen_spreg." + field, snapshot[field], value, **opts)
    if name == "ols":
        ols_diagnostics(metrics, rust, m, weights)
    return {k: np.asarray(v).tolist() for k, v in estimates.items()}


def run(case, spreg, live, versions, export, sparse_lu=False):
    sample, n, links, stem = CASES[case]
    ref = json.loads((HERE / f"{stem}-legacy.json").read_bytes())
    frozen = json.loads((HERE / f"{stem}-spreg-1.9.1.json").read_bytes())
    spec = frozen["spec"]
    fields = [spec["y"], *spec["x"]]
    if spec != ref.get("spec", {"y": "medinc", "x": ["unemprt", "lt_high"]}):
        raise ValueError("Model specifications differ")
    provenance = frozen["provenance"]
    for key, version in versions.items():
        if provenance[key] != version:
            raise ValueError(f"Expected {key} {provenance[key]}, got {version}")
    raw = (ROOT / "assets/demo" / f"{sample}.geojson").read_bytes()
    digest = hashlib.sha256(raw).hexdigest()
    adj = json.loads((HERE / f"{sample.lower()}-queen-legacy.json").read_bytes())
    if (not digest == ref["sha256"] == adj["sha256"] == provenance["sample_sha256"]
            or ref["revision"] != adj["revision"]):
        raise ValueError("Inconsistent reference provenance")
    features = json.loads(raw)["features"]
    keys = [str(f.get("id", f["properties"].get("CODE_DE"))) for f in features]
    neighbors = queen(features)
    if (len(features) != n or len(set(keys)) != n or sum(map(len, neighbors)) != links
            or ref["edges"] != [links] or not all(neighbors) or adj["neighbors"] != neighbors):
        raise ValueError("Invalid Queen weights or observation domain")

    cmd = ["bash", "tools/cargo.sh", "run", "--offline", "--locked", "-q", "-p", "geoda-plot-core",
           "--example", "regression_baseline", "--", sample, *fields]
    if sparse_lu:
        cmd.append("--lu")
    result = json.loads(subprocess.check_output(cmd, cwd=ROOT))
    if sparse_lu:
        for model in ("lag", "error"):
            assert result["models"][model]["solver"]["method"] == "Sparse LU"
    if result["keys"] != keys or result["neighbors"] != neighbors:
        raise AssertionError("Next keys or adjacency differ from reference")
    references = {"frozen_geoda": ref}
    if live:
        references["live_geoda"] = live_geoda(sample, fields, neighbors, digest)
    weights = W(dict(enumerate(neighbors)), id_order=list(range(n)), silence_warnings=True)
    weights.transform = "r"
    data = np.array([[f["properties"][col] for col in fields] for f in features], dtype=float)
    w = weights.sparse.toarray()
    summary = {"spec": spec, "sample_sha256": digest, "n": n, "links": links,
               "revisions": {key: r["revision"] for key, r in references.items()}, "models": {}}
    for name, estimator in [("ols", spreg.OLS), ("lag", spreg.ML_Lag), ("error", spreg.ML_Error)]:
        rust = result["models"][name]
        metrics = {}
        if (rust["n"] != n or rust["links"] != links or rust["model"] != name
                or rust["y"] != spec["y"] or rust["x"] != spec["x"]):
            raise AssertionError(f"{case}/{name}: unexpected model or dimensions")
        options = (dict(spat_diag=True, moran=True, white_test=True) if name == "ols" else
                   dict(method=provenance["ml_method"], epsilon=provenance["epsilon"]))
        m = estimator(data[:, :1], data[:, 1:], w=weights, **options)
        for label, cpp in references.items():
            compare_cpp(metrics, label, name, rust, cpp)
            beta = [cpp[f"{name}.coef{i}"][0] for i in range(len(rust["beta"]))]
            check_profile(metrics, label, name, data, w, beta, cpp[f"{name}.summary"][1])
        check_profile(metrics, "next", name, data, w, rust["beta"], rust["loglik"])
        check_profile(metrics, "spreg", name, data, w, m.betas[:, 0], m.logll)
        values = compare_spreg(metrics, name, rust, m, frozen["models"][name], weights)
        if export:
            frozen["models"][name] = values
        summary["models"][name] = metrics
        print(f"PASS {case} {name} ({sum(v['count'] for v in metrics.values())} values)")
    if export:
        export.mkdir(exist_ok=True, parents=True)
        with (export / f"{stem}-spreg-1.9.1.json").open("x") as output:
            json.dump(frozen, output, indent=2, allow_nan=False)
            output.write("\n")
    return summary


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("case", nargs="?", choices=CASES, help="default all")
    parser.add_argument("--spreg-source", type=Path, help="use a local spreg checkout")
    parser.add_argument("--sparse-lu", action="store_true", help="compare exact sparse LU to the same references")
    parser.add_argument("--live-geoda", action="store_true", help="also link and run classic GeoDa")
    parser.add_argument("--report", type=Path, help="write JSON metrics after all cases pass")
    parser.add_argument("--export-spreg", type=Path, help="export candidate spreg fixtures to a new directory")
    args = parser.parse_args()
    if args.export_spreg and args.spreg_source:
        parser.error("Only the pinned spreg release can export fixtures")
    spreg, origin = load_spreg(args.spreg_source)
    versions = {p: importlib.metadata.version(p) for p in ("libpysal", "numpy", "scipy")}
    versions["python"] = platform.python_version()
    if not args.spreg_source:
        versions["spreg"] = origin["installed"]
    print("spreg", origin, versions)
    cases = [args.case] if args.case else CASES
    results = {key: run(key, spreg, args.live_geoda, versions, args.export_spreg, args.sparse_lu) for key in cases}
    if args.report:
        report = {"sparse_lu": args.sparse_lu, "spreg": origin, "versions": versions, "cases": results}
        args.report.write_text(json.dumps(report, indent=2, allow_nan=False) + "\n")


if __name__ == "__main__":
    main()
