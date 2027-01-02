# Regression acceptance and project results

[Documentation](README.en.md) · [Chicago walkthrough](models.en.md) · [Project formats](projects.en.md)

The production engines are the shared Rust study command in Desktop and
WebAssembly in Web. Python builds reference inputs and evaluates spreg
in the development tests. No Python interpreter is needed to fit a model,
restore a saved regression or export its results.

## Choose and compare models

Open **Oaxaca Development** and choose **Regression → Regression**.

1. Type `ppov_20` in the variable filter and press Enter to assign it as Y.
   Add `ALTID` and `peduc_20` as X in that order. The **Y** button beside any
   variable replaces the outcome. Click a predictor again to remove it.
2. Select **Queen** spatial weights and run **OLS**. Review the lag and error
   tests in the diagnostic table beside the settings.
   Without weights you can still fit OLS.
3. Switch to **SLX**. Leave the order at 1 and uncheck `ALTID` under **Spatially lagged covariates**.
   Check the preview for `ppov_20 ~ 1 + ALTID + peduc_20 + W(peduc_20)`.
   Both predictors enter directly. The coefficient of the single lagged term
   should be about 0.357704. Keep at least one lag or choose **OLS**.
4. Compare **Spatial Lag** (neighboring outcomes) and **Spatial Error**
   (correlated errors). Y, X and weights stay in place. Each run adds to the
   report history. Use the diagnostics together with the research question
   to decide which specification is appropriate.

For the statistical background, see PySAL’s [specification tests](https://pysal.org/spreg/notebooks/9_specification_tests.html)
and [SLX tutorial](https://pysal.org/spreg/notebooks/12_estimating_slx.html).

Use **All models** to browse by family or search by name or identifier, such
as `gm_lag`. **Regimes** adds a grouping variable to compatible models.
**Show inference options** exposes robust standard errors and diagnostic settings
for OLS. HAC requires two coordinate fields and a positive bandwidth.
All 48 models open in **Model settings**. Changing the model keeps Y, X
and the chosen weights. Model-specific controls appear below the variables.
Use **Hide Parameters** to give results more space and **Parameters** to edit the fit.

### Configure a panel regression

Drag the divider between **Model settings** and **Input preview**. The editor
remembers the size. Double-click the divider to reset it. With keyboard focus
on the divider, use the arrow keys to resize or Enter to reset.

For **Panel · Random effects** on Oaxaca, use **Wide** because each row is a
municipality. Choose `ppov_10` as Y and `peduc_10` as X for period 1. Match
`ppov_20` and `peduc_20` in period 2. Use the period selector above the chart
to check both pairs. Run fits all 570 municipalities across both periods.

For **Long** data, select the unit identifier and time field. Each combination
of unit and period must appear once. Expand **Diagnostics** to choose tests.

### Save results

**Save to Table** offers predicted values and residuals, or region membership
for SKATER. For spatial lag and combo fits the predicted value is the
structural prediction (`predy`). The optional prediction error uses the
reduced form (`e_pred`). **Regression Report** opens the last ten reports.
**Save report history** exports them together. **Save to File** exports the
current result. Saved classic and spreg fits reopen in the same panel.

## Saving and reopening a regression

Run the model and leave the regression window open when saving the project.
The project records the most recent successful settings. It stores field
references by index in the window's dependency list. Renaming a field
therefore updates nested equations, IV inputs and wide panels. The project
loader rejects unknown commands, malformed options and embedded results.

On reopening, a small model with all fields available is refitted against
the current data. When the active weights are requested, verify them and
press Run. Review is also required above 1,000 rows or 32 referenced
fields, or when the displayed settings differ from the saved specification.
For long-running models, save an independent results file as well.

- **Save to File** includes the model settings and formatted report.
- **Results CSV** exports row keys, predictions, errors and applicable
  model-specific columns. Wide panels include one pair per period. Systems
  include the subsequent equations. Spreadsheet-sensitive text is escaped.
- **Results JSON** preserves full numerical precision, row keys, specification,
  warnings and the complete returned model object, including matrices,
  diagnostics and iteration metadata where available. It is an export
  format. The project loader accepts typed inputs only.

## Acceptance procedure

From the repository root activate a Python environment containing the
reference dependencies described in the [baseline](regression-baseline.md).
Set GEODA_SOURCE and GEODA_BUILD to the classic source and its configured
build directory. Use a clean local spreg checkout. The following run
builds the native CLI, production WebAssembly and frozen test modules.
It also runs the project serialization checks and both live classic
comparisons with their original tolerances.

```sh
export GEODA_SOURCE="$HOME/github/geoda"
export GEODA_BUILD="$GEODA_SOURCE/build"
OPENBLAS_NUM_THREADS=1 python3 -B tests/reference/regression_acceptance.py \
  --spreg-source "$HOME/github/spreg" --out /tmp/geoda-regression
node tests/integration/regression-restore.cjs
```

The Chrome test opens 106 saved model settings in the real dialog and
compares fresh Wasm fits and SKATER partitions with the native CLI. It also checks multi-method
impact tables and runs a simulation from the dialog. Set CHROME to the executable
path when needed. The [scale tests](regression-sparse.md) and full M5
Chrome and Electron workflows run separately. The CI native jobs exercise
the Rust library and sparse example on Windows, Linux and macOS.
A local cross-build alone gives no evidence of a native runtime pass.

The [acceptance script](../../tests/reference/regression_acceptance.py)
requires 1,311 cases and 434,540 numerical comparisons. This includes 69 joint GMM
configurations on the grid and nine direct [Guerry comparisons](../../tests/reference/regression_joint.py)
with five named regions and 420 directed Queen links. It separately repeats nine classic cases
using the exact sparse solver. The production host comparison checks all
fields from 1,134 recipes. See [extensions](regression-extended.md) for
the special SUR error ML tolerance. The 529-unit triangular SUR case
checks a slowly converging fit that needs more than 200 updates.

## Simulation and parameter checks

[Simulation](regression-simulation.md) contributes 39 cases and 14,274
comparisons. Direct generators use the phase 2 limits, 1e-9 absolute plus
1e-8 relative. Monte Carlo refits use the phase 5 limits, 1e-7 absolute
plus 1e-6 relative. [Additional control cases](../../tests/reference/regression_controls.py)
contribute 35 cases and 2,100 comparisons at the phase 5 limits. These
cover combinations including multi-step GMM with lagged covariates and
instruments, pooled and separate coefficients, SUR and search settings.

The [parameter audit](../../tests/reference/regression_parameters.py) compares
the names, order, calling convention and defaults in the clean reference
checkout to the [signature inventory](../../tests/reference/spreg-signatures.json).
It includes 75 exported classes, 150 exported functions and Skater_reg.fit
at 6bcc75a. The 1,651 parameter positions include repeated names. This
inventory is larger than the 69 model and search coverage entries.

The acceptance directory contains parameters.json. Each entry has a
disposition. Interpret the results conservatively.

| Status | Meaning |
| --- | --- |
| exercised | A study recipe supplies the matching option. The recipe checks a specific configuration. |
| adapter | The study uses column names, a model choice, a nested option or a derived quantity. |
| limited | Only selected settings or behaviors are available. A recipe may exercise a subset. |
| fixed | The Python switch cannot be set independently. This includes unsupported callbacks. |
| integrated | The functionality is part of diagnostics or a post-estimation test. |
| report | Naming, formatting or result selection belongs to the host. |
| legacy | See the retired panel comparisons below. |
| utility | Signature recorded outside the standalone model interface. |

A recipe link alone cannot establish all values or interactions of an
option. NSLX accepts selected BFGS controls, SKATER accepts precomputed
pairwise values and the simulation seed refers to the Rust stream.
Use the following commands to inspect the current checkout and, when
updating spreg, generate a candidate inventory in a fresh file for review.

```sh
python3 -B tests/reference/regression_parameters.py --report /tmp/parameters.json
python3 -B tests/reference/regression_parameters.py --snapshot /tmp/candidate-signatures.json
```

The CI host comparison uses `node tools/regression-hosts.mts --frozen-only`
for 1,114 self-contained recipes. The standard host run adds nine generated
stress tests. The full acceptance run adds another 11 large-grid recipes.

## Advanced option checks

[Phases 16–24](../../tests/reference/regression_parity.py) contribute
61 cases and 6,854 checks to these totals. Run the same script with
`--report /tmp/regression-parity.json` for just this group. The frozen
[inputs and values](../../tests/reference/spreg-parity.json) are exercised
by both Rust tests and the standalone Wasm test module. Numeric limits
are 1e-7 absolute plus 1e-6 relative. Earlier suites retain their own gates.
The production host check compares all numeric output at 1e-9 times the
larger of one and the absolute native result.

The reference checkout is spreg 6bcc75a. Interpret these comparisons
with the following constraints.

- The Python SURlagIV summary formatter can index a missing label
  for a common lag coefficient. System comparisons bypass report formatting.
- For grouped SUR error ML, the reference sparse design can give an
  infinite null likelihood. The test evaluates the same expanded design
  in dense form. It uses spreg SUR primitives and a high-precision score
  solution for coefficient and covariance checks, and checks the original
  concentrated likelihood independently. Lambda inference uses
  `spreg.sur_error.surerrvm`. The diagnostic matrix contains λ followed
  by the upper triangle of the equation covariance.
- The joint SDM tests compare coefficients, covariance and Chow statistics.
  They disable the reference common-factor diagnostic because mixed
  coefficients can cause incompatible coefficient dimensions.
- The four retired panel classes Panel_FE_Lag, Panel_FE_Error,
  Panel_RE_Lag and GM_KKP are directly checked. On the 6 × 6 panel,
  retired Panel_RE_Error and current ML_ErrorRE disagree. In particular,
  the retired code uses a symmetrized graph in part of its eigenvector
  transformation. The command `panel_error_re` continues to use ML_ErrorRE.
  The report records both vectors and matrices under `legacy_error_re`.
  The parity suite checks the modern fit. The expansion suite checks
  archived replay separately, as described below.

## Coverage matrix

This inventory covers concrete public classes exported by the reference
checkout and five specification search functions. It lists helper types
and gaps explicitly. Base classes, data generation and utility functions
are outside the estimator inventory. A tested command covers the listed
specifications. Legacy names and wrapper classes without a direct numerical
comparison are identified separately. The machine-readable inventory in
`acceptance.json` is generated from the live checkout and checked against
the mappings in the acceptance script.

| spreg | GeoDa Next command | Coverage | Reference suite |
| --- | --- | --- | --- |
| AKtest | tsls / gm_lag | Integrated diagnostics | legacy / gmm / phase5 / extended + regional + split |
| Chow | regimes | Integrated diagnostics | legacy / gmm / phase5 / extended + regional + split |
| GMM_Error | gmm_error | Tested specifications | extended + regional |
| GMM_Error_Regimes | gmm_error + regimes | Separate and joint | extended + joint + split |
| GM_Combo | gm_combo / gns | Tested specifications | gmm + regional |
| GM_Combo_Het | gm_combo_het | Tested specifications | gmm + reporting |
| GM_Combo_Het_Regimes | gm_combo_het + regimes | Separate and joint | phase5 + extended + split |
| GM_Combo_Hom | gm_combo_hom | Tested specifications | gmm + regional + reporting |
| GM_Combo_Hom_Regimes | gm_combo_hom + regimes | Separate and joint | phase5 + extended + split |
| GM_Combo_Regimes | gm_combo + regimes | Separate and joint | phase5 + extended + split |
| GM_Endog_Error | gm_endog_error | Tested specifications | gmm |
| GM_Endog_Error_Het | gm_endog_error_het | Tested specifications | gmm + reporting |
| GM_Endog_Error_Het_Regimes | gm_endog_error_het + regimes | Separate and joint | phase5 + extended |
| GM_Endog_Error_Hom | gm_endog_error_hom | Tested specifications | gmm + reporting |
| GM_Endog_Error_Hom_Regimes | gm_endog_error_hom + regimes | Separate and joint | phase5 + extended |
| GM_Endog_Error_Regimes | gm_endog_error + regimes | Separate and joint | phase5 + extended |
| GM_Error | gm_error | Tested specifications | gmm |
| GM_ErrorPooled | panel_gm_error_pool | Balanced panels | phase5 + extended + reporting |
| GM_ErrorRE | panel_gm_error_re | Balanced panels | phase5 + extended |
| GM_Error_Het | gm_error_het | Tested specifications | gmm + reporting |
| GM_Error_Het_Regimes | gm_error_het + regimes | Separate and joint | phase5 + extended + boundaries |
| GM_Error_Hom | gm_error_hom | Tested specifications | gmm + reporting |
| GM_Error_Hom_Regimes | gm_error_hom + regimes | Separate and joint | phase5 + extended |
| GM_Error_Regimes | gm_error + regimes | Separate and joint | phase5 + extended |
| GM_KKP | panel_gm_error_re | Common and grouped coefficients | compatibility + parity |
| GM_Lag | gm_lag / gm_sdm | Tested specifications | phase2 + reporting + optimization + boundaries |
| GM_Lag_Endog_Regimes | gm_lag_endog_regimes | Fixed or automatic count and final fit options | extended + regional + split |
| GM_Lag_Regimes | gm_lag + regimes | Separate and joint | phase5 + parity + split + boundaries |
| LMtests | ols | Integrated diagnostics | legacy / gmm / phase5 / extended |
| ML_Error | error / sdem | Tested specifications | legacy + boundaries |
| ML_ErrorFE | panel_error_fe | Balanced panels | phase5 + extended |
| ML_ErrorPooled | panel_error_pool | Balanced panels | phase5 + extended + reporting |
| ML_ErrorRE | panel_error_re | Balanced panels | phase5 + extended |
| ML_Error_Regimes | error + regimes | Separate and joint | phase5 + extended + boundaries |
| ML_Lag | lag / sdm | Tested specifications | legacy + boundaries |
| ML_LagFE | panel_lag_fe | Balanced panels | phase5 + extended |
| ML_LagRE | panel_lag_re | Balanced panels | phase5 + extended |
| ML_Lag_Regimes | lag + regimes | Separate and joint | phase5 + extended + boundaries |
| MoranRes | ols | Integrated diagnostics | legacy / gmm / phase5 / extended |
| NSLX | nslx | Binary or nonlinear | phase5 + parity + regional + optimization + boundaries |
| OLS | ols / slx | Tested specifications | legacy + reporting + boundaries |
| OLS_Endog_Regimes | ols_endog_regimes | Fixed or automatic count and final fit options | extended + regional |
| OLS_Regimes | ols + regimes | Separate and joint | phase5 + extended + boundaries |
| PanelFE | panel_fe | Balanced panels | phase5 + extended + reporting |
| PanelRE | panel_re | Balanced panels | phase5 + extended |
| Panel_FE_Error | panel_error_fe | Legacy comparison | parity |
| Panel_FE_Lag | panel_lag_fe | Legacy comparison | parity |
| Panel_RE_Error | panel_error_re_legacy | Bounded spectral fit and archived replay | compatibility + expansion + regional + boundaries |
| Panel_RE_Lag | panel_lag_re | Legacy comparison | parity |
| PooledOLS | panel_pool | Balanced panels | phase5 + extended + reporting |
| Probit | probit | Binary or nonlinear | phase5 + parity + regional + optimization + boundaries |
| Regimes_Frame | — | Helper, no standalone API | Not applicable |
| RegressionPropsVM | — | Helper, no standalone API | Not applicable |
| RegressionPropsY | — | Helper, no standalone API | Not applicable |
| SUR | sur | Tested specifications | extended + parity |
| SURerrorGM | sur_error_gm | Lambda estimates only for spatial parameters | extended + parity + split |
| SURerrorML | sur_error_ml | Regimes and lambda inference | extended + parity + split |
| SURlagIV | sur_lag_iv | Tested specifications | extended + parity |
| Skater_reg | skater_reg | OLS, TSLS, GM Lag and attribute cut scores | extended + parity + regional + optimization |
| TSLS | tsls | Tested specifications | phase2 + reporting + optimization + boundaries |
| TSLS_Endog_Regimes | tsls_endog_regimes | Fixed or automatic count and final fit options | extended + regional |
| TSLS_Regimes | tsls + regimes | Separate and joint | phase5 + parity + regional + split + boundaries |
| ThreeSLS | three_sls | Tested specifications | extended + parity |
| Wald | wald_test | Linear restrictions | parity |
| gets_gns | gets_gns | Search function | extended + parity |
| gets_sdm | gets_sdm | Search function | extended + parity |
| stge_classic | stge_classic | Search function | extended + parity |
| stge_kb | stge_kb | Search function | extended + parity |
| stge_pre | stge_pre | Search function | extended + parity |

## Phases 128–137

The [boundary suite](../../tests/reference/regression_boundaries.py) adds
70 live cases and 1,772 numerical comparisons. The [frozen cases](../../tests/reference/spreg-boundaries.json)
include 13 regime calls, 33 other constructor calls, three diagnostic
requests, one panel refit, 16 sensitivity checks and four iteration limits.

- **128–130**. Joint NSLX uses the stable forward quotient described below
  even with explicit `options.eps`. Version 10 preserves direct differencing
  for earlier recipes with explicit steps. Use `gradient: "forward"` for
  direct SSE differences on a new fit. With `conv_flag: true`, the joint
  solver records its termination reason and gradient infinity norm.
  `decay_se` uses the diagonal of (SSE/n)(JᵀJ)⁻¹ for the decay parameters,
  where J includes X and the nonlinear prediction derivatives.
  `decay_signal` divides each estimate by that local uncertainty. Singular
  designs can leave the measure unavailable. These diagnostics leave the
  selected model covariance unchanged. The default rejects nonconvergence.
  `return_last: true` requests joint BFGS and allows a provisional estimate
  with a warning and status 1 for the iteration limit or 2 for precision
  loss. Do not use provisional estimates for inference.
- **131–133**. Regime models accept `cols2regi: "all"` and `cores: false`.
  ML Error regimes accept `regime_lag_sep: false`. Zero WX order checks
  mask width and ignores the selected columns. Positive order on OLS
  selects SLX. Robust covariance and NSLX distance names ignore case.
- **134–135**. Single-regime OLS, TSLS, GM Lag, ML Lag and Error, their
  supported WX variants, Probit and NSLX accept `name_ds`, `name_y`,
  `name_x`, `vm` and `latex`. Use `name_coords` for NSLX and `name_w`
  for weights. Report labels leave the input field references intact.
  The host exports a LaTeX coefficient table and optional covariance.
  The `diagnostics` command accepts OLS and SLX test IDs `r2`, `ar2`,
  `akaike`, `schwarz`, `log_likelihood`, `condition_index`, `se_betas`
  and `t_stat`. Each selected row returns its result under `values`.
- **136–137**. An archived Panel_RE_Error fit now carries a checksum of
  its ordered numeric inputs and binary graph. Changed inputs require a
  refit. Older archives without the checksum report `source_checked: false`.
  A graph-only spectrum remains reusable for new predictors. The native
  CI jobs and Linux Wasm job compare native and Wasm results on Windows,
  macOS and Linux. Cross-compilation alone verifies build compatibility.

The [public sweep](../../tests/reference/regression_nslx_defaults.py)
checks 16 additional exponential fits with explicit absolute steps. With
spreg 6bcc75a on macOS ARM64, 13 matched on coefficients and standard
errors. Two double-decay fits at 1e-9 differed on standard errors.
At 10 neighbors, two decays and 1e-6 both optimizers reported precision
loss. The sweep guards the successful cases and the affected fields.
The separate 32 default fits are described below. Neither sweep contributes
to the totals above. The upstream GM_Lag call with WX order two and mask
`[false, true]` raised a boolean indexing error on this grid.

## Phases 118–127

The [option and output suite](../../tests/reference/regression_contracts.py)
adds 73 cases and 8,709 numerical comparisons. It includes seven public
NSLX calls, ten explicit WX defaults, twelve public OGMM fits, five
Probit fits and diagnostic calls, six SKATER traces, one portable panel
refit and 32 SciPy optimizer comparisons. The [frozen cases](../../tests/reference/spreg-contracts.json)
run in Rust and WebAssembly without Python. The separate public NSLX
sweep below still has discrepancies.

- **118–119**. Joint NSLX uses `gradient: "stable_forward"` by default.
  For the realized parameter step h, residual u and prediction slope D
  over that step, the SSE difference quotient is −2 uᵀD + h DᵀD.
  The kernel uses expm1 to evaluate D. In version 9, explicit `options.eps`
  selected direct SSE differencing (`"forward"`) unless stable differencing is
  requested. The analytic Jacobian remains available as `"analytic"`.
  With `var_flag: 0`, requesting the trace also returns the unscaled
  `solver.inverse_hessian`. These checks use SciPy with an independently
  supplied difference quotient and the spreg objective.
- **120**. NSLX accepts one exponential neighbor and case-insensitive
  transformation names. A full list of parameter triples follows X
  before masking. A compact list follows the selected variables.
  The power boundary still needs at least two neighbors. As in SciPy
  with jac=None, `finite_diff_rel_step` has no effect on absolute steps.
  `verbose` records the initial and accepted SSE values without changing
  the solver. Use `options.return_all` to record coefficient vectors.
- **121–122**. Base models accept explicit zero WX order and the string
  `"All"` for the full variable mask. Explicit Durbin and SLX models
  require positive order. Probit accepts `bstart: false` and a Newton
  iteration limit from 1 to 10,000. `name_x` labels the original predictors
  and `name_y` labels the response. The output expands WX labels without
  changing field references. `vm` includes covariance in the report and
  `latex` enables an escaped LaTeX table export.
- **123**. For new non-regime TSLS and GM Lag requests, `robust: "ogmm"`
  follows public spreg 6bcc75a. Request `ogmm_mode: "optimal"` for the
  two-step estimator. Regime estimation retains its own weighting rules.
- **124**. SKATER attribute scoring reduces the two children of the
  candidate cut and carries the scores of unchanged trees forward.
  It rejects an increase in the reported score. Tests also exercise
  18 rejected cuts across three metrics, three reductions and two region
  counts. These errors do not count as numeric matches.
- **125**. With `model: "diagnostics"` and `estimator: "probit"`, the
  tests list can select `pred_table`, `probit_fit`, `probit_lrtest`,
  `probit_ape`, `mcfad_rho`, `sp_tests` and `moran_KP`. The last two
  need weights. Named helper rows return their results under `values`.
- **126**. Portable Panel_RE_Error exports a reusable graph spectrum.
  Keeping `legacy_portable: true` with `legacy_spectrum` validates the
  saved eigenpairs and reoptimizes the likelihood on the current data.
  `legacy_state` remains a distinct replay of a historical fitted state.
  The portable reference uses a canonical basis and a precise SciPy
  search. A historical signed basis can yield different results.
- **127**. Version 9 restores older project defaults for optimal OGMM,
  NSLX gradients and legacy attribute scoring. Keep these options for
  reproduction or reset the model to use current defaults.

## Phases 108–117

The [optimization suite](../../tests/reference/regression_optimization.py) adds
90 cases and 17,023 numerical comparisons. The [frozen reference](../../tests/reference/spreg-optimization.json)
includes 30 Probit, 18 IV, nine SKATER and 33 NSLX cases. All run through the
production study API. The separate [public NSLX check](../../tests/reference/regression_nslx_defaults.py)
uses unmodified spreg with its default gradient. See the limitations below.

- **108**. Multiple NSLX decay coefficients use a joint BFGS solve starting
  at the linear fit and unit decay. A single decay with analytic covariance
  keeps profiled fitting unless an optimizer settings object is supplied.
- **109**. With `var_flag: 0`, the covariance uses the inverse Hessian of
  SSE at the stopping iteration, scaled by SSE/n. A step satisfying the
  gradient tolerance terminates before the next BFGS rank-two update.
  The output warns that inference depends on the optimization path.
- **110**. At the power kernel cutoff the derivative is the limit of
  t^a log(t) as t approaches zero from above for a positive exponent.
  The reference removes explicit zero entries before evaluating the
  reporting derivative. Exponential fits keep separate derivatives for
  the objective and the covariance calculation in spreg.
- **111**. In NSLX `options`, `eps` accepts a positive scalar or one step
  per parameter in intercept, X, decay order. `hess_inv0` must be symmetric
  and positive definite. `return_all` adds `solver.allvecs` with the initial
  estimate and each accepted iterate. `disp` and top-level `conv_flag`
  request structured convergence details. Failed fits return errors.
- **112–113**. For non-regime TSLS and GM Lag with `robust: "ogmm"`,
  `ogmm_mode: "spreg"` matches the public constructors at 6bcc75a.
  They use two-stage coefficients and White covariance. Version 8
  used two-step instrument weighting when the mode was omitted.
  See phase 123 for the current default. The
  comparison uses `_optimal_weight` for that branch and recomputes reduced
  predictions with `sp_att`. Outside the spatial stability interval,
  structural predictions remain available and both reduced vectors are zero.
  In public mode TSLS includes the classical DWH F test by default.
  Use `nonspat_diag: false` to omit it.
- **114**. Probit BFGS and Newton-CG use a strong Wolfe line search.
  BFGS tests the infinity norm of the gradient. Newton-CG uses the
  residual of its inner solve and the mean absolute coefficient change.
- **115**. SKATER can use `criterion: "attributes"` with mean, median or
  midrange centers and sum, mean, median or maximum (`max`) reduction.
  Positive or zero `attribute_weights` multiply individual distance terms.
  At least one weight must be positive. The tree and center scores share
  the metric. For Euclidean distances weights multiply squared differences
  before taking the square root. Squared Euclidean, Manhattan and Chebyshev
  distances are also available. Projects store fields and numbers only.
  Precomputed distances or affinities cannot be combined with attribute weights.
- **116**. Probit `predflag: true` adds a confusion matrix and classification
  rates in percent. The dialog includes the marginal effects of WX terms.
  Coefficient and covariance modes are labeled separately for OGMM.
- **117**. Saved project version 8 preserves the former optimizer on
  affected version 1–7 NSLX and Probit recipes. Reset the model to use
  the current solver. Reference tests check both iteration rules.

### NSLX comparison limits

In 32 controlled tests the Python reference minimizes spreg's SSE with
an independently calculated analytic Jacobian in SciPy. It checks the full
iteration sequence, covariance, standard errors and coefficients. A further
public constructor case uses vector difference steps.

A separate sweep exercises the original public defaults on the 72-row grid.
It covers four neighbor counts, two transformations, one or two lagged
covariates and both covariance methods. At spreg 6bcc75a on macOS ARM64,
14 of 32 cases passed, 10 had finite differences exceeding tolerance and
eight power fits returned nonfinite covariance entries. The two-variable
power fit with eight neighbors also exceeded the coefficient tolerance for
both covariance methods. The default sweep is recorded in `nslx-defaults.json`
and checked separately from the 1,311 cases. The passing combinations are
guarded individually. The following command requires all 32 to pass and
currently exits unsuccessfully after writing the differences.

```sh
python3 -B tests/reference/regression_nslx_defaults.py --spreg-source ~/github/spreg \
  --report /tmp/nslx-defaults.json --strict
```

## Phases 98–107

The [reporting suite](../../tests/reference/regression_reporting.py) adds 168
live cases with 10,600 numeric checks and 84 exact stopping messages. The [frozen
cases](../../tests/reference/spreg-reporting.json) also run in Rust and
Wasm. The original phase 5 limits apply to panel, diagnostic and Guerry
comparisons. The synthetic grid GMM checks use the GMM limits. Rust
tests check the presence and absence of diagnostics, strict errors and
warnings independently of the numeric comparisons.

- **98**. Pooled ML error uses sparse LU for explicit FULL or ORD requests
  as in spreg's BaseML_ErrorPooled. The report identifies the effective
  solver and warns about this substitution. Refitting an older ORD recipe
  can change the variance of λ. Cross-sectional ML methods are unchanged.
- **99–101**. Iterated Hom, Het and pooled error GMM return the last
  update with a warning and `solver.converged=false` at the iteration
  limit. Use `return_last=false` to require convergence. One fixed
  update has no convergence flag. For single-equation and pooled GMM,
  `solver.iter_stop` echoes spreg. When tolerance is met on the final
  allowed update, spreg reports the limit and `converged` is true.
  Single-equation Hom and Het Combo
  permit the optimizer endpoint by default. For Hom, `hard_bound=true`
  rejects even intermediate λ at ±0.99. Guerry Hom Combo reaches the
  endpoint at update 5 and returns to the interior. Its 50th estimate
  is still unconverged. Keep strict bounds and convergence separate.
- **102–104**. SLX with `spat_diag=true` reports traditional LM tests.
  Only OLS adds the WX scores. With HAC the requested spatial report
  is disabled with a warning, including AK and the common factor test.
  Impacts remain available. White and HAC TSLS can include the classical
  DWH F test. It assumes homoskedastic errors. Set `nonspat_diag=false`
  or `dwh=false` to omit it. When both flags are present they must agree.
- **105–106**. Explicit `spat_diag=false` suppresses OLS and SLX
  spatial diagnostics. Omitting the flag preserves GeoDa's traditional
  report with graph weights for conventional and White fits. Use
  `lm_tests=true` alone for independent residual LM tests, including
  on a HAC fit. In pooled OLS and random effects panels, turning off
  spatial diagnostics overrides BSK_list. Pooled spatial error models
  use the nonspatial switch for their conditional RE test. PanelFE can
  accept valid period graphs even without WX.
- **107**. Version 7 records diagnostic selections and pooled iteration
  policy. Opening older projects preserves explicit BSK selections, the
  historical independent HAC LM scores and the old robust TSLS DWH
  default. Projects store inputs. The updated solver and iteration
  policy apply on refit. Export results to retain an earlier estimate.

## Phases 88–97

The [regional inference suite](../../tests/reference/regression_inference.py)
adds 98 cases and 32,192 comparisons. It uses the same study command as
the application. The [frozen inputs and outputs](../../tests/reference/spreg-inference.json)
also run in the Rust tests. Rebuild the release study example and run
`python3 tests/reference/regression_inference.py --spreg-source ~/github/spreg`
to repeat the live comparison.

- **88–91**. For TSLS, GM Lag and GM-SDM, `robust: "hac"` uses one
  covariance matrix across all regimes. The estimator warns when it
  disables separate errors or requested AK diagnostics. GM Lag retains
  a separate ρ per group when `regime_lag_sep` is true. The instrument
  graph follows phase 83. Kernel coordinates and explicit `kernel.gwk`
  edges always refer to the full sample. Tests compare both forms, all
  covariance blocks and Chow statistics, including direct Wald contrasts.
  When a group's ρ is outside the stability bounds, only that group
  receives zero reduced-form placeholders. Check each group's
  `reduced_available` flag. A missing flag indicates no reported failure.
  The overall reduced R² is unavailable when any group fails.
- **92–93**. Independent Combo models warn and reset a valid partial
  slope mask to all varying slopes. Shared intercepts and malformed
  masks remain invalid. Het IV accepts `inv_method` set to `power_exp`
  or `true_inv`. Only the optional step 1c needs this inverse.
- **94**. For Hom and Het regime models with more than one requested
  iteration, reaching the update limit before convergence returns the
  last estimate and a warning. Inspect `solver.converged` and each
  group's solver. In advanced JSON set `return_last` to false to reject
  unconverged results. A single update remains a fixed-step estimate.
  Boundary controls are independent of the iteration limit.
- **95**. Het Combo with higher-order instruments constructed inside
  a regime evaluates the quadratic moments using Horner's rule and a
  forward difference step of √(machine epsilon). Other fits retain their
  previous step. Project version 6 stores inputs. Refitting affected
  settings can change cross-regime HAC inference or the last digits of
  the local Het estimates. Use `names` and `vm_names` to identify terms.
- **96**. The diagnostic and impact switches are independent. Some
  spreg wrappers fail while constructing the common-factor report or
  impacts for shared slopes and partially lagged designs. The live tests
  disable the affected section in both requests. For the two separate
  ML Lag cases where the wrapper cannot name a subset of WX, tests
  construct WX on the original graph and run spreg BaseML_Lag per group.
  These check the estimates and covariance only.
- **97**. The new tests use the existing GMM parameter tolerances
  (1e-8 absolute plus 1e-6 relative). Iterated grid predictions and
  residuals use the existing GMM grid observation tolerance of 1e-6
  absolute plus 1e-6 relative. Other models use the phase 5 limits.
  The browser restore test checks HAC names, covariance and joint
  Chow in addition to refitting coefficients.

## Phases 78–87

The [split suite](../../tests/reference/regression_split.py) runs 71 fits
and checks 26,735 numerical values. The same
[frozen cases](../../tests/reference/spreg-split.json) run without Python.
The GMM cases use the existing GMM tolerance. The other cases use the phase 5
tolerance. Individual fields depend on the estimator and the outputs
available from spreg.

- **78**. In GM Lag, GM-SDM and the GMM Combo families,
  `regime_lag_sep` determines separation. A missing lag switch means
  a common ρ. If the requested error switch disagrees, the fit reports
  the adjustment. For independent fits with all coefficients varying
  specify both `regime_lag_sep: true` and `regime_err_sep: true`.
  For GM Error and GM Endogenous Error use only `regime_err_sep: true`.
- **79–82**. The explicit independent Hom estimators use `A1: "het"`
  by default. With SLX terms the estimator constructs WX and, for Combo,
  Wy and instruments on the original graph before taking the group's
  rows. It re-estimates the first stage within the group. Filtering uses
  the group's own weights. Without SLX, independent Combo constructs
  instruments inside each group. Explicit independent GMM and joint
  Combo allow λ at ±0.99 with a warning. `hard_bound: true` rejects the
  boundary. The separate ρ control is described below.
- **83**. If a TSLS intercept or slope is shared, the estimator uses a
  joint fit and reports the change when independent errors were requested.
  GM Lag also supports joint estimation with a different ρ per group.
  For example, set both separation flags and `constant_regi: "one"`.
  With no SLX terms the instruments use the union of the group graphs.
  Reduced predictions and impacts use each group's own ρ and graph.
  Inspect `groups` for local impacts. With shared X before varying
  endogenous terms, the named Chow contrasts and spreg's positional
  contrasts can differ. The latter appear in `spreg_chow`.
- **84**. GM_Lag_Endog_Regimes accepts paired `yend` and `q` fields
  and a `lag_q` switch. The new inputs affect the final IV regression
  after the SKATER search. The tests compare labels as well as estimates.
- **85–86**. SURerrorGM accepts the `vm` and `spat_diag` reporting
  switches. Neither adds inference for λ. The grouped SURerrorML checks
  use the [existing reference procedure](#advanced-option-checks) for the
  sparse null likelihood, comparing the concentrated likelihood to the
  original fit and the parameters to the high-precision solution.
- **87**. Project version 6 preserves pre-v6 independent GMM designs
  through the historical separate shorthand. It also restores an implicit
  independent lag when an older GM Lag recipe specified separate errors
  alone. The project tests cover JSON, field references and browser refits.

## Phases 68–77

The [regional suite](../../tests/reference/regression_regional.py) adds
44 cases with 12,337 numerical comparisons. The
[frozen cases](../../tests/reference/spreg-regional.json) also run without
Python. Existing tolerances apply. The portable panel test uses the
adapted reference described [below](#retired-random-effects-error-model).

- **68–69**. With `regime_err_sep: true`, independent TSLS uses n − k
  for each group by default. Set `sig2n_k: false` for n. Construct WX on
  the full graph before grouping, then estimate the first stage in each
  group. Compute a single AK test with the original W and the block
  projection. Tests include White covariance, Chow tests, selected WX
  columns and Guerry regions with isolated units in the induced graph.
- **70–72**. OLS, TSLS and GM Lag endogenous regimes forward final fit
  options after the cuts. Tests check cluster membership, covariance,
  spatial diagnostics, WX and higher-order instruments. Conflicting
  coefficient and separation settings produce warnings when overridden.
- **73**. Standalone SKATER accepts `scorer` values `ols`, `tsls`
  (supply `yend` and `q`) and `gm_lag`. Its results are the partition
  and cut scores. Use the endogenous regimes commands for a final fit.
- **74–75**. NSLX accepts a positive `leafsize` for distance blocks and
  a finite BFGS gradient norm of at least one. Probit applies `maxiter`
  to Newton. Set `return_last: true` to inspect a capped estimate with
  a warning. The default rejects a nonconverged fit. GMM_Error accepts
  the upstream `spat_diag` flag without adding a statistic. For Combo,
  `hard_bound: true` with `strict_rho: false` enforces the λ bound
  while retaining structural estimates for an unstable ρ.
- **76**. The retired random effects model gains an opt-in canonical basis.
- **77**. Project format 5 preserves earlier TSLS estimates. Reading v1–4
  projects with explicit separate errors pins `legacy_tsls: true` and
  the old variance choice. The `regime_mode: "separate"` shorthand
  retains within-group graphs and defaults to n. For a new independent
  fit use `regime_err_sep: true`.

## Phases 58–67

[Live reference checks](../../tests/reference/regression_compatibility.py)
and [frozen inputs and results](../../tests/reference/spreg-compatibility.json)
cover 60 cases with 8,311 numerical comparisons. They use the existing
phase 5 elementwise limits of 1e-7 absolute plus 1e-6 relative.

- **58–59**. OLS and SLX use group variances by default. Shared columns
  require a weighted joint fit. With all coefficients varying, each group
  estimates its variance using its own residual degrees of freedom.
  An explicit `regime_err_sep: false` requests pooled variance. GM Lag
  with both separation flags defaults to White. Set `robust: "classic"`
  for the homoskedastic covariance. The older GM Lag shorthand
  `regime_mode: "separate"` retains its historical covariance default.
- **60**. Independent SDM, SDEM and GM-SDM fit separate spatial
  parameters. Compute WX on the complete graph. GM-SDM also constructs
  Wy and excluded instruments before splitting and re-estimates the
  first stage within each group. Shared slopes require a joint fit.
- **61**. For the KKP estimator, add a `regimes` field to a long
  `panel_gm_error_re` recipe. Each group has its own intercept and slopes.
  Spatial filtering uses the full graph and common variance components.
  Both moment weighting choices are tested against GM_KKP. Chow tests
  and inference cover the regression coefficients. The three remaining
  parameters have no reported standard errors.
- **62–63**. A Combo fit with |ρ| ≥ 1 retains structural estimates and
  marks reduced predictions unavailable. The spreg-compatible zero
  placeholders must be excluded from CSV and prediction analysis.
  `hard_bound: true` rejects these fits unless `strict_rho: false` is explicit. Higher-order WX in Het Combo
  uses Horner evaluation for the moment quadratic. A capped soft-bound
  fit reports the last update with a warning.
- **64–65**. SUR reports LM and LR correlation tests by default and
  SURerrorML reports LR. Set `nonspat_diag: false` to disable them.
  ThreeSLS, SURlagIV and SURerrorGM accept the reporting flag without
  creating correlation statistics. Separate OLS can omit spatial
  diagnostics for an isolated group unless explicitly requested.
- **66**. See [retired random effects](#retired-random-effects-error-model).
- **67**. Project format 4 records the new controls. Restoring older
  projects preserves pooled SLX and fully varying OLS variance choices,
  explicit separate GM Lag covariance, system diagnostics and the
  previous portable legacy fit. Two older SLX suites now explicitly
  supply the same pooled variance flag as their original Python oracles.

## Phases 48–57

The [defaults suite](../../tests/reference/regression_defaults.py) runs 45
independent spreg cases with 2,080 numeric assertions. Rust also runs the
[frozen cases](../../tests/reference/spreg-defaults.json) without Python.
The original model tolerances still apply.

- **48**. OLS reports (n/S₀) e′We/e′e. Scaling W leaves this value
  unchanged. The ordinary GeoDa report keeps its classic null moments.
  Explicit `moran: true` uses the symmetric Cliff–Ord moments for spreg.
- **49**. A shared OLS slope or intercept defaults to group-specific
  variance estimates. An explicit `regime_err_sep` wins. Reading v1 or v2
  settings restores pooled variance for older shared layouts that omitted it.
- **50–51**. ML and IV lag models, their joint fits and ML lag panels
  default to simple impacts. Select `spat_impacts: "none"` to omit them.
  GM Lag includes AK by default without HAC. First-order joint Durbin
  tests use the full covariance across varying X, WX and a shared ρ.
  TSLS accepts `nonspat_diag` for the classical DWH test. Joint OLS
  includes Jarque–Bera when nonspatial diagnostics are requested.
- **52**. With weights, PooledOLS defaults to LMJ, LM1 and LM2. PanelRE
  defaults to conditional spatial error and Hausman. Pooled spatial
  error models default to conditional RE. Explicit BSK lists select tests.
- **53–54**. See the weights section and WLS settings below. Singular
  WLS uses the relative cutoff 1e-15 on X′WX and retains the original
  n − k variance denominator for comparison with BaseWLS.
- **55**. A fresh retired RE fit exports `legacy_state`. For a historical
  Python fit, run `verified_recipe` from [spreg_archive.py](../../tools/spreg_archive.py)
  in its original environment. Pass the fitted object, original unit W,
  long-panel study spec and GeoJSON path. The helper runs Rust and checks
  coefficients, covariance and log likelihood before returning a recipe.
  This optional migration step requires the original spectral orientation.
  Independent fits can still differ as described below.
- **56**. NumPy simulation uses a two-column SVD factor for bivnormal.
  Project tests cover Probit iteration limits and symmetric SKATER affinities.
- **57**. The reference run checks live GeoDa and spreg. Project tests
  also check 1,085 settings through JSON and 126 in Chrome. See the commands above.

## Phases 37–47

The [expansion suite](../../tests/reference/regression_expansion.py) contributes
44 cases and 2,095 comparisons to the totals above. Its
[frozen inputs and targets](../../tests/reference/spreg-expansion.json)
run in the native and Wasm gates. The live check reads a clean spreg checkout.
Each recipe exercises a specific combination. The signature inventory covers
additional combinations and presentation options outside these checks.

### Model settings and project compatibility

- With only `regimes`, OLS and SLX fit groups separately. Spatial ML, TSLS
  and the cross-sectional GMM families use a joint design. Use the
  [model-specific flags](#phases-7887) for new independent IV and GMM fits.
  The `regime_mode: "separate"` shorthand preserves earlier project defaults.
  Use it without other layout flags. `joint` selects shared estimation.
  TSLS regimes use n − k by default except for the older separate shorthand. Joint GM Lag defaults to White.
- Version 3 introduced these choices. The reader restores
  version 1 shorthand as separate fits. Existing explicit slope and intercept
  selections keep their meaning. Archived inputs include CSR values,
  weight scale, impact lists, BSK selection, diagnostic flags and NSLX steps.
- Joint OLS supports `sig2n_k`, White and kernel HAC covariance, `moran`
  and `spat_diag`. Joint ML supports solver settings and the lag estimators
  report one set of multipliers with slopes for each group.
- `panel_pool` supports `robust: "white"`. ML FE, ML RE and pooled ML
  error accept `epsilon`. Pooled ML error accepts an explicit method.
- Use `model: "wls"`, `weights: "none"` and `options.observation_weights`
  containing a column name or a nonnegative vector. Weighted QR handles full rank. A singular design uses a Moore–Penrose
  solution and omits individual t tests. The SSE is weighted.
  Fitted values and residuals use the original response units.
- GM Lag defaults to `hard_bound: false`. An unstable fit retains structural
  estimates and warns that reduced predictions and impacts are unavailable.
  Use `hard_bound: true` to reject such a fit.
  SDM accepts `spat_diag: false` to omit the common factor test.
- `diagnostics` accepts `options.estimator` and selected `tests`. Standalone
  `ak_test` takes column-major `z`, `residuals` and the inverse projected
  cross product. `wald_test` takes `beta`, `vm`, `r` and `q`.
- SKATER's `model_family` accepts `spreg` or `statsmodels` for regression
  scoring. The latter evaluates OLS projection SSE with an intercept in Rust.
  A singular final design returns the partition without coefficient inference.
  The spreg comparison uses a NumPy least-squares adapter for its
  statsmodels callback. Arbitrary external estimator code is unsupported.

### Retired random-effects error model

`Panel_RE_Error` selects `panel_error_re_legacy`. The retired estimator
uses signed eigenvectors in the final filter and a bounded optimizer
that can stop after a singular trial. Changing CPU or LAPACK may rotate
a repeated eigenspace or change the endpoint rounding. Use ML_ErrorRE for
new analyses. The legacy path accepts binary unit graphs up to 128 units.

On macOS the Rust core can obtain the graph basis from the system
Accelerate ILP64 eigensolver. Saving a fit from this path preserves
`options.legacy_spectrum` for fresh optimization on other hosts. This
input contains only the ordered eigenvalues and eigenvectors of the graph,
one vector per row in sorted unit order. It contains no fitted parameters.
Rust checks the basis against the graph before estimating λ and φ.
`solver.spectral_search` indicates this path. Reference tests compare
host results using the same graph spectrum.

Without a supplied spectrum or a compatible system solver, the portable
profile likelihood uses a Jacobi basis. Set `legacy_profile: true` to
choose this method explicitly. Its optimum can differ from a historical
SciPy stopping point. These methods and archived replay are mutually exclusive.

Use `legacy_portable: true` for a reproducible fresh fit across hosts.
Within each repeated eigenspace, project the coordinate axes in sorted unit
order and use the largest remaining projection, breaking ties by unit order.
The test independently constructs this basis with NumPy, checks the
eigen-equations and orthonormality, and substitutes it in spreg's retired
estimator. It also uses SciPy three-point derivatives and tighter stopping
criteria for the same likelihood. No fitted parameters pass between
implementations. This comparison targets the canonical optimum. The
unmodified historical solver can give a different result. Choose only one
of the portable, profile, supplied spectrum or archived state options.

For archived replay supply `options.legacy_state` with `lambda`, `phi`
and `eigenvectors`. Store one eigenvector per row in ascending eigenvalue
order, with entries in sorted unit order. Rust checks orthonormality and
the eigen-equations against the panel weights. It recomputes the regression,
filtered residuals, likelihood and covariance. The archive contains no
reference regression coefficients or fitted values. Inspect
`solver.archived` to distinguish replay from fresh estimation.

## Weights and solvers

Phases 28–36 add [40 numerical cases](../../tests/reference/regression_completion.py)
and 4,264 comparisons to the totals above. The [frozen inputs and targets](../../tests/reference/spreg-completion.json)
run on native Rust and Wasm. The production host test also creates GWT
weights with vertical links five times as strong as horizontal links
and compares active-manager estimates with the inline CSR recipes.

Use `weights: "active"` for the selected weights manager entry or
`weights: "csr"` with a top-level `csr` object. The three arrays
`indptr`, `indices` and `data` follow the original observation order.
Offsets and column indices start at zero. Supply sorted, distinct columns
in each row. A sample CSR with three rows is shown below.

```json
{"indptr":[0,2,3,4],"indices":[1,2,0,0],"data":[1,5,1,5]}
```

Regression excludes zero entries, rejects negative links and self-links,
and standardizes rows by default. Explicit FULL, LU and ORD on plain ML
lag or error can retain empty CSR rows as zero lags. Other regression
paths keep their isolate checks. Set top-level
`weights_transform` to `row`, `original` or `binary`. Original and binary
scale are available for cross-sectional OLS, SLX, TSLS, ML lag/error,
SDM, SDEM, GM Lag, GM SDM and GM Error. Only OLS and SLX accept these
scales with regimes. The first row above becomes [1/6, 5/6]
on columns 1 and 2. SLX and IV can use directional links. For directed ML choose
FULL, LU or ORD on at most 512 rows. The general path uses pivoted
elimination and an unrestricted filtered intercept. For directed ORD
the log absolute determinant replaces the sum over complex eigenvalues.
The solver records this substitution. Symmetric solvers
require reciprocal links and a positive measure satisfying detailed balance.
Within-period graphs must agree in both neighbors and normalized values.
Separate spatial fits renormalize within each subset. SLX regimes construct
WX before splitting, following OLS_Regimes.

For lag, error, SDM and SDEM, the study options accept `method`
of FULL, ORD or LU. Automatic selection preserves the classic solver.
For reversible row-standardized weights FULL uses a symmetric similarity transform.
ORD uses eigenvalues of the symmetric tridiagonal matrix. Both support
up to 512 observations. For reversible nonuniform weights, ORD matches
spreg's binary degree scaling and lower-triangle eigenvalue convention.
FULL and LU evaluate the determinant of the supplied matrix directly. Explicit `epsilon`
between zero and one requests bounded likelihood optimization with an
absolute tolerance. Lag prediction also uses that tolerance in the
reduced-form expansion.

## Estimation and diagnostic controls

- For non-regime TSLS and GM_Lag, see phase 123 for the public OGMM
  default. The explicit `ogmm_mode: "optimal"` estimator uses first-stage
  IV residuals and instruments to construct second-stage weights.
  Tests cover individual and joint fits and separate TSLS.
  The standalone oracle calls spreg.twosls_regimes._optimal_weight and
  recomputes reduced-form GM_Lag predictions using the updated coefficients.
- For panel studies, `BSK_list` accepts "all", a test name or a list of
  distinct names from LM1, LM2, LMJ, LMC_spatial and LMC_RE. Supply weights.
  `GM_BSK` requests GMM for the auxiliary pooled error fit. Existing pooled
  error estimates are reused. The pooled GMM estimator accepts `step1c`.
- Single-decay NSLX defaults to profiled fitting with analytic covariance. `var_flag: 0`
  requests the BFGS inverse SSE Hessian multiplied by SSE/n. The optional
  nested `options` object selects joint optimization with `gtol`, `maxiter`,
  `c1`, `c2` and `xrtol`. See phases 128–130 for the gradient defaults
  and the effect of `eps`. The last BFGS updates can differ. Limits
  for this path are 1e-6 absolute for covariance and 2e-5 for standard
  errors, each plus 1e-6 relative. Coefficients retain the phase 5 gate.
- Lag models with impact reporting accept `spat_impacts: "all"` or a list
  of simple, full and power. The first requested method remains in
  `impacts`, and `impacts_by_method` contains all selected tables.
  A positive `mtol` controls the signed power increment stopping rule.
- SKATER regression can use a precomputed symmetric `distances` matrix
  or `affinity` in (0,1], transformed by negative logarithm. Regression
  cuts still minimize residual sums of squares. The separate
  `criterion: "attributes"` mode returns labels and cut scores. See phases
  115 and 124 for the reduction options and stopping rule. Singletons
  require quorum 1 and an islands rule of ignore or increase in that mode.
  No regression coefficients are imputed for singleton regions.
- The four directly verified retired names listed above are accepted as
  study aliases. See the separate spectral replay procedure above.

### Standalone commands

In the Desktop and Web regression dialog, expand **Simulation and
diagnostics**. Select an analysis and weights, edit its options, choose
**Calculate**, then **Save JSON** to export the command and full result.
The tools use current field selections. These separate calculations leave
the saved regression unchanged. The simulation commands are documented
in [simulation](regression-simulation.md).

```json
{
  "scores": {"model":"diagnostics","weights":"rook","y":"y","x":["a","b"],
    "options":{"moran":true,"white_test":false,"tests":["moran","lmerr"]}},
  "lr": {"model":"likelihood_ratio","weights":"rook","y":"y",
    "options":{"null":{"model":"ols","x":["a","b"]},"alternative":{"model":"lag","x":["a","b"]}}},
  "average": {"model":"spmultiplier","weights":"rook",
    "options":{"rho":0.3,"method":"power","mtol":0.00001}},
  "local": {"model":"i_multipliers","weights":"rook",
    "options":{"model":"lag","coef":0.3}}
}
```

Use nested fits of the same outcome with likelihood ratio tests.
Individual lag multipliers use an exact inverse for up to 512 rows.
Lag and SLX use standardized weights. Kernel, power and exponential
multipliers use original entries, including any kernel diagonal. Results
contain row keys, direct effects and the off-diagonal row and column
sums for the lag and kernel models.
