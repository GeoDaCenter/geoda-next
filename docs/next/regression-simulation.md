# Simulating spatial regressions

[Documentation](README.en.md) · [Model coverage and verification](regression-acceptance.md#coverage-matrix)

The native study CLI and WebAssembly study command run the same Rust
generators and fitted estimators. Run them from **Simulation and diagnostics** in the regression dialog
or use a study recipe. The source dataset stays unchanged.
The dataset supplies the row order, geometry and any observed columns.

## Run a reproducible study

Save the following recipe as `/tmp/sim.json` and run the study example from
the repository root. Both analyses use the same first simulated sample.

```json
{
  "sample": {
    "model": "dgp", "weights": "rook", "x": ["a", "b"],
    "options": {"family": "lag", "beta": [1, 0.5, -0.75], "rho": 0.24,
                "seed": 122, "varu": 0.04}
  },
  "experiment": {
    "model": "monte_carlo", "weights": "rook", "x": ["a", "b"],
    "options": {"family": "lag", "beta": [1, 0.5, -0.75], "rho": 0.24,
                "seed": 122, "varu": 0.04, "replications": 6}
  }
}
```

```sh
bash tools/cargo.sh run --locked --release -p geoda-plot-core --example study -- \
  tests/reference/phase5-grid.geojson /tmp/sim.json
```

A `dgp` response contains the numeric design in column order (`columns`),
intercept-inclusive `xb`, spatial covariate effect `wxg`, variance
multipliers `vmult`, scaled innovations `u`, and simulated dependent variable
`y`. All vectors follow the original row order. Omit the input `y` field.
Use `weights` of `rook`, `queen` or an available `active` graph for any
spatial term. Rows are standardized. Isolates are rejected.

## Processes and refits

Write A(t) = (I − tW)⁻¹, S = Xβ with an intercept and G = Σ WʲXγⱼ
without the intercept. The error process E is A(λ)u for `process: "sar"`
(default), or u + λWu for `"ma"`. The table lists the default estimator
first, then any permitted alternative for `options.estimator`.

| family | response | Monte Carlo estimators |
| --- | --- | --- |
| errproc | E | — |
| ols | S + u | ols |
| slx | S + G + u | slx |
| sperror | S + E | error, gm_error, gm_error_het, gm_error_hom |
| slxerror | S + G + E | sdem |
| lag | A(ρ)(S + u) | lag, gm_lag |
| spdurbin | A(ρ)(S + G + u) | sdm, gm_sdm |
| lagerr | A(ρ)(S + E) | gm_combo, gm_combo_het, gm_combo_hom |
| gns | A(ρ)(S + G + E) | gns |
| mess | exp(−log(1 − ρ)W)(S + u) | — |
| probit | 1 when S + u exceeds its sample mean, otherwise 0 | probit |

- Put the intercept first in `beta`. Supply one `gamma` per X column
  at each order, all first lags followed by all second lags and so on,
  up to eight orders. For `errproc` omit `x` and `beta`.
- `rho` and `lam` default to 0.5 except for λ in lagerr and gns,
  which defaults to 0.2. Require |ρ| < 1 and |λ| < 1 for SAR errors.
  The default `imethod` is `power_exp` with the existing reduced-form
  solver's CG path for strongly dependent large reciprocal graphs.
  `true_inv` solves by sparse factorization on reciprocal adjacency.
  MESS evaluates the exponential action using sparse products.
- `ybin: true` applies the same strict sample-mean rule as probit.
  Monte Carlo requires a nonempty design, fresh innovations and SAR for
  any spatial error term. Use `family: "probit"` with homoskedastic normal
  innovations for a binary experiment. The reported population target
  centers the linear predictor at its design mean and divides by the shock
  standard deviation. The sample threshold also varies across replications.
- Use 2–10,000 `replications` within 10 million simulated rows.
  The design and variance multipliers stay fixed. Each draw is refitted
  through the selected regression engine. A failed fit stops the experiment
  and reports the draw number. The result includes `names`, `truth`,
  coefficient `draws`, `mean`, `bias`, sample `sd` (denominator R − 1)
  and `rmse` (denominator R). The target vector follows β, γ, ρ, λ
  with unused terms omitted. With nonzero-mean or heavy-tailed errors,
  interpret these as empirical differences from the supplied coefficients.

## Random inputs

- To replay observed shocks, set `innovations` to a complete numeric
  field. For random shocks choose `distribution` of `normal` (default),
  `laplace`, `lognormal` or `cauchy`. Defaults for `mu` and `varu` are
  0 and 1. Lognormal uses log-space parameters. Cauchy is standard.
- To generate X, supply e.g.
  `"generate_x":{"method":"bivnormal","mu":[0,1],"varu":[1,2],"cor":-0.3}`.
  The names in `x` label generated columns. Also available are `normal`
  and `uniform`. Uniform has endpoints 0 and √(12 varu) as in spreg.
- Optional `variance` multiplies each innovation by √v. Use
  `{"method":"linear","low":1,"high":4}` for an inclusive ramp,
  `{"method":"uniform","low":1,"high":4}` for random multipliers, or
  `{"method":"group","counts":[24,48],"levels":[1,4]}` for contiguous groups.
- The default seed is 1. Choose an integer from 0 through 2⁵³ − 1.
  SplitMix64 reserves 2kn values for k design columns, n for variance
  multipliers and 2n per draw. Extending the replication count preserves
  earlier draws. Choose `rng: "numpy"` for scalar-seeded PCG64 with a
  continuous draw stream for design, variance and innovations. The tests
  compare normal, Laplace, lognormal and Cauchy errors against NumPy
  default_rng. The correlated design uses a conditional normal construction
  and can differ from NumPy's multivariate SVD draws.
  [Live checks](../../tests/reference/regression_simulation.py) supply
  an independent Python implementation of the stream to spreg, and also
  compare observed-innovation cases. The Rust runtime requires no Python.
