"""Independent SLX, TSLS and GM_Lag reference for native and Wasm tests."""
import argparse
import hashlib
import importlib.metadata
import inspect
import json
from pathlib import Path
import platform
import subprocess
import tempfile

import numpy as np
from scipy.stats import f as fisher

from regression_three_way import HERE, LIMITS, ROOT, W, close, load_spreg, queen

SAMPLES = {
    "Chicago": "medinc unemprt lt_high noveh med_rent",
    "Guerry": "Crm_prs Litercy Wealth Donatns Suicids Lottery Prsttts",
}


def recipes(sample):
    y, a, b, end, *q = SAMPLES[sample].split()

    def spec(model, **options):
        return dict(model=model, y=y, x=[a, b], weights="none" if model == "tsls" else "queen",
                    options=options)

    iv = dict(yend=[end], q=q)
    cases = {
        "slx": spec("slx"),
        "slx_subset": spec("slx", slx_lags=2, slx_vars=[True, False]),
        "tsls": spec("tsls", **iv),
        "gm_lag": spec("gm_lag"),
        "gm_external": spec("gm_lag", **iv),
    }
    if sample == "Chicago":
        cases.update(gm_order2=spec("gm_lag", w_lags=2),
                     gm_no_lag_q=spec("gm_lag", w_lags=2, lag_q=False, sig2n_k=True, **iv))
    else:
        cases.update(tsls_multiple=spec("tsls", yend=[end, q[0]], q=q[1:], sig2n_k=True),
                     slx_order2=spec("slx", slx_lags=2))
    return cases


def reference(spreg, features, w, spec):
    model, y, x = spec["model"], spec["y"], spec["x"]
    opts = spec["options"].copy()

    def values(fields):
        return np.array([[r["properties"][key] for key in fields] for r in features], dtype=float)

    if model == "slx":
        opts.setdefault("slx_lags", 1)
    if model == "gm_lag":
        opts.update(hard_bound=True, spat_diag=False, spat_impacts=None)
    if model != "tsls":
        opts["w"] = w
    for key in ("yend", "q"):
        if key in opts:
            opts["name_" + key] = opts[key]
            opts[key] = values(opts[key])
    ctor = {"slx": spreg.OLS, "tsls": spreg.TSLS, "gm_lag": spreg.GM_Lag}[model]
    m = ctor(values([y]), values(x), name_y=y, name_x=x.copy(), **opts)
    stat, prob = np.asarray(m.t_stat if model == "slx" else m.z_stat).T
    result = dict(beta=m.betas[:, 0], se=m.std_err, stat=stat, p=prob, sigma2=np.asarray(m.sig2).item(),
                  sse=m.utu, residuals=m.u[:, 0], fitted=m.predy[:, 0], pred_error=m.u[:, 0])
    if model == "slx":
        result.update(loglik=m.logll, r2=m.r2, adjusted_r2=m.ar2, aic=m.aic, bic=m.schwarz)
    else:
        result.update(predy=m.predy[:, 0], pr2=m.pr2, vm=m.vm)
        if model == "gm_lag":
            result.update(fitted=m.predy_e[:, 0], pred_error=m.e_pred[:, 0], pr2_e=m.pr2_e)
        # Independently check the partial first-stage F tests using NumPy fits.
        h = m.h
        k = m.x.shape[1]
        df = m.n - h.shape[1]
        excluded = h.shape[1] - k
        tests = []
        for column in m.yend.T:
            def rss(a):
                u = column - a @ np.linalg.lstsq(a, column, rcond=None)[0]
                return u @ u
            f = (rss(m.x) / rss(h) - 1) * df / excluded
            tests.append([f, fisher.sf(f, excluded, df)])
        result["first_stage"] = tests
    return dict(names=m.name_x if model == "slx" else m.name_z,
                instruments=getattr(m, "name_h", None), n=m.n, df=m.n - m.k,
                numbers={key: np.asarray(v).tolist() for key, v in result.items()})


def compare(spec, rust, expected):
    if (rust["model"] != spec["model"] or rust["y"] != spec["y"] or rust["x"] != spec["x"]
            or any(rust.get(key) != expected[key] for key in ("names", "instruments", "n", "df"))):
        raise AssertionError(f"Incorrect model or columns for {spec}")
    metrics = {}
    for field, target in expected["numbers"].items():
        if field == "first_stage":
            actual = [[row["stat"], row["p"]] for row in rust["diagnostics"] if row["id"].startswith("first_stage_")]
        else:
            actual = rust[field]
        close(metrics, field, actual, target, **LIMITS["phase2"])
    return metrics


def synthetic(study, spreg):
    """Rectangular grids with independently generated Rook adjacency and strong instruments."""
    from libpysal.weights import lat2W
    from scipy.sparse import eye
    from scipy.sparse.linalg import spsolve

    metrics = {}
    for rows, cols in [(7, 9), (16, 32), (19, 27)]:
        w = lat2W(rows, cols)
        w.transform = "r"
        for seed in range(6):
            rng = np.random.default_rng(seed)
            a, b, q1, q2, noise, error = rng.normal(size=(6, w.n))
            end = 0.2 * a + q1 - 0.65 * q2 + noise
            rho = (-0.55, 0, 0.55)[seed % 3]
            y = spsolve(eye(w.n, format="csr") - rho * w.sparse,
                         3 + a - 1.5 * b + 0.4 * end + 0.2 * noise + error)
            factor = 100 if seed >= 3 else 1
            features = []
            for i in range(w.n):
                row, col = divmod(i, cols)
                ring = [[col + x, row + z] for x, z in [(0, 0), (1, 0), (1, 1), (0, 1), (0, 0)]]
                props = dict(y=y[i], a=a[i] * factor, b=b[i] / factor,
                             end=end[i], q1=q1[i], q2=q2[i])
                features.append(dict(type="Feature", id=i + 1, properties=props,
                                     geometry=dict(type="Polygon", coordinates=[ring])))
            iv = dict(yend=["end"], q=["q1", "q2"], sig2n_k=bool(seed % 2))
            commands = {
                "slx": dict(slx_lags=1 + seed % 3),
                "tsls": iv,
                "gm_lag": dict(**iv, w_lags=1 + seed % 2, lag_q=seed < 3),
            }
            for model, opts in commands.items():
                commands[model] = dict(model=model, y="y", x=["a", "b"], options=opts,
                                       weights="none" if model == "tsls" else "rook")
            with tempfile.TemporaryDirectory() as folder:
                file, path = Path(folder) / "grid.geojson", Path(folder) / "commands.json"
                file.write_text(json.dumps(dict(type="FeatureCollection", features=features)))
                path.write_text(json.dumps(commands))
                results = json.loads(subprocess.check_output([study, file, path], timeout=90))
            for name, spec in commands.items():
                if results[name]["links"] != (0 if name == "tsls" else w.nonzero):
                    raise AssertionError("Unexpected number of links")
                expected = reference(spreg, features, w, spec)
                metrics[f"{w.n}/{seed}/{name}"] = compare(spec, results[name], expected)
        print("PASS", w.n, "rows, 18 synthetic fits")
    return metrics


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--spreg-source", type=Path, default=Path.home() / "github/spreg")
    parser.add_argument("--study", type=Path, default=ROOT / "target/release/examples/study")
    parser.add_argument("--report", type=Path)
    parser.add_argument("--export", type=Path, help="Write a candidate fixture to a new file")
    parser.add_argument("--synthetic", action="store_true", help="Also test 54 generated grid models")
    args = parser.parse_args()
    spreg, origin = load_spreg(args.spreg_source)
    for ctor in (spreg.OLS, spreg.TSLS, spreg.GM_Lag):
        if Path(inspect.getfile(ctor)).resolve().parent != args.spreg_source.resolve() / "spreg":
            raise RuntimeError(f"Unexpected {ctor} implementation")
    versions = {p: importlib.metadata.version(p) for p in ("libpysal", "numpy", "scipy")}
    versions["python"] = platform.python_version()
    oracle = dict(spreg=origin, versions=versions, samples={})
    report = dict(spreg=origin, versions=versions, metrics={})
    for sample in SAMPLES:
        file = ROOT / "assets/demo" / f"{sample}.geojson"
        raw = file.read_bytes()
        digest = hashlib.sha256(raw).hexdigest()
        features = json.loads(raw)["features"]
        neighbors = queen(features)
        legacy = json.loads((HERE / f"{sample.lower()}-queen-legacy.json").read_bytes())
        if digest != legacy["sha256"] or neighbors != legacy["neighbors"]:
            raise ValueError(f"Changed {sample} data or adjacency")
        w = W(dict(enumerate(neighbors)), id_order=list(range(len(features))))
        w.transform = "r"
        commands = recipes(sample)
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "specs.json"
            path.write_text(json.dumps(commands))
            rust = json.loads(subprocess.check_output([args.study.resolve(), file, path], timeout=90))
        if rust.keys() != commands.keys():
            raise ValueError("Incomplete study results")
        cases = {}
        for label, spec in commands.items():
            expected = reference(spreg, features, w, spec)
            metrics = compare(spec, rust[label], expected)
            key = f"{sample}/{label}"
            report["metrics"][key] = metrics
            print("PASS", key, sum(item["count"] for item in metrics.values()))
            cases[label] = dict(spec=spec, **expected)
        oracle["samples"][sample] = dict(sha256=digest, cases=cases)
        if sample == "Guerry":
            unstable = dict(commands["gm_lag"], options={"w_lags": 2,"hard_bound": True})
            try:
                reference(spreg, features, w, unstable)
            except Exception as error:
                if "outside the maximum/minimum bounds" not in str(error):
                    raise
            else:
                raise AssertionError("Expected hard_bound failure in spreg")
            with tempfile.TemporaryDirectory() as folder:
                path = Path(folder) / "unstable.json"
                path.write_text(json.dumps({"unstable": unstable}))
                rejected = subprocess.run([args.study.resolve(), file, path], capture_output=True, timeout=90)
            if rejected.returncode != 1 or b"|rho|" not in rejected.stderr or rejected.stdout:
                raise AssertionError("Expected hard_bound failure in Rust")
            report["unstable_gm_lag"] = "Rejected by both engines with hard bounds"
    if args.synthetic:
        report["synthetic"] = synthetic(args.study.resolve(), spreg)
    if args.export:
        if origin["dirty"]:
            raise ValueError("Cannot freeze a modified checkout")
        with args.export.open("x") as f:
            json.dump(oracle, f, indent=2, allow_nan=False)
            f.write("\n")
    if args.report:
        args.report.write_text(json.dumps(report, indent=2, allow_nan=False) + "\n")


if __name__ == "__main__":
    main()
