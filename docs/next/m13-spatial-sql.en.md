# M13 · Spatial files and linked SQL queries

[Documentation](README.en.md) · [简体中文](m13-spatial-sql.md)

## Query Guerry

Choose **Table → SQL Editor → Neighbors**. Run the query. Expect 420 directed pairs from 85 areas. Click the first row of page five. Three rows have source key `86` and one polygon lights up. Brush the map, then return to the table to check the same selection.

The active layer is `geoda`. Use **Open file** for `overlay` or **+ Layer** for a project layer such as `layer_1`. Recheck the names after a layer change. [Spatial join screenshot](results/m13/sql-join.png)

Find the polygon containing Paris. Longitude comes first. Expect Seine, key `75`.

```sql
SELECT __geoda_id, Dprtmnt
FROM geoda
WHERE ST_Within(ST_Point(2.35, 48.855), geometry)
```

Keep all the keys in a group. Selecting region C should highlight 17 areas.

```sql
SELECT Region, count(*) AS n, avg(Litercy) AS mean_literacy,
       list(__geoda_id ORDER BY __geoda_id) AS __geoda_ids
FROM geoda
GROUP BY Region ORDER BY Region
```

For a polygon overlay, alias the second key to keep one unambiguous source.

```sql
SELECT a.__geoda_id, b.__geoda_id AS related_key
FROM geoda a JOIN layer_1 b
  ON ST_Within(ST_PointOnSurface(a.geometry), b.geometry)
ORDER BY 1, 2
```

Use exactly one link column, `__geoda_id` for a single row or `__geoda_ids` for a group. Preserve string keys including leading zeros. Missing, ambiguous or unknown keys can leave results view-only. **Select results** deduplicates linked keys on the returned page. Verify the query’s provenance yourself when computing keys.

## Limits of the M13 experiment

Desktop used a native DuckDB subprocess and web used a SQL worker. Both materialized a session copy on demand. Closing, cancelling or switching inputs could reset temporary changes. The recorded configuration allowed 120 seconds per query, 512 MB of database memory and 100,000 displayed rows in pages of 100. Limit large results explicitly because the web worker can materialize more than it displays.

The [format check](results/m13/sql-pair.json) covered GeoJSON, Shapefile with sidecars, GeoPackage, FlatGeobuf and KML. The M13 path tested one source up to 64 MiB and one geometry column. KML coverage was limited to geometry and extent. Check CRS before measuring distances or areas. Planar functions on geographic coordinates use angular units. Use trusted files and SQL.

The [Arrow probe](results/m13/arrow13.json) found shared buffers for 33/33 Guerry and 6/6 Points slices. Transport and SQL can still copy data. See [design experiment](arrow-and-duckdb.en.md) and [M14](m14-data-management.en.md).

Run `npm run test:sql` with Chrome and ogr2ogr. Compare [desktop](results/m13/native-sql13.json), [web](results/m13/web-sql13.json), [summary](results/m13/m13.json) and the [next exercise](results/m13/m14-start.json).
