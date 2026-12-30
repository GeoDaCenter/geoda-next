# M8 · Independent rendering and sustained brushing

[Documentation](README.en.md) · [简体中文](m8-rendering.md)

The [view configuration](../../tests/integration/views.json) fixes eight map cameras, eight scatter pairs, seven histograms and one table. The native toolbar is separate. Unlike the [M7 layout](m7-classroom.en.md), different views require different images. Start brushing in the first scatter plot and compare the selected keys and bin counts across all views.

| Host | P50 / P95 / P99 in ms | Active / peak in MiB | Delivered / coalesced |
|---|---|---|---|
| Desktop | 15.619 / 18.538 / 19.533 | 578.44 / 608.34 | 10,800 / 0 |
| Web | 12.233 / 18.100 / 22.400 | 927.13 / 1,100.81 | 10,800 / 0 |

The [first candidate](results/m8/first-candidate.json) coalesced 149 desktop events. The [second candidate](results/m8/second-candidate.json) introduced queue callbacks and web command reuse. Read the [final report](results/m8/m8.json) alongside [per-round timings](results/m8/performance.json) and [memory samples](results/m8/multi.json). Check the final 30 seconds separately for sustained slowdown.

## Repeat the right test

Use `npm run test:perf -- --plan` to assess scope. Reserve `GEODA_ALLOW_24_WINDOWS=1 npm run test:m8` for a [foreground session](../../README.md#tests-and-benchmarks). For rendering changes compare [desktop](results/m8/native-hetero.json), [web](results/m8/web-hetero.json) and [dense plots](results/m8/dense-plots.json). For classroom changes inspect [lesson results](results/m8/lessons.json) and the [Guerry Box Map](results/m8/m9-start.json). The [local package test](results/m8/mac.json) covered update and rollback.
