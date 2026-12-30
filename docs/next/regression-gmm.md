# IV inference and spatial error GMM

[Documentation](README.en.md) · [Model coverage and verification](regression-acceptance.md#coverage-matrix)

GeoDa Next uses the same Rust estimators in desktop and Web. Python is
only needed for live comparisons. The existing `lag` and `error` commands
continue to use maximum likelihood. See [phase 2](regression-spatial-estimators.md)
for variable roles, instrument generation and reduced-form predictions.

## Model commands

Use the Regression dialog or the study example. The following is a complete
recipe for Chicago. All models include a constant.

```json
{
  "white": {
    "model": "tsls", "weights": "queen", "y": "medinc", "x": ["unemprt", "lt_high"],
    "options": {"yend": ["noveh"], "q": ["med_rent"], "robust": "white", "spat_diag": true}
  },
  "error": {
    "model": "gm_error", "weights": "queen", "y": "medinc", "x": ["unemprt", "lt_high"]
  },
  "endogenous": {
    "model": "gm_endog_error_hom", "weights": "queen", "y": "medinc", "x": ["unemprt", "lt_high"],
    "options": {"yend": ["noveh"], "q": ["med_rent"]}
  },
  "combo": {
    "model": "gm_combo_het", "weights": "queen", "y": "medinc", "x": ["unemprt", "lt_high"],
    "options": {"w_lags": 1, "max_iter": 50, "epsilon": 0.00001}
  }
}
```

### Phase 3

For `tsls` and `gm_lag`, omit `robust` for classical covariance. Use
`"robust":"white"` for heteroskedasticity-consistent covariance. With
`sig2n_k`, White includes the n/(n−k) adjustment. For spatial HAC supply
two numeric columns containing planar coordinates and a positive fixed
bandwidth in the same units, for example on a layer with Easting and Northing

```json
{"robust":"hac", "kernel":{"x":"Easting", "y":"Northing", "bandwidth":5000}}
```

The default triangular kernel has unit diagonal and weight max(0, 1−distance/bandwidth).
Set `kernel.function` to `uniform`, `quadratic`, `quartic` or `gaussian`
for a different fixed-bandwidth kernel. For a custom symmetric matrix,
supply only `kernel.gwk` with zero-based triples [i,j,weight], i < j,
one per nonzero upper-triangular entry. The diagonal is one and omitted
off-diagonals are zero. Weights must be between zero and one.
It uses Euclidean distance and is independent of the regression graph.
It does not transform longitude and latitude or infer map units. The HAC
sandwich is unadjusted even when the reported residual variance uses n−k.
The work limit is 100 million candidate pair × coefficient operations.

Set `spat_diag` to true and select a graph for the general Anselin–Kelejian
test. As in spreg, AK is unavailable with HAC. The dialog disables this
combination. The API keeps the fit and warns when suppressing the
requested AK test. White and HAC TSLS include the classical DWH F
by default. It assumes homoskedastic errors. Use `dwh=false` to omit
it. The first-stage partial F uses the
classical auxiliary regression. F below 10 triggers a screening warning.
This heuristic cannot establish identification, particularly with multiple
endogenous variables or nonclassical errors. Rank failures stop estimation.

### Phase 4

This section describes the single-equation defaults. See
[joint spatial error GMM](regression-extended.md#joint-spatial-error-gmm)
for the full-graph regimes estimators, moment settings and bounds.

| Classic | Homoskedastic | Heteroskedastic | Additional inputs |
|---|---|---|---|
| gm_error | gm_error_hom | gm_error_het | None |
| gm_endog_error | gm_endog_error_hom | gm_endog_error_het | Required yend and q |
| gm_combo | gm_combo_hom | gm_combo_het | Automatic Wy, optional yend and q, w_lags and lag_q |

All nine use row-standardized binary Queen, Rook or active adjacency with
no isolates. The active graph supplies topology. GMM filters every column
of Z by I−λW and projects filtered columns on the original instruments.
Combo uses the same instruments as GM_Lag. The last coefficient is λ and
the preceding coefficient in Combo is ρ. Classic GMM omits λ from vm,
se, stat and p. The report displays an em dash for unavailable inference.

Hom defaults to `A1="hom_sc"` for ungrouped fits and `"het"` for
joint fits. Alternatives are `"hom"`, `"hom_sc"` and `"het"`. Het defaults
to `step1c=false`. Enable it to reweight the initial estimate.
For IV step 1c, `inv_method` accepts `power_exp` (default) or `true_inv`
using an exact sparse solve. Joint IV uses the first λ in the regression
and the reweighted λ in the moment covariance.
For the Het IV families the reference limits the last regression coefficient
to ±0.9 during estimation, including the last endogenous variable in
Endog Error. GeoDa Next matches this behavior and flags it in warnings
and solver.clipped.

Hom and Het default to one fixed update, matching spreg. Set max_iter
to 2–100 to iterate to an absolute change in λ of at most epsilon
(default 1e-5). A fixed update does not imply convergence. The final
covariance and filtered errors use the updated λ while the regression
coefficients use the preceding filter. At the iteration limit the solver reports
the final update with a warning and `converged=false`. Set `return_last=false`
to require convergence. Optimizer failure and singular moment covariance
remain errors. Ungrouped Hom and Het Combo allow λ at ±0.99 with a
warning. An explicit `hard_bound=true` enforces the strict bound,
including on intermediate Hom updates. Use `strict_rho` to control
reduced-form stability independently. The sparse moment graph
allows five million pair contributions and one million distinct pairs.

The row table and CSV include filtered errors (I−λW)u. Structural predictions
and residuals are predy and residuals. Combo adds reduced-form fitted and
pred_error. SSE uses structural residuals and sigma2 uses filtered errors
divided by n, including in Het where this is a derived summary. Degrees
of freedom follow spreg's regression design excluding λ.

## Verification

```sh
bash tools/cargo.sh test --locked -p geoda-plot-core --lib -- regression:: ols::
npm run test:wasm
bash tools/cargo.sh build --locked --release -p geoda-plot-core --example study
OPENBLAS_NUM_THREADS=1 python3 -B tests/reference/regression_gmm.py \
  --spreg-source ~/github/spreg --synthetic --report /tmp/gmm.json
```

The [live oracle](../../tests/reference/regression_gmm.py) checks the
local checkout and independent Queen adjacency. The 26 frozen Chicago
and Guerry specifications run in native and Wasm tests. A live run also
checks 11 converged fits and a Guerry Combo Hom boundary rejection with explicit hard bounds.
The optional 54 Rook grid fits cover both signs of spatial dependence
and additional endogenous variables. HAC fixtures use predictor pairs
as synthetic coordinates solely to exercise the kernel arithmetic.

[Thresholds](../../tests/reference/regression-tolerances.json) use absolute
plus relative error. IV retains the phase 2 limits. GMM uses 1e-8 plus
1e-6 times the absolute reference value. Finite differences and iteration
stopping can move rows near zero even when coefficients agree. Row vectors
use the existing spatial ML absolute floor of 0.01 for the large-unit
real outcomes and 1e-6 for normalized synthetic grids. These floors do
not apply to coefficients, covariance matrices or test statistics.
