# Regression acceptance and project results

The production engines are the shared Rust study command in Desktop and
WebAssembly in Web. Python builds reference inputs and evaluates spreg
in the development tests. No Python interpreter is needed to fit a model,
restore a saved regression or export its results.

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

The Chrome test opens six saved model settings in the real dialog and
compares fresh Wasm fits with the native CLI. Set CHROME to the executable
path when needed. The [scale tests](regression-sparse.md) and full M5
Chrome and Electron workflows run separately. The CI native jobs exercise
the Rust library and sparse example on Windows, Linux and macOS.
A local cross-build alone gives no evidence of a native runtime pass.

The [acceptance script](../../tests/reference/regression_acceptance.py)
requires 373 cases and 285,194 numerical comparisons. This includes 69 joint GMM
configurations on the grid and nine direct [Guerry comparisons](../../tests/reference/regression_joint.py)
with five named regions and 420 directed Queen links. It separately repeats nine classic cases
using the exact sparse solver. The production host comparison checks all
fields from 196 study calls. See [extensions](regression-extended.md) for
the special SUR error ML tolerance. The 529-unit triangular SUR case
checks a slowly converging fit that needs more than 200 updates.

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
| AKtest | tsls / gm_lag | Integrated diagnostics | legacy / gmm / phase5 / extended |
| Chow | regimes | Integrated diagnostics | legacy / gmm / phase5 / extended |
| GMM_Error | gmm_error | Tested specifications | extended |
| GMM_Error_Regimes | gmm_error + regimes | Separate and joint | extended + joint |
| GM_Combo | gm_combo / gns | Tested specifications | gmm |
| GM_Combo_Het | gm_combo_het | Tested specifications | gmm |
| GM_Combo_Het_Regimes | gm_combo_het + regimes | Separate and joint | phase5 + extended |
| GM_Combo_Hom | gm_combo_hom | Tested specifications | gmm |
| GM_Combo_Hom_Regimes | gm_combo_hom + regimes | Separate and joint | phase5 + extended |
| GM_Combo_Regimes | gm_combo + regimes | Separate and joint | phase5 + extended |
| GM_Endog_Error | gm_endog_error | Tested specifications | gmm |
| GM_Endog_Error_Het | gm_endog_error_het | Tested specifications | gmm |
| GM_Endog_Error_Het_Regimes | gm_endog_error_het + regimes | Separate and joint | phase5 + extended |
| GM_Endog_Error_Hom | gm_endog_error_hom | Tested specifications | gmm |
| GM_Endog_Error_Hom_Regimes | gm_endog_error_hom + regimes | Separate and joint | phase5 + extended |
| GM_Endog_Error_Regimes | gm_endog_error + regimes | Separate and joint | phase5 + extended |
| GM_Error | gm_error | Tested specifications | gmm |
| GM_ErrorPooled | panel_gm_error_pool | Balanced panels | phase5 + extended |
| GM_ErrorRE | panel_gm_error_re | Balanced panels | phase5 + extended |
| GM_Error_Het | gm_error_het | Tested specifications | gmm |
| GM_Error_Het_Regimes | gm_error_het + regimes | Separate and joint | phase5 + extended |
| GM_Error_Hom | gm_error_hom | Tested specifications | gmm |
| GM_Error_Hom_Regimes | gm_error_hom + regimes | Separate and joint | phase5 + extended |
| GM_Error_Regimes | gm_error + regimes | Separate and joint | phase5 + extended |
| GM_KKP | panel_gm_error_re | Modern panel counterpart only | No legacy class comparison |
| GM_Lag | gm_lag / gm_sdm | Tested specifications | phase2 |
| GM_Lag_Endog_Regimes | gm_lag_endog_regimes | Connected graph, fixed or automatic count | extended |
| GM_Lag_Regimes | gm_lag + regimes | Separate only | phase5 |
| LMtests | ols | Integrated diagnostics | legacy / gmm / phase5 / extended |
| ML_Error | error / sdem | Tested specifications | legacy |
| ML_ErrorFE | panel_error_fe | Balanced panels | phase5 + extended |
| ML_ErrorPooled | panel_error_pool | Balanced panels | phase5 + extended |
| ML_ErrorRE | panel_error_re | Balanced panels | phase5 + extended |
| ML_Error_Regimes | error + regimes | Separate and joint | phase5 + extended |
| ML_Lag | lag / sdm | Tested specifications | legacy |
| ML_LagFE | panel_lag_fe | Balanced panels | phase5 + extended |
| ML_LagRE | panel_lag_re | Balanced panels | phase5 + extended |
| ML_Lag_Regimes | lag + regimes | Separate and joint | phase5 + extended |
| MoranRes | ols | Integrated diagnostics | legacy / gmm / phase5 / extended |
| NSLX | nslx | Binary or nonlinear | phase5 |
| OLS | ols / slx | Tested specifications | legacy |
| OLS_Endog_Regimes | ols_endog_regimes | Connected graph, fixed or automatic count | extended |
| OLS_Regimes | ols + regimes | Separate and joint | phase5 + extended |
| PanelFE | panel_fe | Balanced panels | phase5 + extended |
| PanelRE | panel_re | Balanced panels | phase5 + extended |
| Panel_FE_Error | panel_error_fe | Modern panel counterpart only | No legacy class comparison |
| Panel_FE_Lag | panel_lag_fe | Modern panel counterpart only | No legacy class comparison |
| Panel_RE_Error | panel_error_re | Modern panel counterpart only | No legacy class comparison |
| Panel_RE_Lag | panel_lag_re | Modern panel counterpart only | No legacy class comparison |
| PooledOLS | panel_pool | Balanced panels | phase5 + extended |
| Probit | probit | Binary or nonlinear | phase5 |
| Regimes_Frame | — | Helper, no standalone API | Not applicable |
| RegressionPropsVM | — | Helper, no standalone API | Not applicable |
| RegressionPropsY | — | Helper, no standalone API | Not applicable |
| SUR | sur | Tested specifications | extended |
| SURerrorGM | sur_error_gm | Lambda estimates only for spatial parameters | extended |
| SURerrorML | sur_error_ml | Lambda estimates only for spatial parameters | extended |
| SURlagIV | sur_lag_iv | Tested specifications | extended |
| Skater_reg | skater_reg | OLS on connected graph | extended |
| TSLS | tsls | Tested specifications | phase2 |
| TSLS_Endog_Regimes | tsls_endog_regimes | Connected graph, fixed or automatic count | extended |
| TSLS_Regimes | tsls + regimes | Separate only | phase5 |
| ThreeSLS | three_sls | Tested specifications | extended |
| Wald | — | Helper, no standalone API | Not applicable |
| gets_gns | gets_gns | Search function | extended |
| gets_sdm | gets_sdm | Search function | extended |
| stge_classic | stge_classic | Search function | extended |
| stge_kb | stge_kb | Search function | extended |
| stge_pre | stge_pre | Search function | extended |
