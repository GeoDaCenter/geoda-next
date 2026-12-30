# Volume II · Reproducing results and interpreting differences

[Documentation](README.en.md) · [简体中文](volume2-notes.md)

See the [chapter review](volume2-audit.en.md) for the full exercise list. To run the component comparison without opening windows, build the study executable and Wasm core first. Use a fresh output directory.

```sh
bash tools/cargo.sh build --release --locked -p geoda-plot-core --example study
bash tools/cargo.sh build --release --locked -p geoda-plot-core --target wasm32-unknown-unknown
mkdir -p runs/classroom
node tests/integration/spatial-pca.cjs runs/classroom
```

## ItalyBanks

Use the ten 2013 indicators and 261 unique IDs. With standardization the first PCA eigenvalue is about 2.98675. The Kaiser rule retains three components. Seven explain approximately 91.63% and eight reach 95%. When comparing scores, align the displayed signs with the saved axes.

Classical MDS has stress about 0.394 and rank correlation about 0.804. The Euclidean and Manhattan SMACOF trials took 421 and 713 iterations respectively. Building six-neighbor weights from the embedding gives 1,566 directed edges. The geographic intersection has 109 shared edges. Document the tie rule before comparing individual neighbor lists.

For t-SNE keep seed, learning rate, iterations, theta and compatibility settings together. Compare start and end coordinates separately from KL and neighborhood retention. The [M11 discrepancy](m11-large-samples.en.md) and [M12 coordinate checks](m12-brushing-and-clustering.en.md) used specific builds. For HDBSCAN, the current-order and classic-order trees can differ on equal-length edges. Use **Classic GeoDa tie order** for Figure 20.18 and inspect group five for 19 banks. **GeoDa legacy scores** controls scoring independently.

## Spatial clustering and projections

In Ceará, projecting vertices before computing polygon centroids can change a coordinate-only solution. The classic sample used a custom Mercator projection with standard parallel 2° S and central meridian 43° W. Its local ID 4330 should not be interpreted as an EPSG identifier. Under Z standardization, two coordinate columns alongside six attributes contribute 2/8 of the total sum of squares. One contributes 1/7.

In the [SKATER reference](../../tests/reference/regional_clustering.py), a ten-member minimum already prevented a 14-region solution on the recorded tree. This is a statement about the remaining cuts. Another tree or earlier partition can have different feasible solutions.

In Arizona the recorded population for Navajo County (10) is 77,658. Counties 12, 4 and 10 sum to 234,253. Adding adjacent county 5 raises the total to 260,807. Verify the threshold before comparing enclave assignment costs. See the [enclave calculation](../../tests/reference/enclave_assignment.py).

## Solver and validation differences

| Comparison | Recorded values and interpretation |
|---|---|
| [AZP annealing](../../tests/reference/annealing.py) | With CLschc initialization the standard, serial-compatible and printed final objectives were 549.59651, 545.53676 and 545.063. Retain all three. |
| [max-p](../../tests/reference/maxp_growth.py) | At 10%, 5% and 3% the serial ratios were 0.254543, 0.381629 and 0.437396. At 5% candidate 18 improved from 841.32417 to 678.97096. The last candidate’s initial 933.10787 describes another start. |
| Connectedness | For the first SAinit group, 23 steps divided by 96 members gives 0.2396. The printed 22 and 82 give 0.2683. |
| Adjusted Rand index | With pair counts N00, N01, N10 and N11, the numerator is `2 × (N00 × N11 − N01 × N10)`. K Means versus SKATER gives 0.061792, rounded to 0.062. |
| [Pooled rates](../../tests/reference/pooled_rates.py) | A denominator floor of 100,000 flags existing regions. It does not rerun partitioning. A rate above the overall rate does not establish significance. |

Use the [saved exercises](textbook.en.md#v2-c12) to reproduce group comparisons. Keep the exact membership list with every score.
