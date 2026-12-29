# M5–M6 · Chicago regression, plots and clusters

[Documentation](README.en.md) · [简体中文](models.md)

Open **File → Sample Data → Chicago Community Areas** or use **Sample Data** on the web. The [sample](../../assets/demo/Chicago.geojson) contains 77 community areas and a subset of the original fields.

## Fit three models

In **Regression → Regression** choose `medinc` as the dependent variable. Select `unemprt` and `lt_high` as covariates, include an intercept and use Queen weights. Run each model in turn.

| Model and statistic | Classic GeoDa | M5 desktop and web | Log likelihood |
|---|---:|---:|---:|
| [OLS](results/chicago-ols.png) R² | 0.731118665952 | 0.731118665952 | −843.942773 |
| [Spatial lag](results/chicago-lag.png) ρ | 0.345603637770 | 0.345603699367 | −838.371744 |
| [Spatial error](results/chicago-error.png) λ | 0.560919682510 | 0.560919765696 | −836.459985 |

Inspect residual diagnostics, likelihood, AIC and Schwarz criterion. Spatial diagnostics require weights. The White test needs a sufficiently large full-rank auxiliary design. In the lag model distinguish reduced-form prediction errors from innovation residuals. Click a residual and check the map and table. The fitted sample stays fixed during selection.

## Follow the same observations

- Open a [box plot](results/chicago-box.png) of `medinc` and change the hinge. Compare [parallel coordinates](results/chicago-pcp.png), a [matrix](results/chicago-matrix.png) and [conditional panels](results/chicago-conditional.png). Brush an off-diagonal plot and inspect the diagonal histograms.
- In [3D](results/chicago-3d.png) switch from Rotate to Brush. In [LOWESS](results/chicago-lowess.png) use `unemprt` on X and `medinc` on Y.
- Under **Clusters** use `unemprt` and `lt_high` for three groups. Compare [K Means](results/chicago-kmeans.png) and [Ward](results/chicago-ward.png) by member keys. See [chapter exercises](lessons.en.md) for a label-independent comparison.

The [M5 report](results/m5.json) uses [classic calculations](../../tests/reference/chicago-legacy.json). [M6](results/m6-start.json) begins project safety checks. For current model capabilities, persistence and limitations see [regression acceptance](regression-acceptance.md).
