# M9 · Chapter walkthroughs and box maps

[Documentation](README.en.md) · [简体中文](m9-chapter-walkthroughs.md)

M9 added 22 UI walkthroughs to the earlier 11. The [desktop](results/m9/native-chapters.json) and [web](results/m9/web-chapters.json) reports contain the recorded actions. Each chapter has a specific example. Consult the [current exercise index](textbook.en.md) for later additions.

## Reproduce the Guerry box map

1. Choose `Donatns` and **Box Map** with a 1.5 hinge. Click **Upper outlier**. Check keys `14` and `29`.
2. Select `79` in the table. The fifth legend class should show one selection.
3. Clear, switch to a hinge of 3 and check that only `14` exceeds the upper fence. Compare a box plot of the same field.

| Hinge | Lower / upper fence | Q1 / median / Q3 | Six class counts |
|---|---|---|---|
| 1.5 | −5248 / 17936 | 3446 / 4964 / 9242 | 0, 21, 21, 22, 19, 2 |
| 3 | −13942 / 26630 | 3446 / 4964 / 9242 | 0, 21, 21, 22, 20, 1 |

[Desktop keys](results/m9/native-box.json) · [Web keys](results/m9/web-box.json)

## Additional exercises

Compare a [raw rate](results/m9/rate.png) with [change over time](results/m9/change.png). Try [PCA](results/m9/pca.png) and [DBSCAN*](results/m9/dbscan.png). Select a result group and then select a single row in the table. Changing inputs should clear stale results. See [M10](m10-advanced-exercises.en.md) for smoothing and parameter comparisons.

The [summary](results/m9/m9.json), [performance data](results/m9/performance.json) and [next-stage trial](results/m9/m10-start.json) are archived. Full reruns require a [foreground session](../../README.md#tests-and-benchmarks) with `GEODA_ALLOW_24_WINDOWS=1 npm run test:m9`.
