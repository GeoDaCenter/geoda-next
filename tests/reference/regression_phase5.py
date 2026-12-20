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
          "panel_lag_fe": "ML_LagFE", "panel_error_fe": "ML_ErrorFE"}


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


def panels(path, county=False):
    from spreg import panel
    d = columns(path)
    if county:
        ids = [r["id"].rsplit("-", 1)[0] for r in json.loads(path.read_bytes())["features"]]
        y, x, opts = "hr", ["ue", "rd"], dict(time="year", key_time_suffix=True)
        w = lat2W(1, len(set(ids)))
    else:
        ids = d["unit"]
        y, x, opts = "y", ["a", "b"], dict(time="year", unit="unit")
        w = lat2W(6, 6)
    w.transform = "r"
    order = np.lexsort((ids, d["year"]))
    restore = np.argsort(order)
    features = np.column_stack([d[k] for k in x])[order]
    for model, name in PANELS.items():
        spatial = name.startswith("ML_")
        if county and spatial:
            continue
        kw = dict(epsilon=1e-10) if spatial else {} if model == "panel_fe" else dict(spat_diag=False)
        fit = getattr(panel, name)(d[y][order, None], features, w, **kw)
        ref = dict(beta=fit.betas.ravel(), vm=fit.vm, sigma2=np.asarray(fit.sig2).item(),
                   residuals=fit.u.ravel()[restore], fitted=d[y] - fit.u.ravel()[restore])
        if spatial:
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
        yield model, dict(model=model, y=y, x=x, weights="rook" if spatial else "none", options=opts), ref


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--spreg-source", type=Path, default=Path.home() / "github/spreg")
    ap.add_argument("--study", type=Path, default=ROOT / "target/release/examples/study")
    ap.add_argument("--report", type=Path)
    ap.add_argument("--export", type=Path)
    args = ap.parse_args()
    spreg, origin = load_spreg(args.spreg_source)
    metrics, cases = {}, {}
    for sample, path in (("grid", HERE / "phase5-grid.geojson"), ("panel", HERE / "phase5-panel.geojson"),
                         ("guerry", ROOT / "assets/demo/Guerry.geojson"),
                         ("county", ROOT / "assets/demo/CountyPanel.geojson")):
        if sample == "grid":
            runs = grid(spreg, path)
        elif sample == "guerry":
            runs = guerry(spreg, path)
        else:
            runs = panels(path, sample == "county")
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
                    # Classic GMM has a point estimate but no inference for lambda.
                    assert key in ("gm_error", "gm_endog_error", "gm_combo"), (key, field, values)
                    assert np.array_equal(missing, [v is None for v in result[field]])
                    nulls[field] = [None if absent else v for absent, v in zip(missing, ref[field])]
                    result[field] = [v for v in result[field] if v is not None]
                    ref[field] = values[~missing].tolist()
            for field, value in ref.items():
                close(metrics, f"{sample}/{key}/{field}", result[field], value, **LIMITS["phase5"])
            # Large county row vectors are compared live only.
            frozen = {k: v for k, v in ref.items() if sample != "county" or k not in ("fitted", "residuals")}
            frozen.update(nulls)
            cases[f"{sample}/{key}"] = dict(sample=sample, spec=specs[key], expected=frozen)
    assert len(cases) == 27
    if args.export:
        assert not origin["dirty"]
        with args.export.open("x") as out:
            json.dump(dict(source=origin, cases=cases), out, allow_nan=False)
            out.write("\n")
    if args.report:
        args.report.write_text(json.dumps(dict(source=origin, metrics=metrics), indent=2) + "\n")
    print("PASS", len(cases), "cases", sum(v["count"] for v in metrics.values()), "values", origin)


if __name__ == "__main__":
    main()
