"""Live IV covariance, AK and GMM parity with a local PySAL checkout."""
import argparse
import hashlib
import importlib.metadata
import platform
import inspect
import json
import subprocess
import tempfile
from pathlib import Path

import numpy as np
from libpysal.weights import Kernel

from regression_spatial_estimators import SAMPLES
from regression_three_way import ROOT, HERE, W, LIMITS, load_spreg, close, queen


def recipes(sample):
    y, a, b, end, *q = SAMPLES[sample].split()
    iv = dict(yend=[end], q=q)
    cases = {}

    def add(name, model, **opts):
        cases[name] = dict(model=model.lower(), y=y, x=[a, b], weights="queen", options=opts)

    for model, extra in [("TSLS", iv), ("GM_Lag", {})]:
        add(model + "_white", model, **extra, robust="white", spat_diag=True, sig2n_k=True)
        add(model + "_hac", model, **extra, robust="hac", kernel=dict(x=a, y=b, bandwidth=6.5))
    for family in ("GM_Error", "GM_Endog_Error", "GM_Combo"):
        for suffix in ("", "_Hom", "_Het"):
            model = family + suffix
            add(model, model, **(iv if "Endog" in family else {}))
    return cases


def reference(spreg, features, w, spec):
    y, x, model = spec["y"], spec["x"], spec["model"]
    opts = dict(spec["options"])

    def data(fields):
        return np.array([[row["properties"][k] for k in fields] for row in features], float)

    if model != "tsls":
        opts["hard_bound"] = True
    if model == "gm_lag":
        opts["spat_impacts"] = None
    if "kernel" in opts:
        k = opts.pop("kernel")
        opts["gwk"] = Kernel(data([k["x"], k["y"]]), bandwidth=k["bandwidth"],
                             function="triangular", diagonal=True)
    for key in ("yend", "q"):
        if key in opts:
            opts["name_" + key] = opts[key].copy()
            opts[key] = data(opts[key])
    ctor = getattr(spreg, next(k for k in vars(spreg) if k.lower() == model))
    if Path(inspect.getfile(ctor)).parent != Path(spreg.__file__).parent:
        raise ValueError("Unexpected estimator source")
    m = ctor(data([y]), data(x), w=w, name_x=x.copy(), name_y=y, **opts)
    stat, prob = np.array(m.z_stat).T
    numbers = dict(beta=m.betas.ravel(), vm=m.vm, se=m.std_err, stat=stat, p=prob, pr2=m.pr2,
                   predy=m.predy.ravel(), residuals=m.u.ravel(), sse=m.u.ravel() @ m.u.ravel(),
                   fitted=m.predy.ravel(), pred_error=m.u.ravel())
    if hasattr(m, "e_filtered"):
        numbers["e_filtered"] = m.e_filtered.ravel()
    if hasattr(m, "sig2"):
        numbers["sigma2"] = np.asarray(m.sig2).item()
    if hasattr(m, "predy_e"):
        numbers.update(fitted=m.predy_e.ravel(), pred_error=m.e_pred.ravel(), pr2_e=m.pr2_e)
    if opts.get("spat_diag"):
        numbers["ak"] = m.ak_test
    return dict(spec=spec, n=m.n, df=m.n-m.k, iterations=getattr(m, "iteration", None), names=getattr(m, "name_z", m.name_x),
                instruments=getattr(m, "name_h", None),
                numbers={key: np.asarray(v).tolist() for key, v in numbers.items()})


def compare(rust, case, grid=False):
    for key in ("names", "instruments", "n", "df"):
        if rust.get(key) != case[key]:
            raise AssertionError((key, rust.get(key), case[key]))
    for key in ("model", "y", "x"):
        if rust[key] != case["spec"][key]:
            raise AssertionError(key)
    if case["iterations"] is not None and rust["solver"]["iterations"] != case["iterations"]:
        raise AssertionError("Incorrect GMM update count")
    metrics = {}
    for field, expected in case["numbers"].items():
        if field == "ak":
            row, = [r for r in rust["diagnostics"] if r["id"] == "ak"]
            actual = [row["stat"], row["p"]]
        else:
            actual = rust[field]
        if case["spec"]["model"] in ("tsls", "gm_lag"):
            close(metrics, field, actual, expected, **LIMITS["phase2"])
        else:
            limits = LIMITS["gmm"]
            rows = ("fitted", "predy", "pred_error", "residuals", "e_filtered")
            absolute = limits["grid_row_atol" if grid else "row_atol"] if field in rows else limits["atol"]
            close(metrics, field, actual, expected, atol=absolute, rtol=limits["rtol"])
    return metrics


def synthetic(study, spreg):
    """Rook SARAR samples. Change signs and include extra instruments in half the fits."""
    from libpysal.weights import lat2W
    from scipy.sparse import eye
    from scipy.sparse.linalg import spsolve

    w = lat2W(7, 9)
    w.transform = "r"
    identity = eye(w.n, format="csr")
    metrics = {}
    for seed in range(6):
        rng = np.random.default_rng(seed)
        a, b, q1, q2, v, e = rng.normal(size=(6, w.n))
        end = q1 + q2 + v
        rho = (-0.4, 0, 0.4)[seed % 3]
        u = spsolve(identity + rho * w.sparse, e)
        y = spsolve(identity - rho * w.sparse, 3 + a - 2*b + 0.2*end + 0.1*v + u)
        features = []
        for i in range(w.n):
            row, col = divmod(i, 9)
            ring = [[col+x, row+z] for x, z in [(0, 0), (1, 0), (1, 1), (0, 1), (0, 0)]]
            props = dict(y=y[i], a=a[i], b=b[i], end=end[i], q1=q1[i], q2=q2[i])
            features.append(dict(type="Feature", id=i+1, properties=props,
                                 geometry=dict(type="Polygon", coordinates=[ring])))
        specs = {}
        for family in ("gm_error", "gm_endog_error", "gm_combo"):
            opts = {}
            if "endog" in family or ("combo" in family and seed >= 3):
                opts.update(yend=["end"], q=["q1", "q2"])
            if "combo" in family and seed >= 3:
                opts.update(w_lags=2)
            for suffix in ("", "_hom", "_het"):
                model = family + suffix
                specs[model] = dict(model=model, y="y", x=["a", "b"], weights="rook", options=opts)
        with tempfile.TemporaryDirectory() as tmp:
            path, file = Path(tmp) / "spec.json", Path(tmp) / "grid.geojson"
            file.write_text(json.dumps(dict(type="FeatureCollection", features=features)))
            path.write_text(json.dumps(specs))
            out = json.loads(subprocess.check_output([study, file, path], timeout=90))
        for name, spec in specs.items():
            if out[name]["links"] != w.nonzero:
                raise AssertionError("Unexpected Rook adjacency")
            case = reference(spreg, features, w, spec)
            metrics[f"{seed}/{name}"] = compare(out[name], case, grid=True)
    return metrics


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--spreg-source", type=Path, default=Path.home() / "github/spreg")
    parser.add_argument("--study", type=Path, default=ROOT / "target/release/examples/study")
    parser.add_argument("--export", type=Path)
    parser.add_argument("--report", type=Path)
    parser.add_argument("--synthetic", action="store_true")
    args = parser.parse_args()
    spreg, origin = load_spreg(args.spreg_source)
    versions = {p: importlib.metadata.version(p) for p in ("libpysal", "numpy", "scipy")}
    versions["python"] = platform.python_version()
    oracle = dict(spreg=origin, versions=versions, samples={})
    report = dict(spreg=origin, versions=versions, metrics={}, iterated={})
    for sample in SAMPLES:
        file = ROOT / "assets/demo" / f"{sample}.geojson"
        raw = file.read_bytes()
        features = json.loads(raw)["features"]
        adj = queen(features)
        digest = hashlib.sha256(raw).hexdigest()
        legacy = json.loads((HERE / f"{sample.lower()}-queen-legacy.json").read_bytes())
        if digest != legacy["sha256"] or adj != legacy["neighbors"]:
            raise ValueError(f"Changed {sample} data or adjacency")
        w = W(dict(enumerate(adj)), id_order=list(range(len(features))))
        w.transform = "r"
        specs = recipes(sample)
        cases = {k: reference(spreg, features, w, v) for k, v in specs.items()}
        oracle["samples"][sample] = dict(sha256=digest, cases=cases)
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "spec.json"
            path.write_text(json.dumps(specs))
            rust = json.loads(subprocess.check_output([args.study.resolve(), file, path], timeout=90))
        if rust.keys() != specs.keys():
            raise AssertionError("Incomplete results")
        for name, case in cases.items():
            if rust[name]["links"] != w.nonzero:
                raise AssertionError("Unexpected number of links")
            metrics = compare(rust[name], case)
            report["metrics"][sample + "/" + name] = metrics
            print("PASS", sample, name, sum(v["count"] for v in metrics.values()))
        for name, spec in specs.items():
            if not name.endswith(("_Hom", "_Het")):
                continue
            # reference() explicitly requests hard bounds, including intermediate
            # Hom updates. The default soft Combo path is covered by reporting.
            iterated = dict(spec, options=dict(spec["options"], max_iter=50, hard_bound=True))
            with tempfile.TemporaryDirectory() as folder:
                path = Path(folder) / "spec.json"
                path.write_text(json.dumps({name: iterated}))
                proc = subprocess.run([args.study.resolve(), file, path], capture_output=True, timeout=90)
            if sample == "Guerry" and name == "GM_Combo_Hom":
                try:
                    reference(spreg, features, w, iterated)
                except Exception as exc:
                    if "outside the bounds" not in str(exc):
                        raise
                else:
                    raise AssertionError("Expected a lambda bound failure in spreg")
                if proc.returncode != 1 or b"|lambda|" not in proc.stderr or proc.stdout:
                    raise AssertionError("Expected a lambda bound failure in Rust")
                report["unstable"] = "Guerry GM_Combo_Hom at max_iter=50 rejected by both engines"
                continue
            proc.check_returncode()
            expected = reference(spreg, features, w, iterated)
            report["iterated"][sample + "/" + name] = compare(json.loads(proc.stdout)[name], expected)
    if args.synthetic:
        report["synthetic"] = synthetic(args.study.resolve(), spreg)
    if args.export:
        if origin["dirty"]:
            raise ValueError("Cannot freeze a modified checkout")
        with args.export.open("x") as f:
            json.dump(oracle, f, allow_nan=False, indent=2)
            f.write("\n")
    if args.report:
        args.report.write_text(json.dumps(report, allow_nan=False, indent=2) + "\n")


if __name__ == "__main__":
    main()
