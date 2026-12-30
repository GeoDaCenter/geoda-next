# Sparse spatial regression

[Documentation](README.en.md) · [Model coverage and verification](regression-acceptance.md#coverage-matrix)

For more than 512 observations, choose **Exact sparse LU** in ML Lag,
ML Error, SDM or SDEM. In a study use `"options":{"method":"LU"}`.
Omitting the setting preserves the existing small-sample dense estimator
and the large-sample approximate trace estimator. Check the reported solver.
A failed exact fit returns an error. There is no automatic fallback.

Spatial panel and SUR error ML automatically use sparse factorization
above 512 units. Panel error RE uses a sparse between filter at every
size. Fixed effects, pooled error and random effects reuse a unit graph.
Graph edges must be reciprocal before row standardization.

## Computation

Let D contain the neighbor counts and W the row-standardized weights.
The matrix I−ρW is diagonally similar to a symmetric positive definite
matrix for |ρ| < 1. The Rust solver uses minimum-degree ordering and
factors that matrix as L Dₚ Lᵀ with U = Dₚ Lᵀ. One symbolic elimination
serves all profile evaluations. Differentiating the log pivots supplies
the score and curvature. The information matrix accounts for unequal
degrees, including boundary units. Exact here means the traces are
computed without sampling. Floating-point and optimizer tolerances apply.

The full multiplier uses the log determinant derivative. The power method
propagates only reachable pairs and preserves [spreg's stopping rule](regression-extended.md#durbin-models-and-impacts).
For large symmetric graphs with |ρ| > 0.85, IV and random lag reduced
predictions use degree-weighted conjugate gradients and a checked residual.
Random error RE preserves the unit order in its between Cholesky factor
and accumulates the information one whitened column at a time.

## Large-sample trace calculations

The approximate solver packs binary neighbors into a contiguous CSR
graph once per fit. Products sum each row in the original order before
dividing by degree. The Chebyshev recurrence and CG matrix update run
during the sparse product. Independent trace probes start at the same
SplitMix64 offsets as in serial execution. Their results are accumulated
in probe order, preserving the stopping rules and uncertainty checks.

Native builds use up to four workers, including the caller, for sufficiently
large probe vectors. Additional vector scratch is budgeted at 64 MiB per
fit. Parallelism is bounded by available CPU capacity and falls back to
local work if a worker cannot start. WebAssembly runs serially and shares
the numerical kernels. The dense and exact sparse estimators are unchanged.

## Resource bounds

The existing design limit is two million cells. Each symbolic plan
limits cumulative edges to three million and the sum of squared
elimination degrees to 120 million. For random error RE, units times
the combined factor size must be at most 200 million. Powers allow
five million reachable pairs per step and 250 million transitions.
Dense neighborhoods and unfavorable unit ordering can exhaust these
budgets even for relatively small datasets.

## Reproduction

Use the [reference environment](regression-baseline.md) from the repository root.
The live test compares six cross-sectional and five balanced panel fits
on a 23 × 23 grid with the local spreg checkout. The panel has four
shuffled periods. The [full host check](regression-acceptance.md#simulation-and-parameter-checks) also includes the standard suite.

```sh
export OPENBLAS_NUM_THREADS=1
bash tools/cargo.sh build --release --locked -p geoda-plot-core --example study
npm run build:web
python3 -B tests/reference/regression_sparse.py --export-dir /tmp/large-grid --report /tmp/sparse.json
GEODA_SPARSE_CASES=/tmp/large-grid node tools/regression-hosts.mts
python3 -B tests/reference/regression_three_way.py --live-geoda --spreg-source ~/github/spreg --sparse-lu
node tests/integration/ml-scale.cjs --rows=10000
node tests/integration/ml-scale.cjs --rows=100000
node tests/integration/ml-scale.cjs --rows=200000
```

The scale runs compare OLS, lag and error through the native study CLI
and production Wasm. The 10,000-row test selects exact LU. The two larger
grids exercise the default approximate path, with its existing uncertainty
checks. Each run independently checks the rectangular grid log determinant,
profile score and prediction identities. These timings include parsing and
weight construction. They are single runs and have no timing threshold.
Set `GEODA_REFERENCE_STUDY` to an earlier CLI on the same platform to
require byte-identical native output for the generated recipe. The check
runs before comparing the complete results with production Wasm. Each
report includes the input and output SHA-256 digests.
