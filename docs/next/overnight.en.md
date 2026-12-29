# Textbook development log · December 18–19, 2026

[Documentation](README.en.md) · [简体中文](overnight.md)

This historical record starts at revision `2f3081b`. The work focused on individual textbook examples and excluded window stress tests. The original session instructions and deadlines applied only to that run. See the [current exercise index](textbook.en.md) for updated coverage.

## Live verification on December 29, 2026

All **121 [registered batches](../../tests/lessons/batches.json)** passed on desktop and web with fresh calculations. The checks covered 187 exercises and 1,277 negative controls. All 384 required PNG captures decoded and contained visible variation. The extra negative control checks the integer field list in the co-location picker, including fields absent from the first row.

This run used occluded Electron windows and headless Chrome with WebGPU. We ran the calculation and UI stages separately, repeated affected visits after fixes, and verified the final evidence for every batch. The original archive remains available for replay.

To repeat the full workflow, run `npm run test:book -- --ui-occluded`. The runner prints the new results directory. To recheck one batch, pass that directory to its gate, for example `python3 -B tools/book81_gate.py runs/textbook-XXXXXXXX require`.

## Archive replay status

On December 28, 2026, `npm run test:replay` passed **all 121 [listed batches](../../tests/lessons/batches.json)**, including 187 exercise checks and 1,276 negative controls. The original reports, screenshots and UI captures are unchanged. This run used recorded interactions.

The initial review found 12 failures. Two changes restored reproducibility.

- **Batches 19, 31, 36, 112, 125 and 140** captured earlier versions of Map Movie, toolbar menus, map colors, conditional plots and variable selection. Replay uses the earlier expectations only when both the desktop and web files match the [recorded checksums](../../tools/book_replay.py). Fresh UI runs always use current expectations.
- **Batches 39, 64, 72, 80, 84 and 127** depended on floating-point rounding. The checks now reproduce the original addition order and bounding-box calculation. Reconstructed reports must still match exactly.

To check one batch, run `python3 -B tools/book19_gate.py docs/next/results/book19 require` with the same batch number in both paths.

## First examples

The initial inventory identified 489 numbered entries in Volume I and 209 in Volume II. Seven distinct datasets were compared column by column. [Batch 17](results/book17/book17.json) covered sample selection, sorting, calculator operations, a 10 × 5 grid, joins and aggregation. Grouping 77 Chicago communities by `districtno` produced nine districts. Totals for 2000, 2010 and 2020 were 2,895,668, 2,695,598 and 2,708,500.

For ItalyBanks the first seven principal components explained about 91.63%. Eight were needed for 95%. Follow-up work compared classical scaling, Euclidean and Manhattan SMACOF, neighbor matching and contributions. See [Volume II replication notes](volume2-notes.en.md).

## Progress by checkpoint

| Local time (MST) | Work recorded |
|---|---|
| 22:25–23:54 | Cross-check imports, field edits, export, maps, plots, spatial weights and initial clustering cases on both hosts. |
| 00:08–00:49 | Establish an example per chapter. Extend linked interactions, map output, classification and inference. |
| 01:07–01:48 | Add row-level checks, downloadable inputs, multiple comparisons and clustering steps. Recompute through [batch 64](results/book64/book64.json). |
| 01:51–02:53 | Extend coverage through [batch 97](results/book97/book97.json) with 17 exercise inputs. |
| 03:09–03:37 | Reach [batch 120](results/book120/book120.json), 161 exercises and 607 directly cited entries at that checkpoint. |

The final checkpoint included GML round trips, 90 matching values in a merge, 58 accented Ceará names, XML classifications and a 206-row Oaxaca selection. Historical project-format notes predate the current [DuckDB project guide](projects.en.md).

Later reports bring direct citations to 615. Run `npm run test:book:replay` to verify the archive, `npm run test:book` for new calculations or `npm run test:book -- --ui` for a fresh interface run. Record each mode separately.
