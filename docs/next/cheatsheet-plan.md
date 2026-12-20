# 0.1 Teaching Preview 功能对照与实施顺序

[功能总览](coverage.md) · [逐章验收](textbook.md) · [GeoDa Cheat Sheet](https://geodacenter.github.io/cheatsheet/) · [第一卷](https://lanselin.github.io/introbook_vol1/) · [第二卷](https://lanselin.github.io/introbook_vol2/)

以原版图标、对话框和操作顺序为界面参照。两卷教材确定任务和数据。数值以固定样本、独立结果和旧版输出核验。下面的命令是定位入口用的内部标识，不代表已经有同名 AI 工具。

## 实施顺序

| 批次 | 本轮覆盖 | 接下来要验证或补齐 |
|---|---|---|
| 1 · 表格与窗口 | 属性表列出时间归属、缺失数和引用窗口。字段改名同步更新窗口。每层可单独撤销和重做，覆盖缺失值、类型转换和排序行键 | 完善跨图层切换后的窗口布局与字段依赖提示，覆盖合并表、计算器批量写入和独立类型转换预览 |
| 2 · 时间与联动 | 测试 21 使用 Oaxaca 验证改组、两轴分别选年、时间播放器与跨期固定尺度。阻止破坏时间组的字段类型转换 | 对比多张时间地图的统一分类、跨期尺度及动画播放 |
| 3 · 聚类与密度 | 测试 138 用 125 行数据，在 Desktop → Web → Desktop 往返 9 个窗口。验证树图 5 类切割、DBSCAN 角色、热图颜色、投影和带宽。测试 51、55 覆盖算法与刷选 | 补齐 HDBSCAN 状态恢复，核对重复坐标、不同距离单位和空组，跟踪旧版 HDBSCAN 与图 20.18 的差异 |
| 4 · 制图与探索 | 测试 106 覆盖色带，18 覆盖表格和降维的部分操作 | 按下表逐个复核条件图、散点矩阵、地图图例与窗口级底图设置，比较同字段不同分类的并排地图 |
| 5 · 空间统计与区域划分 | 沿用两卷章节记录，入口列在下表 | 先核对权重和孤立点，再验收 Moran、LISA、空间聚类、回归。比较随机种子、显著性、分类成员与导出字段 |

每批都要在 Desktop 和 Web 走同一组操作。操作接口沿用现有地图工具的共享命令层，依次增加列出窗口、按窗口 ID 设置变量、编辑指定行键和字段、设置时间组和聚类参数。MCP 与 WebMCP 返回实际字段、选区行键和分类计数。窗口已关闭、数据版本过期或值无效时拒绝写入，并验证项目内容保持原样。这些新增接口待实现。

## 界面参照与本轮截图

| 任务 | 旧版图示 | Next 实测 | 观察点 |
|---|---|---|---|
| 变量选择 | [Scatter Plot Variables](https://geodacenter.github.io/workbook/2a_eda/pics2a/3_scatterplot_variables.png) | [桌面选择器](results/preview-views/scatter-settings.png) · [Web 选择器](results/preview-views/web-dialog.png) · [两张图同时比较](results/preview-views/web-compare.png) | 同时打开两张图，交换轴后彼此独立 |
| 表格 | [右键菜单](https://lanselin.github.io/introbook_vol1/pics/pics02/02_16_table_options.png) · [变量属性](https://lanselin.github.io/introbook_vol1/pics/pics02/02_17_variableprops.png) | [字段依赖与改名](results/preview-views/properties.png) · [桌面列头](results/preview-views/table138.png) · [Web 单元格编辑](results/preview-views/inline-web.png) | 选择记录按行键保持，排序后仍指向同一行 |
| 时间 | [Time Editor](https://geodacenter.github.io/workbook/3c_spacetime/pics3c/1_477_time_editor_interface.png) | [三栏与已有分组](results/preview-views/editor21.png) · [Web 字段类型保护](results/preview-views/group-protection.png) | 选已有组再编辑，核对时间次序、标签与列名 |
| 跨期散点图 | [原版分轴选年](https://geodacenter.github.io/workbook/3c_spacetime/pics3c/6_508_scatplotvars.png) | [选择时期](results/preview-views/timesettings21.png) · [跨期比较](results/preview-views/lagged21.png) | X 固定为 2010 年，Y 从 2000 切至 2020 年，22 个选中点和轴范围保持不变 |
| 层次聚类 | [Dendrogram](https://geodacenter.github.io/workbook/7b_clusters_2/pics7b/5_049_dendrogram5.png) | [树状图与切割线](results/preview-views/dendrogram55.png) | 拖动切割线，再点 Summary。切到 8 组时合计 77 行 |
| DBSCAN | [设置](https://geodacenter.github.io/workbook/99_density/pics9b/55_dbscan_settings.png) · [图例](https://geodacenter.github.io/workbook/99_density/pics9b/44_liq_default.png) | [噪声与分类地图](results/preview-views/dbscan-noise51.png) | 9 点样例分成 6 个聚类成员和 3 个噪声点，点击图例联动刷选 |
| 热图 | [Heat Map](https://geodacenter.github.io/workbook/99_density/pics9b/55_default_heatmap.png) | [带宽调整后](results/preview-views/heat-uniform51.png) | 在 Heat Map 菜单拖动带宽，核对数值与覆盖半径 |

[ItalyBanks 联动截图](results/preview-views/banks-preview.png)使用 261 条记录。DBSCAN 以 XKM 和 YKM 为输入，原始单位下 ε 为 50，MinPts 为 8，得到 10 组和 38 个噪声点。选择第一组的 110 条记录，热图使用 COORD_X、COORD_Y 和 73,000 米带宽。保存后在 Web 打开，检查两图与 5 组 Ward 树图的联动选区。

[Web 重开桌面项目后的树状图和热图](results/preview-views/web-roundtrip.png)使用 125 行测试数据。项目恢复 9 个窗口，截图保留其中两个并排，展开树图，将热图透明度调到 0.65。测试在调整前检查了切割组数、分类显示、投影、带宽、颜色和选区。

## 图标链接索引

核对日期为 2026-12-19。内嵌幻灯片共有 140 个链接引用，135 个指向 Workbook。合并同址链接和 HTTP/HTTPS 后得到 61 个教材目标，覆盖 20 个页面。58 个原目标可定位，另 3 个锚点标注了修订位置。保留重复指向 Differential Local Moran 和 Max-p 的入口。其余链接是文档、手册、购书或署名。链接核对的范围是页面与章节，具体操作的验收状态见[逐章记录](textbook.md)。

### 第一卷 · 探索与条件图

| 原版操作与说明 | Next 入口 | 链接引用数 |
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

### 第一卷 · 地图与时间

| 原版操作与说明 | Next 入口 | 链接引用数 |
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

### 第一卷 · 空间关联

| 原版操作与说明 | Next 入口 | 链接引用数 |
|---|---|---:|
| [Spatial Correlogram](https://geodacenter.github.io/workbook/5a_global_auto/lab5a.html#spatial-correlogram) | `spatialCorrelogram` | 2 |
| [The Moran Scatter PLot](https://geodacenter.github.io/workbook/5a_global_auto/lab5a.html#the-moran-scatter-plot) | `moran` | 3 |
| [Bivariate Moran Scatter Plot](https://geodacenter.github.io/workbook/5b_global_adv/lab5b.html#bivariate-moran-scatter-plot) | `moranBi` | 2 |
| [Local Moran](https://geodacenter.github.io/workbook/6a_local_auto/lab6a.html#local-moran) | `lisa26` | 2 |
| [Co-location Join Count](https://geodacenter.github.io/workbook/6d_local_discrete/lab6d.html#co-location-join-count-statistic)（修订锚点） | `joinCo` | 1 |
| [Bivariate Local Moran](https://geodacenter.github.io/workbook/6c_local_multi/lab6c.html#bivariate-local-moran)（修订锚点） | `localBi` | 1 |
| [Differential Local Moran](https://geodacenter.github.io/workbook/6b_local_adv/lab6b.html#differential-local-moran) | `diffLocal` | 5 |
| [Differential Local Moran](https://geodacenter.github.io/workbook/6b_local_adv/lab6b.html#differential-local-moran)（修订锚点） | `diffLocal` | 1 |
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

### 第二卷 · 降维与聚类

| 原版操作与说明 | Next 入口 | 链接引用数 |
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

### 密度与空间聚类

| 原版操作与说明 | Next 入口 | 链接引用数 |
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
