# Spatial regression extensions, phases 6–11 and 16–24

[Documentation](README.en.md) · [Model coverage and verification](regression-acceptance.md#coverage-matrix)

The Desktop and Web regression dialogs use the Rust study command. Python
is used for reference testing only. The following study runs on the
[72-unit grid](../../tests/reference/phase5-grid.geojson). The columns in
the wide example illustrate data layout using the grid's test variables.

```json
{
  "durbin":{"model":"sdm","y":"y","x":["a","b"],"weights":"rook",
            "options":{"slx_lags":1,"spat_impacts":"full"}},
  "tests":{"model":"ols","y":"y","x":["a","b"],"weights":"rook",
           "options":{"robust":"white","vif":true,"spat_diag":true}},
  "wide":{"model":"panel_fe","y":"y","x":["a","b"],"weights":"none",
          "options":{"wide":{"periods":[1,2],"y":["y","ne"],"x":[["a","end"],["b","z"]]}}},
  "shared":{"model":"lag","y":"y","x":["a","b"],"weights":"rook",
            "options":{"regimes":"g","constant_regi":"one","cols2regi":[true,false]}},
  "system":{"model":"sur","y":"y","x":["a","b"],"weights":"none",
            "options":{"equations":[{"y":"ne","x":["a","z"]}]}},
  "search":{"model":"stge_kb","y":"y","x":["a","b"],"weights":"rook",
            "options":{"p_value":0.05}},
  "regions":{"model":"skater_reg","y":"y","x":["a","b"],"weights":"rook",
             "options":{"n_clusters":3,"quorum":10}}
}
```

## Durbin models and impacts

Use `sdm` for ML Lag with WX, `sdem` for ML Error with WX, `gm_sdm` for
spatial two-stage least squares with WX and `gns` for GM Combo with WX.
The default WX order is one. The underlying ML, GM Lag and GMM error
commands also accept `slx_lags` from 1 to 8. Supply one Boolean per
predictor in `slx_vars` to lag a subset. At least one must be true.
The common factor test requires a first-order Durbin model with all
predictors lagged and no additional endogenous variables.

Models with Wy can report direct, indirect and total effects.
`spat_impacts` accepts `none`, `simple`, `full` or `power`. Following spreg,
the direct effect uses the direct multiplier times the unlagged slope.
The total multiplier applies to the sum of the unlagged and WX slopes.
Indirect effects are the difference. Impacts require |ρ| below one.
Above 512 units, full and power use [sparse methods](regression-sparse.md). Power matches spreg's
signed increment stopping rule (≤ 1e-8). A zero or negative increment
can stop the series early, including on bipartite graphs. Choose full
to compute the inverse directly.

## Inference

In OLS, expand **Show inference options**. OLS and SLX support White
and spatial HAC covariance. For HAC set `robust` to `hac` and supply
`kernel` with coordinate fields `x`, `y` and a positive `bandwidth` in
planar units. See the [kernel options](regression-gmm.md) for additional functions and custom HAC edges. Use `vif`
for variance inflation factors. With a graph, OLS `spat_diag` adds LM
tests for WX, robust WX, spatial Durbin, lag conditional on WX and
joint WX and spatial error. SLX reports the traditional LM tests.
HAC suppresses built-in spatial diagnostics. Use `lm_tests=true` alone
to request separate residual scores. See the [diagnostic switches and
DWH assumptions](regression-acceptance.md#phases-98107).

Probit supports marginal effect scaling at the means (`scalem` set to
`xmean`) or by the average density (`phimean`). With a graph, enable
`spat_diag` for Pinkse, Kelejian–Prucha and Pinkse–Slade diagnostics.
Add `predflag: true` for the confusion matrix, sensitivity, specificity
and balanced accuracy. See [optimizer compatibility](regression-acceptance.md#phases-108117)
for NSLX covariance limits, SKATER scoring, OGMM modes and saved projects.

## Balanced panels

The ten [panel commands](regression-regimes-and-panels.md) support time indicators
with `time_effects` and within-period WX with `slx_lags` and `slx_vars`.
Lag FE and RE support impacts. With a graph, `spat_diag` provides lag,
error and robust LM scores against the pooled regression. On RE, ML lag RE
and ML error RE, `hausman` compares the corresponding fixed-effects fit.
A negative statistic is flagged. The covariance difference can be
indefinite, so the usual chi-square interpretation is unreliable.

For long input, provide `unit` and `time` and retain the original row
order. For wide input, use a single row per unit and provide `wide`
instead. Order the periods chronologically. Each predictor has its own
array of fields across periods. The first columns must match the top-level
response and predictors. The graph is reused in every period. Top-level
vectors are period-major. The matrices `wide.fitted` and `wide.residuals`
have one row per unit. Choose a period for plotting or export all periods
together in Results CSV.

## Joint regimes

Use `regime_mode: "separate"` for [separate fits](regression-regimes-and-panels.md).
With only `regimes`, OLS and SLX keep independent fits. The spatial ML,
IV and GMM families use a joint design. See [saved project compatibility](regression-acceptance.md#model-settings-and-project-compatibility).
For joint OLS, ML Lag or ML Error, set `cols2regi` to one Boolean per
slope. True means group-specific. Set `constant_regi` to `one` for a shared
intercept or `many` for group-specific intercepts. In the example only
the slope for a varies. Joint ML fits use one spatial parameter and retain
cross-group neighbors. OLS with `regime_err_sep` set to true uses feasible
GLS with group-specific variances. Chow tests use the full covariance.

The `gmm_error` command selects the underlying [GMM](regression-gmm.md)
fit with `estimator` set to `kp98`, `hom` or `het` (default). Use
`add_wy` for the combo family and supply `yend` and `q` for IV terms.

### Joint IV and Durbin models

In **Regimes**, select the grouping field and **Joint fit with shared parameters**.
For `tsls` and `gm_lag`, set `regime_err_sep` to false to estimate one system
on the full sample. For `slx`, `sdm`, `sdem` and `gm_sdm`, specify
`constant_regi` or `cols2regi`. The Durbin commands use a joint fit
when grouped. Use these settings with the grid linked above.

```json
{
  "tsls":{"model":"tsls","y":"y","x":["a","b"],"weights":"none",
    "options":{"regimes":"g","constant_regi":"many","cols2regi":[true,false,false],
      "yend":["end"],"q":["q","z"],"sig2n_k":true}},
  "lag":{"model":"gm_lag","y":"y","x":["a","b"],"weights":"rook",
    "options":{"regimes":"g","regime_err_sep":false,"robust":"white"}},
  "durbin":{"model":"sdm","y":"y","x":["a","b"],"weights":"rook",
    "options":{"regimes":"g","constant_regi":"many","cols2regi":[true,false,true,false]}}
}
```

The mask covers X, selected WX by order and any additional endogenous
variables. A true value estimates a separate slope in each group.
The first example shares b and the endogenous coefficient. The last
shares b and W_b. Include neither instruments nor Wy in the mask.
Spatial lags and excluded instruments are formed before group interactions.
The IV projection uses the expanded instrument span. The lag coefficient
is common to all groups. Joint GM Lag defaults to White inference with
variance divisor n. Use `robust: "classic"` for the classical alternative.
Joint TSLS defaults to classical inference with divisor n−k. Explicit
settings in the dialog take precedence. See the Chow caveat below.

### Joint spatial error GMM

Select a group field under **Regimes** and enable **Joint fit with shared
parameters**. The full graph retains links crossing group boundaries.
The model estimates one spatial error parameter λ and, for Combo, one
lag coefficient ρ. Check any additional intercept or slope to share it
across groups. Leave at least one coefficient free to vary.

All nine [GMM models](regression-gmm.md) and the automatic `gmm_error`
command accept `regime_err_sep: false` with `regimes`. Setting only
`regimes` retains the original independent equations. Explicitly setting
`regime_err_sep: true` also selects independent equations. The following
examples use `tests/reference/phase5-grid.geojson`.

```json
{
  "error":{"model":"gm_error","y":"y","x":["a","b"],"weights":"rook",
           "options":{"regimes":"g","regime_err_sep":false}},
  "iv":{"model":"gm_endog_error_hom","y":"y","x":["a","b"],"weights":"rook",
        "options":{"regimes":"g","regime_err_sep":false,"constant_regi":"one",
                   "cols2regi":[true,false,false],"yend":["end"],"q":["q","z"],"A1":"het"}},
  "combo":{"model":"gmm_error","y":"y","x":["a","b"],"weights":"rook",
           "options":{"regimes":"g","regime_err_sep":false,"estimator":"het","add_wy":true}}
}
```

- `cols2regi` follows X, then WX in increasing lag order, then the
  endogenous variables in `yend`. Exclude the intercept, Wy and instruments.
  Omission makes every listed term group-specific. The default intercept
  setting is `many`. Supplying a sharing mask or intercept setting also
  selects a joint fit unless independent equations were explicitly requested.
- The estimator builds WX, Wy and lagged instruments on the full graph.
  For point estimates it filters the original columns before interacting
  them with regime indicators. The IV step projects onto the original
  expanded instrument space. Hom and Het covariance calculations filter
  the expanded design at the updated λ. For KP98 the reported variance
  uses the transformed equation residual. The exported `e_filtered`
  always filters the structural residual. These vectors can differ.
- Joint Hom follows the regime classes' default `A1` of `het` (zero
  diagonal). Alternatives are `hom` and `hom_sc`. Joint Hom and IV Het
  keep the initial regression filter during moment updates. Error-only
  Het updates that filter each iteration. The independent fits keep
  their original moment matrices and iteration rules.
- The default stability checks apply. GMM accepts an explicit
  `hard_bound: false` to return a fit at λ = ±0.99 with a warning.
  The stability check on ρ still applies. Expanded design and instrument
  matrices must each have fewer columns than rows, with at most 64
  columns and two million cells.
- Chow tests use the full covariance and compare like coefficients.
  In spreg revision `6bcc75a`, when a shared X precedes a group-specific
  endogenous variable, `buildR1var` can include a shared coefficient in
  its positional contrast. In this case Results JSON includes the original
  test pairs (statistic, probability) in `spreg_chow`. The displayed tests
  use the coefficient positions in `names`. The reference suite verifies
  both sets, using explicit restrictions with spreg's `wald_test` for
  the named comparisons.

## Equation systems

Choose `sur`, `three_sls`, `sur_lag_iv`, `sur_error_gm` or `sur_error_ml`.
Use a graph for the last three. The first equation uses the top-level
response and predictors. Append the others in `options.equations`.
Supply IV fields `yend` and `q` per equation, inside options for the first.
For iterated SUR use `iter` set to true. SUR error ML allows up to
600 outer iterations by default. Set `max_iter` to stop earlier. All 2–8 equations use the same
rows. Limits are 128 coefficients, two million design cells and graph-dependent
[sparse work limits](regression-sparse.md) for ML spatial error. For SUR error ML, enable `vm` to return `lambda_inference`,
`lambda_sigma_vm` (λ followed by the upper triangle of Σ) and the
equal-λ Wald test. Joint λ significance requires both `vm` and
`spat_diag`. The optional covariance computation streams inverse columns
within a work limit. SUR error GM reports point estimates for λ. Cross-equation Chow tests compare terms by position. Check term
ordering, especially when names differ across equations.

All five system commands accept `regimes`. Regressors, endogenous fields
and instruments vary by group. Spatial errors retain one λ per equation.
SUR lag IV uses one ρ per equation by default. Set `regime_lag_sep` to
true for group-specific lag coefficients. The graph retains cross-group links.

Use `nonspat_diag` for cross-equation tests in SUR and SUR error ML.
Use `spat_diag` for SUR lag and error LM tests, the SUR error ML
likelihood ratio test or the SUR lag IV joint ρ test. Supply weights for
spatial diagnostics. This example includes λ inference.

```json
{"system":{"model":"sur_error_ml","weights":"rook","y":"y","x":["a","b"],
  "options":{"regimes":"g","equations":[{"y":"ne","x":["a","z"]}],
    "vm":true,"spat_diag":true,"nonspat_diag":true}}}
```

## Model selection and regionalization

`stge_classic`, `stge_kb`, `stge_pre`, `gets_sdm` and `gets_gns` report
the chosen specification in `search.selected`. Inspect `search.steps`
for candidate parameters, p-values, residual sums of squares and diagnostics.
Defaults are `p_value` 0.01 and `w_lags` 2.
The reference search functions in 6bcc75a accept `robust` and `sig2n_k`
without passing them on to candidate estimators. Selection and primary
estimates preserve those defaults. When these settings are supplied, the
Rust result also reports a refit under `selected_inference` for OLS,
SLX and lag IV selections. Spatial error GMM retains its own covariance. An invalid candidate can stop
a search. Inference on the final fit does not adjust for model selection.

`skater_reg` partitions a connected graph using OLS residual sums of
squares. Distances on `attributes` (default predictors) use
`dissimilarity` set to `euclidean`, `manhattan` or `chebyshev` without automatic scaling. Choose 2–32 regions and a quorum
above the local coefficient count including the intercept. The product
of quorum and region count must be below the sample size. Disconnected graphs are rejected by default.
Set `islands` to `ignore` to count connected components toward the target
or `increase` to add their count to it. Every initial component must meet
the quorum. Single-observation isolates are unsupported. Infeasible cuts
and excessive work return errors. Inspect the cuts
and Chow tests and export the region labels with Results CSV.

### Endogenous regimes

The three endogenous regime estimators use a connected symmetric graph.
For example, these study commands run on `tests/reference/phase5-grid.geojson`.

```json
{
  "ols":{"model":"ols_endog_regimes","y":"y","x":["a","b"],"weights":"rook","options":{"quorum":5}},
  "iv":{"model":"tsls_endog_regimes","y":"y","x":["a","b"],"weights":"rook","options":{"quorum":10,"n_clusters":3,"yend":["end"],"q":["z"]}},
  "lag":{"model":"gm_lag_endog_regimes","y":"y","x":["a","b"],"weights":"rook","options":{"quorum":13}}
}
```

The search standardizes X before building a minimum spanning tree. TSLS
also includes the endogenous fields in that distance. Each candidate cut
is scored by structural residual sum of squares. OLS and TSLS fit the
selected regions independently. TSLS uses the residual degrees of freedom
for its variance estimate.

The spatial lag variant follows the reference checkout's two distinct IV
designs. The cut search uses local lag coefficients with binary Wy and
binary lags of X after the first predictor as instruments, requiring at
least two predictors. The final fit uses every WX, group-specific
intercepts and slopes, one common coefficient on Wy, and White covariance.
Binary adjacency applies throughout this estimator, including reduced-form
predictions and the AK test. The input weights remain unchanged.
The final model's residual sum of squares can differ from the cut score.

Set `n_clusters` for a fixed count or omit it for automatic selection.
The default quorum in the API is the larger of 30 and ten times the
number of X columns including the intercept. The dialog starts with 10
rows per region and accepts a blank quorum for the API default. The
quorum must exceed the local design width including instruments.
Automatic selection searches up to floor(0.7 × rows / quorum) regions
and applies the spreg moving-window rule to the cut scores. It requires
at least two feasible cuts. Inspect `regionalization.selected`, `score`,
`labels` and `cuts`. The last cut in a trace may be beyond the selected
partition. The exported cut endpoints are zero-based unordered row pairs.

The same region count and search limits as SKATER apply. A missing
full-rank split, a rising score, or a divergent spatial prediction stops
the fit. Inference and Chow tests condition on the selected partition.

## Post-estimation functions

Rust exports `regression::wald_test`, `ols_diagnostics`, `ak_test` and
`spatial_multipliers`. The study options below test Rβ = q and compute
multipliers at a supplied ρ. Order the columns of R by `vm_names` when
present, otherwise by the coefficients with estimated covariance.
Linearly dependent restrictions are rejected. Read the Wald statistic
from `diagnostics` and the direct, indirect and total multipliers from
`multipliers`. The options are available through the study API.

```json
{"tests":{"model":"ols","weights":"rook","y":"y","x":["a","b"],
  "options":{"wald":{"r":[[1,0,0],[0,1,-1]],"q":[1,0]},
    "multipliers":{"method":"full","rho":0.4}}}}
```

## Verification

Run from the repository root with the spreg reference environment active.

```sh
export OPENBLAS_NUM_THREADS=1
bash tools/cargo.sh build --release --locked -p geoda-plot-core --example study
python3 -B tests/reference/regression_extended.py --spreg-source ~/github/spreg --report /tmp/extended.json
npm run test:wasm
npm run build:web
node tools/regression-hosts.mts
```

The [reference script](../../tests/reference/regression_extended.py)
checks 143 specifications and 39,968 values against the local spreg source.
Native and Wasm tests also check the frozen values. The separate
[host comparison](../../tools/regression-hosts.mts) compares all fields
from the [standard study suite](regression-acceptance.md#simulation-and-parameter-checks), including the panel stress cases.
Its numeric limit is 1e-9 times the larger of one and the native magnitude.

The [reference limits](../../tests/reference/regression-tolerances.json)
use 1e-7 absolute plus 1e-6 relative error for these extensions. For the
default spreg SUR error ML optimizer only, output fields other than
concentrated likelihood use 1e-6 absolute plus 1e-6 relative. The
likelihood and a second reference solution using SciPy to solve the
likelihood score with spreg's SUR routines retain the stricter limit.
Earlier models keep their existing tolerances.
