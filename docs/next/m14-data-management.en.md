# M14 · Data management, calculated fields and joins

[Documentation](README.en.md) · [简体中文](m14-data-management.md)

Open Guerry and choose **Table**. The same tools are available from the browser table panel.

1. In **Data Manager** inspect `geoda`, project layers and temporary relations. Open an overlay and inspect its schema and geometry. To retain a layer, use **+ Layer** and save the project. Closing the editor or switching data can clear the temporary session.
2. In **Calculator** create `CrimeRatio` with `Crm_prs / Litercy`. This is a division exercise. Check that key `01` gives about 780.27027 in the [preview](results/m14/data14-calculator.png). Select `75` and verify the linked views before applying. For denominators that can be zero use `NULLIF(denominator, 0)`.
3. In **Spatial Join** join the active layer to itself with **Intersects**. Average `Litercy` into `LocalMean`. The [preview](results/m14/data14-join.png) for `01` includes itself and four neighbors. Its mean is 43.2. The neighbors-only lag is 44.75.
4. Run the query below. Create a layer called **Literacy summary**, [preview](results/m14/data14-layer.png) and apply. The source key recovers geometry and carries over matching selections.

```sql
SELECT __geoda_id, Litercy, Crm_prs, CrimeRatio, LocalMean
FROM geoda
ORDER BY 1
```

5. On the new layer count intersections with `layer_1` into `Matches`. Select `02`, save a new [project](projects.en.md) and reopen it. Check `02` on the new layer and `75` on the original. Later selections are independent.

## Evidence and limits

Compare [desktop](results/m14/native-data14.json), [web](results/m14/web-data14.json) and [classic values](../../tests/reference/data14-legacy.json). The [summary](results/m14/m14.json) includes ten linked states and five negative controls. Run `npm run test:data` for focused checks.

The [Arrow export test](results/m14/batch14.json) measured additional Rust heap excluding the input. At 100,000 rows 13 batches reduced peak allocation from 15.56 to 0.81 MiB. At 200,000 rows 25 batches reduced it from 31.44 to 0.81 MiB. Guerry fit in one batch. See the [failed timing comparison](results/m14/before14.json), [final measurements](results/m14/performance.json) and [M15 entry](results/m14/m15-start.json).
