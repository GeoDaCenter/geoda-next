# M7 · Classroom examples and linked rendering

[Documentation](README.en.md) · [简体中文](m7-classroom.md)

Open the [chapter exercises](lessons.en.md) and try Chicago in six Explore windows. Compare a box plot, parallel coordinates, a [scatter plot matrix](results/m7/matrix.png), conditional plot, 3D scatter plot and LOWESS. Brush in each plot, select one row from the table and clear it. Check that the same keys appear on the map and in local statistics.

## What the renderer shares

The [geometry encoder](../../apps/shared/plot-geometry.ts), [WebGPU pipeline](../../apps/shared/plot-gpu.ts) and [shader](../../apps/shared/plot-gpu.wgsl) associate marks with source slots. Brushing changes masks and bin counts. Changing variables, facets, rotation or dimensions can require new geometry. The CPU handles layout, hit testing, projection and depth sorting. Canvas 2D draws text and the brush and supplies a fallback.

The [pixel checks](results/m7/plots.json) include selection, clearing and device loss. The [menu check](results/m7/teaching.json) and [chapter calculations](results/m7/lessons.json) test different behavior.

## Repeated window content

| Host | M6 → M7 P95 | M7 active / peak memory | M7 delivered |
|---|---|---|---:|
| Desktop | 40.019 → 8.672 ms | 489.90 / 534.26 MiB | 10,800 |
| Web | 17.633 → 19.333 ms | 912.63 / 1,068.57 MiB | 10,800 |

See the [comparison](results/m7/m7.json), [individual rounds](results/m7/multi.json) and [surface readbacks](results/m7/native-surfaces.json). Repeated content can reuse drawing work. [M8](m8-rendering.en.md) measured distinct views. The [first six-plot trial](results/m7/m8-start.json) used 100,000 observations with two extra coordinate fields.

For a full rerun follow the [foreground requirements](../../README.md#tests-and-benchmarks) and use `GEODA_ALLOW_24_WINDOWS=1 npm run test:m7`.
