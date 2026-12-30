# Regression baseline and shared Rust implementation

[Documentation](README.en.md) · [Model coverage and verification](regression-acceptance.md#coverage-matrix)

See the [coverage matrix and acceptance procedure](regression-acceptance.md)
for all regression families and the saved project format.

See [phase 2](regression-spatial-estimators.md) for SLX, TSLS and GM_Lag.

## Scope

Phase 0 covers the classical GeoDa OLS, maximum-likelihood spatial lag and
maximum-likelihood spatial error estimators. The Python oracles are
`spreg.OLS`, `ML_Lag` and `ML_Error` with an intercept and row-standardized
Queen weights. ML uses `method="full"` and `epsilon=1e-12`. GM estimators,
panels, regimes, robust errors and impacts require separate specifications
and references. Python and C++ run only in the reference tools.

| Case | Outcome | Predictors | Rows | Directed links |
| --- | --- | --- | ---: | ---: |
| Chicago income | medinc | unemprt, lt_high | 77 | 394 |
| Chicago rent | med_rent | medinc, noveh | 77 | 394 |
| Guerry | Crm_prs | Litercy, Wealth | 85 | 420 |

Phase 1 keeps the study command and `regression::fit` JSON interface.
New Rust callers use `regression::estimate` with a typed `Request` and
`Model`. The returned `Estimates` keeps coefficient names, statistics and
observation arrays in source order. Solver metadata and diagnostic records
retain the existing JSON format. The compact OLS API and regression path share
Householder QR, triangular solves and inverse columns. They keep separate
response scaling and residual accumulation to preserve their outputs.

Regression requires a complete numeric sample, 1–16 distinct predictors and
at most two million design cells. The validator checks row keys, link order,
duplicates, bounds, self-links and isolates. Weighted OLS allows directed links.
ML requires reciprocal links and a reversible row-standardized matrix.
The regression path preserves numeric manager weights. See the
[weight and solver controls](regression-acceptance.md#weights-and-solvers).

The sparse solver and dense regression helpers share forward and transpose
row products with `regression::csr::CsrWeights`. CSR supports numeric manager
matrices, explicit diagonals and empty rows. Original, binary and row-standardized
transforms return a new matrix. A binary transformation assigns one to every
stored entry. Empty rows stay empty. A nonempty row with zero sum cannot be
standardized. CSR has no observation keys. Align keys before conversion.
The existing estimators retain their graph restrictions.

## Run the checks

From the repository root, use the same fixtures on native and Wasm targets.

```sh
bash tools/cargo.sh test --locked -p geoda-plot-core --lib -- regression:: ols::
npm run test:wasm
```

The shared test in `crates/core/src/regression/baseline.rs` executes nine study
commands. It compares complete adjacency lists, model shape, coefficient order,
estimates, standard errors, tests, fit statistics and row vectors against frozen
C++ and spreg results. It checks diagnostics against C++ and reconstructs the
outcome from predictions and prediction errors. The Node test executes actual
Wasm and respects `CARGO_TARGET_DIR`. The CI matrix runs native tests on
Windows, Linux and macOS plus the Wasm test on Linux. Cross-target cargo check
only validates compilation.

For a fresh independent check, populate the Cargo cache first and use the
Python environment recorded in the spreg fixtures. GeoDa's
`spreg_engine/solver/requirements.lock` supplies the dependencies.

```sh
export OPENBLAS_NUM_THREADS=1
python3 -B tests/reference/regression_three_way.py --report /tmp/installed.json
python3 -B tests/reference/regression_three_way.py --spreg-source ~/github/spreg --report /tmp/checkout.json
export GEODA_SOURCE=~/github/geoda
export GEODA_BUILD="$GEODA_SOURCE/build"
python3 -B tests/reference/regression_three_way.py --spreg-source ~/github/spreg --live-geoda --report /tmp/live.json
```

All three cases run by default. Supply `income`, `rent` or `guerry` to narrow
the run. The script verifies the actual estimator files, package versions,
dataset SHA-256, row IDs and every Queen neighbor against independently
constructed vertex sets. Source mode records the checkout commit and dirty
state because package metadata may describe a different installation.
`--live-geoda` additionally links a temporary standalone driver to the current
macOS Ninja build, whose objects must be up to date with the classic checkout.
Without that flag C++ is frozen. The JSON report is written after all checks
pass and gives per-field counts, maximum absolute errors and the largest
fraction of the allowed tolerance. A missing dependency or failed check
returns an error.

| Rust field | OLS | ML Lag | ML Error |
| --- | --- | --- | --- |
| fitted | predy | predy_e | predy |
| pred_error | u | e_pred | u |
| residuals | u | u | e_filtered |

GeoDa R² is computed from the residual sum of squares and centered outcome
sum of squares. Comparing this to spreg's spatial pseudo-R² would mix two
statistics. The live script also checks OLS F, JB, BP, KB, White, LM and robust
LM tests, SARMA and residual Moran's I. GeoDa and spreg use different trace
terms for Moran's variance. A QR projection checks each z score and two-sided
probability independently, using W for GeoDa and (W + Wᵀ)/2 for spreg in
the squared trace term.

The live test also solves the filtered least-squares problem independently
at each engine's reported ρ or λ. It recomputes the Gaussian log likelihood
with a dense log determinant. This distinguishes optimizer stopping effects
from disagreement at a fixed parameter.

The native, Wasm and live tests share
`tests/reference/regression-tolerances.json`. The general comparison uses absolute error ≤ 1e-8 + 1e-6 × |reference|.
Observation vectors use absolute 1e-8 for OLS and 0.01 outcome units for ML
to accommodate different optimizer stopping points. The following exceptions
apply only to comparisons with classic GeoDa.

* The Guerry ML error coefficient on Litercy and its z score allow absolute
  terms of 2e-5 and 3e-7. This estimate is sensitive to small changes in λ.
* Classic uses single-precision betai for OLS and an approximate normal CDF
  for spatial tests. The Guerry OLS Litercy p value allows 1.5e-6, lag
  probabilities for income ρ, rent noveh and Guerry intercept 2e-7 and Chicago rent Moran p 5e-8. Tests against
  spreg retain the general tolerance. The rent Moran p value also has a
  separate SciPy check.

## Reviewing reference changes

Generate candidates in separate directories. Check source revisions, engine
versions, samples, options and error reports before replacing any fixtures.
The original Chicago legacy fixture also supports other application tests.

```sh
python3 -B tests/reference/regression_three_way.py --export-spreg /tmp/spreg-candidates
python3 -B tests/reference/models.py /tmp/income --neighbors
python3 -B tests/reference/models.py /tmp/rent med_rent medinc noveh --neighbors
python3 -B tests/reference/models.py /tmp/guerry --sample Guerry --neighbors
```

For an extended compatibility check, build the existing `study` example
from the baseline and current source in separate target directories under
the same toolchain and profile. The sweep runs all two-predictor combinations
for the selected columns with unweighted OLS and Queen and Rook OLS, lag
and error. It compares the entire JSON object and counts rejected requests
separately. This checks compatibility with earlier Next builds independently
of the smaller numerical oracle.

```sh
bash tools/cargo.sh build --locked -p geoda-plot-core --release --example study
python3 tests/reference/regression_sweep.py /path/to/baseline/study target/release/examples/study
```

## Known difference with two likelihood maxima

The additional `multimodal-error.geojson` test exercises the existing GeoDa
Next ML Error search. Its 31 observations form a five-column Rook grid with
a partial last row. Use y and x1 through x16 in numeric order. NumPy 2.5.3
`default_rng(1)` generated X from 31 × 16 standard normal draws followed by
31 independent innovations. The outcome is
`0.75 + X @ linspace(1, -0.5, 16) + solve(I - 0.2 W, innovations)`.

For each λ, solve the least-squares problem on (I − λW) times y and the
intercept-augmented design. Add log|I − λW| to the concentrated Gaussian
log likelihood. A scan over 2,001 equally spaced points in
[−0.9999999, 0.9999999] followed by independent local refinement finds:

| λ | Log likelihood | Observed choice |
| ---: | ---: | --- |
| −0.425912 | −32.67042752949 | Classic GeoDa 4052f761 and spreg 6bcc75a |
| 0.731046 | −32.62852237100 | GeoDa Next before and after refactoring |

The Rust and Wasm tests require the higher maximum. This case is separate
from the nine parity checks. A different local optimum cannot be treated
as a rounding discrepancy.
