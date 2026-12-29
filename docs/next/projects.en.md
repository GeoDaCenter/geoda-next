# Opening, saving and exchanging projects

[Documentation](README.en.md) · [简体中文](projects.md)

## Move a project between desktop and web

1. Open Guerry and choose **+ Layer**. For CSV, confirm the delimiter, unique ID and optional coordinates. Without coordinates, use the table and charts.
2. Put the foreground layer first. Adjust visibility and opacity, then use **Fit** to show the spatial layers. For areas outside the western European sample tiles, select **Base Map → Natural Earth · World**.
3. Select different rows on each layer. Check the active table when you switch. Equal IDs in different layers do not automatically link.
4. Choose **File → Save Project** and save a new `.gda`. On the web, locate the download. Open that file on the other platform with **Open → File → Browse**. Check layer order, active layer, selections, weights, table sort, time and map settings. Review hidden layers and fields before sharing.

## Identify the file you have

| Format | Procedure |
|---|---|
| GeoDa Next DuckDB `.gda` | Open the single database. It contains the loaded data, geometry, edits, keys and settings. |
| Earlier Next `.gdan` | Open directly and save a new database. Historical reports use this extension. |
| Classic GeoDa XML `.gda` | Drop or browse for the project under **Open → File**. Supply the single GeoJSON and referenced GAL or GWT files together or when prompted. Paths in XML alone do not authorize reads. The importer supports custom classifications and numeric time groups with fields for every period. It starts at the first period. Settings and weights together are limited to 256 KiB. |
| Export for classic GeoDa | Use **File → Export Legacy GeoDa XML** for one layer’s classifications and time groups. Save the matching GeoJSON separately. XML omits selections, data and weights. Classic GeoDa cannot open the Next database directly. |

## Retained state and limits

Projects retain layer visibility, opacity, links, selections, map camera, classification, weights, time groups and current period. Committed spatial analyses are recomputed. Table layouts include sort, page, column order, visibility and widths. Structural changes may reset the layout. [Online basemaps](map-tools.en.md) require renewed permission.

Each layer can retain up to 16 configured windows. Positions adapt to available displays. Supported multivariate and cluster views restore automatically with all required fields, up to 1,000 rows and 32 variables. Larger analyses may need confirmation. Undo history, source-file bytes, uncommitted dialogs and temporary SQL tables stay outside the snapshot. Limits are 20 layers, a 384 MiB core snapshot and a 512 MiB database. Allow extra memory for encoding and verification.

UTF-8 CSV and TSV need headers and a numeric column. Comma, semicolon, tab and pipe separators are supported. Empty fields are missing. Preserve leading zeros in identifiers. Invalid coordinates in selected coordinate fields fail the import. For Shapefiles keep the DBF with the SHP and include PRJ and CPG when available. Supported projections include EPSG:4326, EPSG:3857 and WGS84 UTM zones in both hemispheres. Supply X before Y. Map geometry uses WGS84 and displays in Web Mercator within about ±85.05° latitude.

## Inspect a database read-only

Version 1 uses `gda_project`, `gda_layers` and `gda_features`. Attribute order follows `dataset.columns`. Slots start at zero. Direct edits can invalidate the [core checksums](../../crates/core/src/project.rs).

```sql
SELECT layer_id, layer_name, count(*) AS observations
FROM gda_layers JOIN gda_features USING (layer_id)
GROUP BY layer_id, layer_name ORDER BY layer_id;

SELECT slot, row_key, attributes, geometry
FROM gda_features WHERE layer_id = 0 ORDER BY slot LIMIT 3;
```

The [database adapter](../../apps/shared/project-db.cjs) verifies a readback before desktop replacement or browser download. See the [round trip](results/book138/book138.json), [XML tests](results/book137/book137.json) and [failure tests](../../tests/integration/project-db.cjs). The Chicago example restores 207 events linked to 55 community areas. The [original M3 test](results/m3.json) checked two layers, the [restored map](results/guerry-layers.png) and worker restart. [M4](results/m4-start.json) then rebuilt contiguity from the restored polygons.
