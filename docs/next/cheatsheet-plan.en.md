# Teaching Preview · GeoDa Cheat Sheet crosswalk

[Documentation](README.en.md) · [简体中文](cheatsheet-plan.md)

[Coverage](coverage.en.md) · [Textbook reports](textbook.en.md) · [Original Cheat Sheet](https://geodacenter.github.io/cheatsheet/) · [Interface audit](classic-ui-audit.en.md)

The final column counts references in the slide deck. The middle column gives internal command IDs. Look up [automation tools](map-tools.en.md) separately.

## Five areas of work

| Area | Reference checks |
|---|---|
| Tables and windows | Preview conversions, rename, edit, undo and revisit layers. A 570-row merge distinguishes unmatched records from missing time periods. |
| Time and linked views | Test synchronized and fixed axes, breaks and scales. Check all 2,280 rows and page boundaries in a two-group time export. |
| Clusters and density | Check duplicate coordinates at radius zero and compare meters with kilometers for 261 banks. Classic tie order gives 19 banks in group five. |
| Maps and exploration | Reopen four windows. Check narrow screens, two rows and simulated display removal. Physical dual-display testing remains separate. |
| Spatial statistics | Compare ItalyBanks’ 3,290 edges, six isolates, global and local Moran, tree connectivity and OLS diagnostics. |

## Repeat a classroom session

The [45-round run](results/teaching-preview/lesson45.json) covered 1,268 commands, 90 window restorations, 135 period changes, 45 undos and 135 rejected stale actions per platform. An earlier failure at request 1,244 lacked enough version information to identify its cause. [Visit 474](../../tests/integration/scenarios/layer-version.cjs) delays a read during a layer switch. [Visit 510](../../tests/integration/scenarios/switch-replay.cjs) also tests a late selection on the same layer. The [session test](../../tests/integration/lesson-session.mts) records expected versions.

Run `GEODA_LISA_MAP=flow npm run test:maps` after building both hosts. Use `analyses` or `ratesNew` for analysis keys or rate maps. The co-location checks use `coSetup`, `coLegend` and `coSources`. See the [legend](results/co-location/co-legend141.png) and [source map](results/co-location/co-source141.png).

## Optional New York examples

After building desktop, web and the native study example, extract `nyc.geojson` from the [NYC data](https://geodacenter.github.io/data-and-lab/nyc/). Substitute your own input and package paths.

```sh
node tests/integration/nyc-projects.cjs /path/to/nyc.geojson
npm run package:teaching -- --occluded --nyc-geojson /path/to/nyc.geojson
python3 -B tools/nyc-gallery.py dist/teaching-XXXXXXXX dist/NYC.html --web-zip dist/GeoDa-Web.zip
```

The first check builds and reopens six self-contained projects. Use new output names for the gallery and ZIP. Run `python3 dist/GeoDa-Web.zip` and open the printed local address in Chrome with WebGPU. Stop with Ctrl+C. Occluded checks cannot establish foreground visibility.

## Reading the inventory

The December 19, 2026 inventory found 140 slide links. Of those, 135 point to the workbook. After deduplication there are 61 destinations on 20 pages. Three anchors were corrected. A link documents the route to an exercise. The [exercise report](textbook.en.md) describes the steps that were tested.

## Screenshots and comparison points

| Task | Reference and recorded views |
|---|---|
| Variable selection | [Reference](https://geodacenter.github.io/workbook/2a_eda/pics2a/3_scatterplot_variables.png) · [scatter-settings](results/preview-views/scatter-settings.png) · [web-dialog](results/preview-views/web-dialog.png) · [web-compare](results/preview-views/web-compare.png) |
| Table menus and edits | [Reference](https://lanselin.github.io/introbook_vol1/pics/pics02/02_16_table_options.png) · [Reference](https://lanselin.github.io/introbook_vol1/pics/pics02/02_17_variableprops.png) · [properties](results/preview-views/properties.png) · [table138](results/preview-views/table138.png) · [calculator-page141](results/preview-views/calculator-page141.png) · [inline-web](results/preview-views/inline-web.png) |
| Time Editor | [Reference](https://geodacenter.github.io/workbook/3c_spacetime/pics3c/1_477_time_editor_interface.png) · [editor21](results/preview-views/editor21.png) · [group-protection](results/preview-views/group-protection.png) |
| Independent scatter periods | [Reference](https://geodacenter.github.io/workbook/3c_spacetime/pics3c/6_508_scatplotvars.png) · [timesettings21](results/preview-views/timesettings21.png) · [lagged21](results/preview-views/lagged21.png) |
| Scatter plot matrix | [Reference](https://geodacenter.github.io/workbook/2b_eda_multi/lab2b.html#scatter-plot-matrix) · [nyc-matrix](results/preview-views/nyc-matrix.png) · [nyc-linked](results/preview-views/nyc-linked.png) |
| Conditional scatter plots | [Reference](https://geodacenter.github.io/workbook/2b_eda_multi/lab2b.html#creating-conditional-scatter-plots) · [nyc-scatter](results/preview-views/nyc-scatter.png) |
| Bubble size and color | [Reference](https://geodacenter.github.io/workbook/2b_eda_multi/pics2b/22_bubb_chart.png) · [nyc-bubble](results/preview-views/nyc-bubble.png) · [nyc-six](results/preview-views/nyc-six.png) |
| 3D selection | [Reference](https://geodacenter.github.io/workbook/2b_eda_multi/pics2b/44_pcp_3d_cluster.png) · [nyc-space](results/preview-views/nyc-space.png) |
| Fixed breaks across periods | [Reference](https://geodacenter.github.io/workbook/3c_spacetime/lab3c.html) · [nyc-periods](results/preview-views/nyc-periods.png) · [nyc-compact](results/preview-views/nyc-compact.png) |
| Basemap comparison | [Reference](https://geodacenter.github.io/workbook/3a_mapping/lab3a.html) · [nyc-local](results/preview-views/nyc-local.png) · [nyc-vector](results/preview-views/nyc-vector.png) |
| Local Moran significance | [Reference](https://lanselin.github.io/introbook_vol1/pics/pics15/15_02_sigclustermap_999.png) · [local-moran141](results/preview-views/local-moran141.png) · [oaxaca-web](results/preview-views/oaxaca-web.png) · [lisa-significance](results/preview-views/lisa-significance.png) |
| Conditional cluster map | [Reference](https://lanselin.github.io/introbook_vol1/pics/pics15/15_15_condcluster_hor.png) · [conditional-99999](results/preview-views/conditional-99999.png) · [conditional-web](results/preview-views/conditional-web.png) · [lisa-conditional](results/preview-views/lisa-conditional.png) |
| Local statistics and smoothed rates | [Reference](https://lanselin.github.io/introbook_vol1/extensions-of-the-local-moran.html) · [Reference](https://lanselin.github.io/introbook_vol1/getis-ord-statistics.html) · [median-significance141](results/preview-views/median-significance141.png) · [compare-rates141](results/preview-views/compare-rates141.png) · [getis-outliers141](results/preview-views/getis-outliers141.png) |
| Bivariate Local Moran | [Reference](https://lanselin.github.io/introbook_vol1/pics/pics17/17_05_bilocalmoran.png) · [bivariate-moran141](results/preview-views/bivariate-moran141.png) · [bivariate-web](results/preview-views/bivariate-web.png) |
| Hierarchical tree | [Reference](https://geodacenter.github.io/workbook/7b_clusters_2/pics7b/5_049_dendrogram5.png) · [dendrogram55](results/preview-views/dendrogram55.png) |
| DBSCAN and noise | [Reference](https://geodacenter.github.io/workbook/99_density/pics9b/55_dbscan_settings.png) · [Reference](https://geodacenter.github.io/workbook/99_density/pics9b/44_liq_default.png) · [dbscan-noise51](results/preview-views/dbscan-noise51.png) |
| Heat map bandwidth | [Reference](https://geodacenter.github.io/workbook/99_density/pics9b/55_default_heatmap.png) · [heat-uniform51](results/preview-views/heat-uniform51.png) |

## Workbook destinations

### Volume I · Exploration and conditioning

| Workbook topic | Next command | References |
|---|---|---:|
| [Averages Chart](https://geodacenter.github.io/workbook/2a_eda/lab2a.html#averages-chart) | `averages` | 3 |
| [Bivariate Analysis: The Scatter Plot](https://geodacenter.github.io/workbook/2a_eda/lab2a.html#bivariate-analysis-the-scatter-plot) | `SCATTER` | 3 |
| [Box Plot](https://geodacenter.github.io/workbook/2a_eda/lab2a.html#box-plot) | `box` | 2 |
| [Histogram](https://geodacenter.github.io/workbook/2a_eda/lab2a.html#histogram) | `HISTOGRAM` | 2 |
| [Bubble chart](https://geodacenter.github.io/workbook/2b_eda_multi/lab2b.html#bubble-chart) | `bubble` | 2 |
| [Conditional box plot](https://geodacenter.github.io/workbook/2b_eda_multi/lab2b.html#conditional-box-plot) | `conditional-box` | 2 |
| [Conditional histogram](https://geodacenter.github.io/workbook/2b_eda_multi/lab2b.html#conditional-histogram) | `conditional-histogram` | 2 |
| [Creating conditional scatter plots](https://geodacenter.github.io/workbook/2b_eda_multi/lab2b.html#creating-conditional-scatter-plots) | `conditional-scatter` | 2 |
| [3D Scatter Plot](https://geodacenter.github.io/workbook/2b_eda_multi/lab2b.html#d-scatter-plot) | `3d` | 2 |
| [Parallel Coordinate Plot (PCP)](https://geodacenter.github.io/workbook/2b_eda_multi/lab2b.html#parallel-coordinate-plot-pcp) | `pcp` | 2 |
| [Scatter Plot Matrix](https://geodacenter.github.io/workbook/2b_eda_multi/lab2b.html#scatter-plot-matrix) | `matrix` | 2 |

### Volume I · Maps and time

| Workbook topic | Next command | References |
|---|---|---:|
| [Box map](https://geodacenter.github.io/workbook/3a_mapping/lab3a.html#box-map) | `box15` | 2 |
| [Cartogram](https://geodacenter.github.io/workbook/3a_mapping/lab3a.html#cartogram) | `cartogram` | 2 |
| [Co-location map](https://geodacenter.github.io/workbook/3a_mapping/lab3a.html#co-location-map) | `colocation` | 4 |
| [Conditional Map](https://geodacenter.github.io/workbook/3a_mapping/lab3a.html#conditional-map) | `map-conditional` | 2 |
| [Equal intervals map](https://geodacenter.github.io/workbook/3a_mapping/lab3a.html#equal-intervals-map) | `geoequal` | 2 |
| [Map Animation](https://geodacenter.github.io/workbook/3a_mapping/lab3a.html#map-animation) | `movie` | 2 |
| [Natural breaks map](https://geodacenter.github.io/workbook/3a_mapping/lab3a.html#natural-breaks-map) | `geojenks` | 2 |
| [Percentile map](https://geodacenter.github.io/workbook/3a_mapping/lab3a.html#percentile-map) | `percentile` | 2 |
| [Quantile map](https://geodacenter.github.io/workbook/3a_mapping/lab3a.html#quantile-map) | `geoquantile` | 5 |
| [Standard deviation map](https://geodacenter.github.io/workbook/3a_mapping/lab3a.html#standard-deviation-map) | `stddev` | 2 |
| [Unique Value map](https://geodacenter.github.io/workbook/3a_mapping/lab3a.html#unique-value-map) | `unique` | 2 |
| [Choropleth Map for Rates](https://geodacenter.github.io/workbook/3b_rates/lab3b.html#choropleth-map-for-rates) | `rate` | 2 |
| [Time Editor](https://geodacenter.github.io/workbook/3c_spacetime/lab3c.html#time-editor) | `timeEditor` | 2 |

### Volume I · Spatial association

| Workbook topic | Next command | References |
|---|---|---:|
| [Spatial Correlogram](https://geodacenter.github.io/workbook/5a_global_auto/lab5a.html#spatial-correlogram) | `spatialCorrelogram` | 2 |
| [The Moran Scatter PLot](https://geodacenter.github.io/workbook/5a_global_auto/lab5a.html#the-moran-scatter-plot) | `moran` | 3 |
| [Bivariate Moran Scatter Plot](https://geodacenter.github.io/workbook/5b_global_adv/lab5b.html#bivariate-moran-scatter-plot) | `moranBi` | 2 |
| [Local Moran](https://geodacenter.github.io/workbook/6a_local_auto/lab6a.html#local-moran) | `lisa26` | 2 |
| [Co-location Join Count](https://geodacenter.github.io/workbook/6d_local_discrete/lab6d.html#co-location-join-count-statistic) (corrected anchor) | `joinCo` | 1 |
| [Bivariate Local Moran](https://geodacenter.github.io/workbook/6c_local_multi/lab6c.html#bivariate-local-moran) (corrected anchor) | `localBi` | 1 |
| [Differential Local Moran](https://geodacenter.github.io/workbook/6b_local_adv/lab6b.html#differential-local-moran) | `diffLocal` | 5 |
| [Differential Local Moran](https://geodacenter.github.io/workbook/6b_local_adv/lab6b.html#differential-local-moran) (corrected anchor) | `diffLocal` | 1 |
| [Getis-Ord Statistics](https://geodacenter.github.io/workbook/6b_local_adv/lab6b.html#getis-ord-statistics) | `getis` / `getisStar` | 2 |
| [Local Geary](https://geodacenter.github.io/workbook/6b_local_adv/lab6b.html#local-geary) | `gearyLocal` | 3 |
| [Local Moran with EB Rate](https://geodacenter.github.io/workbook/6b_local_adv/lab6b.html#local-moran-with-eb-rate) | `ebLocal` | 3 |
| [Median Local Moran](https://geodacenter.github.io/workbook/6b_local_adv/lab6b.html#median-local-moran) | `medianLocal` | 3 |
| [Multivariate Local Geary](https://geodacenter.github.io/workbook/6c_local_multi/lab6c.html#multivariate-local-geary) | `gearyMulti` | 2 |
| [Local Spatial Autocorrelation (4)](https://geodacenter.github.io/workbook/6d_local_discrete/lab6d.html) | `joins` | 1 |
| [Bivariate Local Join Count Statistic](https://geodacenter.github.io/workbook/6d_local_discrete/lab6d.html#bivariate-local-join-count-statistic) | `joinBi` | 2 |
| [Multivariate Quantile LISA](https://geodacenter.github.io/workbook/6d_local_discrete/lab6d.html#multivariate-quantile-lisa) | `quantileMulti` | 3 |
| [Univariate Local Join Count Statistic](https://geodacenter.github.io/workbook/6d_local_discrete/lab6d.html#univariate-local-join-count-statistic) | `joinLocal` | 2 |
| [Univariate Quantile LISA](https://geodacenter.github.io/workbook/6d_local_discrete/lab6d.html#univariate-quantile-lisa) | `quantileLocal` | 3 |

### Volume II · Dimension reduction and clustering

| Workbook topic | Next command | References |
|---|---|---:|
| [Multidimensional Scaling (MDS)](https://geodacenter.github.io/workbook/7a_clusters_1/lab7a.html#multidimensional-scaling-mds) | `mds` | 2 |
| [Principal Component Analysis (PCA)](https://geodacenter.github.io/workbook/7a_clusters_1/lab7a.html#principal-component-analysis-pca) | `pca` | 2 |
| [Local neighbor match test based on MDS neighbors](https://geodacenter.github.io/workbook/7ab_mds/lab7ab.html#local-neighbor-match-test-based-on-mds-neighbors) | `neighborMatch` | 2 |
| [t-SNE](https://geodacenter.github.io/workbook/7ab_mds/lab7ab.html#t-sne) | `tsne` | 2 |
| [Hierarchical Clustering](https://geodacenter.github.io/workbook/7b_clusters_2/lab7b.html#hierarchical-clustering) | `ward` | 3 |
| [K Means](https://geodacenter.github.io/workbook/7b_clusters_2/lab7b.html#k-means) | `kmeans` | 2 |
| [K Medians](https://geodacenter.github.io/workbook/7c_clusters_3/lab7c.html#k-medians) | `kmedians` | 2 |
| [K Medoids](https://geodacenter.github.io/workbook/7c_clusters_3/lab7c.html#k-medoids) | `pam` | 2 |
| [Spectral Clustering](https://geodacenter.github.io/workbook/7c_clusters_3/lab7c.html#spectral-clustering) | `spectral` | 2 |
| [Max-p Region Problem](https://geodacenter.github.io/workbook/8_spatial_clusters/lab8.html#max-p-region-problem) | `maxp` | 1 |

### Density and spatial clustering

| Workbook topic | Next command | References |
|---|---|---:|
| [DBSCAN\*](https://geodacenter.github.io/workbook/99_density/lab9b.html#dbscan-1) | `dbscan30` → DBSCAN* | 2 |
| [HDBSCAN](https://geodacenter.github.io/workbook/99_density/lab9b.html#hdbscan) | `hdbscan30` | 2 |
| [Heat Map](https://geodacenter.github.io/workbook/99_density/lab9b.html#heat-map) | `heat30` | 2 |
| [Spatializing Classic Clustering Methods](https://geodacenter.github.io/workbook/9a_spatial1/lab9a.html) | `constrained` | 2 |
| [REDCAP](https://geodacenter.github.io/workbook/9c_spatial3/lab9c.html#redcap) | `redcap` | 2 |
| [SKATER](https://geodacenter.github.io/workbook/9c_spatial3/lab9c.html#skater) | `skater` | 2 |
| [Spatially Constrained Hierarchical Clustering (SCHC)](https://geodacenter.github.io/workbook/9c_spatial3/lab9c.html#spatially-constrained-hierarchical-clustering-schc) | `schc` | 2 |
| [Automatic Zoning Procedure (AZP)](https://geodacenter.github.io/workbook/9d_spatial4/lab9d.html#automatic-zoning-procedure-azp) | `azp` | 2 |
| [Max-P Region Problem](https://geodacenter.github.io/workbook/9d_spatial4/lab9d.html#max-p-region-problem) | `maxp` | 3 |
