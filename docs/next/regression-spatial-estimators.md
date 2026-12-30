# SLX, TSLS and GM_Lag

[Documentation](README.en.md) · [Model coverage and verification](regression-acceptance.md#coverage-matrix)

See [phases 3 and 4](regression-gmm.md) for IV covariance options, AK and spatial error GMM.

Use **Regression → Models** in the desktop or web app. All three estimators
use the Rust study command. Python is needed only to regenerate or validate
[the independent reference](../../tests/reference/spreg-spatial-estimators.json).

## Chicago examples

These are numerical examples. Instrument validity in an empirical study
requires a separate substantive argument. Save this JSON as a study recipe.

```json
{
  "slx": {
    "model": "slx", "y": "medinc", "x": ["unemprt", "lt_high"],
    "weights": "queen", "options": {"slx_lags": 2, "slx_vars": [true, false]}
  },
  "tsls": {
    "model": "tsls", "y": "medinc", "x": ["unemprt", "lt_high"],
    "options": {"yend": ["noveh"], "q": ["med_rent"]}
  },
  "gm_lag": {
    "model": "gm_lag", "y": "medinc", "x": ["unemprt", "lt_high"],
    "weights": "queen", "options": {"w_lags": 2}
  }
}
```

Run `target/release/examples/study assets/demo/Chicago.geojson recipe.json`.
Rust callers can use `regression::estimate_slx` and `regression::estimate_iv`
with typed options, or `fit_with_options` for the JSON interface.

### Specification

* All models include an intercept. Use 1–16 distinct exogenous fields in
  `x`. Keep the outcome, exogenous, endogenous and excluded instrument
  lists disjoint. Each input column must be complete, numeric and finite.
* SLX fits OLS on X plus WX through WᵈX. `slx_lags` defaults to 1.
  The optional `slx_vars` Boolean mask has one entry per X column and
  defaults to all true. Lagging excludes the constant. SLX retains
  GeoDa's OLS diagnostics and t tests.
* TSLS requires `yend` and `q`, each with at most 16 fields. The first
  stage includes X and the excluded instruments Q. The second stage
  uses the fitted endogenous columns. The structural residuals use the
  observed endogenous variables. No spatial weights are needed.
* GM_Lag automatically adds Wy to the endogenous variables and WX through
  WᵈX to the instruments. `w_lags` defaults to 1. With optional `yend`
  and `q`, the instruments also include Q and, when `lag_q` is true
  (the default), the same orders of Q lags. The existing `lag` command
  continues to use maximum likelihood.
* Both spatial models use row-standardized Queen, Rook, active manager
  weights or [inline CSR values](regression-acceptance.md#weights-and-solvers).
  Directed links are supported.
  Isolates, duplicate links, self-links and misaligned keys are rejected.
  Lag orders range from 1 to 8. Expanded design and instrument matrices
  are each capped at 64 columns and two million cells.
* IV models use classical homoskedastic covariance, z tests and the
  spreg default variance denominator n. Set `sig2n_k` to true for n − k.
  Each available first-stage partial F test checks the excluded instruments
  conditional on X. No test is shown for a saturated or perfect first stage.
  The fit rejects deficient or unidentified designs. The F test cannot
  establish instrument exogeneity. Robust covariance, spatial impacts,
  AK diagnostics, regimes and combined spatial Durbin specifications
  remain outside this phase.

### Outputs

The coefficient order follows `names`. IV results include the instrument
names, covariance matrix `vm`, pseudo R² `pr2` and structural prediction
`predy`. Pseudo R² is squared correlation. The reported residual sum of
squares and variance always use structural residuals. GM_Lag additionally
reports spatial pseudo R² `pr2_e`. The last coefficient estimates ρ.

| Rust field | SLX and TSLS in spreg | GM_Lag in spreg |
| --- | --- | --- |
| fitted | predy | predy_e |
| pred_error | u | e_pred |
| residuals | u | u |

GM_Lag uses a sparse power series for the reduced form with a stopping
threshold of 1e-10 on the increment norm. There is a finite iteration
budget based on the graph size. The estimator returns an error on
nonconvergence or |ρ| ≥ 1. This matches the choice `hard_bound=True` for
the stability check. The spreg default may return zero placeholders
outside the stable interval.

## Reproduce the checks

Use the [phase 1 Python environment](regression-baseline.md) and a checkout
of PySAL spreg. The fixture records the actual source revision and versions.

```sh
bash tools/cargo.sh test --locked -p geoda-plot-core --lib -- regression:: ols::
npm run test:wasm
bash tools/cargo.sh build --locked --release -p geoda-plot-core --example study
OPENBLAS_NUM_THREADS=1 python3 -B tests/reference/regression_spatial_estimators.py \
  --spreg-source ~/github/spreg --synthetic --report /tmp/phase2.json
```

The live check verifies sample hashes, Queen adjacency, model shape,
coefficient and instrument order, predictions, residuals, inference and
fit statistics against the Python checkout. It uses independent NumPy
least squares and SciPy F tails for the first-stage tests. The same
[phase2 limits](../../tests/reference/regression-tolerances.json) apply to
native, Wasm, live and GUI comparisons. Use `--export` with a new file
path for review before replacing a frozen fixture.

The 14 Chicago and Guerry specifications cover 4,669 values. A separate
unstable Guerry case checks rejection on both sides. The optional 54
synthetic specifications use independent Rook grids of 63, 512 and 513
observations with varying scales, lag orders and signs of spatial dependence.
The desktop and web integration tests run the default Chicago case for
each new estimator alongside the original three regressions.
