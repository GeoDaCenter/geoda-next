# Feature coverage and evidence

[Documentation](README.en.md) · [简体中文](coverage.md)

Choose a workflow in the [Cheat Sheet crosswalk](cheatsheet-plan.en.md), find its [classic toolbar entry](classic-ui-audit.en.md), then check the [exercise and report](textbook.en.md). The books describe GeoDa 1.22 workflows. Menus and computations can vary by build. Record the version used for each comparison.

| ID | Workflow | Check |
|---|---|---|
| UX01 | [Open, close and focus windows](models.en.md) | Close one plot. Other views should still accept selections. |
| UX02 | [Four-way linking](parity.en.md) | Check all 12 source-target pairs by row key. |
| UX03 | [Time, projection and export](projects.en.md) | Preserve keys, time groups and missing values across a round trip. |
| MAP01 | [Map layers and legends](map-tools.en.md) | Test holes, multipart shapes, overlapping layers and boundaries. |
| PLOT01 | [Exploratory plots](m7-classroom.en.md) | Compare bin membership with ties and missing values. |
| W01 | [Weights](spatial.en.md) | Inspect neighbors, isolates, normalization and ordering. |
| ESDA01 | [Spatial association](volume1-advanced-audit.en.md) | Compare labels and p-values with fixed permutations. |
| CL01 | [Clustering and regionalization](volume2-audit.en.md) | Check membership, connectivity, objective and seed. |
| REG01 | [Regression](regression-acceptance.md) | Compare coefficients, likelihood and standard errors against independent values. |
| API01 | [MCP and WebMCP](map-tools.en.md) | Compare inputs, results, permissions and errors with the same action in the UI. |

For each command record the ID, classic menu path, dataset hash, variables, weights, missing-data and randomization rules, steps, expected values, independent reference, host-specific results, remaining differences and fallback. Follow the [comparison procedure](classic-development.en.md).
