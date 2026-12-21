"""Run the Rust study API against a local spreg checkout (no Python in either host)."""
import argparse
import inspect
import json
from pathlib import Path
import subprocess
import tempfile

import numpy as np
from libpysal.weights import lat2W
from scipy.spatial.distance import cdist
from scipy.stats import norm

from regression_three_way import HERE, LIMITS, ROOT, close, load_spreg

REGIMES = {"ols": "OLS", "slx": "OLS", "tsls": "TSLS", "gm_lag": "GM_Lag",
           "lag": "ML_Lag", "error": "ML_Error"}
REGIMES.update({(c+s).lower(): c+s for c in ("GM_Error", "GM_Endog_Error", "GM_Combo")
                for s in ("", "_Hom", "_Het")})
PANELS = {"panel_pool": "PooledOLS", "panel_fe": "PanelFE", "panel_re": "PanelRE",
          "panel_lag_fe": "ML_LagFE", "panel_error_fe": "ML_ErrorFE",
          "panel_error_pool": "ML_ErrorPooled", "panel_gm_error_pool": "GM_ErrorPooled",
          "panel_error_re": "ML_ErrorRE", "panel_lag_re": "ML_LagRE",
          "panel_gm_error_re": "GM_ErrorRE", "panel_gm_error_re_full": "GM_ErrorRE"}


def columns(path):
    rows = json.loads(path.read_bytes())["features"]
    return {k: np.array([r["properties"][k] for r in rows]) for k in rows[0]["properties"]}


def inference(fit):
    return {key: fit.output[col].to_numpy(dtype=float, copy=True) for key, col in
            [("se", "std_err"), ("stat", "zt_stat"), ("p", "prob")]}


def grid(spreg, path):
    d = columns(path)
    w = lat2W(12, 6)
    w.transform = "r"
    x = np.column_stack((d["a"], d["b"]))
    for model, name in REGIMES.items():
        cls = getattr(spreg, name + "_Regimes")
        opts = dict(regimes="g")
        if model not in ("ols","slx"):
            opts["regime_mode"]="separate"
        kw = dict(w=w, regime_err_sep=True, regime_lag_sep=True, robust=None, spat_diag=False,
                  spat_impacts=None, nonspat_diag=False, cores=False, sig2n_k=model in ("ols", "slx"))
        if model == "tsls" or "endog" in model:
            kw.update(yend=d["end"][:, None], q=np.column_stack((d["q"], d["z"])))
            opts.update(yend=["end"], q=["q", "z"])
        if model == "slx":
            kw.update(slx_lags=1)
        if model in ("ols", "tsls"):
            kw.pop("w")
        if model in ("lag", "error"):
            kw["epsilon"] = 1e-10
        if model.endswith("_hom"):
            kw["A1"] = "hom_sc"  # match the single-equation estimator
        args = {k: v for k, v in kw.items() if k in inspect.signature(cls).parameters}
        fit = cls(d["y"][:, None], x, regimes=d["g"].tolist(), **args)
        spec = dict(model=model, y="y", x=["a", "b"], weights="rook" if "w" in kw else "none",
                    options=opts)
        ref = dict(beta=fit.betas.ravel(), vm=fit.vm, fitted=getattr(fit, "predy_e", fit.predy).ravel(),
                   residuals=(fit.e_filtered if model == "error" else fit.u).ravel(),
                   chow=np.vstack((fit.chow.regi, fit.chow.joint)))
        if model.startswith("gm_") and model != "gm_lag":
            ref["e_filtered"] = fit.e_filtered.ravel()
        yield model, spec, {**ref, **inference(fit)}
    fit = spreg.Probit(d["binary"][:, None], x)
    yield "probit", dict(model="probit", y="binary", x=["a", "b"], weights="none"), dict(
        beta=fit.betas.ravel(), vm=fit.vm, fitted=fit.predy.ravel(), residuals=fit.u_naive.ravel(),
        classification=fit.predybin.ravel(), generalized=fit.u_gen.ravel(), xb=fit.xb.ravel(),
        slopes=fit.slopes.ravel(), loglik=fit.logl, accuracy=fit.predpc / 100, mcfadden=fit.mcfadrho,
        lr=fit.LR, **inference(fit))
    coords = np.column_stack((d["east"], d["north"]))
    for transform, y in (("exponential", "ne"), ("power", "npow")):
        options = dict(coords=["east", "north"], slx_vars=[True, False], neighbors=5, transform=transform)
        fit = spreg.NSLX(d[y][:, None], x, coords, params=[(5, np.inf, transform)],
                         slx_vars=options["slx_vars"])
        assert fit.success
        vm = fit.vm.copy()
        stats = inference(fit)
        if transform == "power" and np.isnan(vm[-1, -1]):
            # Explicit zero stored at the adaptive cutoff produces 0*log(0)
            # upstream. Independently evaluate the limiting derivative (zero).
            dist = cdist(coords, coords)
            np.fill_diagonal(dist, np.inf)
            base = np.maximum(0, 1 - dist / np.sort(dist)[:, 4, None])
            deriv = base ** fit.betas.ravel()[-1] * np.log(np.where(base > 0, base, 1)) @ d["a"]
            vm[-1, -1] = fit.sig2 / (deriv @ deriv)
            stats["se"][-1] = np.sqrt(vm[-1, -1])
            stats["stat"][-1] = fit.betas.ravel()[-1] / stats["se"][-1]
            stats["p"][-1] = 2 * norm.sf(abs(stats["stat"][-1]))
        yield transform, dict(model="nslx", y=y, x=["a", "b"], weights="none", options=options), dict(
            beta=fit.betas.ravel(), vm=vm, fitted=fit.predy.ravel(), residuals=fit.u.ravel(),
            sigma2=np.asarray(fit.sig2).item(), loglik=fit.ll, aic=fit.aic, bic=fit.schwarz, **stats)


def guerry(spreg, path):
    d = columns(path)
    x = ["Litercy", "Wealth"]
    fit = spreg.OLS_Regimes(d["Crm_prs"][:, None], np.column_stack([d[k] for k in x]),
                            regimes=d["Region"].tolist(), regime_err_sep=True, nonspat_diag=False)
    yield "ols", dict(model="ols", y="Crm_prs", x=x, weights="none", options=dict(regimes="Region")), dict(
        beta=fit.betas.ravel(), vm=fit.vm, fitted=fit.predy.ravel(), residuals=fit.u.ravel(),
        chow=np.vstack((fit.chow.regi, fit.chow.joint)), **inference(fit))


def panels(path, county=False, stress=False, side=12, ml_only=False):
    from spreg import panel
    d = columns(path)
    if county:
        ids = [r["id"].rsplit("-", 1)[0] for r in json.loads(path.read_bytes())["features"]]
        y, x, opts = "hr", ["ue", "rd"], dict(time="year", key_time_suffix=True)
        w = lat2W(1, len(set(ids)))
    else:
        ids = d["unit"]
        y, x, opts = "y", ["a", "b"], dict(time="year", unit="unit")
        w = lat2W(side, side) if stress else lat2W(6, 6)
    w.transform = "r"
    order = np.lexsort((ids, d["year"]))
    restore = np.argsort(order)
    features = np.column_stack([d[k] for k in x])[order]
    rook = w
    runs = list(PANELS.items())
    if stress:
        # Triangles exercise the nonzero (2,3) term of the KKP weight matrix.
        runs.append(("panel_gm_error_re_full_queen", "GM_ErrorRE"))
    for key, name in runs:
        if ml_only and not name.startswith("ML_"):
            continue
        queen = key.endswith("_queen")
        w = lat2W(12, 12, rook=False) if queen else rook
        if queen:
            w.transform = "r"
        model = key.removesuffix("_queen").removesuffix("_full")
        spatial = name.startswith(("ML_", "GM_"))
        if (county and spatial) or (stress and not spatial):
            continue
        kw = {}
        if name.startswith("ML_"):
            kw["epsilon"] = 1e-10
        if name.endswith("Pooled"):
            kw["nonspat_diag"] = False
        if name in ("PanelRE", "PooledOLS"):
            kw["spat_diag"] = False
        options = opts.copy()
        if name == "ML_LagRE":
            kw["spat_impacts"] = None
        if name == "GM_ErrorRE":
            options["full_weights"] = kw["full_weights"] = "_full" in key
        if stress and name == "GM_ErrorPooled":
            options["max_iter"] = kw["max_iter"] = 50
        fit = getattr(panel, name)(d[y][order, None], features, w, **kw)
        if name == "GM_ErrorPooled":
            sigma2 = np.mean(fit.e_filtered ** 2)
        elif name == "GM_ErrorRE":
            # BaseOLS defaults to the n-k denominator in this GLS step.
            v, v1 = fit.betas.ravel()[-2:]
            errors = fit.e_filtered.reshape(-1, w.n)
            transformed = errors - (1 - np.sqrt(v / v1)) * errors.mean(axis=0)
            sigma2 = np.sum(transformed ** 2) / (len(ids) - features.shape[1] - 1)
        else:
            sigma2 = np.asarray(fit.sig2).item()
        ref = dict(beta=fit.betas.ravel(), vm=fit.vm, sigma2=sigma2,
                   residuals=fit.u.ravel()[restore], fitted=d[y] - fit.u.ravel()[restore])
        if name == "ML_LagRE":
            # spreg's own arrays are on the quasi-demeaned scale.
            wy = (w.sparse @ d[y][order].reshape(-1, w.n).T).T.ravel()
            pred = np.column_stack([np.ones(len(ids)), features, wy]) @ fit.betas.ravel()[:-1]
            ref.update(fitted=pred[restore], residuals=d[y]-pred[restore], loglik=fit.logll,
                       transformed_predy=fit.predy.ravel()[restore], transformed_residuals=fit.u.ravel()[restore],
                       reduced=fit.predy_e.ravel()[restore], reduced_error=fit.e_pred.ravel()[restore])
        elif name in ("GM_ErrorRE", "ML_ErrorRE"):
            ref.update(fitted=fit.predy.ravel()[restore], e_filtered=fit.e_filtered.ravel()[restore])
            if name == "ML_ErrorRE":
                ref.update(loglik=fit.logll)
        elif name.endswith("Pooled"):
            ref.update(fitted=fit.predy.ravel()[restore], e_filtered=fit.e_filtered.ravel()[restore])
            if name == "ML_ErrorPooled":
                ref.update(loglik=fit.logll)
        elif spatial:
            ref.update(within_predy=fit.predy.ravel()[restore], loglik=fit.logll)
            if model == "panel_lag_fe":
                ref.update(reduced=fit.predy_e.ravel()[restore], reduced_error=fit.e_pred.ravel()[restore])
            else:
                ref.update(e_filtered=fit.e_filtered.ravel()[restore])
        else:
            ref["fitted"] = fit.predy.ravel()[restore]
        if model == "panel_re":
            ref["theta"] = np.asarray(fit.theta).item()
        ref.update(inference(fit))
        weights = "queen" if queen else "rook" if spatial else "none"
        yield key, dict(model=model, y=y, x=x, weights=weights, options=options), ref


def large_panel(path, side=12):
    """Four shuffled periods on a square grid. Each period shares a Rook graph."""
    rng = np.random.default_rng(63215)
    w = lat2W(side, side)
    w.transform = "r"
    features = []
    effects = rng.normal(size=w.n)
    for year in range(2000, 2004):
        a, b, e = rng.normal(size=(3, w.n))
        y = 1.5 + a - 0.7 * b + effects + e + 0.42 * (w.sparse @ e)
        for i in range(w.n):
            v, u = divmod(i, side)
            ring = [[u, v], [u+1, v], [u+1, v+1], [u, v+1], [u, v]]
            features.append(dict(type="Feature", properties=dict(unit=i, year=year, a=a[i], b=b[i], y=y[i]),
                                 geometry=dict(type="Polygon", coordinates=[ring])))
    rng.shuffle(features)
    path.write_text(json.dumps(dict(type="FeatureCollection", features=features)))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--spreg-source", type=Path, default=Path.home() / "github/spreg")
    ap.add_argument("--study", type=Path, default=ROOT / "target/release/examples/study")
    ap.add_argument("--report", type=Path)
    ap.add_argument("--export", type=Path)
    args = ap.parse_args()
    spreg, origin = load_spreg(args.spreg_source)
    metrics, cases = {}, {}
    with tempfile.TemporaryDirectory() as folder:
        collect(spreg, args, Path(folder) / "stress.geojson", metrics, cases)
    assert len(cases) == 33
    assert len({k.rsplit("/", 1)[0] for k in metrics}) == 42
    assert sum(v["count"] for v in metrics.values()) == 66340
    if args.export:
        assert not origin["dirty"]
        with args.export.open("x") as out:
            json.dump(dict(source=origin, cases=cases), out, allow_nan=False)
            out.write("\n")
    if args.report:
        args.report.write_text(json.dumps(dict(source=origin, metrics=metrics), indent=2) + "\n")
    print("PASS 42 cases 66340 values", origin)


def collect(spreg, args, stress_file, metrics, cases):
    large_panel(stress_file)
    for sample, path in (("grid", HERE / "phase5-grid.geojson"), ("panel", HERE / "phase5-panel.geojson"),
                         ("guerry", ROOT / "assets/demo/Guerry.geojson"), ("stress", stress_file),
                         ("county", ROOT / "assets/demo/CountyPanel.geojson")):
        if sample == "grid":
            runs = grid(spreg, path)
        elif sample == "guerry":
            runs = guerry(spreg, path)
        else:
            runs = panels(path, sample == "county", sample == "stress")
        specs, refs = {}, {}
        for key, spec, ref in runs:
            specs[key] = spec
            refs[key] = {k: np.asarray(v).tolist() for k, v in ref.items()}
        with tempfile.TemporaryDirectory() as folder:
            recipe = Path(folder) / "studies.json"
            recipe.write_text(json.dumps(specs))
            actual = json.loads(subprocess.check_output([args.study, path, recipe]))
        assert actual.keys() == specs.keys()
        for key, ref in refs.items():
            result = actual[key]
            if "chow" in ref:
                result["chow"] = [[v["stat"], v["p"]] for v in result["diagnostics"]]
            if "lr" in ref:
                result["lr"] = [result["diagnostics"][0][k] for k in ("stat", "p")]
            if "theta" in ref:
                result["theta"] = result["panel"]["theta"]
            nulls = {}
            for field in ("se", "stat", "p"):
                values = np.array(ref[field])
                missing = np.isnan(values)
                if missing.any():
                    # Classic GMM omits inference for lambda, KKP also for both variances.
                    assert specs[key]["model"] in ("gm_error", "gm_endog_error", "gm_combo",
                                                   "panel_gm_error_re"), (key, field, values)
                    assert np.array_equal(missing, [v is None for v in result[field]])
                    nulls[field] = [None if absent else v for absent, v in zip(missing, ref[field])]
                    result[field] = [v for v in result[field] if v is not None]
                    ref[field] = values[~missing].tolist()
            for field, value in ref.items():
                close(metrics, f"{sample}/{key}/{field}", result[field], value, **LIMITS["phase5"])
            if sample == "stress":
                assert result["n"] == 576 and result["links"] == (4048 if specs[key]["weights"] == "queen" else 2112)
                continue
            # Large county row vectors are compared live only.
            frozen = {k: v for k, v in ref.items() if sample != "county" or k not in ("fitted", "residuals")}
            frozen.update(nulls)
            cases[f"{sample}/{key}"] = dict(sample=sample, spec=specs[key], expected=frozen)


if __name__ == "__main__":
    main()
