# M15 · Spatial operations and the development preview

[Documentation](README.en.md) · [简体中文](m15-spatial-operations.md)

**Status.** The focused checks below cover individual workflows. Full 24-window stability acceptance for M15 remained open. The automatic transition to M16 did not run.

In **Table** choose the input, overlay and fields. Preview the output, create a result layer and trace its members back to source keys. Switch layers, save and reopen the project on the other host. Verify the original layer and the independent selection on the result.

| Guerry operation | Recorded result | Comparison |
|---|---|---|
| Dissolve | Five regions of 17 | Membership, summaries, area and centroid |
| Buffer | 85 features | Planar angular buffers and a separate 1 km WGS84 point test |
| Clip and Intersect | 31 each | Independent geometry operations |
| Union | 112 | 31 shared, 80 left only, one right only |
| Spatial aggregation | 85 | Classic join reference and means |

The [spatial report](results/m15-preview/spatial15.json), [desktop](results/m15-preview/native-data15.json) and [web](results/m15-preview/web-data15.json) cover nine linked states. References include classic C++ calculations and independent GIS checks. The [120,000-row test](results/m15-preview/web-large15.json) retained the last feature even though the preview showed 100 rows and the query display stopped at 100,000. The [GeoPackage check](results/m15-preview/package16.json) used an external conversion.

## Reproduce a textbook result

In Chicago Carjackings (2020) use **Calculator → Date & Time** to extract Month from Date. In **Selection Tool** set both limits to 11. The [November result](results/m15-preview/data16-november.png) has 207 of 1,412 events. Compare the identities as well as the count.

The original [exercise report](results/m15-preview/book16.json) also checked Guerry range selection and a two-variable Chicago PCA and MDS example. It rejected altered IDs, scores and map selections. See [later exercises](textbook.en.md).

Run `npm run test:replay` to review existing evidence and `npm run test:spatial` for focused live checks. The complete stability run requires the [24-window setup](../../README.md#tests-and-benchmarks). A replay gives no new timing measurements.
