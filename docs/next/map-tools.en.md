# Map windows, MCP and WebMCP

[Documentation](README.en.md) · [简体中文](map-tools.md)

Right-click the map and choose **Layers & style…** to change the active layer, variable or classification. Use the [map toolbar](results/map141/dark.png) for selection, zoom, pan, overlays and basemaps. On the web, closing the main map preserves the workspace. Use **Map → Show Map** to restore it.

## Colors and basemaps

Open **Legend Options → Color scheme**. Search the [24 presets](results/map141/picker141.png), preview with the arrow keys and press Enter. Edit [individual colors](results/map141/palette141.png) or reverse the palette. Check that class boundaries, missing-value color and selection stay fixed. Choose **OK** to apply or **Cancel** to discard.

**Base Map** offers offline Natural Earth coverage and a western European tile sample. [Online themes](results/map141/basemap141.png) include Positron, Liberty, Bright and Dark. MapLibre requests styles, tiles, fonts and icons from [OpenFreeMap](https://openfreemap.org/quick_start/). Tile requests reveal the approximate map extent. Data attribution includes [OpenMapTiles](https://openmaptiles.org/) and [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).

Natural Earth fills gaps while tiles load or the network is unavailable. Exports retain the loaded image and attribution. Reopening a project restores the theme offline. Use **Connect to OpenFreeMap** to authorize online access again.

## Connect a trusted client

Desktop MCP is opt-in. From a built checkout start `npm run start:maps` or `"./GeoDa Next.command" --map-mcp`. Use Node 24 and replace the example path with the absolute path to [map-mcp.cjs](../../tools/map-mcp.cjs). Choose the configuration format used by your client.

```json
{
  "mcpServers": {
    "geoda-next": {
      "command": "node",
      "args": ["/path/to/geoda-next/tools/map-mcp.cjs"]
    }
  }
}
```

```toml
[mcp_servers.geoda-next]
command = "node"
args = ["/path/to/geoda-next/tools/map-mcp.cjs"]
```

The adapter uses a private local Unix socket. Other local processes with access to that directory can also call the tools. Set `GEODA_MAP_PID` when several enabled instances are running. Quit the app to stop the connection. A client can inspect attributes, edit cells, change selections and manage analysis windows. Save the project in the application to keep changes.

On a WebMCP-capable browser the page registers the shared tools plus `geoda_map_window`. Call it with `{}` to read visibility, `{"visible":false}` to hide the map or `{"visible":true}` to reopen it. Normal controls remain available without WebMCP.

## Read state before changing it

1. Call `geoda_workspace_state` with `{}`. If `empty` is true, choose a listed sample using `geoda_open_sample`. Otherwise work with the active project. Read `geoda_map_state` for the current palette, camera and layers.
2. Use the returned `epoch`, selection `revision`, layer index, `layerId` and window `id`. Values in the examples are illustrative. After a layer change or table mutation fetch fresh versions and window IDs. A delayed response must match the intended layer.
3. Page through `geoda_table_read` for source keys beyond the first 200 selected keys in workspace state. Use `geoda_selection` with the current revision for up to 100 keys per call. Check the returned keys and counts.
4. Compare committed values with `geoda_table_preview` by key. Request page zero and reuse its `previewId` for subsequent 100-row pages. Restart if the preview changes. `totalRows` measures the full column and `totalMatches` measures the filter. The [Oaxaca example](results/preview-views/calculator-page141.png) shows the last page. Applying a preview writes the full result.

## Classroom requests

Each JSON block contains tool arguments. Use `geoda_view_open` for a new view unless a different operation is named. Replace sample versions and IDs before running any request.

### Ceará · Co-location, cartograms and animation

For co-location, select two to 16 integer variables with comparable codes. In this sample 17 municipalities have both codes equal to one. Pass `excludeCodes:[0]` in an update to put shared zeroes in Others. Inspect `summary.matches` and `summary.legend` before saving codes with `geoda_colocation_save`.

```json
{"epoch":"7","kind":"colocation","fields":["zika_d","mic_d"],"coScheme":"unique"}
```

A cartogram uses the size field first and the color field second. The size field must be complete. The linked geographic map has its own window. Inspect circle positions through `geoda_analysis_rows`. These coordinates describe the layout.

```json
{"epoch":"7","kind":"cartogram","fields":["housing","housing"],"style":"box15","cartIterations":200,"linkedMap":true}
```

Use `geoda_custom_breaks` to preview a classification. Expect counts 0, 75, 95, 12 and 2. Change the action to `create` to store the scheme. Use the returned style in a map or cartogram.

```json
{"epoch":"7","action":"preview","field":"sanitation","title":"Services","breaks":[0.4,0.6,0.8,0.9],"colors":["#fffacd","#ffcc55","#e07939","#d04821","#834312"]}
```

Open a movie at the displayed threshold. Cumulative ascending playback includes ties at or below the cutoff. Use the current selection revision.

```json
{"epoch":"7","revision":"0","kind":"movie","fields":["sanitation"],"cutoff":0.536,"cumulative":true}
```

### ItalyBanks · HDBSCAN

The classic order of equal-length edges can change cluster membership. Legacy scoring affects the final branches separately. Compare against [Volume I chapter 20](textbook.en.md#v1-c20).

```json
{"epoch":"7","kind":"hdbscan30","fields":["XKM","YKM"],"minPts":10,"minSize":10,"distance":"euclidean","transform":"raw","tieOrder":"classic","mapSpace":"input"}
```

### Oaxaca and NYC · Multivariate views

Use the Oaxaca car variables in a matrix and a conditional map. Matrix order follows the requested fields. Conditional fields start with horizontal and vertical grouping variables, then the plotted field. Cell counts include empty panels in row order from the upper left.

```json
{"epoch":"7","kind":"matrix","fields":["p_CAR00","p_CAR10","p_CAR20"],"lowess":true,"span":0.4}
```

```json
{"epoch":"7","kind":"conditional","facet":"map","fields":["p_CAR00","p_CAR10","p_CAR20"],"hk":3,"vk":3,"theme":"inline","colorCuts":[10,20]}
```

Use the NYC sample for the next three plots. Bubble size and color can use separate variables. The field list sets the parallel axis order. In 3D, angles are azimuth and elevation in degrees. Projection indices 2, 1 and 0 correspond to XY, XZ and YZ. Specify the box center and size together.

```json
{"epoch":"7","kind":"bubble","fields":["kids2000","pubast00","rent2002"],"colorField":"rent2002","theme":"stddev","scale":0.93,"opacity":0.8}
```

```json
{"epoch":"7","kind":"pcp","fields":["kids2000","pubast00","rent2002"],"showStats":true,"digits":3}
```

```json
{"epoch":"7","kind":"3d","fields":["kids2000","pubast00","rent2002"],"angles":[-50,33],"projectTo":[2],"brushCenter":[0,0,0.4],"brushSize":[1,1,0.2]}
```

### Oaxaca · Local Moran

An empty weights name requests first-order Queen. Use `@rook` for Rook or a name from workspace state. For `@knn` supply count, metric and EPSG. Automatic inference covers up to 1,000 rows and 9,999 permutations. Run larger configurations in the window. Inspect `summary.cutoff` after changing correction.

```json
{"epoch":"7","kind":"lisa26","fields":["p_PHA10"],"weights":"","permutations":999,"seed":123456789,"ranges":6,"threshold":0.05}
```

Use `geoda_lisa_map` with the returned window ID for High-High rows or a significance image. Row pages start at zero and contain up to 100 records. The image is returned to the client.

```json
{"epoch":"7","id":"7/1","map":"cluster","output":"rows","category":1}
```

```json
{"epoch":"7","id":"7/1","map":"significance","output":"png"}
```

For a [conditional map](results/map141/conditional-moran.json), open the view and then use `geoda_lisa_map` on the first cell. The optional scopes `cores`, `neighbors` and `both` compute the full set before filtering by cell or legend. A row query leaves selection unchanged.

```json
{"epoch":"7","kind":"lisa26","fields":["p_PHA10"],"horizontalField":"p_PIND10","hm":"geojenks","hk":2,"significance":false}
```

```json
{"epoch":"7","id":"7/1","map":"cluster","output":"rows","cell":0,"category":1}
```

Compare two statistics by opening a comparison and querying `geoda_lisa_map`. Specifying both category filters returns the intersection. Set `compareKind` to `none` on update to leave comparison mode.

```json
{"epoch":"7","kind":"lisa26","fields":["p_DIS20"],"compareKind":"ebLocal","compareField":"DIS20","compareSecond":"PTOT20","compareMap":"cluster"}
```

```json
{"epoch":"7","id":"7/1","map":"comparison","output":"rows","category":0,"rightCategory":1}
```

### Chicago · Direction, connected cores and neighbors

Use the 791-row Chicago SDOH layer. Open bivariate Moran and reverse the field order to compare directions. For multivariate Geary, use the second request. Read the indicated mutual component with `geoda_lisa_map` in the third request.

```json
{"epoch":"7","kind":"localBi","fields":["ChldPvt14","EP_CROWD"],"weights":"@knn","neighborCount":6,"metric":"euclidean","epsg":3435,"threshold":0.01,"compareKind":"reverse"}
```

```json
{"epoch":"7","kind":"gearyMulti","fields":["ChldPvt14","EP_CROWD","EP_UNINSUR"],"weights":"@knn","neighborCount":6,"metric":"euclidean","epsg":3435,"threshold":0.01,"correction":"bonferroni","permutations":99999,"scatter":true,"significance":false}
```

```json
{"epoch":"7","id":"7/3","map":"cluster","output":"rows","links":"mutual","component":2}
```

Open Neighbor Match, then call `geoda_neighbor_match` with the resulting ID and an observation key to inspect both rankings.

```json
{"epoch":"7","kind":"neighborMatch","fields":["ChldPvt14","EP_CROWD","EP_UNINSUR"],"neighborCount":6,"metric":"euclidean","epsg":3435,"matchTransform":"standardize","distance":"euclidean","threshold":0.001,"matchPanel":"gearyMulti","matchPermutations":99999,"bonferroni":true}
```

```json
{"epoch":"7","id":"7/4","key":"17031300800"}
```

Use `geoda_view_update` to pin a set of up to 1,000 keys or compare a numeric field. Later brushing preserves the reference set.

```json
{"epoch":"7","id":"7/4","matchPanel":"selection","matchKeys":["17031300800","17031062600"]}
```

```json
{"epoch":"7","id":"7/4","matchPanel":"field","compareField":"ChldPvt14","matchOperator":"ge","matchValue":40}
```

## Verification

Build both hosts, then run `npm run test:maps`. Focus on a single case with `GEODA_LISA_MAP=1 npm run test:maps` for [Local Moran](results/map141/local-moran.json), `pair` for [local comparisons](results/map141/compare-lisa.json), `rates` for [rate differences](results/map141/compare-rates.json) or `multi` for [neighbor matches](results/map141/neighbor-match.json). For a longer check use `GEODA_LESSON_CYCLES=3 npm run test:maps`. The classroom packaging check uses one cycle.

## Tool reference

The table follows the [shared registration code](../../apps/shared/mapCommands.mjs) and [workspace definitions](../../apps/shared/workspaceCommands.mjs). The connected client's schema gives the complete argument types and allowed values. Only `geoda_map_window` is web-specific.

| Tool | Required arguments | Purpose |
|---|---|---|
| `geoda_analysis_rows` | `epoch`, `id` | Read paginated output keyed to the source rows of a configured view. |
| `geoda_averages_panel` | `epoch`, `id`, `revision` | Inspect group summaries and save dummy variables or test results. |
| `geoda_basemap_settings` | `epoch` | Open the current map’s basemap configuration or live transparency dialog. |
| `geoda_bubble_select` | `epoch`, `id`, `revision`, `mode`, `shape`, `bounds` | Brush touching bubbles using current CSS pixels in summary.canvas (y down, up to 1000 rows). |
| `geoda_calculator` | `epoch`, `op` | Calculator Special, Univariate, Bivariate and Date/Time. |
| `geoda_cartogram_save` | `epoch`, `id`, `field` | Save Circle Color class codes by row key into a new field. |
| `geoda_cartogram_select` | `epoch`, `id`, `revision`, `mode`, `shape`, `bounds` | Select circles touching a rectangle, disk or line segment. |
| `geoda_class_select` | `epoch`, `id`, `revision`, `mode`, `categories` | Select observations by displayed class. |
| `geoda_cluster_rows` | `epoch`, `id` | Read displayed cluster labels and source keys. |
| `geoda_cluster_save` | `epoch`, `id` | Save displayed labels (field, zero for noise). |
| `geoda_cluster_tree` | `epoch`, `id` | Return a fitted regional spanning tree or its cut forest as symmetric GWT text. |
| `geoda_colocation_save` | `epoch`, `id` | Save the displayed co-location codes to a new table field (default CO_I). |
| `geoda_conditional_map_select` | `epoch`, `id`, `revision`, `mode`, `shape`, `bounds` | Brush a ready conditional map by feature centers in summary.canvas units (origin top left, y down). |
| `geoda_connect_source` | `source` | Show Connect to Data Source in an empty workspace. |
| `geoda_connectivity` | `epoch` | Open a separate view bound to weightsName (default active matrix), or update its window by id. |
| `geoda_create_grid` | `epoch`, `name` | Create and activate a grid layer. |
| `geoda_cube_select` | `epoch`, `id`, `revision`, `mode` | Apply the current 3D box to the linked selection by source key. |
| `geoda_custom_breaks` | `epoch`, `action`, `title`, `field` | Preview or create fixed breaks for a numeric field. |
| `geoda_dissolve` | `epoch`, `aggregate` | Union active polygons by an optional group, or all together. |
| `geoda_embedding_save` | `epoch`, `id`, `indices`, `fields` | Save fitted MDS coordinates or the current t-SNE frame to new columns. |
| `geoda_embedding_weights` | `epoch`, `id`, `action`, `kind` | Preview or create named weights from all unrotated MDS axes or the displayed t-SNE frame (up to 5000 rows). |
| `geoda_geometry` | `epoch`, `method` | Compute mean centers, centroids, point Thiessen cells or a minimum spanning tree in EPSG 4326. |
| `geoda_layer_activate` | `epoch`, `index`, `layerId` | Switch to a layer from workspace_state by zero-based index and layerId. |
| `geoda_layer_add` | `epoch` | Add a bundled sample under the current map without replacing its table, windows or selection. |
| `geoda_layer_settings` | `epoch` | Open Map Layer Settings for the current project, including selection counts and linked highlighting. |
| `geoda_lisa_map` | `epoch`, `id`, `map`, `output` | Read a visible map from a local analysis window. |
| `geoda_lisa_navigate` | `epoch`, `id`, `map` | Read or set the independent camera for one visible LISA map. |
| `geoda_lisa_save` | `epoch`, `id` | Save selected outputs from a fitted local spatial analysis or its live significance map. |
| `geoda_lisa_select` | `epoch`, `id`, `scope`, `revision`, `mode` | Brush all significant cores, their non-core neighbors or their union in one operation. |
| `geoda_map_association` | `index`, `layerId` | Set or clear linked highlighting from the active layer to another visible dataset. |
| `geoda_map_basemap` | `source` | Select an offline source or OpenFreeMap theme. |
| `geoda_map_layer` | `index` | Change one layer by zero-based index. |
| `geoda_map_legend` | — | Place the active legend at [x,y] fractions of available travel, or dock on the left. |
| `geoda_map_navigate` | `tool`, `a` | Use the current tool to navigate or brush the map. |
| `geoda_map_palette` | — | Recolor classes in display order. |
| `geoda_map_refresh` | — | Redraw the current map and retry its permitted online tiles. |
| `geoda_map_state` | — | Inspect active map, classification, layer visibility, basemap, camera and available palettes. |
| `geoda_map_transparency` | `percent` | Change transparency on the current basemap without changing the source or connecting to a provider. |
| `geoda_map_view` | — | Set statusBar visibility, set the active tool, fit the extent or set camera [x, y, zoom 0.0625..24]. |
| `geoda_map_window` | — | Show or close the main Web map without closing the project. |
| `geoda_matrix_cells` | `epoch`, `id` | Read fitted scatter matrix pages with physical fields and period axisLabels. |
| `geoda_moran_results` | `epoch`, `id` | Read a page of standardized X, spatial lag and quadrants. |
| `geoda_neighbor_match` | `epoch`, `id` | Read a neighborMatch map with keyed rows, shared neighbors and exact probabilities. |
| `geoda_open_sample` | `name` | Open a bundled sample by name in an empty workspace only. |
| `geoda_pair_rows` | `epoch`, `id` | Read distance scatter pairs in increasing distance order (omit bin) or unique keys in one correlogram bin (one-based). |
| `geoda_pca_report` | `epoch`, `id` | Read one localized PCA report in this window. |
| `geoda_pca_save` | `epoch`, `id`, `indices`, `fields` | Save specific PCA scores to new fields. |
| `geoda_plot_image` | `epoch`, `id` | Read an image of a supported plot or connectivity histogram. |
| `geoda_points_from_table` | `epoch`, `name`, `x`, `y` | Create and activate points using two numeric fields in the specified CRS. |
| `geoda_project_info` | `epoch` | Inspect the active layer, fields, time groups, weights, CRS and extent. |
| `geoda_rate_calculate` | `epoch`, `kind`, `fields` | Table Rates calculator. |
| `geoda_rate_save` | `epoch`, `id` | Write rate values or class IDs to new columns. |
| `geoda_regression_rows` | `epoch`, `id` | Read fitted values, residuals and spatial prediction errors in source row order. |
| `geoda_regression_save` | `epoch`, `id` | Save one or more results from a classic regression to distinct new table columns. |
| `geoda_save_as` | `epoch` | Open the File > Save As dialog for the active layer, optionally selected features only. |
| `geoda_save_project` | `epoch` | Open Save Project for a complete DuckDB .gda snapshot including data and views. |
| `geoda_selection` | `epoch`, `revision`, `mode`, `keys` | Select up to 100 source row keys using the current selection revision. |
| `geoda_selection_save` | `epoch`, `revision`, `field` | Write the current selection as a new integer or real field, default integer before the first column. |
| `geoda_selection_tool` | `epoch`, `revision`, `mode` | Apply a Selection Tool operation using the current revision. |
| `geoda_spatial_join` | `epoch` | Choose a spatial source and set up a join. |
| `geoda_spatial_lag` | `epoch`, `x` | Calculator Spatial Lag on a numeric x with named or active weights. |
| `geoda_spatial_select` | `epoch`, `revision`, `shape`, `bounds` | Select features using a spatial relation. |
| `geoda_table_add` | `epoch`, `name` | Add a variable with an initial value as text. |
| `geoda_table_aggregate` | `epoch`, `aggregate` | Read Table Aggregate by a group field, or omit group for all observations. |
| `geoda_table_cell` | `epoch`, `key`, `field` | Edit one cell by source row key. |
| `geoda_table_encode` | `epoch`, `field`, `from`, `encoding` | Repair a text field decoded with the wrong encoding. |
| `geoda_table_history` | `epoch`, `action` | Undo or redo one table edit on the active layer. |
| `geoda_table_merge` | `epoch` | List source tables and configure a merge. |
| `geoda_table_preview` | `epoch` | Read the open Calculator, Merge or Join preview without applying it. |
| `geoda_table_properties` | `epoch`, `field` | Inspect types, missing values, time groups, formatting and DBF capacity. |
| `geoda_table_read` | `epoch`, `fields` | Read source keys and requested fields by key or page. |
| `geoda_table_rename` | `epoch`, `field`, `name` | Rename one source field without changing its type or display settings. |
| `geoda_table_show` | `epoch` | Show or focus the active attribute table without changing its selection or data. |
| `geoda_table_type` | `epoch`, `field`, `target`, `action` | Preview a column type change over every row or apply it atomically. |
| `geoda_time_group` | `epoch`, `name`, `fields`, `labels` | Create or update a group of fields in period order. |
| `geoda_time_period` | `epoch`, `operation` | Append or remove a period across time groups. |
| `geoda_time_seek` | `epoch`, `index` | Move the Time Player to a zero-based period. |
| `geoda_time_step` | `epoch` | Step through the Time Player. |
| `geoda_time_table` | `epoch` | Prepare a space-time table for export. |
| `geoda_tsne_control` | `epoch`, `id`, `action` | Read progress or request Stop for an interactive t-SNE fit in an open window. |
| `geoda_validation_report` | `epoch`, `id` | Read the displayed Spatial Validation Summary. |
| `geoda_view_close` | `epoch`, `id` | Close a linked study by id. |
| `geoda_view_open` | `epoch`, `kind`, `fields` | Open an independent linked study with its own variables and settings. |
| `geoda_view_save_categories` | `epoch`, `id`, `field` | Write displayed class codes to a new column. Missing values stay blank. |
| `geoda_view_update` | `epoch`, `id` | Update the named window, retaining its other settings. |
| `geoda_weights` | `epoch`, `action` | Inspect, create and manage spatial weights for the active layer. |
| `geoda_workspace_state` | — | List study windows and separate mapOutput windows with id, sourceId, role and ready status. |
