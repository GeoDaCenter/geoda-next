# M4 · Spatial weights, Moran’s I and LISA

[Documentation](README.en.md) · [简体中文](spatial.md)

[Workspace](results/lisa-workspace.png) · [Settings](results/lisa-settings.png) · [Three-way comparison](results/m4.json)

1. Open **Guerry → Spatial**. Set `Litercy`, Queen, 999 permutations, seed 12345 and significance 0.05. Choose **Run Moran & LISA**.
2. Brush the upper-right quadrant of the Moran plot. Compare the standard score z with its spatial lag Wz. The selection updates the map, other plots, cluster and significance maps and table. The slope and test still describe the full layer.
3. Sort **Local I** or **p** and click a row to find it on the map. Clear the highlight to see the [original categories](results/lisa-selected.png).
4. Under **Inspect neighbors** enter key `01`. Expect `38`, `39`, `69` and `71`. Inspecting neighbors leaves the committed selection intact. Match IDs and order before using exported GAL or GWT elsewhere.
5. [Save and reopen](projects.en.md) on the other host. Check the analysis configuration and selected keys.

## Reference values

The M4 fixture uses 85 rows in source order. Queen and Rook both give 420 directed edges, two to eight neighbors per row. A corner-only fixture distinguishes the two rules. These runs used 999 global permutations and 999 conditional permutations per row.

| Variable | Weights | Seed | α | Global I | Pseudo-p | HH / LL / LH / HL | Nonsignificant |
|---|---|---:|---:|---:|---:|---|---:|
| Litercy | Queen | 12345 | .05 | .717605262809136 | .001 | 18 / 20 / 0 / 0 | 47 |
| Crm_prs | Rook | 54321 | .01 | .411459718312980 | .001 | 4 / 5 / 0 / 0 | 76 |
| MainCty | Queen | 12345 | .05 | .027142857142857 | .289 | 65 / 0 / 1 / 1 | 18 |

The M4 comparison used sample standard deviations, row-standardized weights and Local I = z × Wz. Conditional sampling holds the target fixed and draws other rows without replacement. For B draws and count c, pseudo-p = (1 + min(c, B − c)) / (B + 1). A row passes at p ≤ α. The classic tie rule assigned zero z or Wz to HH in this fixture.

The [comparison script](../../tests/integration/check-reference-parity.cjs) checks [frozen classic results](../../tests/reference/guerry-legacy.json) with absolute tolerance 1e-12 and exact counts, labels, p-values and draw fingerprints. The test used exact vertices for Queen and complete shared edges for Rook. Distance weights, general weighted GWT, missing values and islands require separate evidence. See [later exercises](textbook.en.md#v1-c16).

Run `npm run test:m4` under the [foreground test requirements](../../README.md#tests-and-benchmarks). The next [Chicago OLS check](results/m5-start.json) uses 77 community areas.
