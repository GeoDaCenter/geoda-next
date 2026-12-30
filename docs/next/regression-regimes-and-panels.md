# Regimes, Probit, nonlinear SLX and panels

[Documentation](README.en.md) · [Model coverage and verification](regression-acceptance.md#coverage-matrix)

Desktop and Web use the same Rust study commands. Python is only required
for running the live reference checks. All observation vectors follow the
input row order, including when rows from different groups or years alternate.

See [extended regression](regression-extended.md) for joint regimes, wide input,
time effects, spatial tests, equation systems and specification searches.

## Separate regimes

In Regression, expand **Separate regimes** and choose an integer or text
field. For spatial ML, IV and GMM, clear the joint fit selection
to run separate equations. This study uses Guerry's five regions.

```json
{"regions":{"model":"ols","y":"Crm_prs","x":["Litercy","Wealth"],
            "weights":"none","options":{"regimes":"Region","regime_mode":"separate"}}}
```

This fits all coefficients and error variances separately. It supports
OLS, ML Lag, ML Error, [SLX, TSLS, GM_Lag](regression-spatial-estimators.md) and
the nine [error GMM specifications](regression-gmm.md). Each equation
must have enough observations, variation and independent instruments.
Use 2–32 groups and at most 256 total coefficients. Omit the grouping
field from the response and regressors.

- SLX constructs exogenous lags before splitting the sample. Other
  spatial regressions retain within-group edges, restandardize each row
  and reject isolates. The homogeneous GMM comparison uses
  `A1="hom_sc"` to match the corresponding ungrouped estimator.
- Coefficients are prefixed by group. The `groups` array reports sample
  sizes and individual model details. The covariance matrix `vm` uses
  `vm_names` order. Classic GMM has no standard error for λ, so its
  inference entries are null and it is excluded from the covariance and
  Chow tests.
- Per-term and joint Chow tests use Wald contrasts against the first
  group with block-diagonal covariance. These assume independent groups.
  For shared coefficients use [joint regimes](regression-extended.md#joint-regimes).

## Binary and nonlinear models

Both examples use [the regression grid](../../tests/reference/phase5-grid.geojson).

```json
{
  "binary":{"model":"probit","y":"binary","x":["a","b"],"weights":"none"},
  "decay":{"model":"nslx","y":"ne","x":["a","b"],"weights":"none",
           "options":{"coords":["east","north"],"neighbors":5,
                      "transform":"exponential","slx_vars":[true,false]}}
}
```

**Binary Probit** requires both outcomes 0 and 1. Newton with step reduction is the default, with a limit of 100 iterations.
The `optim` alternatives are `bfgs` and `ncg`. An optional `bstart` must
include the constant and one value per slope. With weights, set
`slx_lags` and optionally `slx_vars` to include WX. It reports
probabilities, classes (probability above 0.5), generalized residuals,
classification accuracy as a fraction, average marginal effects, McFadden
R² and the likelihood ratio test. The LR degrees of freedom follow spreg,
including the constant. Complete separation or nonconvergence raises an error.

**NSLX** estimates a positive decay parameter for each checked covariate.
All selected predictors enter linearly. Use `distance_metric` set to `Euclidean` for planar data
or `Arc` for longitude and latitude in degrees. Arc cutoffs are in km.
Supply `params` in place of `neighbors` and `transform` for per-variable
settings, e.g. `[[5,null,"exponential"],[8,25,"power"]]`. Each tuple
gives a neighbor count, optional distance cutoff and decay family.
Distances are scaled to the farthest retained neighbor for each row. With scaled distance d, weights
are exp(−αd) or (1−d)^α. The default uses 10 neighbors and exponential decay.
Provide unique coordinates with no ties across the cutoff. Limits are
5,000 rows, 2 through n−1 neighbors and two million lag terms. The solver
profiles the linear coefficients using QR and estimates decay by Gauss–Newton.
It requires a positive interior solution. Inference follows spreg's
block covariance convention. For the power kernel, the derivative at d=1
is evaluated by its zero limit. Upstream can return NaN for the variance
of that decay coefficient and its derived inference. The reference script
recomputes those entries independently from pairwise distances.

## Balanced panels

Provide one row per unit and integer period. Select the unit ID and time
fields outside the predictors. Repeated or missing unit-period pairs are
errors. An explicit row-key option supports the bundled CountyPanel sample
with keys such as `27077-1980`.

```json
{"county":{"model":"panel_re","y":"hr","x":["ue","rd"],"weights":"none",
           "options":{"time":"year","key_time_suffix":true}}}
```

| Command | Estimator | Weights |
| --- | --- | --- |
| panel_pool | Pooled OLS with intercept | none |
| panel_fe | Unit fixed effects, within transformation | none |
| panel_re | Random effects, variance components and quasi-demeaning | none |
| panel_error_pool | Pooled spatial error, ML | rook, queen or active |
| panel_gm_error_pool | Pooled spatial error, heteroskedastic GMM | rook, queen or active |
| panel_lag_fe | ML spatial lag with unit fixed effects | rook, queen or active |
| panel_lag_re | ML spatial lag with random effects | rook, queen or active |
| panel_error_re | ML spatial error with random effects | rook, queen or active |
| panel_gm_error_re | KKP spatial error with random effects | rook, queen or active |
| panel_error_fe | ML spatial error with unit fixed effects | rook, queen or active |

For example, use [the shuffled panel](../../tests/reference/phase5-panel.geojson).

```json
{"spatial":{"model":"panel_lag_fe","y":"y","x":["a","b"],"weights":"rook",
            "options":{"time":"year","unit":"unit"}}}
```

Both pooled spatial error estimators include a common intercept and
slopes. The ML model corresponds to `spreg.panel.ML_ErrorPooled`. The
GMM model corresponds to `GM_ErrorPooled` with `step1c=False`. It accepts
`max_iter` from 1 to 100 and defaults to one update. The GMM residual
variance is the mean squared filtered error. Both expose level predictions,
ordinary residuals and filtered errors. See [extended panels](regression-extended.md#balanced-panels) for
time indicators and spatially lagged covariates.

Larger panels use [exact sparse factorization](regression-sparse.md).
The solver factorizes one unit graph, multiplies its log determinant and
trace contributions by the number of periods, and applies the lag influence
matrix to each period separately. Pooled GMM uses the sparse panel graph.

Provide symmetric adjacency over all rows. Cross-period links from repeated
polygons are removed. Each period must have identical unit neighbors and no
isolates. Spatial lag FE requires |ρ| below 0.99. The main fitted values
are in levels, so fitted plus residual reconstructs the observation.
For fixed effects, `within_predy` matches the demeaned spreg spatial FE result. The lag
model also exposes within reduced-form predictions and errors. The error
model includes filtered residuals. These columns are included in Results CSV.

### Spatial random effects

Use the same balanced data and time-invariant graph as the fixed-effects
models. For example, these recipes run on the shuffled panel above.

```json
{
  "lag":{"model":"panel_lag_re","y":"y","x":["a","b"],"weights":"rook",
         "options":{"unit":"unit","time":"year"}},
  "error":{"model":"panel_error_re","y":"y","x":["a","b"],"weights":"rook",
           "options":{"unit":"unit","time":"year"}},
  "kkp":{"model":"panel_gm_error_re","y":"y","x":["a","b"],"weights":"rook",
         "options":{"unit":"unit","time":"year","full_weights":true}}
}
```

- **ML lag** estimates ρ and the partial demeaning factor φ. The main
  predictions use the observed spatial lag in levels. The transformed
  prediction and residual columns correspond to spreg's `predy` and
  `u`. The transformed reduced prediction and error match `predy_e`
  and `e_pred`. The likelihood and error variance use transformed
  residuals. The `vm` output follows the reference implementation,
  including unequal off-diagonal entries from its asymmetric φ and
  variance information terms. The report warns about this limitation.
  Avoid using this matrix for joint inference.
- **ML error** estimates λ and the unit variance σ²_u alongside the
  common regression coefficients. The between-unit filter uses a
  Cholesky solve. For reproducible filtered errors, order the spreg
  input and the weights by the same unit IDs as Next. Next sorts
  integer IDs numerically and other labels lexically, then restores
  the original observation order. A zero unit variance is allowed.
- **GMM error** implements the two-step Kapoor–Kelejian–Prucha
  estimator. Simplified weighting is the default. Check **Use full
  KKP moment weights** to set `full_weights` to true. Full weighting
  limits the calculation of W′W to 50 million two-step paths. The
  final GLS variance uses n−k. As in spreg, λ, σ²_v and σ²_1 have
  point estimates only. The covariance matrix uses `vm_names` order.
  Missing standard errors, statistics and probabilities appear as dashes.

## Verification

```sh
bash tools/cargo.sh test --locked -p geoda-plot-core --lib -- regression:: ols::
npm run test:wasm
bash tools/cargo.sh build --release --locked -p geoda-plot-core --example study
OPENBLAS_NUM_THREADS=1 python3 -B tests/reference/regression_regimes_and_panels.py \
  --spreg-source ~/github/spreg --report /tmp/phase5.json
```

The [live oracle](../../tests/reference/regression_regimes_and_panels.py) compares
42 specifications with the local spreg checkout. It constructs Rook
weights independently from the 12 × 6 grid and the 6 × 6 panel layout.
The 108 panel rows are reordered to time-major format for spreg and
restored before comparison. Native and Wasm run 10,030 frozen numerical
comparisons plus structural checks. A 648-row replication checks unchanged
coefficients, additive log likelihood and inverse scaling of the covariance
matrix. The live run also compares nine spatial specifications on a shuffled
144-unit, four-period panel and all CountyPanel predictions and residuals,
for 66,340 values in total. A Queen graph with triangles exercises
the nonzero cross moment in full KKP weighting. A separate unit test
checks that ML error RE with zero unit variance matches pooled ML error.
The [phase 5 limits](../../tests/reference/regression-tolerances.json)
use 1e-7 absolute plus 1e-6 relative error. Earlier gates keep their own
thresholds. The M5 dialog tests run 18 additional study recipes per host.
