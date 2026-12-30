# M12 · Moving brushes, regional constraints and t-SNE

[Documentation](README.en.md) · [简体中文](m12-brushing-and-clustering.md)

## Move a selection

Open Guerry, choose `Litercy` and compute Local Moran with Queen weights. Repeat the following in the map, scatter plot, histogram, Moran plot, cluster map and significance map.

1. Draw a rectangle and release. Drag inside to move it. Click inside without moving to keep the selection. Drag outside to start again, or hold Shift outside to add.
2. Cancel during a drag to restore the previous brush. Right-click to dismiss the box and retain the selection. Escape cancels a drag or clears a selection.
3. Compare the table keys and each bin count. A box above a histogram bar misses that bar. The recorded polygon brush uses mean vertex centers, while a click can hit the polygon interior.

The [desktop](results/m12/native-brush12.json) and [web](results/m12/web-brush12.json) traces each contain 126 states. Nine other windows followed 77 → 0 → 77 → 0 for select, move away, cancel and clear.

## Compare constraints

Open Chicago. In [AZP](results/m12/regions-azp.png) try four Queen-connected regions with 5–26 members and summed `medinc` between 200,000 and 1,830,000. Constraints use original units. The objective uses transformed inputs. Summing medians here is a test condition with no household-income interpretation.

In [max-p](results/m12/regions-maxp.png) start at minimum size six and compare tabu and annealing. Inspect membership and totals under **Check constraints**. The three runs yielded 12, 10 and 12 regions. An infeasible minimum of 1,000 must clear previous results and disable export.

## Interpret exact comparisons

The [five trials](results/m12/tsne12.json) cover three Chicago and two county-panel configurations. First and last coordinate hashes matched without alignment. Two one-step floating-point perturbations were rejected. Other builds and input settings need separate comparisons.

Run `npm run test:advanced12` for the focused suite. Review [M12](results/m12/m12.json), [timings](results/m12/performance.json), [first failure](results/m12/candidate1.json) and [interrupted trial](results/m12/supplement.json) separately. The [M13 entry](results/m12/m13-start.json) transfers regionalization to Guerry. See [performance guidance](../../README.md#tests-and-benchmarks) before planning a full run.
