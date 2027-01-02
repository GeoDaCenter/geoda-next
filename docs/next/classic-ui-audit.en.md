# Classic GeoDa interface audit

[Documentation](README.en.md) · [简体中文](classic-ui-audit.md)

[Comparison procedure](classic-development.en.md) · [Workbook crosswalk](cheatsheet-plan.en.md) · [Teaching Preview](teaching-preview.en.md)

This international edition indexes the detailed engineering log by toolbar position and phase. A heading identifies what was investigated. A linked script identifies the test path. Consult the [archived exercise reports](textbook.en.md) for measured results. A window opening successfully establishes only that the command was reachable.

## Teaching Preview review · Phase 528

| Scope | Evidence |
|---|---|
| Interface | 25 main toolbar commands, ten map controls, 19 cluster entries and nine local-statistics groups. The original review distinguished direct operation, observation and source inspection. |
| Books | 161 exercises over 33 chapters. Of 698 entries, 615 have direct citations, 53 have cited descendants and 30 are topic overviews. |
| Automation | 61 workbook destinations. Desktop and web share 86 tool schemas. Web adds `geoda_map_window`. |
| Packages | [18 projects and 32 analysis or linked windows per host](results/teaching-preview/projects.json), [45 continuous rounds](results/teaching-preview/lesson45.json), [manifest](results/teaching-preview/preview.json) and [offline recovery](results/teaching-preview/offline.json). |

Run `node tools/teaching-audit.mts` for the offline inventory. Supply a local preview directory to check the packaged tools, guide project lists and asset hashes. For live opening tests follow the [package instructions](../../README.md#package-and-verify-the-teaching-preview).

## Known differences

- t-SNE output can depend on compiler floating-point contraction. The Oaxaca GUI trajectory remains an open comparison. See section 19.3.6 and the [replication notes](volume2-notes.en.md).
- Display removal was simulated. Physical dual-monitor and trackpad checks remain open.
- The database comparison used local PostgreSQL/PostGIS. MySQL and Oracle instances were outside the run. The KML observations apply only to the recorded input cases.
- The trial package was ad hoc signed. Notarization, Windows and Linux desktop verification, 24-window endurance and classroom feedback remain separate.

## Main toolbar

Read the numbered sections below by the first part of their ID. For example, 4.11.7 belongs to **Table**, and 19.3.6 belongs to **Clusters**.

| ID | Command | What to verify |
|---:|---|---|
| 1 | Open | Choose a sample or supply files for a classic XML project. Verify the layer and row count. |
| 2 | Close | Cancel first, then confirm. The old windows close and old requests expire. |
| 3 | Save | Check the output format, row keys and project restoration. Keep the source files intact. |
| 4 | Table | Sort, select and reopen. Compare the selection by key after a column edit. |
| 5 | Tools | Preview grid extents, joins and dissolved features before applying. |
| 6 | Weights Manager | Choose an ID and verify neighbor counts, warnings and isolates. |
| 7 | Maps and Rates | Compare classes, colors and rate values. Save class IDs and rates separately. |
| 8 | Cartogram | Improve the layout and compare the linked geographic map. |
| 9 | Map Movie | Select a ranking variable. Existing maps should follow the controller. |
| 10 | Category Editor | Save a named scheme. Check ties and reuse the breaks on a second map. |
| 11 | Histogram | Compare bar membership with table selections. |
| 12 | Box Plot | In **Variable Settings**, choose **Compare variables** and select 2–32 numeric fields in display order. Check the shared scale, change the hinge and select outliers in one column. |
| 13 | Scatter Plot | Change one axis and compare selected and full-sample regressions. |
| 14 | Scatter Plot Matrix | Reorder four variables. Check 12 off-diagonal plots and four histograms. |
| 15 | Bubble Chart | Restore size and color fields across hosts. |
| 16 | 3D Scatter Plot | Rotate the view, then move the selection box. |
| 17 | Parallel Coordinate Plot | Reorder axes without changing selected rows. |
| 18 | Conditional Plot | Check facet counts, empty cells and per-panel fits. |
| 19 | Clusters | Compare memberships, objectives and constraints across the 19 entries. |
| 20 | Moran Scatter Plot | Check weights, permutation settings and isolates. |
| 21 | Spatial Correlogram / Distance Scatter Plot | Compare the distance bands and the linked pairs. |
| 22 | Cluster Maps | Check all nine local-statistics groups. Verify output keys and significance rules. |
| 23 | Time | Edit a group and advance the player through a missing period. |
| 24 | Averages Chart | Compare selected and remaining observations. Check time limits. |
| 25 | Regression | Review model inputs, diagnostics, predictions and exported fields. |

## Map toolbar

From left to right, the commands are Select, Invert Select, Add Map Layer, Map Layer Settings, Zoom In, Zoom Out, Pan, Full Extent, Base Map, Refresh. Check that changing the camera preserves selection and that adding an overlay leaves the correct layer active.

## Review by phase

The table follows the source log in order. Links in the last column open the corresponding integration drivers where available. An empty phase indicates an early review without a phase in its heading.

### Initial comparisons

| Section | Feature or check | Phase | Driver |
|---|---|---|---|
| — | Textbook navigation and language | — | — |
| 19.1 | PCA | — | — |
| 19.2 | MDS | — | — |
| 19.3 | t-SNE | — | — |
| 19.4 | K Means | — | — |
| 19.5 | K Medians | — | — |
| 19.6 | K Medoids | — | — |
| 19.7 | Spectral | — | — |
| 19.8 | Hierarchical | 175 | [Integration](../../tests/integration/scenarios/ward-clustering.cjs) · [Web](../../tests/integration/scenarios/ward-clustering.web.ts) |
| 19.9 | DBSCAN and DBSCAN* | 176 | [Integration](../../tests/integration/scenarios/density-clustering.cjs) · [Web](../../tests/integration/scenarios/density-clustering.web.ts) |
| 19.10 | HDBSCAN | 177 | [Integration](../../tests/integration/scenarios/hdbscan.cjs) · [Web](../../tests/integration/scenarios/hdbscan.web.ts) |
| 19.11 | Spatially constrained K Means | 178 | [Integration](../../tests/integration/scenarios/spatial-kmeans.cjs) · [Web](../../tests/integration/scenarios/spatial-kmeans.web.ts) |
| 19.12 | SCHC | 179 | [Integration](../../tests/integration/scenarios/spatial-hierarchy.cjs) · [Web](../../tests/integration/scenarios/spatial-hierarchy.web.ts) |
| 19.13 | SKATER | 180 | [Integration](../../tests/integration/scenarios/skater.cjs) · [Web](../../tests/integration/scenarios/skater.web.ts) |
| 19.14 | REDCAP | 181 | [Integration](../../tests/integration/scenarios/redcap.cjs) · [Web](../../tests/integration/scenarios/redcap.web.ts) |
| 19.15 | AZP | 182 | [Integration](../../tests/integration/scenarios/azp.cjs) · [Web](../../tests/integration/scenarios/azp.web.ts) |
| 19.16 | max-p | 183 | [Integration](../../tests/integration/scenarios/maxp.cjs) · [Web](../../tests/integration/scenarios/maxp.web.ts) |
| 19.17 | Cluster Match Map | 184 | [Integration](../../tests/integration/scenarios/cluster-match.cjs) · [Web](../../tests/integration/scenarios/cluster-match.web.ts) |
| 19.18 | Make Spatial | 185 | [Integration](../../tests/integration/scenarios/make-spatial.cjs) · [Web](../../tests/integration/scenarios/make-spatial.web.ts) |
| 19.19 | Validation | 186 | [Integration](../../tests/integration/scenarios/cluster-validation.cjs) · [Web](../../tests/integration/scenarios/cluster-validation.web.ts) |
| 20.1 | Moran Scatter Plot | 187 | [Integration](../../tests/integration/scenarios/moran.cjs) · [Web](../../tests/integration/scenarios/moran.web.ts) |
| 21.1 | Spatial Correlogram | 188 | [Integration](../../tests/integration/scenarios/correlogram.cjs) · [Web](../../tests/integration/scenarios/correlogram.web.ts) |
| 21.2 | Distance Scatter Plot | 189 | [Integration](../../tests/integration/scenarios/distance-plot.cjs) · [Web](../../tests/integration/scenarios/distance-plot.web.ts) |
| 22.1 | Univariate Local Moran’s I | 190–191 | [Integration](../../tests/integration/scenarios/local-moran.cjs) · [Web](../../tests/integration/scenarios/local-moran.web.ts) · [Integration](../../tests/integration/scenarios/textbook-lisa.cjs) · [Web](../../tests/integration/scenarios/textbook-lisa.web.ts) |
| 22.2 | Median, differential and EB Local Moran | 192 | [Integration](../../tests/integration/scenarios/local-variants.cjs) · [Web](../../tests/integration/scenarios/local-variants.web.ts) |
| 22.3 | Univariate Local Geary | 193 | [Integration](../../tests/integration/scenarios/geary.cjs) · [Web](../../tests/integration/scenarios/geary.web.ts) |
| 22.4 | Local G and G* | 194 | [Integration](../../tests/integration/scenarios/getis-maps.cjs) · [Web](../../tests/integration/scenarios/getis-maps.web.ts) |
| 22.5 | Bivariate Local Moran’s I | 195 | [Integration](../../tests/integration/scenarios/bivariate-lisa.cjs) · [Web](../../tests/integration/scenarios/bivariate-lisa.web.ts) |
| 22.6 | Multivariate Local Geary | 196 | [Integration](../../tests/integration/scenarios/multivariate-geary.cjs) · [Web](../../tests/integration/scenarios/multivariate-geary.web.ts) |
| 22.7 | Univariate, bivariate and co-location join counts | 197 | [Integration](../../tests/integration/scenarios/join-count-maps.cjs) · [Web](../../tests/integration/scenarios/join-count-maps.web.ts) |
| 22.8 | Univariate and multivariate quantile LISA | 198 | [Integration](../../tests/integration/scenarios/quantile-maps.cjs) · [Web](../../tests/integration/scenarios/quantile-maps.web.ts) |
| 22.9 | Local Neighbor Match Test | 199 | [Integration](../../tests/integration/scenarios/neighbor-maps.cjs) · [Web](../../tests/integration/scenarios/neighbor-maps.web.ts) |
| 23.1 | Time Player | 200 | [Integration](../../tests/integration/scenarios/time-player.cjs) · [Web](../../tests/integration/scenarios/time-player.web.ts) |
| 23.2 | Time Editor | 201 | [Integration](../../tests/integration/scenarios/time-groups.cjs) · [Web](../../tests/integration/scenarios/time-groups.web.ts) |
| 24.1 | Averages Chart | 202 | [Integration](../../tests/integration/scenarios/averages-chart.cjs) · [Web](../../tests/integration/scenarios/averages-chart.web.ts) |
| 25.1 | Classic regression | 203 | [Integration](../../tests/integration/scenarios/classic-regression.cjs) · [Web](../../tests/integration/scenarios/classic-regression.web.ts) |

### Files, table operations and plot controls

| Section | Feature or check | Phase | Driver |
|---|---|---|---|
| 1.1 | Connect to Data Source on the web | 204 | [Integration](../../tests/integration/scenarios/public-sources.cjs) · [Web](../../tests/integration/scenarios/public-sources.web.ts) |
| 1.2 | KML | 205 | [Integration](../../tests/integration/scenarios/kml-open.cjs) · [Web](../../tests/integration/scenarios/kml-open.web.ts) |
| 1.3 | Binary Excel .xls files | 206 | [Integration](../../tests/integration/scenarios/excel-open.cjs) · [Web](../../tests/integration/scenarios/excel-open.web.ts) |
| 1.4 | SQLite and SpatiaLite layer names | 207 | [Integration](../../tests/integration/scenarios/sqlite-open.cjs) · [Web](../../tests/integration/scenarios/sqlite-open.web.ts) |
| 1.5 | MapInfo MIF/MID and native TAB | 208 | [Integration](../../tests/integration/scenarios/map-info-open.cjs) · [Web](../../tests/integration/scenarios/map-info-open.web.ts) |
| 1.6 | ESRI File Geodatabase | 209 | [Integration](../../tests/integration/scenarios/gdb-open.cjs) · [Web](../../tests/integration/scenarios/gdb-open.web.ts) |
| 3.1 | Save As and Save Selected As | 210 | [Integration](../../tests/integration/scenarios/save-selected.cjs) · [Web](../../tests/integration/scenarios/save-selected.web.ts) |
| 3.2 | GeoParquet and GeoArrow | 211 | [Integration](../../tests/integration/scenarios/columnar.cjs) · [Web](../../tests/integration/scenarios/columnar.web.ts) |
| 3.3 | KML and OpenDocument spreadsheets | 212 | [Integration](../../tests/integration/scenarios/documents.cjs) · [Web](../../tests/integration/scenarios/documents.web.ts) |
| 3.4 | SQLite, MapInfo and File Geodatabase export | 213 | [Integration](../../tests/integration/scenarios/vector-export.cjs) · [Web](../../tests/integration/scenarios/vector-export.web.ts) |
| 4.1 | Selection Tool | 214 | [Integration](../../tests/integration/scenarios/selection-tool.cjs) · [Web](../../tests/integration/scenarios/selection-tool.web.ts) |
| 4.2 | Assign Values and Save Selection | 215 | [Integration](../../tests/integration/scenarios/selection-save.cjs) · [Web](../../tests/integration/scenarios/selection-save.web.ts) |
| 4.3 | Calculator special operations | 216 | [Integration](../../tests/integration/scenarios/special-calculations.cjs) · [Web](../../tests/integration/scenarios/special-calculations.web.ts) |
| 4.4 | Univariate calculations | 217 | [Integration](../../tests/integration/scenarios/unary-calculations.cjs) · [Web](../../tests/integration/scenarios/unary-calculations.web.ts) |
| 4.5 | Bivariate calculations | 218 | [Integration](../../tests/integration/scenarios/pair-calculations.cjs) · [Web](../../tests/integration/scenarios/pair-calculations.web.ts) |
| 4.6 | Spatial lag | 219 | [Integration](../../tests/integration/scenarios/calculate-spatial-lag.cjs) · [Web](../../tests/integration/scenarios/calculate-spatial-lag.web.ts) |
| 4.7 | Rate calculations | 220 | [Integration](../../tests/integration/scenarios/table-rates.cjs) · [Web](../../tests/integration/scenarios/table-rates.web.ts) |
| 4.8 | Date and time calculations | 221 | [Integration](../../tests/integration/scenarios/date-parts.cjs) · [Web](../../tests/integration/scenarios/date-parts.web.ts) |
| 4.9 | Encode table text | 222 | [Integration](../../tests/integration/scenarios/table-encode.cjs) · [Web](../../tests/integration/scenarios/table-encode.web.ts) |
| 4.10 | Aggregate | 223 | [Integration](../../tests/integration/scenarios/table-aggregate.cjs) · [Web](../../tests/integration/scenarios/table-aggregate.web.ts) |
| 4.11 | Merge and Stack | 224 | [Integration](../../tests/integration/scenarios/table-merge.cjs) · [Web](../../tests/integration/scenarios/table-merge.web.ts) |
| 4.12 | Edit Variable Properties | 225 | [Integration](../../tests/integration/scenarios/table-properties.cjs) · [Web](../../tests/integration/scenarios/table-properties.web.ts) |
| 5.1 | Points from Table and Create Grid (5.2) | 226 | [Integration](../../tests/integration/scenarios/shape-files.cjs) · [Web](../../tests/integration/scenarios/shape-files.web.ts) |
| 5.3 | Spatial Join | 227 | [Integration](../../tests/integration/scenarios/spatial-join.cjs) · [Web](../../tests/integration/scenarios/spatial-join.web.ts) |
| 5.4 | Dissolve | 228 | [Integration](../../tests/integration/scenarios/dissolve.cjs) · [Web](../../tests/integration/scenarios/dissolve.web.ts) |
| 6.1 | Kernel distance weights | 229 | [Integration](../../tests/integration/scenarios/kernel-weights.cjs) · [Web](../../tests/integration/scenarios/kernel-weights.web.ts) |
| 6.2 | Intersect, combine and symmetrize weights | 230 | [Integration](../../tests/integration/scenarios/weight-ops.cjs) · [Web](../../tests/integration/scenarios/weight-ops.web.ts) |
| 6.3 | Remove weights | 231 | [Integration](../../tests/integration/scenarios/remove-weights.cjs) · [Web](../../tests/integration/scenarios/remove-weights.web.ts) |
| 7.1 | Conditional Map | 232 | [Integration](../../tests/integration/scenarios/conditional-map.cjs) · [Web](../../tests/integration/scenarios/conditional-map.web.ts) |
| 7.2 | Text groups and mixed conditions | 233 | [Integration](../../tests/integration/scenarios/text-groups.cjs) · [Web](../../tests/integration/scenarios/text-groups.web.ts) |
| 8.1 | Select, invert and save cartogram selections | 234 | [Integration](../../tests/integration/scenarios/cart-brush.cjs) · [Web](../../tests/integration/scenarios/cart-brush.web.ts) |
| 8.2 | Improve Cartogram and restore its layout | 235 | [Integration](../../tests/integration/scenarios/cart-improve.cjs) · [Web](../../tests/integration/scenarios/cart-improve.web.ts) |
| 9.1 | Animation period and speed | 236 | [Integration](../../tests/integration/scenarios/movie-time.cjs) · [Web](../../tests/integration/scenarios/movie-time.web.ts) |
| 10.1 | Group fields and automatic breaks | 237 | [Integration](../../tests/integration/scenarios/category-time.cjs) · [Web](../../tests/integration/scenarios/category-time.web.ts) |
| 11.1 | Histogram bar selection and status | 238 | [Integration](../../tests/integration/scenarios/hist-click.cjs) · [Web](../../tests/integration/scenarios/hist-click.web.ts) |
| 11.2 | Text categories in histograms | 239 | [Integration](../../tests/integration/scenarios/text-bars.cjs) · [Web](../../tests/integration/scenarios/text-bars.web.ts) |
| 12.1 | Compare variables and time periods in a box plot | 240 | [Integration](../../tests/integration/scenarios/time-boxes.cjs) · [Web](../../tests/integration/scenarios/time-boxes.web.ts) |
| 13.1 | Independent scatter scales across periods | 241 | [Integration](../../tests/integration/scenarios/lag-axes.cjs) · [Web](../../tests/integration/scenarios/lag-axes.web.ts) |
| — | Cross-platform packaging | 241b | — |
| — | Select and invert on the map | 242 | [Integration](../../tests/integration/scenarios/oaxaca-map-brush.cjs) · [Web](../../tests/integration/scenarios/oaxaca-map-brush.web.ts) |
| — | Add a map layer | 243 | [Integration](../../tests/integration/scenarios/add-layer.cjs) · [Web](../../tests/integration/scenarios/add-layer.web.ts) |
| — | Map layer settings | 244 | [Integration](../../tests/integration/scenarios/layer-dialog.cjs) · [Web](../../tests/integration/scenarios/layer-dialog.web.ts) |
| — | Zoom, pan and full extent | 245 | [Integration](../../tests/integration/scenarios/map-nav.cjs) · [Web](../../tests/integration/scenarios/map-nav.web.ts) |
| — | Basemap and refresh | 246 | [Integration](../../tests/integration/scenarios/base-options.cjs) · [Web](../../tests/integration/scenarios/base-options.web.ts) |
| 14.1 | Matrix point and fit colors | 248 | [Integration](../../tests/integration/scenarios/matrix-colors.cjs) · [Web](../../tests/integration/scenarios/matrix-colors.web.ts) |
| 15.1 | Bubble legend and image output | 249 | [Integration](../../tests/integration/scenarios/bubble-image.cjs) · [Web](../../tests/integration/scenarios/bubble-image.web.ts) |
| 16.1 | 3D trackball and selection box | 250 | [Integration](../../tests/integration/scenarios/trackball.cjs) · [Web](../../tests/integration/scenarios/trackball.web.ts) |
| 16.2 | 3D neighbors, edges and weights | 251 | [Integration](../../tests/integration/scenarios/cube-links.cjs) · [Web](../../tests/integration/scenarios/cube-links.web.ts) |
| 17.1 | Reorder parallel axes and show quantiles | 253 | [Integration](../../tests/integration/scenarios/pcp-drag.cjs) · [Web](../../tests/integration/scenarios/pcp-drag.web.ts) |
| 18.1 | Conditional map legends and precision | 254 | [Integration](../../tests/integration/scenarios/map-legend.cjs) · [Web](../../tests/integration/scenarios/map-legend.web.ts) |
| 18.2 | Three conditional map selection shapes and keys | 255 | [Integration](../../tests/integration/scenarios/conditional-brush.cjs) · [Web](../../tests/integration/scenarios/conditional-brush.web.ts) |
| 19.1.1 | PCA scores and scaling | 256 | [Integration](../../tests/integration/scenarios/eigen-score.cjs) · [Web](../../tests/integration/scenarios/eigen-score.web.ts) |
| 19.1.2 | PCA report history and Kaiser cutoff | 257 | [Integration](../../tests/integration/scenarios/pca-log.cjs) · [Web](../../tests/integration/scenarios/pca-log.web.ts) |
| 19.2.1 | MDS distance bands | 258 | [Integration](../../tests/integration/scenarios/mds-band.cjs) · [Web](../../tests/integration/scenarios/mds-band.web.ts) |
| 19.2.2 | MDS nearest-neighbor and kernel weights | 259 | [Integration](../../tests/integration/scenarios/mds-kernel.cjs) · [Web](../../tests/integration/scenarios/mds-kernel.web.ts) |
| 19.2.3 | MDS selection, status and saving | 260 | [Integration](../../tests/integration/scenarios/mds-selection.cjs) · [Web](../../tests/integration/scenarios/mds-selection.web.ts) |
| 19.2.4 | MDS image dimensions | 261 | [Integration](../../tests/integration/scenarios/mds-image.cjs) · [Web](../../tests/integration/scenarios/mds-image.web.ts) |
| 19.2.5 | Save MDS selections with neighbors | 262 | [Integration](../../tests/integration/scenarios/mds-neighbors.cjs) · [Web](../../tests/integration/scenarios/mds-neighbors.web.ts) |
| 19.3.1 | Stop and restore a partial t-SNE run | 263 | [Integration](../../tests/integration/scenarios/tsne-interrupt.cjs) · [Web](../../tests/integration/scenarios/tsne-interrupt.web.ts) |
| 19.3.2 | Seed changes and small-sample perplexity | 264 | [Integration](../../tests/integration/scenarios/tsne-seed.cjs) · [Web](../../tests/integration/scenarios/tsne-seed.web.ts) |
| 19.4.1 / 19.5.1 | Separate K Means and K Medians result maps | 265 | [Integration](../../tests/integration/scenarios/cluster-maps.cjs) · [Web](../../tests/integration/scenarios/cluster-maps.web.ts) |
| 19.6.1 / 19.7.1 | K Medoids and Spectral result maps | 267 | [Integration](../../tests/integration/scenarios/medoid-maps.cjs) · [Web](../../tests/integration/scenarios/medoid-maps.web.ts) |
| 19.8.1 | Save a hierarchical tree cut | 269 | [Integration](../../tests/integration/scenarios/ward-map.cjs) · [Web](../../tests/integration/scenarios/ward-map.web.ts) |
| 19.9.1 / 19.10.1 | Density maps and unassigned records | 270 | [Integration](../../tests/integration/scenarios/density-map.cjs) · [Web](../../tests/integration/scenarios/density-map.web.ts) |
| 19.11.1–19.14.1 | Separate SC K Means, SCHC, SKATER and REDCAP maps | 273 | [Integration](../../tests/integration/scenarios/regional-maps.cjs) · [Web](../../tests/integration/scenarios/regional-maps.web.ts) |

### Result maps and inference

| Section | Feature or check | Phase | Driver |
|---|---|---|---|
| 19.15.1–19.16.1 | AZP and max-p region maps | 277 | [Integration](../../tests/integration/scenarios/zone-maps.cjs) · [Web](../../tests/integration/scenarios/zone-maps.web.ts) |
| 19.17.1 | Keep empty classes in Cluster Match Map | 279 | [Integration](../../tests/integration/scenarios/match-maps.cjs) · [Web](../../tests/integration/scenarios/match-maps.web.ts) |
| 19.18.1 | Make Spatial and already connected results | 280 | [Integration](../../tests/integration/scenarios/repair-map.cjs) · [Web](../../tests/integration/scenarios/repair-map.web.ts) |
| 19.19.1 | Spatial validation summary and separate map | 281 | [Integration](../../tests/integration/scenarios/cluster-validation-log.cjs) · [Web](../../tests/integration/scenarios/cluster-validation-log.web.ts) |
| 20.2 | Save individual Moran fields and check weights prompts | 283 | [Integration](../../tests/integration/scenarios/moran-save.cjs) · [Web](../../tests/integration/scenarios/moran-save.web.ts) |
| 20.3 | Moran group regressions and export | 284 | [Integration](../../tests/integration/scenarios/moran-image.cjs) · [Web](../../tests/integration/scenarios/moran-image.web.ts) |
| 20.4 | Initial selection, bilingual help and Moran images | 285 | [Integration](../../tests/integration/scenarios/moran-labels.cjs) · [Web](../../tests/integration/scenarios/moran-labels.web.ts) |
| 21.3 | Export correlogram and distance pairs to CSV | 286 | [Integration](../../tests/integration/scenarios/pair-report.cjs) · [Web](../../tests/integration/scenarios/pair-report.web.ts) |
| 21.4 | Style and export distance plots to PNG | 287 | [Integration](../../tests/integration/scenarios/pair-image.cjs) · [Web](../../tests/integration/scenarios/pair-image.web.ts) |
| 22.1.1 | Update both local maps from the significance view | 288 | [Integration](../../tests/integration/scenarios/linked-lisa.cjs) · [Web](../../tests/integration/scenarios/linked-lisa.web.ts) |
| 22.1.2 | Select all and retain significance colors | 289 | [Integration](../../tests/integration/scenarios/lisa-scope.cjs) · [Web](../../tests/integration/scenarios/lisa-scope.web.ts) |
| 22.1.3 | Save results from the significance window | 290 | [Integration](../../tests/integration/scenarios/lisa-save.cjs) · [Web](../../tests/integration/scenarios/lisa-save.web.ts) |
| 22.1.4 | Custom inference on significance maps | 291 | [Integration](../../tests/integration/scenarios/lisa-adjust.cjs) · [Web](../../tests/integration/scenarios/lisa-adjust.web.ts) |
| 22.1.5 | Navigate and copy local-statistics windows | 292 | [Integration](../../tests/integration/scenarios/lisa-nav.cjs) · [Web](../../tests/integration/scenarios/lisa-nav.web.ts) |
| 22.1.6 | Independent LISA basemaps and offline fallback | 293 | [Integration](../../tests/integration/scenarios/lisa-base.cjs) · [Web](../../tests/integration/scenarios/lisa-base.web.ts) |
| 22.1.7 | Refresh online themes on significance maps | 294 | [Integration](../../tests/integration/scenarios/lisa-online.cjs) · [Web](../../tests/integration/scenarios/lisa-online.web.ts) |
| 22.1.8 | Add and manage layers from local maps | 295 | [Integration](../../tests/integration/scenarios/lisa-layers.cjs) · [Web](../../tests/integration/scenarios/lisa-layers.web.ts) |
| 22.1.9 | Point radii, outer boundaries and transparent fill | 296 | [Integration](../../tests/integration/scenarios/lisa-styles.cjs) · [Web](../../tests/integration/scenarios/lisa-styles.web.ts) |
| 22.1.10 | Retain the active selection target under overlays | 297 | [Integration](../../tests/integration/scenarios/transparent-map.cjs) · [Web](../../tests/integration/scenarios/transparent-map.web.ts) |
| 22.1.11 | Connectivity context menu on local maps | 298 | [Integration](../../tests/integration/scenarios/lisa-graph.cjs) · [Web](../../tests/integration/scenarios/lisa-graph.web.ts) |
| 22.1.12 | Boundaries, colors, selection shapes and persistence | 299 | [Integration](../../tests/integration/scenarios/lisa-appearance.cjs) · [Web](../../tests/integration/scenarios/lisa-appearance.web.ts) |
| 22.1.13 | Save Image As and map layout preview | 300 | [Integration](../../tests/integration/scenarios/lisa-layout.cjs) · [Web](../../tests/integration/scenarios/lisa-layout.web.ts) |
| 22.1.14 | Open a conditional map in a separate window | 301 | [Integration](../../tests/integration/scenarios/conditional-lisa.cjs) · [Web](../../tests/integration/scenarios/conditional-lisa.web.ts) |
| 22.1.15 | Conditional LISA groups and precision | 302 | [Integration](../../tests/integration/scenarios/conditional-lisa-bins.cjs) · [Web](../../tests/integration/scenarios/conditional-lisa-bins.web.ts) |
| 22.1.16 | Vertical-only facets, unique values and project recovery | 303 | [Integration](../../tests/integration/scenarios/vertical-lisa.cjs) · [Web](../../tests/integration/scenarios/vertical-lisa.web.ts) |
| 22.1.17 | Create custom conditional breaks | 304 | [Integration](../../tests/integration/scenarios/custom-lisa.cjs) · [Web](../../tests/integration/scenarios/custom-lisa.web.ts) |
| 22.1.18 | Text conditions and large matrix pages | 305 | [Integration](../../tests/integration/scenarios/text-lisa.cjs) · [Web](../../tests/integration/scenarios/text-lisa.web.ts) |
| 22.1.19 | Local Moran and conditional-axis time controls | 306 | [Integration](../../tests/integration/scenarios/timed-lisa.cjs) · [Web](../../tests/integration/scenarios/timed-lisa.web.ts) |
| 22.2.1 | Two periods and separate differential Moran results | 307 | [Integration](../../tests/integration/scenarios/diff-lisa.cjs) · [Web](../../tests/integration/scenarios/diff-lisa.web.ts) |
| 22.2.2 | Separate differential Moran scatter plot | 308 | [Integration](../../tests/integration/scenarios/linked-diff.cjs) · [Web](../../tests/integration/scenarios/linked-diff.web.ts) |
| 22.2.3 | Open only the differential scatter plot | 309 | [Integration](../../tests/integration/scenarios/solo-diff.cjs) · [Web](../../tests/integration/scenarios/solo-diff.web.ts) |
| 22.2.4 | Local Moran with empirical Bayes rates | 310 | [Integration](../../tests/integration/scenarios/eb-lisa.cjs) · [Web](../../tests/integration/scenarios/eb-lisa.web.ts) |
| 22.3.1 | Local Geary periods and connectivity | 311 | [Integration](../../tests/integration/scenarios/timed-geary.cjs) · [Web](../../tests/integration/scenarios/timed-geary.web.ts) |
| 22.4.1 | Gi and Gi* time synchronization and weights | 312 | [Integration](../../tests/integration/scenarios/timed-gi.cjs) · [Web](../../tests/integration/scenarios/timed-gi.web.ts) |
| 22.5.1 | Two variable lists and bivariate Moran plots across time | 313 | [Integration](../../tests/integration/scenarios/cross-bi.cjs) · [Web](../../tests/integration/scenarios/cross-bi.web.ts) |
| 22.5.2 | Bivariate Local Moran time controls | 314 | [Integration](../../tests/integration/scenarios/timed-bi.cjs) · [Web](../../tests/integration/scenarios/timed-bi.web.ts) |
| 22.6.1 | Multivariate Local Geary period synchronization | 315 | [Integration](../../tests/integration/scenarios/multi-dates.cjs) · [Web](../../tests/integration/scenarios/multi-dates.web.ts) |
| 22.7.1 | Binary inputs and overlap in local join counts | 316 | [Integration](../../tests/integration/scenarios/binary-lists.cjs) · [Web](../../tests/integration/scenarios/binary-lists.web.ts) |
| 22.8.1 | Quantile LISA settings and weights access | 317 | [Integration](../../tests/integration/scenarios/quantile-grid.cjs) · [Web](../../tests/integration/scenarios/quantile-grid.web.ts) |
| 22.9.1 | Neighbor Match toolbar and independent views | 318 | [Integration](../../tests/integration/scenarios/match-nav.cjs) · [Web](../../tests/integration/scenarios/match-nav.web.ts) |
| 22.9.2 | Neighbor colors and distance details | 319 | [Integration](../../tests/integration/scenarios/match-detail.cjs) · [Web](../../tests/integration/scenarios/match-detail.web.ts) |
| 22.9.3 | Shape centers, Voronoi polygons and minimum spanning trees | 320 | [Integration](../../tests/integration/scenarios/match-shapes.cjs) · [Web](../../tests/integration/scenarios/match-shapes.web.ts) |
| 22.9.4 | Write or export centers and Voronoi polygons | 321 | [Integration](../../tests/integration/scenarios/match-outputs.cjs) · [Web](../../tests/integration/scenarios/match-outputs.web.ts) |
| 22.9.5 | Reopen tree weights and derived projects | 322 | [Integration](../../tests/integration/scenarios/match-tree.cjs) · [Web](../../tests/integration/scenarios/match-tree.web.ts) |
| 22.9.6 | Point-layer heat maps | 323 | [Integration](../../tests/integration/scenarios/match-heat.cjs) · [Web](../../tests/integration/scenarios/match-heat.web.ts) |
| 22.9.7 | Match map colors, saved selections and images | 324 | [Integration](../../tests/integration/scenarios/match-export.cjs) · [Web](../../tests/integration/scenarios/match-export.web.ts) |
| 23.3 | Fixed years and draft groups in Time Editor | 325 | [Integration](../../tests/integration/scenarios/time-gaps.cjs) · [Web](../../tests/integration/scenarios/time-gaps.web.ts) |
| 23.4 | Missing periods and placeholders | 326 | [Integration](../../tests/integration/scenarios/time-blanks.cjs) · [Web](../../tests/integration/scenarios/time-blanks.web.ts) |
| 23.5 | Save space-time tables and weights | 327 | [Integration](../../tests/integration/scenarios/time-page.cjs) · [Web](../../tests/integration/scenarios/time-page.web.ts) |
| 23.6 | Local space-time file formats | 328 | [Integration](../../tests/integration/scenarios/time-binary.cjs) · [Web](../../tests/integration/scenarios/time-binary.web.ts) |
| 24.2 | Separate Averages Chart report | 329 | [Integration](../../tests/integration/scenarios/averages-text.cjs) · [Web](../../tests/integration/scenarios/averages-text.web.ts) |
| 24.3 | Save dummy fields and test results | 330 | [Integration](../../tests/integration/scenarios/average-files.cjs) · [Web](../../tests/integration/scenarios/average-files.web.ts) |
| 25.2 | Save a regression report | 331 | [Integration](../../tests/integration/scenarios/regression-report.cjs) · [Web](../../tests/integration/scenarios/regression-report.web.ts) |

### Database exports and appearance

| Section | Feature or check | Phase | Driver |
|---|---|---|---|
| 1.7 | PostgreSQL and PostGIS connections | 332 | [Integration](../../tests/integration/scenarios/postgis.cjs) · [Web](../../tests/integration/scenarios/postgis.web.ts) |
| 3.5 | Save selected records to PostGIS | 333 | [Integration](../../tests/integration/scenarios/save-postgis.cjs) · [Web](../../tests/integration/scenarios/save-postgis.web.ts) |
| 4.11.1 | Database and web merge sources | 334 | [Integration](../../tests/integration/scenarios/merge-postgis.cjs) · [Web](../../tests/integration/scenarios/merge-postgis.web.ts) |
| 4.12.1 | DBF field length and precision | 336 | [Integration](../../tests/integration/scenarios/dbf-widths.cjs) · [Web](../../tests/integration/scenarios/dbf-widths.web.ts) |
| 4.12.2 | Read DBF definitions and check representable values | 337 | [Integration](../../tests/integration/scenarios/import-widths.cjs) · [Web](../../tests/integration/scenarios/import-widths.web.ts) |
| 5.2.1 | Shape export and database destinations | 338 | [Integration](../../tests/integration/scenarios/generated-files.cjs) · [Web](../../tests/integration/scenarios/generated-files.web.ts) |
| 5.2.2 | Create a grid in an empty workspace | 339 | [Integration](../../tests/integration/scenarios/empty-grid.cjs) · [Web](../../tests/integration/scenarios/empty-grid.web.ts) |
| 5.3.1 | Add multiple spatial join operations | 340 | — |
| 5.4.1 | Save dissolved features | 341 | [Integration](../../tests/integration/scenarios/dissolve-files.cjs) · [Web](../../tests/integration/scenarios/dissolve-files.web.ts) |
| 4.10.1 | Save aggregates | 342 | [Integration](../../tests/integration/scenarios/aggregate-files.cjs) · [Web](../../tests/integration/scenarios/aggregate-files.web.ts) |
| 6.4 | Connectivity histogram intervals and statistics | 343 | [Integration](../../tests/integration/scenarios/degrees.cjs) · [Web](../../tests/integration/scenarios/degrees.web.ts) |
| 6.5 | Three independent connectivity views | 344 | [Integration](../../tests/integration/scenarios/connectivity-windows.cjs) · [Web](../../tests/integration/scenarios/connectivity-windows.web.ts) |
| 6.6 | Show graphs, neighbors and selections or hide maps | 345 | [Integration](../../tests/integration/scenarios/graph-styles.cjs) · [Web](../../tests/integration/scenarios/graph-styles.web.ts) |
| 6.7 | Toolbars on connectivity maps and graphs | 346 | [Integration](../../tests/integration/scenarios/nav-weights.cjs) · [Web](../../tests/integration/scenarios/nav-weights.web.ts) |
| 6.8 | Connectivity histogram background, status, copy and export | 347 | [Integration](../../tests/integration/scenarios/degree-image.cjs) · [Web](../../tests/integration/scenarios/degree-image.web.ts) |
| 6.9 | Save degrees and selections to the table | 348 | [Integration](../../tests/integration/scenarios/degree-save.cjs) · [Web](../../tests/integration/scenarios/degree-save.web.ts) |
| 7.3 | Class outlines and legend clipboard | 349 | [Integration](../../tests/integration/scenarios/class-outline.cjs) · [Web](../../tests/integration/scenarios/class-outline.web.ts) |
| 7.4 | Natural breaks and precision on standalone maps | 350 | [Integration](../../tests/integration/scenarios/natural-map.cjs) · [Web](../../tests/integration/scenarios/natural-map.web.ts) |
| 7.5 | Main-map class outlines | 351 | [Integration](../../tests/integration/scenarios/primary-edges.cjs) · [Web](../../tests/integration/scenarios/primary-edges.web.ts) |
| 7.6 | Raw rates and natural breaks | 352 | [Integration](../../tests/integration/scenarios/rate-breaks.cjs) · [Web](../../tests/integration/scenarios/rate-breaks.web.ts) |
| 7.7 | Current method on the Rates menu | 353 | [Integration](../../tests/integration/scenarios/revise-rate.cjs) · [Web](../../tests/integration/scenarios/revise-rate.web.ts) |
| 7.8 | Change rate map type | 354 | [Integration](../../tests/integration/scenarios/rate-variable.cjs) · [Web](../../tests/integration/scenarios/rate-variable.web.ts) |
| 8.3 | Cartogram natural breaks and reclassification | 355 | [Integration](../../tests/integration/scenarios/cart-breaks.cjs) · [Web](../../tests/integration/scenarios/cart-breaks.web.ts) |
| 8.4 | Navigate and select through a linked legend | 356 | [Integration](../../tests/integration/scenarios/cart-pair.cjs) · [Web](../../tests/integration/scenarios/cart-pair.web.ts) |
| 9.2 | Replay animation and control tools | 357 | [Integration](../../tests/integration/scenarios/movie-control.cjs) · [Web](../../tests/integration/scenarios/movie-control.web.ts) |
| 10.2 | Automatic natural breaks in Category Editor | 358 | [Integration](../../tests/integration/scenarios/category-natural.cjs) · [Web](../../tests/integration/scenarios/category-natural.web.ts) |
| 10.3 | Shared vertical slider | 359 | [Integration](../../tests/integration/scenarios/category-slider.cjs) · [Web](../../tests/integration/scenarios/category-slider.web.ts) |
| 10.4 | One class with zero breaks | 360 | [Integration](../../tests/integration/scenarios/one-category.cjs) · [Web](../../tests/integration/scenarios/one-category.web.ts) |
| 11.3 | Histogram axes, precision and single-color highlights | 361 | [Integration](../../tests/integration/scenarios/hist-axes.cjs) · [Web](../../tests/integration/scenarios/hist-axes.web.ts) |
| 12.2 | Box plot fences and vertical scale | 362 | [Integration](../../tests/integration/scenarios/box-axes.cjs) · [Web](../../tests/integration/scenarios/box-axes.web.ts) |
| 13.2 | Scatter scale and origin | 363 | [Integration](../../tests/integration/scenarios/scatter-scale.cjs) · [Web](../../tests/integration/scenarios/scatter-scale.web.ts) |
| 15.2 | Bubble axes and dashed origin lines | 364 | [Integration](../../tests/integration/scenarios/bubble-scale.cjs) · [Web](../../tests/integration/scenarios/bubble-scale.web.ts) |
| 15.3 | Bubble intersections, outlines and linking | 365 | [Integration](../../tests/integration/scenarios/bubble-hits.cjs) · [Web](../../tests/integration/scenarios/bubble-hits.web.ts) |
| 12.3 | Box plot whisker caps in WebGPU and PNG | 366 | — |
| 16.3 | Pan and right-click zoom in 3D | 367 | [Integration](../../tests/integration/scenarios/cube-camera.cjs) · [Web](../../tests/integration/scenarios/cube-camera.web.ts) |
| 17.2 | Move all parallel variables and handle long axis lists | 368 | [Integration](../../tests/integration/scenarios/many-axes.cjs) · [Web](../../tests/integration/scenarios/many-axes.web.ts) |
| 18.3 | Conditional deciles | 369 | [Integration](../../tests/integration/scenarios/hundred-cells.cjs) · [Web](../../tests/integration/scenarios/hundred-cells.web.ts) |
| 19.16.2 | max-p candidates before and after search | 370 | [Integration](../../tests/integration/scenarios/maxp-candidates.cjs) · [Web](../../tests/integration/scenarios/maxp-candidates.web.ts) |
| 22.1.20 | Standalone univariate Local Moran scatter plot | 371 | [Integration](../../tests/integration/scenarios/univariate-local-plot.cjs) · [Web](../../tests/integration/scenarios/univariate-local-plot.web.ts) |
| 23.7 | Export a space-time table to PostgreSQL | 372 | [Integration](../../tests/integration/scenarios/time-database.cjs) · [Web](../../tests/integration/scenarios/time-database.web.ts) |
| 24.4 | Averages Chart database output | 373 | [Integration](../../tests/integration/scenarios/average-database.cjs) · [Web](../../tests/integration/scenarios/average-database.web.ts) |

### Data sources, time and analysis settings

| Section | Feature or check | Phase | Driver |
|---|---|---|---|
| 1.8 | KML folder layers | 374 | [Integration](../../tests/integration/scenarios/folder-kml.cjs) · [Web](../../tests/integration/scenarios/folder-kml.web.ts) |
| 1.9 | Ordinary tables and mixed SQLite databases | 375 | [Integration](../../tests/integration/scenarios/sqlite-tables.cjs) · [Web](../../tests/integration/scenarios/sqlite-tables.web.ts) |
| 1.10 | GeoParquet and Parquet table import | 376 | [Integration](../../tests/integration/scenarios/open-parquet.cjs) · [Web](../../tests/integration/scenarios/open-parquet.web.ts) |
| 1.11 | GeoArrow IPC and LZ4 | 377 | [Integration](../../tests/integration/scenarios/open-arrow.cjs) · [Web](../../tests/integration/scenarios/open-arrow.web.ts) |
| 1.12 | Project source and coordinate extent | 378 | [Integration](../../tests/integration/scenarios/project-details.cjs) · [Web](../../tests/integration/scenarios/project-details.web.ts) |
| 3.6 | Prefill Save Project | 379 | [Integration](../../tests/integration/scenarios/save-workspace.cjs) · [Web](../../tests/integration/scenarios/save-workspace.web.ts) |
| 3.7 | Save ordinary tables or selected records | 380 | [Integration](../../tests/integration/scenarios/table-formats.cjs) · [Web](../../tests/integration/scenarios/table-formats.web.ts) |
| 3.8 | Quick save and conflicting files | 381 | [Integration](../../tests/integration/scenarios/resave-project.cjs) |
| 4.3.1 | Single-period and multi-period special calculations | 382 | [Integration](../../tests/integration/scenarios/series-special.cjs) · [Web](../../tests/integration/scenarios/series-special.web.ts) |
| 4.3.2 | Random numbers and integer targets | 383 | [Integration](../../tests/integration/scenarios/classic-random.cjs) · [Web](../../tests/integration/scenarios/classic-random.web.ts) |
| 4.5.1 | Time-group writes from unary and binary operations | 384 | [Integration](../../tests/integration/scenarios/replace-periods.cjs) · [Web](../../tests/integration/scenarios/replace-periods.web.ts) |
| 4.8.1 | Time-group targets for lags, rates and dates | 385 | [Integration](../../tests/integration/scenarios/lag-periods.cjs) · [Web](../../tests/integration/scenarios/lag-periods.web.ts) |
| 4.9.1 | Repair East Asian multibyte text | 386 | [Integration](../../tests/integration/scenarios/asian-text.cjs) · [Web](../../tests/integration/scenarios/asian-text.web.ts) |
| 4.9.2 | System defaults for number formatting | 387 | [Integration](../../tests/integration/scenarios/number-format.cjs) · [Web](../../tests/integration/scenarios/number-format.web.ts) |
| 4.11.2 | Choose SQLite tables and layers for Merge | 388 | [Integration](../../tests/integration/scenarios/merge-sqlite.cjs) · [Web](../../tests/integration/scenarios/merge-sqlite.web.ts) |
| 4.11.3 | Save stacked tables | 389 | [Integration](../../tests/integration/scenarios/stack-save.cjs) · [Web](../../tests/integration/scenarios/stack-save.web.ts) |
| 5.2.3 | Database extent for Create Grid | 390 | [Integration](../../tests/integration/scenarios/reference-grid.cjs) · [Web](../../tests/integration/scenarios/reference-grid.web.ts) |
| 6.10 | Add an ID when creating weights | 391 | [Integration](../../tests/integration/scenarios/add-weights-id.cjs) · [Web](../../tests/integration/scenarios/add-weights-id.web.ts) |
| 6.11 | Multi-field block weights | 392 | [Integration](../../tests/integration/scenarios/block-weights.cjs) · [Web](../../tests/integration/scenarios/block-weights.web.ts) |
| 6.12 | Precision thresholds and higher-order neighbors | 393 | [Integration](../../tests/integration/scenarios/polygon-tolerance.cjs) · [Web](../../tests/integration/scenarios/polygon-tolerance.web.ts) |
| 7.9 | Custom breaks for rate maps | 394 | [Integration](../../tests/integration/scenarios/rate-custom.cjs) · [Web](../../tests/integration/scenarios/rate-custom.web.ts) |
| 7.10 | Open a co-location map from rates | 395 | [Integration](../../tests/integration/scenarios/rate-co.cjs) · [Web](../../tests/integration/scenarios/rate-co.web.ts) |
| 7.11 | Compare and explain rate maps | 396 | [Integration](../../tests/integration/scenarios/smooth-text.cjs) · [Web](../../tests/integration/scenarios/smooth-text.web.ts) |
| 7.12 | Co-location menu and saved codes | 397 | [Integration](../../tests/integration/scenarios/co-setup.cjs) · [Web](../../tests/integration/scenarios/co-setup.web.ts) |
| 7.13 | Connectivity on univariate and co-location maps | 398 | [Integration](../../tests/integration/scenarios/network-map.cjs) · [Web](../../tests/integration/scenarios/network-map.web.ts) |
| 7.14 | Separate matrices for rates and connectivity | 399 | [Integration](../../tests/integration/scenarios/rate-network.cjs) · [Web](../../tests/integration/scenarios/rate-network.web.ts) |
| 7.15 | Save the comparison rate map | 400 | [Integration](../../tests/integration/scenarios/reference-save.cjs) · [Web](../../tests/integration/scenarios/reference-save.web.ts) |
| 7.16 | Separate connectivity on the comparison map | 401 | [Integration](../../tests/integration/scenarios/reference-network.cjs) · [Web](../../tests/integration/scenarios/reference-network.web.ts) |
| 8.5 | Save selections from cartograms and linked maps | 402 | [Integration](../../tests/integration/scenarios/save-cart-selection.cjs) · [Web](../../tests/integration/scenarios/save-cart-selection.web.ts) |
| 9.3 | Animation placeholders and over 1,000 observations | 403 | [Integration](../../tests/integration/scenarios/movie-gaps.cjs) · [Web](../../tests/integration/scenarios/movie-gaps.web.ts) |
| 10.5 | Equal intervals across periods and time gaps | 404 | [Integration](../../tests/integration/scenarios/sparse-breaks.cjs) · [Web](../../tests/integration/scenarios/sparse-breaks.web.ts) |
| 11.4 / 12.4 | Missing periods in histograms and box plots | 405 | [Integration](../../tests/integration/scenarios/temporal-plots.cjs) · [Web](../../tests/integration/scenarios/temporal-plots.web.ts) |
| 13.3 | Scatter time offsets and valid pairs | 406 | [Integration](../../tests/integration/scenarios/sparse-axes.cjs) · [Web](../../tests/integration/scenarios/sparse-axes.web.ts) |
| 14.2 | Period-specific matrix variables and selections | 407 | [Integration](../../tests/integration/scenarios/matrix-time.cjs) · [Web](../../tests/integration/scenarios/matrix-time.web.ts) |
| 15.4 | Four time roles and fixed bubble scales | 408 | [Integration](../../tests/integration/scenarios/bubble-time.cjs) · [Web](../../tests/integration/scenarios/bubble-time.web.ts) |
| 16.4 | Reuse variables and synchronize time in 3D | 409 | [Integration](../../tests/integration/scenarios/cube-time.cjs) · [Web](../../tests/integration/scenarios/cube-time.web.ts) |
| 17.3 | Time settings per parallel axis | 410 | [Integration](../../tests/integration/scenarios/parallel-time.cjs) · [Web](../../tests/integration/scenarios/parallel-time.web.ts) |
| 18.4 | Time roles in four conditional plot types | 411 | [Integration](../../tests/integration/scenarios/condition-time.cjs) · [Web](../../tests/integration/scenarios/condition-time.web.ts) |
| 19.1.3 | Multiple periods of one PCA group, reports and reconstruction | 412 | [Integration](../../tests/integration/scenarios/pca-time.cjs) · [Web](../../tests/integration/scenarios/pca-time.web.ts) |
| 19.2.6 | MDS periods, axes and fit diagnostics | 413 | [Integration](../../tests/integration/scenarios/mds-time.cjs) · [Web](../../tests/integration/scenarios/mds-time.web.ts) |
| 19.2.7 | MDS units and hover readings | 414 | [Integration](../../tests/integration/scenarios/mds-scale.cjs) · [Web](../../tests/integration/scenarios/mds-scale.web.ts) |
| 19.2.8 | MDS windows and axes after writing fields | 415 | [Integration](../../tests/integration/scenarios/mds-names.cjs) · [Web](../../tests/integration/scenarios/mds-names.web.ts) |
| 19.3.3 | Save t-SNE replay frames and statistics | 416 | [Integration](../../tests/integration/scenarios/sne-names.cjs) · [Web](../../tests/integration/scenarios/sne-names.web.ts) |
| 19.4.2 / 19.5.2 | Select clustering inputs and constraints by year | 417 | [Integration](../../tests/integration/scenarios/cluster-time.cjs) · [Web](../../tests/integration/scenarios/cluster-time.web.ts) |
| 19.6.2 / 19.7.2 | Centroid weighting in K Medoids and Spectral | 418 | [Integration](../../tests/integration/scenarios/centroid-setup.cjs) · [Web](../../tests/integration/scenarios/centroid-setup.web.ts) |
| 19.8.2 / 19.4.3 / 19.5.3 | Hierarchical linkage and K Means or K Medians centers | 419 | [Integration](../../tests/integration/scenarios/weighted-hierarchy.cjs) · [Web](../../tests/integration/scenarios/weighted-hierarchy.web.ts) |
| 19.9.2 / 19.10.2 | Period variables and automatic density thresholds | 420 | [Integration](../../tests/integration/scenarios/density-time.cjs) · [Web](../../tests/integration/scenarios/density-time.web.ts) |
| 19.11.2–19.14.2 | Annual lower bounds and weights for constrained clustering | 421 | [Integration](../../tests/integration/scenarios/region-periods.cjs) · [Web](../../tests/integration/scenarios/region-periods.web.ts) |
| 19.15.2 / 19.16.3 | Time constraints and decimal limits for AZP and max-p | 422 | [Integration](../../tests/integration/scenarios/fractional-limits.cjs) · [Web](../../tests/integration/scenarios/fractional-limits.web.ts) |
| 19.17.2–19.19.2 | Period-specific matching, spatial repair and validation | 423 | [Integration](../../tests/integration/scenarios/indicator-periods.cjs) · [Web](../../tests/integration/scenarios/indicator-periods.web.ts) |
| 20.5 | Moran time synchronization, gaps and space-time correlation | 424 | [Integration](../../tests/integration/scenarios/moran-clock.cjs) · [Web](../../tests/integration/scenarios/moran-clock.web.ts) |
| 21.5 | Correlogram periods and multi-period distance plots | 425 | [Integration](../../tests/integration/scenarios/distance-periods.cjs) · [Web](../../tests/integration/scenarios/distance-periods.web.ts) |
| 22.5.3 / 22.6.2 | Missing local periods, overlapping fixed columns and facets | 426 | [Integration](../../tests/integration/scenarios/sparse-lisa.cjs) · [Web](../../tests/integration/scenarios/sparse-lisa.web.ts) |
| 22.7.2 / 22.8.2 | Choose periods for local join counts and quantiles | 427 | [Integration](../../tests/integration/scenarios/binary-periods.cjs) · [Web](../../tests/integration/scenarios/binary-periods.web.ts) |
| 22.9.8 | Neighbor Match periods, saved graph selections and exports | 428 | [Integration](../../tests/integration/scenarios/match-periods.cjs) · [Web](../../tests/integration/scenarios/match-periods.web.ts) |
| 23.8 / 21.6 | Follow the time player in a correlogram | 429 | [Integration](../../tests/integration/scenarios/correlation-clock.cjs) · [Web](../../tests/integration/scenarios/correlation-clock.web.ts) |
| 24.5 | Averages Chart time groups and vertical axis | 430 | [Integration](../../tests/integration/scenarios/average-scale.cjs) · [Web](../../tests/integration/scenarios/average-scale.web.ts) |
| 25.3 | Classic regression across periods | 431 | [Integration](../../tests/integration/scenarios/regression-periods.cjs) · [Web](../../tests/integration/scenarios/regression-periods.web.ts) |
| 1.13 | Nonspatial File Geodatabase tables | 432 | [Integration](../../tests/integration/scenarios/gdb-table.cjs) · [Web](../../tests/integration/scenarios/gdb-table.web.ts) |

### Exports and statistical reports

| Section | Feature or check | Phase | Driver |
|---|---|---|---|
| 1.14 | Mixed GeoPackage layers and tables | 433 | [Integration](../../tests/integration/scenarios/package-tables.cjs) · [Web](../../tests/integration/scenarios/package-tables.web.ts) |
| 3.9 | Export tables, selections and summaries to GeoPackage | 434 | [Integration](../../tests/integration/scenarios/attribute-package.cjs) · [Web](../../tests/integration/scenarios/attribute-package.web.ts) |
| 4.11.4 | Stack nonspatial tables | 435 | [Integration](../../tests/integration/scenarios/attribute-stack.cjs) · [Web](../../tests/integration/scenarios/attribute-stack.web.ts) |
| 4.11.5 | Merge nonspatial GeoPackage tables | 436 | [Integration](../../tests/integration/scenarios/merge-package.cjs) · [Web](../../tests/integration/scenarios/merge-package.web.ts) |
| 5.2.4 | KML folder extents for grids | 437 | [Integration](../../tests/integration/scenarios/kml-grid.cjs) · [Web](../../tests/integration/scenarios/kml-grid.web.ts) |
| 5.3.2 | KML layer selection for spatial joins | 438 | [Integration](../../tests/integration/scenarios/join-folder.cjs) · [Web](../../tests/integration/scenarios/join-folder.web.ts) |
| 6.13 | Distance weights by period and variable | 439 | [Integration](../../tests/integration/scenarios/weight-periods.cjs) · [Web](../../tests/integration/scenarios/weight-periods.web.ts) |
| 7.17 | Choose periods for events and denominators | 440 | [Integration](../../tests/integration/scenarios/rate-periods.cjs) · [Web](../../tests/integration/scenarios/rate-periods.web.ts) |
| 7.18 | Rate time-variable options | 441 | [Integration](../../tests/integration/scenarios/rate-clock.cjs) · [Web](../../tests/integration/scenarios/rate-clock.web.ts) |
| 8.6 | Synchronize cartogram variables across time | 442 | [Integration](../../tests/integration/scenarios/cart-clock.cjs) · [Web](../../tests/integration/scenarios/cart-clock.web.ts) |
| 9.4 | Animation ranking, record numbers and tied thresholds | 443 | [Integration](../../tests/integration/scenarios/movie-ties.cjs) · [Web](../../tests/integration/scenarios/movie-ties.web.ts) |
| 10.6 | Frequency axes and variable-width category bars | 444 | [Integration](../../tests/integration/scenarios/category-frequency.cjs) · [Web](../../tests/integration/scenarios/category-frequency.web.ts) |
| 10.7 | Classification preview menu and saved selection | 445 | [Integration](../../tests/integration/scenarios/category-brush.cjs) · [Web](../../tests/integration/scenarios/category-brush.web.ts) |
| 10.8 | Copy and export classification previews | 446 | [Integration](../../tests/integration/scenarios/category-image.cjs) · [Web](../../tests/integration/scenarios/category-image.web.ts) |
| 11.5 / 12.5 / 13.4 | Image dimensions and statistics for histograms, boxes and scatter plots | 447 | [Integration](../../tests/integration/scenarios/plot-size.cjs) · [Web](../../tests/integration/scenarios/plot-size.web.ts) |
| 14.3 | Save matrix images as BMP and PNG | 448 | [Integration](../../tests/integration/scenarios/matrix-bitmap.cjs) · [Web](../../tests/integration/scenarios/matrix-bitmap.web.ts) |
| 15.5 | Bubble, 3D and parallel plot export layouts | 449 | [Integration](../../tests/integration/scenarios/plot-layout.cjs) · [Web](../../tests/integration/scenarios/plot-layout.web.ts) |
| 18.5 | Conditional map layouts and direct plot saves | 450 | [Integration](../../tests/integration/scenarios/facet-image.cjs) · [Web](../../tests/integration/scenarios/facet-image.web.ts) |
| 19.1.4 | Native PCA text reports and full history | 451 | — |
| 19.2.9 | Open saved three-dimensional MDS coordinates in a 3D plot | 452 | [Integration](../../tests/integration/scenarios/mds-cube.cjs) · [Web](../../tests/integration/scenarios/mds-cube.web.ts) |
| 19.3.4 | t-SNE iteration logs, final cost and text export | 453 | [Integration](../../tests/integration/scenarios/sne-log.cjs) · [Web](../../tests/integration/scenarios/sne-log.web.ts) |
| 19.3.5 | Separate classic app and fixed C++ t-SNE comparisons | 454 | — |
| 19.4.3 | K Means and K Medians summaries | 455 | [Integration](../../tests/integration/scenarios/partition-report.cjs) · [Web](../../tests/integration/scenarios/partition-report.web.ts) |
| 19.6.3 / 19.7.3 | K Medoids and Spectral text summaries | 456 | [Integration](../../tests/integration/scenarios/summary-text.cjs) · [Web](../../tests/integration/scenarios/summary-text.web.ts) |
| 19.8.3 | Hierarchical summary after cutting the tree | 457 | [Integration](../../tests/integration/scenarios/tree-text.cjs) · [Web](../../tests/integration/scenarios/tree-text.web.ts) |
| 19.9.3 / 19.10.3 | Density reports, noise and equal-length edges | 458 | [Integration](../../tests/integration/scenarios/density-text.cjs) · [Web](../../tests/integration/scenarios/density-text.web.ts) |
| 19.11.3 | SC K Means reports before and after repair | 459 | [Integration](../../tests/integration/scenarios/repair-report.cjs) · [Web](../../tests/integration/scenarios/repair-report.web.ts) |
| 19.12.3 / 19.13.3 / 19.14.3 | Four-region SCHC, SKATER and REDCAP profiles | 460 | [Integration](../../tests/integration/scenarios/region-text.cjs) · [Web](../../tests/integration/scenarios/region-text.web.ts) |
| 19.15.3 / 19.16.4 | AZP and max-p objectives and centers in original units | 461 | [Integration](../../tests/integration/scenarios/zoning-report.cjs) · [Web](../../tests/integration/scenarios/zoning-report.web.ts) |
| 19.17.3 / 19.18.3 / 19.19.3 | Match, repair and spatial validation reports | 462 | [Integration](../../tests/integration/scenarios/cluster-window.cjs) · [Web](../../tests/integration/scenarios/cluster-window.web.ts) |
| 20.6 | Moran permutation distribution and context-menu Run | 463 | [Integration](../../tests/integration/scenarios/moran-reference-distribution.cjs) · [Web](../../tests/integration/scenarios/moran-reference-distribution.web.ts) |
| 21.7 | Distance slider and full-layer bounding box | 464 | [Integration](../../tests/integration/scenarios/distance-slider.cjs) · [Web](../../tests/integration/scenarios/distance-slider.web.ts) |
| 22.1.21 | Significance thresholds, colors and attainable precision | 465 | [Integration](../../tests/integration/scenarios/significance-bands.cjs) · [Web](../../tests/integration/scenarios/significance-bands.web.ts) |
| 22.2.5 / 22.3.2 / 22.4.2 | Shared TSX inference dialog | 466 | [Integration](../../tests/integration/scenarios/inference-settings.cjs) · [Web](../../tests/integration/scenarios/inference-settings.web.ts) |
| 22.5.4 / 22.6.3 | BiLISA and multivariate Local Geary result fields | 467 | [Integration](../../tests/integration/scenarios/result-fields.cjs) · [Web](../../tests/integration/scenarios/result-fields.web.ts) |
| 22.7.3 / 22.8.3 | Quantile indicators, join count inference and table output | 468 | [Integration](../../tests/integration/scenarios/join-inference.cjs) · [Web](../../tests/integration/scenarios/join-inference.web.ts) |
| 22.7.4 / 22.8.4 | Co-location correction and zero joins | 469 | [Integration](../../tests/integration/scenarios/sparse-join.cjs) · [Web](../../tests/integration/scenarios/sparse-join.web.ts) |
| 22.9.9 | Nondefault Neighbor Match distances and output fields | 470 | [Integration](../../tests/integration/scenarios/neighbor-match-output-options.cjs) · [Web](../../tests/integration/scenarios/neighbor-match-output-options.web.ts) |
| 23.9 | Open and reuse the player and group editor together | 471 | [Integration](../../tests/integration/scenarios/time-pair.cjs) · [Web](../../tests/integration/scenarios/time-pair.web.ts) |
| 24.6 | Cross-period marks and interval constraints for averages | 472 | [Integration](../../tests/integration/scenarios/average-periods.cjs) · [Web](../../tests/integration/scenarios/average-periods.web.ts) |
| 25.4 | Regression candidate order and draft weights | 473 | [Integration](../../tests/integration/scenarios/regression-lists.cjs) · [Web](../../tests/integration/scenarios/regression-lists.web.ts) |

### Layer restoration and teaching projects

| Section | Feature or check | Phase | Driver |
|---|---|---|---|
| 1.15 | Versioned window, selection and table reads after a layer switch | 474 | [Integration](../../tests/integration/scenarios/layer-version.cjs) · [Web](../../tests/integration/scenarios/layer-version.web.ts) |
| 1.16 | Preselect, overlay and restore KML sublayers | 475 | [Integration](../../tests/integration/scenarios/overlay-folder.cjs) · [Web](../../tests/integration/scenarios/overlay-folder.web.ts) |
| 1.17 | Classic multipart GeoArrow and decimals | 476 | [Integration](../../tests/integration/scenarios/arrow-polygons.cjs) · [Web](../../tests/integration/scenarios/arrow-polygons.web.ts) |
| 3.10 | Update field names and export attributes alone | 477 | [Integration](../../tests/integration/scenarios/export-names.cjs) · [Web](../../tests/integration/scenarios/export-names.web.ts) |
| 1.18 | Language preference and menus | 478 | [Integration](../../tests/integration/scenarios/menu-language.cjs) · [Web](../../tests/integration/scenarios/menu-language.web.ts) |
| 4.12.3 | Table display precision in Data preferences | 479 | [Integration](../../tests/integration/scenarios/table-defaults.cjs) · [Web](../../tests/integration/scenarios/table-defaults.web.ts) |
| 3.11 | CSVT for full and selected CSV exports | 480 | [Integration](../../tests/integration/scenarios/csv-types.cjs) · [Web](../../tests/integration/scenarios/csv-types.web.ts) |
| 1.19 | Teaching projects and workbook access | 481 | — |
| 1.20 | Bilingual preview guides and project inventory | 482 | — |
| 1.21 | Independent layer windows and palettes | 483 | — |
| 18.6 | Conditional maps from the toolbar | 484 | — |
| 15.6 | Cross-host bubble size and selection restoration | 485 | — |
| 1.22 | Sample gallery and offline recovery | 486 | [Integration](../../tests/integration/scenarios/sample-catalog.cjs) · [Web](../../tests/integration/scenarios/sample-catalog.web.ts) |
| 1.23 | Local package and 100,000-point startup across windows | 487 | — |
| 1.24 | WFS and GeoJSON timeouts | 488 | [Integration](../../tests/integration/scenarios/source-timeout.cjs) · [Web](../../tests/integration/scenarios/source-timeout.web.ts) |
| 1.25 | SQLite metadata visibility | 489 | [Integration](../../tests/integration/scenarios/sqlite-metadata.cjs) · [Web](../../tests/integration/scenarios/sqlite-metadata.web.ts) |
| 4.12.4 | Date and time detection priority | 490 | [Integration](../../tests/integration/scenarios/date-prefs.cjs) · [Web](../../tests/integration/scenarios/date-prefs.web.ts) |
| 4.12.5 | Mixed date conversion in variable properties | 491 | [Integration](../../tests/integration/scenarios/mixed-dates.cjs) · [Web](../../tests/integration/scenarios/mixed-dates.web.ts) |
| 19.4.4 | Stopping criteria for automatic cluster weighting | 492 | [Integration](../../tests/integration/scenarios/auto-stop.cjs) · [Web](../../tests/integration/scenarios/auto-stop.web.ts) |
| 1.26 | PostGIS metadata and merge | 493 | [Integration](../../tests/integration/scenarios/metadata-pg.cjs) · [Web](../../tests/integration/scenarios/metadata-pg.web.ts) |
| 4.11.6 | CSV field settings for Merge | 494 | [Integration](../../tests/integration/scenarios/merge-csv.cjs) · [Web](../../tests/integration/scenarios/merge-csv.web.ts) |
| 1.27 | Recent files and sample sidebar | 495 | [Integration](../../tests/integration/scenarios/connect-panel.cjs) · [Web](../../tests/integration/scenarios/connect-panel.web.ts) |
| 7.19 | Main-map selection opacity | 496 | [Integration](../../tests/integration/scenarios/map-alpha.cjs) · [Web](../../tests/integration/scenarios/map-alpha.web.ts) |
| 7.20 | Independent map and cartogram selection opacity | 497 | [Integration](../../tests/integration/scenarios/independent-alpha.cjs) · [Web](../../tests/integration/scenarios/independent-alpha.web.ts) |
| 8.7 | Cartogram layout preview and export | 498 | [Integration](../../tests/integration/scenarios/cart-layout.cjs) · [Web](../../tests/integration/scenarios/cart-layout.web.ts) |
| 7.21 | Map preview and vector export | 499 | [Integration](../../tests/integration/scenarios/map-layout.cjs) · [Web](../../tests/integration/scenarios/map-layout.web.ts) |
| 7.22 | Ten map buttons, extent and overlays | 500 | [Integration](../../tests/integration/scenarios/nav-map.cjs) · [Web](../../tests/integration/scenarios/nav-map.web.ts) |
| 7.23 | Map selection shapes, saving and neighbors | 501 | [Integration](../../tests/integration/scenarios/chicago-map-brush.cjs) · [Web](../../tests/integration/scenarios/chicago-map-brush.web.ts) |
| 7.24 | Map status and adjacency hints | 502 | [Integration](../../tests/integration/scenarios/map-status.cjs) · [Web](../../tests/integration/scenarios/map-status.web.ts) |
| 7.25 | Hover and click on coincident points | 503 | [Integration](../../tests/integration/scenarios/map-overlap.cjs) · [Web](../../tests/integration/scenarios/map-overlap.web.ts) |
| 7.26 | Centers, Voronoi polygons and minimum spanning trees | 504 | [Integration](../../tests/integration/scenarios/map-shapes.cjs) · [Web](../../tests/integration/scenarios/map-shapes.web.ts) |
| 7.27 | Point heat maps and core distances | 505 | [Integration](../../tests/integration/scenarios/map-heat.cjs) · [Web](../../tests/integration/scenarios/map-heat.web.ts) |
| 7.28 | Map color context menu | 506 | [Integration](../../tests/integration/scenarios/independent-colors.cjs) · [Web](../../tests/integration/scenarios/independent-colors.web.ts) |
| 1.28 | System preference for selection opacity | 507 | [Integration](../../tests/integration/scenarios/transparency-profile.cjs) · [Web](../../tests/integration/scenarios/transparency-profile.web.ts) |
| 13.5 | Scatter selection and plot transparency | 508 | [Integration](../../tests/integration/scenarios/plot-opacity.cjs) · [Web](../../tests/integration/scenarios/plot-opacity.web.ts) |
| 1.29 | Rebuild on layer change and reject stale selection revisions | 510 | [Integration](../../tests/integration/scenarios/switch-replay.cjs) · [Web](../../tests/integration/scenarios/switch-replay.web.ts) |
| 6.14 | Restore two weights and four connectivity windows | 511 | [Integration](../../tests/integration/scenarios/restore-connectivity.cjs) · [Web](../../tests/integration/scenarios/restore-connectivity.web.ts) |
| 22.1.22 | Restore linked Moran plot display settings | 512 | [Integration](../../tests/integration/scenarios/linked-scatter-style.cjs) · [Web](../../tests/integration/scenarios/linked-scatter-style.web.ts) |
| 8.8 | Restore a cartogram’s independent geographic map | 513 | [Integration](../../tests/integration/scenarios/cart-frame.cjs) · [Web](../../tests/integration/scenarios/cart-frame.web.ts) |
| 4.11.7 | Merge same-named time columns and inspect unmatched rows | 514 | [Integration](../../tests/integration/scenarios/merge-periods.cjs) · [Web](../../tests/integration/scenarios/merge-periods.web.ts) |
| 23.10 | Preview and export missing periods in multiple groups | 515 | [Integration](../../tests/integration/scenarios/time-gaps-export.cjs) · [Web](../../tests/integration/scenarios/time-gaps-export.web.ts) |
| 19.9.4 | Duplicate DBSCAN coordinates and zero radius | 516 | [Integration](../../tests/integration/scenarios/coincident-density.cjs) · [Web](../../tests/integration/scenarios/coincident-density.web.ts) |
| 19.9.5 | DBSCAN meters and kilometers | 517 | [Integration](../../tests/integration/scenarios/bank-units.cjs) · [Web](../../tests/integration/scenarios/bank-units.web.ts) |
| 3.12 | Restore multi-display window and subplot layouts | 518 | [Integration](../../tests/integration/scenarios/screen-layout.cjs) · [Web](../../tests/integration/scenarios/screen-layout.web.ts) |
| 11.6 | Minimize and recover windows by variable | 519 | [Integration](../../tests/integration/scenarios/window-menu.cjs) · [Web](../../tests/integration/scenarios/window-menu.web.ts) |
| 6.15 | Distance band warnings, isolates and weights IDs | 520 | [Integration](../../tests/integration/scenarios/band-isolates.cjs) · [Web](../../tests/integration/scenarios/band-isolates.web.ts) |
| 20.7 | Confirm isolates in a Moran scatter plot | 521 | [Integration](../../tests/integration/scenarios/moran-isolates.cjs) · [Web](../../tests/integration/scenarios/moran-isolates.web.ts) |
| 22.1.23 | No-neighbor records in three Local Moran windows | 522 | [Integration](../../tests/integration/scenarios/lisa-isolates.cjs) · [Web](../../tests/integration/scenarios/lisa-isolates.web.ts) |
| 19.12.4 / 19.13.4 / 19.14.4 | Tree connectivity after replacing weights | 523 | [Integration](../../tests/integration/scenarios/regional-islands.cjs) · [Web](../../tests/integration/scenarios/regional-islands.web.ts) |
| 25.5 | Classic OLS with isolates and numeric weights | 524 | [Integration](../../tests/integration/scenarios/regression-isolates.cjs) · [Web](../../tests/integration/scenarios/regression-isolates.web.ts) |
| 1.30 | Open every bundled project from the bilingual guides | 525 | — |
| 1.31 | Continuous classroom layer switches and table undo | 526 | — |
| 19.3.6 | t-SNE trajectories and fused multiply-add | 527 | — |
