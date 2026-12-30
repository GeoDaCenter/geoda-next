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
| 12 | Box Plot | Change the hinge and inspect the outliers. |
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
| 19.8 | Hierarchical | 175 | [Integration](../../tests/integration/visit175.cjs) · [Web](../../tests/integration/web-visit175.ts) |
| 19.9 | DBSCAN and DBSCAN* | 176 | [Integration](../../tests/integration/visit176.cjs) · [Web](../../tests/integration/web-visit176.ts) |
| 19.10 | HDBSCAN | 177 | [Integration](../../tests/integration/visit177.cjs) · [Web](../../tests/integration/web-visit177.ts) |
| 19.11 | Spatially constrained K Means | 178 | [Integration](../../tests/integration/visit178.cjs) · [Web](../../tests/integration/web-visit178.ts) |
| 19.12 | SCHC | 179 | [Integration](../../tests/integration/visit179.cjs) · [Web](../../tests/integration/web-visit179.ts) |
| 19.13 | SKATER | 180 | [Integration](../../tests/integration/visit180.cjs) · [Web](../../tests/integration/web-visit180.ts) |
| 19.14 | REDCAP | 181 | [Integration](../../tests/integration/visit181.cjs) · [Web](../../tests/integration/web-visit181.ts) |
| 19.15 | AZP | 182 | [Integration](../../tests/integration/visit182.cjs) · [Web](../../tests/integration/web-visit182.ts) |
| 19.16 | max-p | 183 | [Integration](../../tests/integration/visit183.cjs) · [Web](../../tests/integration/web-visit183.ts) |
| 19.17 | Cluster Match Map | 184 | [Integration](../../tests/integration/visit184.cjs) · [Web](../../tests/integration/web-visit184.ts) |
| 19.18 | Make Spatial | 185 | [Integration](../../tests/integration/visit185.cjs) · [Web](../../tests/integration/web-visit185.ts) |
| 19.19 | Validation | 186 | [Integration](../../tests/integration/visit186.cjs) · [Web](../../tests/integration/web-visit186.ts) |
| 20.1 | Moran Scatter Plot | 187 | [Integration](../../tests/integration/visit187.cjs) · [Web](../../tests/integration/web-visit187.ts) |
| 21.1 | Spatial Correlogram | 188 | [Integration](../../tests/integration/visit188.cjs) · [Web](../../tests/integration/web-visit188.ts) |
| 21.2 | Distance Scatter Plot | 189 | [Integration](../../tests/integration/visit189.cjs) · [Web](../../tests/integration/web-visit189.ts) |
| 22.1 | Univariate Local Moran’s I | 190–191 | [Integration](../../tests/integration/visit190.cjs) · [Web](../../tests/integration/web-visit190.ts) · [Integration](../../tests/integration/visit191.cjs) · [Web](../../tests/integration/web-visit191.ts) |
| 22.2 | Median, differential and EB Local Moran | 192 | [Integration](../../tests/integration/visit192.cjs) · [Web](../../tests/integration/web-visit192.ts) |
| 22.3 | Univariate Local Geary | 193 | [Integration](../../tests/integration/visit193.cjs) · [Web](../../tests/integration/web-visit193.ts) |
| 22.4 | Local G and G* | 194 | [Integration](../../tests/integration/visit194.cjs) · [Web](../../tests/integration/web-visit194.ts) |
| 22.5 | Bivariate Local Moran’s I | 195 | [Integration](../../tests/integration/visit195.cjs) · [Web](../../tests/integration/web-visit195.ts) |
| 22.6 | Multivariate Local Geary | 196 | [Integration](../../tests/integration/visit196.cjs) · [Web](../../tests/integration/web-visit196.ts) |
| 22.7 | Univariate, bivariate and co-location join counts | 197 | [Integration](../../tests/integration/visit197.cjs) · [Web](../../tests/integration/web-visit197.ts) |
| 22.8 | Univariate and multivariate quantile LISA | 198 | [Integration](../../tests/integration/visit198.cjs) · [Web](../../tests/integration/web-visit198.ts) |
| 22.9 | Local Neighbor Match Test | 199 | [Integration](../../tests/integration/visit199.cjs) · [Web](../../tests/integration/web-visit199.ts) |
| 23.1 | Time Player | 200 | [Integration](../../tests/integration/visit200.cjs) · [Web](../../tests/integration/web-visit200.ts) |
| 23.2 | Time Editor | 201 | [Integration](../../tests/integration/visit201.cjs) · [Web](../../tests/integration/web-visit201.ts) |
| 24.1 | Averages Chart | 202 | [Integration](../../tests/integration/visit202.cjs) · [Web](../../tests/integration/web-visit202.ts) |
| 25.1 | Classic regression | 203 | [Integration](../../tests/integration/visit203.cjs) · [Web](../../tests/integration/web-visit203.ts) |

### Files, table operations and plot controls

| Section | Feature or check | Phase | Driver |
|---|---|---|---|
| 1.1 | Connect to Data Source on the web | 204 | [Integration](../../tests/integration/visit204.cjs) · [Web](../../tests/integration/web-visit204.ts) |
| 1.2 | KML | 205 | [Integration](../../tests/integration/visit205.cjs) · [Web](../../tests/integration/web-visit205.ts) |
| 1.3 | Binary Excel .xls files | 206 | [Integration](../../tests/integration/visit206.cjs) · [Web](../../tests/integration/web-visit206.ts) |
| 1.4 | SQLite and SpatiaLite layer names | 207 | [Integration](../../tests/integration/visit207.cjs) · [Web](../../tests/integration/web-visit207.ts) |
| 1.5 | MapInfo MIF/MID and native TAB | 208 | [Integration](../../tests/integration/visit208.cjs) · [Web](../../tests/integration/web-visit208.ts) |
| 1.6 | ESRI File Geodatabase | 209 | [Integration](../../tests/integration/visit209.cjs) · [Web](../../tests/integration/web-visit209.ts) |
| 3.1 | Save As and Save Selected As | 210 | [Integration](../../tests/integration/visit210.cjs) · [Web](../../tests/integration/web-visit210.ts) |
| 3.2 | GeoParquet and GeoArrow | 211 | [Integration](../../tests/integration/visit211.cjs) · [Web](../../tests/integration/web-visit211.ts) |
| 3.3 | KML and OpenDocument spreadsheets | 212 | [Integration](../../tests/integration/visit212.cjs) · [Web](../../tests/integration/web-visit212.ts) |
| 3.4 | SQLite, MapInfo and File Geodatabase export | 213 | [Integration](../../tests/integration/visit213.cjs) · [Web](../../tests/integration/web-visit213.ts) |
| 4.1 | Selection Tool | 214 | [Integration](../../tests/integration/visit214.cjs) · [Web](../../tests/integration/web-visit214.ts) |
| 4.2 | Assign Values and Save Selection | 215 | [Integration](../../tests/integration/visit215.cjs) · [Web](../../tests/integration/web-visit215.ts) |
| 4.3 | Calculator special operations | 216 | [Integration](../../tests/integration/visit216.cjs) · [Web](../../tests/integration/web-visit216.ts) |
| 4.4 | Univariate calculations | 217 | [Integration](../../tests/integration/visit217.cjs) · [Web](../../tests/integration/web-visit217.ts) |
| 4.5 | Bivariate calculations | 218 | [Integration](../../tests/integration/visit218.cjs) · [Web](../../tests/integration/web-visit218.ts) |
| 4.6 | Spatial lag | 219 | [Integration](../../tests/integration/visit219.cjs) · [Web](../../tests/integration/web-visit219.ts) |
| 4.7 | Rate calculations | 220 | [Integration](../../tests/integration/visit220.cjs) · [Web](../../tests/integration/web-visit220.ts) |
| 4.8 | Date and time calculations | 221 | [Integration](../../tests/integration/visit221.cjs) · [Web](../../tests/integration/web-visit221.ts) |
| 4.9 | Encode table text | 222 | [Integration](../../tests/integration/visit222.cjs) · [Web](../../tests/integration/web-visit222.ts) |
| 4.10 | Aggregate | 223 | [Integration](../../tests/integration/visit223.cjs) · [Web](../../tests/integration/web-visit223.ts) |
| 4.11 | Merge and Stack | 224 | [Integration](../../tests/integration/visit224.cjs) · [Web](../../tests/integration/web-visit224.ts) |
| 4.12 | Edit Variable Properties | 225 | [Integration](../../tests/integration/visit225.cjs) · [Web](../../tests/integration/web-visit225.ts) |
| 5.1 | Points from Table and Create Grid (5.2) | 226 | [Integration](../../tests/integration/visit226.cjs) · [Web](../../tests/integration/web-visit226.ts) |
| 5.3 | Spatial Join | 227 | [Integration](../../tests/integration/visit227.cjs) · [Web](../../tests/integration/web-visit227.ts) |
| 5.4 | Dissolve | 228 | [Integration](../../tests/integration/visit228.cjs) · [Web](../../tests/integration/web-visit228.ts) |
| 6.1 | Kernel distance weights | 229 | [Integration](../../tests/integration/visit229.cjs) · [Web](../../tests/integration/web-visit229.ts) |
| 6.2 | Intersect, combine and symmetrize weights | 230 | [Integration](../../tests/integration/visit230.cjs) · [Web](../../tests/integration/web-visit230.ts) |
| 6.3 | Remove weights | 231 | [Integration](../../tests/integration/visit231.cjs) · [Web](../../tests/integration/web-visit231.ts) |
| 7.1 | Conditional Map | 232 | [Integration](../../tests/integration/visit232.cjs) · [Web](../../tests/integration/web-visit232.ts) |
| 7.2 | Text groups and mixed conditions | 233 | [Integration](../../tests/integration/visit233.cjs) · [Web](../../tests/integration/web-visit233.ts) |
| 8.1 | Select, invert and save cartogram selections | 234 | [Integration](../../tests/integration/visit234.cjs) · [Web](../../tests/integration/web-visit234.ts) |
| 8.2 | Improve Cartogram and restore its layout | 235 | [Integration](../../tests/integration/visit235.cjs) · [Web](../../tests/integration/web-visit235.ts) |
| 9.1 | Animation period and speed | 236 | [Integration](../../tests/integration/visit236.cjs) · [Web](../../tests/integration/web-visit236.ts) |
| 10.1 | Group fields and automatic breaks | 237 | [Integration](../../tests/integration/visit237.cjs) · [Web](../../tests/integration/web-visit237.ts) |
| 11.1 | Histogram bar selection and status | 238 | [Integration](../../tests/integration/visit238.cjs) · [Web](../../tests/integration/web-visit238.ts) |
| 11.2 | Text categories in histograms | 239 | [Integration](../../tests/integration/visit239.cjs) · [Web](../../tests/integration/web-visit239.ts) |
| 12.1 | Box Plot over Time | 240 | [Integration](../../tests/integration/visit240.cjs) · [Web](../../tests/integration/web-visit240.ts) |
| 13.1 | Independent scatter scales across periods | 241 | [Integration](../../tests/integration/visit241.cjs) · [Web](../../tests/integration/web-visit241.ts) |
| — | Cross-platform packaging | 241b | — |
| — | Select and invert on the map | 242 | [Integration](../../tests/integration/visit242.cjs) · [Web](../../tests/integration/web-visit242.ts) |
| — | Add a map layer | 243 | [Integration](../../tests/integration/visit243.cjs) · [Web](../../tests/integration/web-visit243.ts) |
| — | Map layer settings | 244 | [Integration](../../tests/integration/visit244.cjs) · [Web](../../tests/integration/web-visit244.ts) |
| — | Zoom, pan and full extent | 245 | [Integration](../../tests/integration/visit245.cjs) · [Web](../../tests/integration/web-visit245.ts) |
| — | Basemap and refresh | 246 | [Integration](../../tests/integration/visit246.cjs) · [Web](../../tests/integration/web-visit246.ts) |
| 14.1 | Matrix point and fit colors | 248 | [Integration](../../tests/integration/visit248.cjs) · [Web](../../tests/integration/web-visit248.ts) |
| 15.1 | Bubble legend and image output | 249 | [Integration](../../tests/integration/visit249.cjs) · [Web](../../tests/integration/web-visit249.ts) |
| 16.1 | 3D trackball and selection box | 250 | [Integration](../../tests/integration/visit250.cjs) · [Web](../../tests/integration/web-visit250.ts) |
| 16.2 | 3D neighbors, edges and weights | 251 | [Integration](../../tests/integration/visit251.cjs) · [Web](../../tests/integration/web-visit251.ts) |
| 17.1 | Reorder parallel axes and show quantiles | 253 | [Integration](../../tests/integration/visit253.cjs) · [Web](../../tests/integration/web-visit253.ts) |
| 18.1 | Conditional map legends and precision | 254 | [Integration](../../tests/integration/visit254.cjs) · [Web](../../tests/integration/web-visit254.ts) |
| 18.2 | Three conditional map selection shapes and keys | 255 | [Integration](../../tests/integration/visit255.cjs) · [Web](../../tests/integration/web-visit255.ts) |
| 19.1.1 | PCA scores and scaling | 256 | [Integration](../../tests/integration/visit256.cjs) · [Web](../../tests/integration/web-visit256.ts) |
| 19.1.2 | PCA report history and Kaiser cutoff | 257 | [Integration](../../tests/integration/visit257.cjs) · [Web](../../tests/integration/web-visit257.ts) |
| 19.2.1 | MDS distance bands | 258 | [Integration](../../tests/integration/visit258.cjs) · [Web](../../tests/integration/web-visit258.ts) |
| 19.2.2 | MDS nearest-neighbor and kernel weights | 259 | [Integration](../../tests/integration/visit259.cjs) · [Web](../../tests/integration/web-visit259.ts) |
| 19.2.3 | MDS selection, status and saving | 260 | [Integration](../../tests/integration/visit260.cjs) · [Web](../../tests/integration/web-visit260.ts) |
| 19.2.4 | MDS image dimensions | 261 | [Integration](../../tests/integration/visit261.cjs) · [Web](../../tests/integration/web-visit261.ts) |
| 19.2.5 | Save MDS selections with neighbors | 262 | [Integration](../../tests/integration/visit262.cjs) · [Web](../../tests/integration/web-visit262.ts) |
| 19.3.1 | Stop and restore a partial t-SNE run | 263 | [Integration](../../tests/integration/visit263.cjs) · [Web](../../tests/integration/web-visit263.ts) |
| 19.3.2 | Seed changes and small-sample perplexity | 264 | [Integration](../../tests/integration/visit264.cjs) · [Web](../../tests/integration/web-visit264.ts) |
| 19.4.1 / 19.5.1 | Separate K Means and K Medians result maps | 265 | [Integration](../../tests/integration/visit265.cjs) · [Web](../../tests/integration/web-visit265.ts) |
| 19.6.1 / 19.7.1 | K Medoids and Spectral result maps | 267 | [Integration](../../tests/integration/visit267.cjs) · [Web](../../tests/integration/web-visit267.ts) |
| 19.8.1 | Save a hierarchical tree cut | 269 | [Integration](../../tests/integration/visit269.cjs) · [Web](../../tests/integration/web-visit269.ts) |
| 19.9.1 / 19.10.1 | Density maps and unassigned records | 270 | [Integration](../../tests/integration/visit270.cjs) · [Web](../../tests/integration/web-visit270.ts) |
| 19.11.1–19.14.1 | Separate SC K Means, SCHC, SKATER and REDCAP maps | 273 | [Integration](../../tests/integration/visit273.cjs) · [Web](../../tests/integration/web-visit273.ts) |

### Result maps and inference

| Section | Feature or check | Phase | Driver |
|---|---|---|---|
| 19.15.1–19.16.1 | AZP and max-p region maps | 277 | [Integration](../../tests/integration/visit277.cjs) · [Web](../../tests/integration/web-visit277.ts) |
| 19.17.1 | Keep empty classes in Cluster Match Map | 279 | [Integration](../../tests/integration/visit279.cjs) · [Web](../../tests/integration/web-visit279.ts) |
| 19.18.1 | Make Spatial and already connected results | 280 | [Integration](../../tests/integration/visit280.cjs) · [Web](../../tests/integration/web-visit280.ts) |
| 19.19.1 | Spatial validation summary and separate map | 281 | [Integration](../../tests/integration/visit281.cjs) · [Web](../../tests/integration/web-visit281.ts) |
| 20.2 | Save individual Moran fields and check weights prompts | 283 | [Integration](../../tests/integration/visit283.cjs) · [Web](../../tests/integration/web-visit283.ts) |
| 20.3 | Moran group regressions and export | 284 | [Integration](../../tests/integration/visit284.cjs) · [Web](../../tests/integration/web-visit284.ts) |
| 20.4 | Initial selection, bilingual help and Moran images | 285 | [Integration](../../tests/integration/visit285.cjs) · [Web](../../tests/integration/web-visit285.ts) |
| 21.3 | Export correlogram and distance pairs to CSV | 286 | [Integration](../../tests/integration/visit286.cjs) · [Web](../../tests/integration/web-visit286.ts) |
| 21.4 | Style and export distance plots to PNG | 287 | [Integration](../../tests/integration/visit287.cjs) · [Web](../../tests/integration/web-visit287.ts) |
| 22.1.1 | Update both local maps from the significance view | 288 | [Integration](../../tests/integration/visit288.cjs) · [Web](../../tests/integration/web-visit288.ts) |
| 22.1.2 | Select all and retain significance colors | 289 | [Integration](../../tests/integration/visit289.cjs) · [Web](../../tests/integration/web-visit289.ts) |
| 22.1.3 | Save results from the significance window | 290 | [Integration](../../tests/integration/visit290.cjs) · [Web](../../tests/integration/web-visit290.ts) |
| 22.1.4 | Custom inference on significance maps | 291 | [Integration](../../tests/integration/visit291.cjs) · [Web](../../tests/integration/web-visit291.ts) |
| 22.1.5 | Navigate and copy local-statistics windows | 292 | [Integration](../../tests/integration/visit292.cjs) · [Web](../../tests/integration/web-visit292.ts) |
| 22.1.6 | Independent LISA basemaps and offline fallback | 293 | [Integration](../../tests/integration/visit293.cjs) · [Web](../../tests/integration/web-visit293.ts) |
| 22.1.7 | Refresh online themes on significance maps | 294 | [Integration](../../tests/integration/visit294.cjs) · [Web](../../tests/integration/web-visit294.ts) |
| 22.1.8 | Add and manage layers from local maps | 295 | [Integration](../../tests/integration/visit295.cjs) · [Web](../../tests/integration/web-visit295.ts) |
| 22.1.9 | Point radii, outer boundaries and transparent fill | 296 | [Integration](../../tests/integration/visit296.cjs) · [Web](../../tests/integration/web-visit296.ts) |
| 22.1.10 | Retain the active selection target under overlays | 297 | [Integration](../../tests/integration/visit297.cjs) · [Web](../../tests/integration/web-visit297.ts) |
| 22.1.11 | Connectivity context menu on local maps | 298 | [Integration](../../tests/integration/visit298.cjs) · [Web](../../tests/integration/web-visit298.ts) |
| 22.1.12 | Boundaries, colors, selection shapes and persistence | 299 | [Integration](../../tests/integration/visit299.cjs) · [Web](../../tests/integration/web-visit299.ts) |
| 22.1.13 | Save Image As and map layout preview | 300 | [Integration](../../tests/integration/visit300.cjs) · [Web](../../tests/integration/web-visit300.ts) |
| 22.1.14 | Open a conditional map in a separate window | 301 | [Integration](../../tests/integration/visit301.cjs) · [Web](../../tests/integration/web-visit301.ts) |
| 22.1.15 | Conditional LISA groups and precision | 302 | [Integration](../../tests/integration/visit302.cjs) · [Web](../../tests/integration/web-visit302.ts) |
| 22.1.16 | Vertical-only facets, unique values and project recovery | 303 | [Integration](../../tests/integration/visit303.cjs) · [Web](../../tests/integration/web-visit303.ts) |
| 22.1.17 | Create custom conditional breaks | 304 | [Integration](../../tests/integration/visit304.cjs) · [Web](../../tests/integration/web-visit304.ts) |
| 22.1.18 | Text conditions and large matrix pages | 305 | [Integration](../../tests/integration/visit305.cjs) · [Web](../../tests/integration/web-visit305.ts) |
| 22.1.19 | Local Moran and conditional-axis time controls | 306 | [Integration](../../tests/integration/visit306.cjs) · [Web](../../tests/integration/web-visit306.ts) |
| 22.2.1 | Two periods and separate differential Moran results | 307 | [Integration](../../tests/integration/visit307.cjs) · [Web](../../tests/integration/web-visit307.ts) |
| 22.2.2 | Separate differential Moran scatter plot | 308 | [Integration](../../tests/integration/visit308.cjs) · [Web](../../tests/integration/web-visit308.ts) |
| 22.2.3 | Open only the differential scatter plot | 309 | [Integration](../../tests/integration/visit309.cjs) · [Web](../../tests/integration/web-visit309.ts) |
| 22.2.4 | Local Moran with empirical Bayes rates | 310 | [Integration](../../tests/integration/visit310.cjs) · [Web](../../tests/integration/web-visit310.ts) |
| 22.3.1 | Local Geary periods and connectivity | 311 | [Integration](../../tests/integration/visit311.cjs) · [Web](../../tests/integration/web-visit311.ts) |
| 22.4.1 | Gi and Gi* time synchronization and weights | 312 | [Integration](../../tests/integration/visit312.cjs) · [Web](../../tests/integration/web-visit312.ts) |
| 22.5.1 | Two variable lists and bivariate Moran plots across time | 313 | [Integration](../../tests/integration/visit313.cjs) · [Web](../../tests/integration/web-visit313.ts) |
| 22.5.2 | Bivariate Local Moran time controls | 314 | [Integration](../../tests/integration/visit314.cjs) · [Web](../../tests/integration/web-visit314.ts) |
| 22.6.1 | Multivariate Local Geary period synchronization | 315 | [Integration](../../tests/integration/visit315.cjs) · [Web](../../tests/integration/web-visit315.ts) |
| 22.7.1 | Binary inputs and overlap in local join counts | 316 | [Integration](../../tests/integration/visit316.cjs) · [Web](../../tests/integration/web-visit316.ts) |
| 22.8.1 | Quantile LISA settings and weights access | 317 | [Integration](../../tests/integration/visit317.cjs) · [Web](../../tests/integration/web-visit317.ts) |
| 22.9.1 | Neighbor Match toolbar and independent views | 318 | [Integration](../../tests/integration/visit318.cjs) · [Web](../../tests/integration/web-visit318.ts) |
| 22.9.2 | Neighbor colors and distance details | 319 | [Integration](../../tests/integration/visit319.cjs) · [Web](../../tests/integration/web-visit319.ts) |
| 22.9.3 | Shape centers, Voronoi polygons and minimum spanning trees | 320 | [Integration](../../tests/integration/visit320.cjs) · [Web](../../tests/integration/web-visit320.ts) |
| 22.9.4 | Write or export centers and Voronoi polygons | 321 | [Integration](../../tests/integration/visit321.cjs) · [Web](../../tests/integration/web-visit321.ts) |
| 22.9.5 | Reopen tree weights and derived projects | 322 | [Integration](../../tests/integration/visit322.cjs) · [Web](../../tests/integration/web-visit322.ts) |
| 22.9.6 | Point-layer heat maps | 323 | [Integration](../../tests/integration/visit323.cjs) · [Web](../../tests/integration/web-visit323.ts) |
| 22.9.7 | Match map colors, saved selections and images | 324 | [Integration](../../tests/integration/visit324.cjs) · [Web](../../tests/integration/web-visit324.ts) |
| 23.3 | Fixed years and draft groups in Time Editor | 325 | [Integration](../../tests/integration/visit325.cjs) · [Web](../../tests/integration/web-visit325.ts) |
| 23.4 | Missing periods and placeholders | 326 | [Integration](../../tests/integration/visit326.cjs) · [Web](../../tests/integration/web-visit326.ts) |
| 23.5 | Save space-time tables and weights | 327 | [Integration](../../tests/integration/visit327.cjs) · [Web](../../tests/integration/web-visit327.ts) |
| 23.6 | Local space-time file formats | 328 | [Integration](../../tests/integration/visit328.cjs) · [Web](../../tests/integration/web-visit328.ts) |
| 24.2 | Separate Averages Chart report | 329 | [Integration](../../tests/integration/visit329.cjs) · [Web](../../tests/integration/web-visit329.ts) |
| 24.3 | Save dummy fields and test results | 330 | [Integration](../../tests/integration/visit330.cjs) · [Web](../../tests/integration/web-visit330.ts) |
| 25.2 | Save a regression report | 331 | [Integration](../../tests/integration/visit331.cjs) · [Web](../../tests/integration/web-visit331.ts) |

### Database exports and appearance

| Section | Feature or check | Phase | Driver |
|---|---|---|---|
| 1.7 | PostgreSQL and PostGIS connections | 332 | [Integration](../../tests/integration/visit332.cjs) · [Web](../../tests/integration/web-visit332.ts) |
| 3.5 | Save selected records to PostGIS | 333 | [Integration](../../tests/integration/visit333.cjs) · [Web](../../tests/integration/web-visit333.ts) |
| 4.11.1 | Database and web merge sources | 334 | [Integration](../../tests/integration/visit334.cjs) · [Web](../../tests/integration/web-visit334.ts) |
| 4.12.1 | DBF field length and precision | 336 | [Integration](../../tests/integration/visit336.cjs) · [Web](../../tests/integration/web-visit336.ts) |
| 4.12.2 | Read DBF definitions and check representable values | 337 | [Integration](../../tests/integration/visit337.cjs) · [Web](../../tests/integration/web-visit337.ts) |
| 5.2.1 | Shape export and database destinations | 338 | [Integration](../../tests/integration/visit338.cjs) · [Web](../../tests/integration/web-visit338.ts) |
| 5.2.2 | Create a grid in an empty workspace | 339 | [Integration](../../tests/integration/visit339.cjs) · [Web](../../tests/integration/web-visit339.ts) |
| 5.3.1 | Add multiple spatial join operations | 340 | — |
| 5.4.1 | Save dissolved features | 341 | [Integration](../../tests/integration/visit341.cjs) · [Web](../../tests/integration/web-visit341.ts) |
| 4.10.1 | Save aggregates | 342 | [Integration](../../tests/integration/visit342.cjs) · [Web](../../tests/integration/web-visit342.ts) |
| 6.4 | Connectivity histogram intervals and statistics | 343 | [Integration](../../tests/integration/visit343.cjs) · [Web](../../tests/integration/web-visit343.ts) |
| 6.5 | Three independent connectivity views | 344 | [Integration](../../tests/integration/visit344.cjs) · [Web](../../tests/integration/web-visit344.ts) |
| 6.6 | Show graphs, neighbors and selections or hide maps | 345 | [Integration](../../tests/integration/visit345.cjs) · [Web](../../tests/integration/web-visit345.ts) |
| 6.7 | Toolbars on connectivity maps and graphs | 346 | [Integration](../../tests/integration/visit346.cjs) · [Web](../../tests/integration/web-visit346.ts) |
| 6.8 | Connectivity histogram background, status, copy and export | 347 | [Integration](../../tests/integration/visit347.cjs) · [Web](../../tests/integration/web-visit347.ts) |
| 6.9 | Save degrees and selections to the table | 348 | [Integration](../../tests/integration/visit348.cjs) · [Web](../../tests/integration/web-visit348.ts) |
| 7.3 | Class outlines and legend clipboard | 349 | [Integration](../../tests/integration/visit349.cjs) · [Web](../../tests/integration/web-visit349.ts) |
| 7.4 | Natural breaks and precision on standalone maps | 350 | [Integration](../../tests/integration/visit350.cjs) · [Web](../../tests/integration/web-visit350.ts) |
| 7.5 | Main-map class outlines | 351 | [Integration](../../tests/integration/visit351.cjs) · [Web](../../tests/integration/web-visit351.ts) |
| 7.6 | Raw rates and natural breaks | 352 | [Integration](../../tests/integration/visit352.cjs) · [Web](../../tests/integration/web-visit352.ts) |
| 7.7 | Current method on the Rates menu | 353 | [Integration](../../tests/integration/visit353.cjs) · [Web](../../tests/integration/web-visit353.ts) |
| 7.8 | Change rate map type | 354 | [Integration](../../tests/integration/visit354.cjs) · [Web](../../tests/integration/web-visit354.ts) |
| 8.3 | Cartogram natural breaks and reclassification | 355 | [Integration](../../tests/integration/visit355.cjs) · [Web](../../tests/integration/web-visit355.ts) |
| 8.4 | Navigate and select through a linked legend | 356 | [Integration](../../tests/integration/visit356.cjs) · [Web](../../tests/integration/web-visit356.ts) |
| 9.2 | Replay animation and control tools | 357 | [Integration](../../tests/integration/visit357.cjs) · [Web](../../tests/integration/web-visit357.ts) |
| 10.2 | Automatic natural breaks in Category Editor | 358 | [Integration](../../tests/integration/visit358.cjs) · [Web](../../tests/integration/web-visit358.ts) |
| 10.3 | Shared vertical slider | 359 | [Integration](../../tests/integration/visit359.cjs) · [Web](../../tests/integration/web-visit359.ts) |
| 10.4 | One class with zero breaks | 360 | [Integration](../../tests/integration/visit360.cjs) · [Web](../../tests/integration/web-visit360.ts) |
| 11.3 | Histogram axes, precision and single-color highlights | 361 | [Integration](../../tests/integration/visit361.cjs) · [Web](../../tests/integration/web-visit361.ts) |
| 12.2 | Box plot fences and vertical scale | 362 | [Integration](../../tests/integration/visit362.cjs) · [Web](../../tests/integration/web-visit362.ts) |
| 13.2 | Scatter scale and origin | 363 | [Integration](../../tests/integration/visit363.cjs) · [Web](../../tests/integration/web-visit363.ts) |
| 15.2 | Bubble axes and dashed origin lines | 364 | [Integration](../../tests/integration/visit364.cjs) · [Web](../../tests/integration/web-visit364.ts) |
| 15.3 | Bubble intersections, outlines and linking | 365 | [Integration](../../tests/integration/visit365.cjs) · [Web](../../tests/integration/web-visit365.ts) |
| 12.3 | Box plot whisker caps in WebGPU and PNG | 366 | — |
| 16.3 | Pan and right-click zoom in 3D | 367 | [Integration](../../tests/integration/visit367.cjs) · [Web](../../tests/integration/web-visit367.ts) |
| 17.2 | Move all parallel variables and handle long axis lists | 368 | [Integration](../../tests/integration/visit368.cjs) · [Web](../../tests/integration/web-visit368.ts) |
| 18.3 | Conditional deciles | 369 | [Integration](../../tests/integration/visit369.cjs) · [Web](../../tests/integration/web-visit369.ts) |
| 19.16.2 | max-p candidates before and after search | 370 | [Integration](../../tests/integration/visit370.cjs) · [Web](../../tests/integration/web-visit370.ts) |
| 22.1.20 | Standalone univariate Local Moran scatter plot | 371 | [Integration](../../tests/integration/visit371.cjs) · [Web](../../tests/integration/web-visit371.ts) |
| 23.7 | Export a space-time table to PostgreSQL | 372 | [Integration](../../tests/integration/visit372.cjs) · [Web](../../tests/integration/web-visit372.ts) |
| 24.4 | Averages Chart database output | 373 | [Integration](../../tests/integration/visit373.cjs) · [Web](../../tests/integration/web-visit373.ts) |

### Data sources, time and analysis settings

| Section | Feature or check | Phase | Driver |
|---|---|---|---|
| 1.8 | KML folder layers | 374 | [Integration](../../tests/integration/visit374.cjs) · [Web](../../tests/integration/web-visit374.ts) |
| 1.9 | Ordinary tables and mixed SQLite databases | 375 | [Integration](../../tests/integration/visit375.cjs) · [Web](../../tests/integration/web-visit375.ts) |
| 1.10 | GeoParquet and Parquet table import | 376 | [Integration](../../tests/integration/visit376.cjs) · [Web](../../tests/integration/web-visit376.ts) |
| 1.11 | GeoArrow IPC and LZ4 | 377 | [Integration](../../tests/integration/visit377.cjs) · [Web](../../tests/integration/web-visit377.ts) |
| 1.12 | Project source and coordinate extent | 378 | [Integration](../../tests/integration/visit378.cjs) · [Web](../../tests/integration/web-visit378.ts) |
| 3.6 | Prefill Save Project | 379 | [Integration](../../tests/integration/visit379.cjs) · [Web](../../tests/integration/web-visit379.ts) |
| 3.7 | Save ordinary tables or selected records | 380 | [Integration](../../tests/integration/visit380.cjs) · [Web](../../tests/integration/web-visit380.ts) |
| 3.8 | Quick save and conflicting files | 381 | [Integration](../../tests/integration/visit381.cjs) |
| 4.3.1 | Single-period and multi-period special calculations | 382 | [Integration](../../tests/integration/visit382.cjs) · [Web](../../tests/integration/web-visit382.ts) |
| 4.3.2 | Random numbers and integer targets | 383 | [Integration](../../tests/integration/visit383.cjs) · [Web](../../tests/integration/web-visit383.ts) |
| 4.5.1 | Time-group writes from unary and binary operations | 384 | [Integration](../../tests/integration/visit384.cjs) · [Web](../../tests/integration/web-visit384.ts) |
| 4.8.1 | Time-group targets for lags, rates and dates | 385 | [Integration](../../tests/integration/visit385.cjs) · [Web](../../tests/integration/web-visit385.ts) |
| 4.9.1 | Repair East Asian multibyte text | 386 | [Integration](../../tests/integration/visit386.cjs) · [Web](../../tests/integration/web-visit386.ts) |
| 4.9.2 | System defaults for number formatting | 387 | [Integration](../../tests/integration/visit387.cjs) · [Web](../../tests/integration/web-visit387.ts) |
| 4.11.2 | Choose SQLite tables and layers for Merge | 388 | [Integration](../../tests/integration/visit388.cjs) · [Web](../../tests/integration/web-visit388.ts) |
| 4.11.3 | Save stacked tables | 389 | [Integration](../../tests/integration/visit389.cjs) · [Web](../../tests/integration/web-visit389.ts) |
| 5.2.3 | Database extent for Create Grid | 390 | [Integration](../../tests/integration/visit390.cjs) · [Web](../../tests/integration/web-visit390.ts) |
| 6.10 | Add an ID when creating weights | 391 | [Integration](../../tests/integration/visit391.cjs) · [Web](../../tests/integration/web-visit391.ts) |
| 6.11 | Multi-field block weights | 392 | [Integration](../../tests/integration/visit392.cjs) · [Web](../../tests/integration/web-visit392.ts) |
| 6.12 | Precision thresholds and higher-order neighbors | 393 | [Integration](../../tests/integration/visit393.cjs) · [Web](../../tests/integration/web-visit393.ts) |
| 7.9 | Custom breaks for rate maps | 394 | [Integration](../../tests/integration/visit394.cjs) · [Web](../../tests/integration/web-visit394.ts) |
| 7.10 | Open a co-location map from rates | 395 | [Integration](../../tests/integration/visit395.cjs) · [Web](../../tests/integration/web-visit395.ts) |
| 7.11 | Compare and explain rate maps | 396 | [Integration](../../tests/integration/visit396.cjs) · [Web](../../tests/integration/web-visit396.ts) |
| 7.12 | Co-location menu and saved codes | 397 | [Integration](../../tests/integration/visit397.cjs) · [Web](../../tests/integration/web-visit397.ts) |
| 7.13 | Connectivity on univariate and co-location maps | 398 | [Integration](../../tests/integration/visit398.cjs) · [Web](../../tests/integration/web-visit398.ts) |
| 7.14 | Separate matrices for rates and connectivity | 399 | [Integration](../../tests/integration/visit399.cjs) · [Web](../../tests/integration/web-visit399.ts) |
| 7.15 | Save the comparison rate map | 400 | [Integration](../../tests/integration/visit400.cjs) · [Web](../../tests/integration/web-visit400.ts) |
| 7.16 | Separate connectivity on the comparison map | 401 | [Integration](../../tests/integration/visit401.cjs) · [Web](../../tests/integration/web-visit401.ts) |
| 8.5 | Save selections from cartograms and linked maps | 402 | [Integration](../../tests/integration/visit402.cjs) · [Web](../../tests/integration/web-visit402.ts) |
| 9.3 | Animation placeholders and over 1,000 observations | 403 | [Integration](../../tests/integration/visit403.cjs) · [Web](../../tests/integration/web-visit403.ts) |
| 10.5 | Equal intervals across periods and time gaps | 404 | [Integration](../../tests/integration/visit404.cjs) · [Web](../../tests/integration/web-visit404.ts) |
| 11.4 / 12.4 | Missing periods in histograms and box plots | 405 | [Integration](../../tests/integration/visit405.cjs) · [Web](../../tests/integration/web-visit405.ts) |
| 13.3 | Scatter time offsets and valid pairs | 406 | [Integration](../../tests/integration/visit406.cjs) · [Web](../../tests/integration/web-visit406.ts) |
| 14.2 | Period-specific matrix variables and selections | 407 | [Integration](../../tests/integration/visit407.cjs) · [Web](../../tests/integration/web-visit407.ts) |
| 15.4 | Four time roles and fixed bubble scales | 408 | [Integration](../../tests/integration/visit408.cjs) · [Web](../../tests/integration/web-visit408.ts) |
| 16.4 | Reuse variables and synchronize time in 3D | 409 | [Integration](../../tests/integration/visit409.cjs) · [Web](../../tests/integration/web-visit409.ts) |
| 17.3 | Time settings per parallel axis | 410 | [Integration](../../tests/integration/visit410.cjs) · [Web](../../tests/integration/web-visit410.ts) |
| 18.4 | Time roles in four conditional plot types | 411 | [Integration](../../tests/integration/visit411.cjs) · [Web](../../tests/integration/web-visit411.ts) |
| 19.1.3 | Multiple periods of one PCA group, reports and reconstruction | 412 | [Integration](../../tests/integration/visit412.cjs) · [Web](../../tests/integration/web-visit412.ts) |
| 19.2.6 | MDS periods, axes and fit diagnostics | 413 | [Integration](../../tests/integration/visit413.cjs) · [Web](../../tests/integration/web-visit413.ts) |
| 19.2.7 | MDS units and hover readings | 414 | [Integration](../../tests/integration/visit414.cjs) · [Web](../../tests/integration/web-visit414.ts) |
| 19.2.8 | MDS windows and axes after writing fields | 415 | [Integration](../../tests/integration/visit415.cjs) · [Web](../../tests/integration/web-visit415.ts) |
| 19.3.3 | Save t-SNE replay frames and statistics | 416 | [Integration](../../tests/integration/visit416.cjs) · [Web](../../tests/integration/web-visit416.ts) |
| 19.4.2 / 19.5.2 | Select clustering inputs and constraints by year | 417 | [Integration](../../tests/integration/visit417.cjs) · [Web](../../tests/integration/web-visit417.ts) |
| 19.6.2 / 19.7.2 | Centroid weighting in K Medoids and Spectral | 418 | [Integration](../../tests/integration/visit418.cjs) · [Web](../../tests/integration/web-visit418.ts) |
| 19.8.2 / 19.4.3 / 19.5.3 | Hierarchical linkage and K Means or K Medians centers | 419 | [Integration](../../tests/integration/visit419.cjs) · [Web](../../tests/integration/web-visit419.ts) |
| 19.9.2 / 19.10.2 | Period variables and automatic density thresholds | 420 | [Integration](../../tests/integration/visit420.cjs) · [Web](../../tests/integration/web-visit420.ts) |
| 19.11.2–19.14.2 | Annual lower bounds and weights for constrained clustering | 421 | [Integration](../../tests/integration/visit421.cjs) · [Web](../../tests/integration/web-visit421.ts) |
| 19.15.2 / 19.16.3 | Time constraints and decimal limits for AZP and max-p | 422 | [Integration](../../tests/integration/visit422.cjs) · [Web](../../tests/integration/web-visit422.ts) |
| 19.17.2–19.19.2 | Period-specific matching, spatial repair and validation | 423 | [Integration](../../tests/integration/visit423.cjs) · [Web](../../tests/integration/web-visit423.ts) |
| 20.5 | Moran time synchronization, gaps and space-time correlation | 424 | [Integration](../../tests/integration/visit424.cjs) · [Web](../../tests/integration/web-visit424.ts) |
| 21.5 | Correlogram periods and multi-period distance plots | 425 | [Integration](../../tests/integration/visit425.cjs) · [Web](../../tests/integration/web-visit425.ts) |
| 22.5.3 / 22.6.2 | Missing local periods, overlapping fixed columns and facets | 426 | [Integration](../../tests/integration/visit426.cjs) · [Web](../../tests/integration/web-visit426.ts) |
| 22.7.2 / 22.8.2 | Choose periods for local join counts and quantiles | 427 | [Integration](../../tests/integration/visit427.cjs) · [Web](../../tests/integration/web-visit427.ts) |
| 22.9.8 | Neighbor Match periods, saved graph selections and exports | 428 | [Integration](../../tests/integration/visit428.cjs) · [Web](../../tests/integration/web-visit428.ts) |
| 23.8 / 21.6 | Follow the time player in a correlogram | 429 | [Integration](../../tests/integration/visit429.cjs) · [Web](../../tests/integration/web-visit429.ts) |
| 24.5 | Averages Chart time groups and vertical axis | 430 | [Integration](../../tests/integration/visit430.cjs) · [Web](../../tests/integration/web-visit430.ts) |
| 25.3 | Classic regression across periods | 431 | [Integration](../../tests/integration/visit431.cjs) · [Web](../../tests/integration/web-visit431.ts) |
| 1.13 | Nonspatial File Geodatabase tables | 432 | [Integration](../../tests/integration/visit432.cjs) · [Web](../../tests/integration/web-visit432.ts) |

### Exports and statistical reports

| Section | Feature or check | Phase | Driver |
|---|---|---|---|
| 1.14 | Mixed GeoPackage layers and tables | 433 | [Integration](../../tests/integration/visit433.cjs) · [Web](../../tests/integration/web-visit433.ts) |
| 3.9 | Export tables, selections and summaries to GeoPackage | 434 | [Integration](../../tests/integration/visit434.cjs) · [Web](../../tests/integration/web-visit434.ts) |
| 4.11.4 | Stack nonspatial tables | 435 | [Integration](../../tests/integration/visit435.cjs) · [Web](../../tests/integration/web-visit435.ts) |
| 4.11.5 | Merge nonspatial GeoPackage tables | 436 | [Integration](../../tests/integration/visit436.cjs) · [Web](../../tests/integration/web-visit436.ts) |
| 5.2.4 | KML folder extents for grids | 437 | [Integration](../../tests/integration/visit437.cjs) · [Web](../../tests/integration/web-visit437.ts) |
| 5.3.2 | KML layer selection for spatial joins | 438 | [Integration](../../tests/integration/visit438.cjs) · [Web](../../tests/integration/web-visit438.ts) |
| 6.13 | Distance weights by period and variable | 439 | [Integration](../../tests/integration/visit439.cjs) · [Web](../../tests/integration/web-visit439.ts) |
| 7.17 | Choose periods for events and denominators | 440 | [Integration](../../tests/integration/visit440.cjs) · [Web](../../tests/integration/web-visit440.ts) |
| 7.18 | Rate time-variable options | 441 | [Integration](../../tests/integration/visit441.cjs) · [Web](../../tests/integration/web-visit441.ts) |
| 8.6 | Synchronize cartogram variables across time | 442 | [Integration](../../tests/integration/visit442.cjs) · [Web](../../tests/integration/web-visit442.ts) |
| 9.4 | Animation ranking, record numbers and tied thresholds | 443 | [Integration](../../tests/integration/visit443.cjs) · [Web](../../tests/integration/web-visit443.ts) |
| 10.6 | Frequency axes and variable-width category bars | 444 | [Integration](../../tests/integration/visit444.cjs) · [Web](../../tests/integration/web-visit444.ts) |
| 10.7 | Classification preview menu and saved selection | 445 | [Integration](../../tests/integration/visit445.cjs) · [Web](../../tests/integration/web-visit445.ts) |
| 10.8 | Copy and export classification previews | 446 | [Integration](../../tests/integration/visit446.cjs) · [Web](../../tests/integration/web-visit446.ts) |
| 11.5 / 12.5 / 13.4 | Image dimensions and statistics for histograms, boxes and scatter plots | 447 | [Integration](../../tests/integration/visit447.cjs) · [Web](../../tests/integration/web-visit447.ts) |
| 14.3 | Save matrix images as BMP and PNG | 448 | [Integration](../../tests/integration/visit448.cjs) · [Web](../../tests/integration/web-visit448.ts) |
| 15.5 | Bubble, 3D and parallel plot export layouts | 449 | [Integration](../../tests/integration/visit449.cjs) · [Web](../../tests/integration/web-visit449.ts) |
| 18.5 | Conditional map layouts and direct plot saves | 450 | [Integration](../../tests/integration/visit450.cjs) · [Web](../../tests/integration/web-visit450.ts) |
| 19.1.4 | Native PCA text reports and full history | 451 | — |
| 19.2.9 | Open saved three-dimensional MDS coordinates in a 3D plot | 452 | [Integration](../../tests/integration/visit452.cjs) · [Web](../../tests/integration/web-visit452.ts) |
| 19.3.4 | t-SNE iteration logs, final cost and text export | 453 | [Integration](../../tests/integration/visit453.cjs) · [Web](../../tests/integration/web-visit453.ts) |
| 19.3.5 | Separate classic app and fixed C++ t-SNE comparisons | 454 | — |
| 19.4.3 | K Means and K Medians summaries | 455 | [Integration](../../tests/integration/visit455.cjs) · [Web](../../tests/integration/web-visit455.ts) |
| 19.6.3 / 19.7.3 | K Medoids and Spectral text summaries | 456 | [Integration](../../tests/integration/visit456.cjs) · [Web](../../tests/integration/web-visit456.ts) |
| 19.8.3 | Hierarchical summary after cutting the tree | 457 | [Integration](../../tests/integration/visit457.cjs) · [Web](../../tests/integration/web-visit457.ts) |
| 19.9.3 / 19.10.3 | Density reports, noise and equal-length edges | 458 | [Integration](../../tests/integration/visit458.cjs) · [Web](../../tests/integration/web-visit458.ts) |
| 19.11.3 | SC K Means reports before and after repair | 459 | [Integration](../../tests/integration/visit459.cjs) · [Web](../../tests/integration/web-visit459.ts) |
| 19.12.3 / 19.13.3 / 19.14.3 | Four-region SCHC, SKATER and REDCAP profiles | 460 | [Integration](../../tests/integration/visit460.cjs) · [Web](../../tests/integration/web-visit460.ts) |
| 19.15.3 / 19.16.4 | AZP and max-p objectives and centers in original units | 461 | [Integration](../../tests/integration/visit461.cjs) · [Web](../../tests/integration/web-visit461.ts) |
| 19.17.3 / 19.18.3 / 19.19.3 | Match, repair and spatial validation reports | 462 | [Integration](../../tests/integration/visit462.cjs) · [Web](../../tests/integration/web-visit462.ts) |
| 20.6 | Moran permutation distribution and context-menu Run | 463 | [Integration](../../tests/integration/visit463.cjs) · [Web](../../tests/integration/web-visit463.ts) |
| 21.7 | Distance slider and full-layer bounding box | 464 | [Integration](../../tests/integration/visit464.cjs) · [Web](../../tests/integration/web-visit464.ts) |
| 22.1.21 | Significance thresholds, colors and attainable precision | 465 | [Integration](../../tests/integration/visit465.cjs) · [Web](../../tests/integration/web-visit465.ts) |
| 22.2.5 / 22.3.2 / 22.4.2 | Shared TSX inference dialog | 466 | [Integration](../../tests/integration/visit466.cjs) · [Web](../../tests/integration/web-visit466.ts) |
| 22.5.4 / 22.6.3 | BiLISA and multivariate Local Geary result fields | 467 | [Integration](../../tests/integration/visit467.cjs) · [Web](../../tests/integration/web-visit467.ts) |
| 22.7.3 / 22.8.3 | Quantile indicators, join count inference and table output | 468 | [Integration](../../tests/integration/visit468.cjs) · [Web](../../tests/integration/web-visit468.ts) |
| 22.7.4 / 22.8.4 | Co-location correction and zero joins | 469 | [Integration](../../tests/integration/visit469.cjs) · [Web](../../tests/integration/web-visit469.ts) |
| 22.9.9 | Nondefault Neighbor Match distances and output fields | 470 | [Integration](../../tests/integration/visit470.cjs) · [Web](../../tests/integration/web-visit470.ts) |
| 23.9 | Open and reuse the player and group editor together | 471 | [Integration](../../tests/integration/visit471.cjs) · [Web](../../tests/integration/web-visit471.ts) |
| 24.6 | Cross-period marks and interval constraints for averages | 472 | [Integration](../../tests/integration/visit472.cjs) · [Web](../../tests/integration/web-visit472.ts) |
| 25.4 | Regression candidate order and draft weights | 473 | [Integration](../../tests/integration/visit473.cjs) · [Web](../../tests/integration/web-visit473.ts) |

### Layer restoration and teaching projects

| Section | Feature or check | Phase | Driver |
|---|---|---|---|
| 1.15 | Versioned window, selection and table reads after a layer switch | 474 | [Integration](../../tests/integration/visit474.cjs) · [Web](../../tests/integration/web-visit474.ts) |
| 1.16 | Preselect, overlay and restore KML sublayers | 475 | [Integration](../../tests/integration/visit475.cjs) · [Web](../../tests/integration/web-visit475.ts) |
| 1.17 | Classic multipart GeoArrow and decimals | 476 | [Integration](../../tests/integration/visit476.cjs) · [Web](../../tests/integration/web-visit476.ts) |
| 3.10 | Update field names and export attributes alone | 477 | [Integration](../../tests/integration/visit477.cjs) · [Web](../../tests/integration/web-visit477.ts) |
| 1.18 | Language preference and menus | 478 | [Integration](../../tests/integration/visit478.cjs) · [Web](../../tests/integration/web-visit478.ts) |
| 4.12.3 | Table display precision in Data preferences | 479 | [Integration](../../tests/integration/visit479.cjs) · [Web](../../tests/integration/web-visit479.ts) |
| 3.11 | CSVT for full and selected CSV exports | 480 | [Integration](../../tests/integration/visit480.cjs) · [Web](../../tests/integration/web-visit480.ts) |
| 1.19 | Teaching projects and workbook access | 481 | — |
| 1.20 | Bilingual preview guides and project inventory | 482 | — |
| 1.21 | Independent layer windows and palettes | 483 | — |
| 18.6 | Conditional maps from the toolbar | 484 | — |
| 15.6 | Cross-host bubble size and selection restoration | 485 | — |
| 1.22 | Sample gallery and offline recovery | 486 | [Integration](../../tests/integration/visit486.cjs) · [Web](../../tests/integration/web-visit486.ts) |
| 1.23 | Local package and 100,000-point startup across windows | 487 | — |
| 1.24 | WFS and GeoJSON timeouts | 488 | [Integration](../../tests/integration/visit488.cjs) · [Web](../../tests/integration/web-visit488.ts) |
| 1.25 | SQLite metadata visibility | 489 | [Integration](../../tests/integration/visit489.cjs) · [Web](../../tests/integration/web-visit489.ts) |
| 4.12.4 | Date and time detection priority | 490 | [Integration](../../tests/integration/visit490.cjs) · [Web](../../tests/integration/web-visit490.ts) |
| 4.12.5 | Mixed date conversion in variable properties | 491 | [Integration](../../tests/integration/visit491.cjs) · [Web](../../tests/integration/web-visit491.ts) |
| 19.4.4 | Stopping criteria for automatic cluster weighting | 492 | [Integration](../../tests/integration/visit492.cjs) · [Web](../../tests/integration/web-visit492.ts) |
| 1.26 | PostGIS metadata and merge | 493 | [Integration](../../tests/integration/visit493.cjs) · [Web](../../tests/integration/web-visit493.ts) |
| 4.11.6 | CSV field settings for Merge | 494 | [Integration](../../tests/integration/visit494.cjs) · [Web](../../tests/integration/web-visit494.ts) |
| 1.27 | Recent files and sample sidebar | 495 | [Integration](../../tests/integration/visit495.cjs) · [Web](../../tests/integration/web-visit495.ts) |
| 7.19 | Main-map selection opacity | 496 | [Integration](../../tests/integration/visit496.cjs) · [Web](../../tests/integration/web-visit496.ts) |
| 7.20 | Independent map and cartogram selection opacity | 497 | [Integration](../../tests/integration/visit497.cjs) · [Web](../../tests/integration/web-visit497.ts) |
| 8.7 | Cartogram layout preview and export | 498 | [Integration](../../tests/integration/visit498.cjs) · [Web](../../tests/integration/web-visit498.ts) |
| 7.21 | Map preview and vector export | 499 | [Integration](../../tests/integration/visit499.cjs) · [Web](../../tests/integration/web-visit499.ts) |
| 7.22 | Ten map buttons, extent and overlays | 500 | [Integration](../../tests/integration/visit500.cjs) · [Web](../../tests/integration/web-visit500.ts) |
| 7.23 | Map selection shapes, saving and neighbors | 501 | [Integration](../../tests/integration/visit501.cjs) · [Web](../../tests/integration/web-visit501.ts) |
| 7.24 | Map status and adjacency hints | 502 | [Integration](../../tests/integration/visit502.cjs) · [Web](../../tests/integration/web-visit502.ts) |
| 7.25 | Hover and click on coincident points | 503 | [Integration](../../tests/integration/visit503.cjs) · [Web](../../tests/integration/web-visit503.ts) |
| 7.26 | Centers, Voronoi polygons and minimum spanning trees | 504 | [Integration](../../tests/integration/visit504.cjs) · [Web](../../tests/integration/web-visit504.ts) |
| 7.27 | Point heat maps and core distances | 505 | [Integration](../../tests/integration/visit505.cjs) · [Web](../../tests/integration/web-visit505.ts) |
| 7.28 | Map color context menu | 506 | [Integration](../../tests/integration/visit506.cjs) · [Web](../../tests/integration/web-visit506.ts) |
| 1.28 | System preference for selection opacity | 507 | [Integration](../../tests/integration/visit507.cjs) · [Web](../../tests/integration/web-visit507.ts) |
| 13.5 | Scatter selection and plot transparency | 508 | [Integration](../../tests/integration/visit508.cjs) · [Web](../../tests/integration/web-visit508.ts) |
| 1.29 | Rebuild on layer change and reject stale selection revisions | 510 | [Integration](../../tests/integration/visit510.cjs) · [Web](../../tests/integration/web-visit510.ts) |
| 6.14 | Restore two weights and four connectivity windows | 511 | [Integration](../../tests/integration/visit511.cjs) · [Web](../../tests/integration/web-visit511.ts) |
| 22.1.22 | Restore linked Moran plot display settings | 512 | [Integration](../../tests/integration/visit512.cjs) · [Web](../../tests/integration/web-visit512.ts) |
| 8.8 | Restore a cartogram’s independent geographic map | 513 | [Integration](../../tests/integration/visit513.cjs) · [Web](../../tests/integration/web-visit513.ts) |
| 4.11.7 | Merge same-named time columns and inspect unmatched rows | 514 | [Integration](../../tests/integration/visit514.cjs) · [Web](../../tests/integration/web-visit514.ts) |
| 23.10 | Preview and export missing periods in multiple groups | 515 | [Integration](../../tests/integration/visit515.cjs) · [Web](../../tests/integration/web-visit515.ts) |
| 19.9.4 | Duplicate DBSCAN coordinates and zero radius | 516 | [Integration](../../tests/integration/visit516.cjs) · [Web](../../tests/integration/web-visit516.ts) |
| 19.9.5 | DBSCAN meters and kilometers | 517 | [Integration](../../tests/integration/visit517.cjs) · [Web](../../tests/integration/web-visit517.ts) |
| 3.12 | Restore multi-display window and subplot layouts | 518 | [Integration](../../tests/integration/visit518.cjs) · [Web](../../tests/integration/web-visit518.ts) |
| 11.6 | Minimize and recover windows by variable | 519 | [Integration](../../tests/integration/visit519.cjs) · [Web](../../tests/integration/web-visit519.ts) |
| 6.15 | Distance band warnings, isolates and weights IDs | 520 | [Integration](../../tests/integration/visit520.cjs) · [Web](../../tests/integration/web-visit520.ts) |
| 20.7 | Confirm isolates in a Moran scatter plot | 521 | [Integration](../../tests/integration/visit521.cjs) · [Web](../../tests/integration/web-visit521.ts) |
| 22.1.23 | No-neighbor records in three Local Moran windows | 522 | [Integration](../../tests/integration/visit522.cjs) · [Web](../../tests/integration/web-visit522.ts) |
| 19.12.4 / 19.13.4 / 19.14.4 | Tree connectivity after replacing weights | 523 | [Integration](../../tests/integration/visit523.cjs) · [Web](../../tests/integration/web-visit523.ts) |
| 25.5 | Classic OLS with isolates and numeric weights | 524 | [Integration](../../tests/integration/visit524.cjs) · [Web](../../tests/integration/web-visit524.ts) |
| 1.30 | Open every bundled project from the bilingual guides | 525 | — |
| 1.31 | Continuous classroom layer switches and table undo | 526 | — |
| 19.3.6 | t-SNE trajectories and fused multiply-add | 527 | — |
