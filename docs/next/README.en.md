# GeoDa Next documentation

[Project home](../../README.md) · [简体中文](README.md)

**New to GeoDa Next?** Follow the [build and launch instructions](../../README.md) for a source checkout or the [Teaching Preview guide](teaching-preview.en.md) for a packaged copy. The preview targets Apple Silicon Macs and Chrome with WebGPU. Choose English in **Open → Textbook** or **Preferences → System → Language**.

## Work with data

| I want to… | Start here |
|---|---|
| Select the same records across maps, charts and tables | [Guerry walkthrough](guerry.en.md) · [Brushing and recovery](continuous.en.md) |
| Import data, add layers or exchange a project | [Projects and formats](projects.en.md) · [SQL and spatial files](m13-spatial-sql.en.md) · [Calculator and joins](m14-data-management.en.md) |
| Style a map or automate the workspace | [Maps, MCP and WebMCP](map-tools.en.md) |
| Construct weights and interpret a cluster map | [Moran’s I and LISA](spatial.en.md) |
| Fit models and compare groups | [Chicago walkthrough](models.en.md) · [Compare OLS and spatial models](regression-acceptance.md#choose-and-compare-models) · [Regression acceptance](regression-acceptance.md) |

## Teach or reproduce an example

The [textbook index](textbook.en.md) connects 161 exercises in 33 chapters to the original sections and archived reports. Start with the **sample and menu** in each exercise. Compare your answer using the same variables, weights and seed.

- [Volume I, chapters 1–7](volume1-basic-audit.en.md) covers data preparation, mapping and exploratory plots.
- [Volume I, chapters 8–20](volume1-advanced-audit.en.md) covers multivariate plots, time, spatial dependence and density clustering.
- [Volume II review](volume2-audit.en.md) and [replication notes](volume2-notes.en.md) cover dimension reduction, clustering and regionalization.
- [Cheat Sheet crosswalk](cheatsheet-plan.en.md) maps 61 workbook destinations to commands. The [classic interface audit](classic-ui-audit.en.md) tracks tests by toolbar position and phase.
- [Teaching projects](results/teaching-preview/projects.json) · [45-round session](results/teaching-preview/lesson45.json) · [Offline recovery](results/teaching-preview/offline.json) · [Package manifest](results/teaching-preview/preview.json)

## Develop and verify

Read the [architecture](architecture.en.md), [selection contracts](interfaces.en.md) and [TypeScript guide](typescript.md) before modifying shared behavior. Use the [feature inventory](coverage.en.md) and [classic comparison procedure](classic-development.en.md) to identify a reproducible test. See [Publishing the web app](web-release.md) for release checks.

| Regression topic | Reference |
|---|---|
| Baseline, spatial lag and error | [Shared implementation](regression-baseline.md) · [Sparse models](regression-sparse.md) |
| Spatially lagged X, instruments and GMM | [SLX, TSLS and GM_Lag](regression-spatial-estimators.md) · [IV and spatial error GMM](regression-gmm.md) |
| Other estimators and data generation | [Regimes, Probit, nonlinear SLX and panels](regression-regimes-and-panels.md) · [Extensions](regression-extended.md) · [Simulation](regression-simulation.md) |

The [delivery plan](delivery.en.md), [interactive board](board.en.html) and [verification criteria](verification.en.md) describe the original design and proposed targets. For implementation details, see the [core](../../crates/core/README.md), [bindings](../../bindings/README.md) and [sample previews](../../assets/samples/README.md).

## Read the development record

These international editions summarize the original investigations. The Chinese links retain the full engineering logs. Archived HTML workbooks and screenshots show the versions tested at the time. Use the current [English exercises](textbook.en.md) for teaching.

| Stage | Experiments |
|---|---|
| M1–M3 | [Four views](guerry.en.md) · [Cross-platform comparison](parity.en.md) · [Continuous input](continuous.en.md) · [Project exchange](projects.en.md) |
| M4–M6 | [Spatial statistics](spatial.en.md) · [Regression](models.en.md) · [Chapter exercises](lessons.en.md) · [Candidate build](m6-teaching-preview.en.md) |
| M7–M9 | [Linked windows](m7-classroom.en.md) · [Independent rendering](m8-rendering.en.md) · [Chapter walkthroughs](m9-chapter-walkthroughs.en.md) |
| M10–M12 | [Advanced examples](m10-advanced-exercises.en.md) · [Larger samples](m11-large-samples.en.md) · [Moving brushes and regional constraints](m12-brushing-and-clustering.en.md) |
| M13–M15 | [Data experiment](arrow-and-duckdb.en.md) · [Spatial queries](m13-spatial-sql.en.md) · [Data management](m14-data-management.en.md) · [Development preview](m15-spatial-operations.en.md) · [Textbook verification log](overnight.en.md) |

## Maintain these pages

Keep Chinese source filenames stable. Add a sibling `name.en.md` for each Chinese guide and link the two languages under their titles. English-only references use their original paths. Run these commands from the repository root.

```sh
python3 docs/next/check.py
node tools/textbook.mts check
node tools/teaching-audit.mts
```

After updating lesson data, run `node tools/textbook.mts write` to rebuild both indexes. After editing the board plan, board template or timeline template, run `python3 docs/next/check.py --write`. Review the generated changes and repeat the checks. These commands check documentation and archived evidence. See the [test guide](../../README.md#tests-and-benchmarks) for live verification.
