# 0.1 Teaching Preview 功能对照与实施顺序

[English](cheatsheet-plan.en.md) · [文档首页](README.md)

[功能总览](coverage.md) · [逐章验收](textbook.md) · [GeoDa Cheat Sheet](https://geodacenter.github.io/cheatsheet/) · [第一卷](https://lanselin.github.io/introbook_vol1/) · [第二卷](https://lanselin.github.io/introbook_vol2/)

以原版图标、对话框和操作顺序为界面参照。两卷教材确定任务和数据。数值以固定样本、独立结果和旧版输出核验。下面的命令是定位入口用的内部标识，不代表已经有同名 AI 工具。

## 实施顺序

| 批次 | 本轮覆盖 | 接下来要验证或补齐 |
|---|---|---|
| 1 · 表格与窗口 | 属性表支持类型转换预览、字段改名、单元格编辑和撤销重做。计算器与合并工具支持按行键搜索和分页检查整列结果。切换图层后恢复该层的窗口，图层名称相同也能区分。测试 57 检查 1,412 行日期转换，测试 138 往返两个图层 | 阶段 510、526 验证跨层及同层过期读取，双端完整 45 轮通过。阶段 514 验证合并年度同名列，区分缺期和未匹配行，保存重开后复核 570 行 |
| 2 · 时间与联动 | 测试 21 验证 Oaxaca 的改组、分轴选年、时间播放、固定尺度和固定断点。纽约三个年份使用同一组自定义断点 | 阶段 515 核对两个时间组的不同缺期和全表导出，逐行检查 2,280 行和分页边界。 |
| 3 · 聚类与密度 | 测试 138 在 125 行图层恢复 10 个窗口，包括层次树、DBSCAN、HDBSCAN 凝聚树和热图。测试 94 检查反向搜索时同一组的色带和改变归属的边界点 | 516 逐行核对 Oaxaca 重复坐标和零半径，517 核对 ItalyBanks 米与公里下全部 261 个成员和核心距离。图 20.18 已用 Classic GeoDa 等长边顺序重现，选中第 5 组得到 19 行。 |
| 4 · 制图与探索 | 测试 138 在 Guerry 图层恢复散点矩阵、条件地图、气泡图、平行坐标图和 3D 散点图。测试 141 覆盖每张独立地图的配色、底图、固定分级和后台接口 | 518 在两端实测四窗重开，模拟左侧副屏、断开回落、两排及窄屏，尚缺实体双屏验收 |
| 5 · 空间统计与区域划分 | 单变量 Local Moran 增加图例颜色、状态栏、带图例 PNG、窗口恢复和 AI 分类读取。Oaxaca 对照第一卷图 16.2 | 520–524 在 ItalyBanks 核对 3,290 条边、6 个孤立点、全局与局部 Moran、三种树聚类的连通性和经典 OLS 诊断，含结果写表和重开。见逐项对照表 6.15、20.7、22.1.23、19.12.4–19.14.4、25.5。 |

Desktop 和 Web 使用同一组操作。[MCP 与 WebMCP](map-tools.md) 共用工作区和地图工具定义，覆盖工作区查询、图层切换、表格读写和类型转换、时间组、地图、独立窗口、邻居匹配、权重和分析结果。通过 `GEODA_LISA_MAP=flow`、`analyses` 或 `ratesNew` 分别运行 `npm run test:maps`，检查切层恢复、分析行键或独立率地图的联动。操作后读取实际字段、选区行键和分类计数。测试 141 检查失效窗口、过期版本和错误参数不会改动现有视图。通过 `npm run test:book -- --ui-occluded` 可连续执行计算与双端交互检查。此模式不测量可见窗口的帧率。

在本地构建 Desktop、Web 和原生 study 示例后，从 [GeoDa 纽约样本](https://geodacenter.github.io/data-and-lab/nyc/) 解压 `nyc.geojson`，运行 `node tests/integration/nyc-projects.cjs /path/to/nyc.geojson`。检查会校验原始文件、比较 Rust 与 Wasm 数值、核对教材分类，最后在新的 `runs/nyc-*/examples` 中生成并回读 6 个 DuckDB 项目。项目包含数据，重新打开无需配对源文件。生成含这组示例的试用包可用 `npm run package:teaching -- --occluded --nyc-geojson /path/to/nyc.geojson`。

对含纽约示例的本地试用包，可用 `python3 -B tools/nyc-gallery.py dist/teaching-XXXXXXXX dist/NYC.html --web-zip dist/GeoDa-Web.zip` 导出独立项目集和浏览器版。包名以打包输出为准，目标文件使用新名称。项目集含 10 张真实窗口截图，可逐个下载 6 个项目。浏览器版可以直接用 `python3 dist/GeoDa-Web.zip` 启动，在支持 WebGPU 的 Chrome 中访问终端打印的地址。服务只提供包内清单中的静态资源，按 Ctrl+C 停止。

### 连续切层的验证范围

阶段 526 从第 1 轮连续运行到第 45 轮，Desktop 与 Web 每端 1,268 条固定命令，90 次窗口恢复，135 次切期，45 次编辑撤销，135 次拒绝过期操作。完整结果一致，第 1,244 条通过。详见[对照表 1.31](classic-ui-audit.md)。

阶段 510 采用第 44、45 轮的变量顺序、行偏移和角度，独立重建两轮，未模拟此前 43 轮的资源积累。两端各 64 条课堂命令、4 次切层、6 次切期、2 次撤销、6 次过期操作拒绝均通过。现在按样本名解析当次 layerId 与下标，适应底层叠加和普通追加的不同顺序。[switch-replay](../../tests/integration/scenarios/switch-replay.cjs) 另验证了同一图层刷选时的延迟结果会被拒绝。

桌面端一次长时间操作在第 45 轮第 1,244 个请求返回 `Workspace changed`。原记录没有起止版本，无法据此认定根因。阶段 474 的[双端测试](../../tests/integration/scenarios/layer-version.cjs)实测 Guerry → Oaxaca，在共享命令边界延后交付 Guerry 的实际读取结果。两端都拒绝 3 → 4 的过期结果，随后按版本 4 读取的窗口、表格和三个选中行键一致。该阶段仅验证这一交错顺序。后续[长程检查](../../tests/integration/lesson-session.mts)把切层后的版本传给工作区查询，在错误中保留操作名和预期版本。

## 界面参照与本轮截图

| 任务 | 旧版图示 | Next 实测 | 观察点 |
|---|---|---|---|
| 变量选择 | [Scatter Plot Variables](https://geodacenter.github.io/workbook/2a_eda/pics2a/3_scatterplot_variables.png) | [桌面选择器](results/preview-views/scatter-settings.png) · [Web 选择器](results/preview-views/web-dialog.png) · [两张图同时比较](results/preview-views/web-compare.png) | 同时打开两张图，交换轴后彼此独立 |
| 表格 | [右键菜单](https://lanselin.github.io/introbook_vol1/pics/pics02/02_16_table_options.png) · [变量属性](https://lanselin.github.io/introbook_vol1/pics/pics02/02_17_variableprops.png) | [字段依赖与改名](results/preview-views/properties.png) · [桌面列头](results/preview-views/table138.png) · [计算器末页](results/preview-views/calculator-page141.png) · [Web 单元格编辑](results/preview-views/inline-web.png) | 选择记录按行键保持，排序后仍指向同一行 |
| 时间 | [Time Editor](https://geodacenter.github.io/workbook/3c_spacetime/pics3c/1_477_time_editor_interface.png) | [三栏与已有分组](results/preview-views/editor21.png) · [Web 字段类型保护](results/preview-views/group-protection.png) | 选已有组再编辑，核对时间次序、标签与列名 |
| 跨期散点图 | [原版分轴选年](https://geodacenter.github.io/workbook/3c_spacetime/pics3c/6_508_scatplotvars.png) | [选择时期](results/preview-views/timesettings21.png) · [跨期比较](results/preview-views/lagged21.png) | X 固定为 2010 年，Y 从 2000 切至 2020 年，22 个选中点和轴范围保持不变 |
| 散点矩阵 | [Scatter Plot Matrix](https://geodacenter.github.io/workbook/2b_eda_multi/lab2b.html#scatter-plot-matrix) | [纽约四变量矩阵](results/preview-views/nyc-matrix.png) · [图例联动](results/preview-views/nyc-linked.png) | 12 个有方向的散点图，4 个对角线直方图。选中 3 个低租金离群区 |
| 条件图 | [Conditional Scatter Plot](https://geodacenter.github.io/workbook/2b_eda_multi/lab2b.html#creating-conditional-scatter-plots) | [条件散点图](results/preview-views/nyc-scatter.png) | 水平和垂直各 3 组，9 格合计 55 个观测值 |
| 气泡图与平行坐标图 | [Bubble Chart](https://geodacenter.github.io/workbook/2b_eda_multi/pics2b/22_bubb_chart.png) | [气泡大小和颜色](results/preview-views/nyc-bubble.png) · [联动高租金组](results/preview-views/nyc-six.png) | 用 2002 年租金同时控制大小和颜色，六类计数为 0、4、34、11、0、6 |
| 3D 散点图 | [3D 与平行坐标图](https://geodacenter.github.io/workbook/2b_eda_multi/pics2b/44_pcp_3d_cluster.png) | [投影和选择框](results/preview-views/nyc-space.png) | 对应最高租金组的 6 行。移动选择框时，边界上的观测保留，越过边界后剩余 5 行 |
| 跨期地图 | [Space and Time](https://geodacenter.github.io/workbook/3c_spacetime/lab3c.html) | [统一断点](results/preview-views/nyc-periods.png) · [1280 像素宽的三图比较](results/preview-views/nyc-compact.png) | 2002、2005 和 2008 年使用同一组 2、2.5、2.8、3 断点 |
| 独立底图 | [Mapping](https://geodacenter.github.io/workbook/3a_mapping/lab3a.html) | [只用本地数据](results/preview-views/nyc-local.png) · [两种矢量主题](results/preview-views/nyc-vector.png) | 同一区域的 5 个选中记录在两图同步，重开项目时均暂停联网 |
| Local Moran | [原图 16.2](https://lanselin.github.io/introbook_vol1/pics/pics15/15_02_sigclustermap_999.png) | [桌面联动](results/preview-views/local-moran141.png) · [Web 重开项目](results/preview-views/oaxaca-web.png) · [带图例 PNG](results/preview-views/lisa-significance.png) | Oaxaca 的 p_PHA10 使用 Queen、999 次置换、随机种子 123456789 和 6 个 CPU 分区。显著性图显示 72、35、9 个地区，聚类图显示 40、48、12、16 个地区。共 116 个显著地区 |
| 条件聚类地图 | [原图 16.15](https://lanselin.github.io/introbook_vol1/pics/pics15/15_15_condcluster_hor.png) | [Desktop](results/preview-views/conditional-99999.png) · [Web](results/preview-views/conditional-web.png) · [默认 999 次置换导出](results/preview-views/lisa-conditional.png) | p_PIND10 分为 340 和 230 行。切到教材的 99,999 次置换后，五类为 453、42、48、12、15。支持分格选取、保存项目和按格查询行键 |
| 局部统计量比较 | [图 17.1 与 17.10](https://lanselin.github.io/introbook_vol1/extensions-of-the-local-moran.html) · [图 17.27](https://lanselin.github.io/introbook_vol1/getis-ord-statistics.html) | [显著性](results/preview-views/median-significance141.png) · [EB](results/preview-views/compare-rates141.png) · [Gi*](results/preview-views/getis-outliers141.png) | 双图交叉选择、行键明细及两套图例一起导出。EB 高高新增 4 行、减少 1 行。 |
| 双变量 Local Moran | [原图 18.5](https://lanselin.github.io/introbook_vol1/pics/pics17/17_05_bilocalmoran.png) | [桌面双图](results/preview-views/bivariate-moran141.png) · [Web](results/preview-views/bivariate-web.png) | Chicago SDOH 两种方向的低高类分别有 15、38 个地区。按行键交叉查询和双图导出。 |
| 层次聚类 | [Dendrogram](https://geodacenter.github.io/workbook/7b_clusters_2/pics7b/5_049_dendrogram5.png) | [树状图与切割线](results/preview-views/dendrogram55.png) | 拖动切割线，再点 Summary。切到 8 组时合计 77 行 |
| DBSCAN | [设置](https://geodacenter.github.io/workbook/99_density/pics9b/55_dbscan_settings.png) · [图例](https://geodacenter.github.io/workbook/99_density/pics9b/44_liq_default.png) | [噪声与分类地图](results/preview-views/dbscan-noise51.png) | 9 点样例分成 6 个聚类成员和 3 个噪声点，点击图例联动刷选 |
| 热图 | [Heat Map](https://geodacenter.github.io/workbook/99_density/pics9b/55_default_heatmap.png) | [带宽调整后](results/preview-views/heat-uniform51.png) | 在 Heat Map 菜单拖动带宽，核对数值与覆盖半径 |

[ItalyBanks 联动截图](results/preview-views/banks-preview.png)使用 261 条记录。DBSCAN 以 XKM 和 YKM 为输入，原始单位下 ε 为 50，MinPts 为 8，得到 10 组和 38 个噪声点。选择第一组的 110 条记录，热图使用 COORD_X、COORD_Y 和 73,000 米带宽。保存后在 Web 打开，检查两图与 5 组 Ward 树图的联动选区。

[Web 重开桌面项目后的树状图和热图](results/preview-views/web-roundtrip.png)使用 125 行测试数据。项目恢复 9 个窗口，截图保留其中两个并排，展开树图，将热图透明度调到 0.65。测试在调整前检查了切割组数、分类显示、投影、带宽、颜色和选区。

纽约示例使用 [GeoDa Data and Lab 的 NYC 样本](https://geodacenter.github.io/data-and-lab/nyc/)。条件地图的横向变量为 `forhis08`，纵向为 `hhsiz08`。按 1.5 倍四分位距为 `rent2008` 分级，各组数量是 3、4、15、19、8、6。独立地图的在线瓦片来自 OpenFreeMap、OpenMapTiles 和 OpenStreetMap 贡献者。

### 第一卷 §5.3 共址地图

对照 [图 5.6 的配置](https://lanselin.github.io/introbook_vol1/pics/pics04/04_21_colocation_dialog.png) 和 [图 5.7 的结果](https://lanselin.github.io/introbook_vol1/pics/pics04/04_22_colocation_map.png)。同一套 `npm run test:maps` 可用 `GEODA_LISA_MAP=coSetup` 核对新建、点击多选和拖动图例，用 `coLegend` 核对逐行结果和保存，用 `coSources` 核对三幅独立地图及选区联动。桌面截图包括[共址地图](results/co-location/co-legend141.png)和[原变量地图](results/co-location/co-source141.png)。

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
