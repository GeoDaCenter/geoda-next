# M13 prototype · Arrow, GeoArrow and DuckDB Spatial

[Documentation](README.en.md) · [简体中文](arrow-and-duckdb.md)

The [Python probe](../../tests/integration/arrow_spatial.py) tested a data model before the [application integration](m13-spatial-sql.en.md). The goal was to share immutable typed data across queries and plots while keeping interactive selection in Rust. A brush updates a mask without rebuilding a table or running SQL on every move.

## Reproduce the experiment

The [archived run](results/m12/arrow-spatial.json) used PyArrow 21.0.0, DuckDB 1.4.4 with Spatial installed and Shapely 2.0.7. With these optional dependencies run `python3 tests/integration/arrow_spatial.py` from the repository root.

| Check | Observation |
|---|---|
| Export and import through Arrow C Data, then slice at a nonzero offset | Five buffer addresses and geometry metadata survived. Keep 85 CODE_DE keys as strings so `01` retains its zero. |
| Register GeoArrow WKB with CRS and convert BLOBs with `ST_GeomFromWKB` | Reversed representative points matched all 85 polygons with `ST_Within`. Sorted output allocated new numeric buffers. |
| Self-join with `ST_Intersects`, excluding self | The 420 directed pairs matched Queen on this sample. Other geometries can intersect without satisfying that adjacency rule. |
| Select source keys 01 and 75 | Six result rows mapped back to the same two keys after deduplication. |

This probe establishes local interoperability. Browser copies, IPC and materialization have separate costs. Test nulls independently of NaN, key order across batches and snapshot lifetime. See [streamed export measurements](m14-data-management.en.md).
