# 两卷教材逐节验收索引

[English](textbook.en.md) · [文档首页](README.md)

由 `node tools/textbook.cjs write` 根据教材目录和已归档的验收报告生成。

共 698 个目录编号，含章标题、理论内容和操作小节。其中 615 个在本轮验收报告中被明确引用。每个编号只计一次。

“有案例”表示至少一项操作或计算已接受检查。它只适用于对应样本、参数和步骤。不同算法或版本的差异列在各章。无报告编号可能涉及理论讨论、既有功能或待补工作。

Desktop 从 **Help → Classroom Exercises** 打开，Web 从 **Sample Data → Classroom Exercises** 打开。课堂练习中可按编号、数据名和菜单名查找。

日常检查使用 `npm run test:book:replay` 重读报告。使用 `npm run test:book` 重新计算，无需窗口。这两项均不启动压力测试。另见[归档复核状态](overnight.md#归档复核状态)。

| 卷与章 | 课堂案例 | 有案例的编号 / 本章编号 | 报告 |
|---|---|---:|---|
| 1/1 | [从教材找数据](#v1-c1) | 13 / 13 | [book74](results/book74/book74.json) · [book31](results/book31/book31.json) · [book17](results/book17/book17.json) · [book126](results/book126/book126.json) · [book138](results/book138/book138.json) · [book137](results/book137/book137.json) |
| 1/2 | [从日期筛选到地图](#v1-c2) | 34 / 37 | [book65](results/book65/book65.json) · [book82](results/book82/book82.json) · [book101](results/book101/book101.json) · [book29](results/book29/book29.json) · [book45](results/book45/book45.json) · [book17](results/book17/book17.json) · [book97](results/book97/book97.json) · [book53](results/book53/book53.json) · [book77](results/book77/book77.json) · [book105](results/book105/book105.json) · [book57](results/book57/book57.json) · [book109](results/book109/book109.json) · [book18](results/book18/book18.json) · [book113](results/book113/book113.json) · [book117](results/book117/book117.json) · [book104](results/book104/book104.json) · [book138](results/book138/book138.json) · [book27](results/book27/book27.json) · [book121](results/book121/book121.json) · [book96](results/book96/book96.json) |
| 1/3 | [从社区合并到区](#v1-c3) | 29 / 31 | [book89](results/book89/book89.json) · [book29](results/book29/book29.json) · [book97](results/book97/book97.json) · [book18](results/book18/book18.json) · [book45](results/book45/book45.json) · [book93](results/book93/book93.json) · [book49](results/book49/book49.json) · [book85](results/book85/book85.json) · [book17](results/book17/book17.json) · [book81](results/book81/book81.json) · [book19](results/book19/book19.json) · [book61](results/book61/book61.json) · [book77](results/book77/book77.json) · [book57](results/book57/book57.json) |
| 1/4 | [在两张地图间复用界限](#v1-c4) | 30 / 32 | [book73](results/book73/book73.json) · [book86](results/book86/book86.json) · [book19](results/book19/book19.json) · [book33](results/book33/book33.json) · [book47](results/book47/book47.json) · [book106](results/book106/book106.json) · [book39](results/book39/book39.json) · [book98](results/book98/book98.json) · [book102](results/book102/book102.json) · [book114](results/book114/book114.json) · [book118](results/book118/book118.json) |
| 1/5 | [观察地图随数值变化](#v1-c5) | 13 / 15 | [book60](results/book60/book60.json) · [book19](results/book19/book19.json) · [book36](results/book36/book36.json) · [book125](results/book125/book125.json) |
| 1/6 | [极端率和分母](#v1-c6) | 16 / 18 | [book64](results/book64/book64.json) · [book36](results/book36/book36.json) · [book20](results/book20/book20.json) · [book30](results/book30/book30.json) · [book27](results/book27/book27.json) |
| 1/7 | [分组选区与回归线](#v1-c7) | 29 / 31 | [book68](results/book68/book68.json) · [book20](results/book20/book20.json) · [book130](results/book130/book130.json) · [book30](results/book30/book30.json) · [book110](results/book110/book110.json) · [book43](results/book43/book43.json) |
| 1/8 | [在三维空间中移动选区](#v1-c8) | 21 / 24 | [book40](results/book40/book40.json) · [book30](results/book30/book30.json) · [book20](results/book20/book20.json) · [book112](results/book112/book112.json) · [book68](results/book68/book68.json) |
| 1/9 | [比较三个时间截面](#v1-c9) | 14 / 16 | [book27](results/book27/book27.json) · [book21](results/book21/book21.json) · [book137](results/book137/book137.json) · [book43](results/book43/book43.json) · [book116](results/book116/book116.json) · [book20](results/book20/book20.json) |
| 1/10 | [Queen 与 Rook](#v1-c10) | 23 / 28 | [book38](results/book38/book38.json) · [book108](results/book108/book108.json) · [book22](results/book22/book22.json) · [book35](results/book35/book35.json) |
| 1/11 | [定位没有邻居的银行](#v1-c11) | 26 / 30 | [book22](results/book22/book22.json) · [book42](results/book42/book42.json) · [book120](results/book120/book120.json) · [book35](results/book35/book35.json) · [book38](results/book38/book38.json) · [book32](results/book32/book32.json) |
| 1/12 | [空间平均与空间和](#v1-c12) | 28 / 31 | [book22](results/book22/book22.json) · [book32](results/book32/book32.json) · [book69](results/book69/book69.json) · [book35](results/book35/book35.json) · [book124](results/book124/book124.json) · [book38](results/book38/book38.json) |
| 1/13 | [全局 Moran 及随机化](#v1-c13) | 30 / 33 | [book34](results/book34/book34.json) · [book23](results/book23/book23.json) · [book39](results/book39/book39.json) · [book122](results/book122/book122.json) · [book72](results/book72/book72.json) · [book128](results/book128/book128.json) |
| 1/14 | [时间变化的空间相关](#v1-c14) | 13 / 15 | [book76](results/book76/book76.json) · [book23](results/book23/book23.json) · [book132](results/book132/book132.json) · [book100](results/book100/book100.json) |
| 1/15 | [空间相关随距离衰减](#v1-c15) | 12 / 14 | [book76](results/book76/book76.json) · [book23](results/book23/book23.json) · [book80](results/book80/book80.json) |
| 1/16 | [从散点象限到局部显著性](#v1-c16) | 19 / 21 | [book58](results/book58/book58.json) · [book24](results/book24/book24.json) · [book136](results/book136/book136.json) · [book86](results/book86/book86.json) · [book46](results/book46/book46.json) |
| 1/17 | [比较统计量给出的热点](#v1-c17) | 24 / 28 | [book58](results/book58/book58.json) · [book46](results/book46/book46.json) · [book24](results/book24/book24.json) · [book50](results/book50/book50.json) |
| 1/18 | [交换变量，检查局部关联方向](#v1-c18) | 20 / 22 | [book84](results/book84/book84.json) · [book54](results/book54/book54.json) · [book25](results/book25/book25.json) |
| 1/19 | [识别分位数内的局部相邻关系](#v1-c19) | 14 / 16 | [book88](results/book88/book88.json) · [book25](results/book25/book25.json) · [book92](results/book92/book92.json) |
| 1/20 | [调整密度阈值，辨认噪声点](#v1-c20) | 28 / 33 | [book26](results/book26/book26.json) · [book94](results/book94/book94.json) · [book51](results/book51/book51.json) · [book56](results/book56/book56.json) · [book78](results/book78/book78.json) |
| 1/21 | [检验空间聚合对回归的影响](#v1-c21) | 1 / 1 | [book26](results/book26/book26.json) |
| 2/1 | [多变量样本](#v2-c1) | 3 / 3 | [book74](results/book74/book74.json) · [book17](results/book17/book17.json) |
| 2/2 | [多少主成分足够](#v2-c2) | 21 / 23 | [book62](results/book62/book62.json) · [book17](results/book17/book17.json) · [book140](results/book140/book140.json) · [book38](results/book38/book38.json) · [book27](results/book27/book27.json) |
| 2/3 | [比较二维距离保真度](#v2-c3) | 25 / 27 | [book66](results/book66/book66.json) · [book17](results/book17/book17.json) · [book18](results/book18/book18.json) · [book41](results/book41/book41.json) · [book70](results/book70/book70.json) · [book39](results/book39/book39.json) · [book30](results/book30/book30.json) · [book26](results/book26/book26.json) |
| 2/4 | [比较邻域与随机种子](#v2-c4) | 19 / 21 | [book90](results/book90/book90.json) · [book71](results/book71/book71.json) · [book26](results/book26/book26.json) · [book52](results/book52/book52.json) · [book18](results/book18/book18.json) |
| 2/5 | [树状图的切分](#v2-c5) | 15 / 18 | [book103](results/book103/book103.json) · [book55](results/book55/book55.json) · [book37](results/book37/book37.json) · [book19](results/book19/book19.json) |
| 2/6 | [从社会指标得到分区](#v2-c6) | 15 / 19 | [book44](results/book44/book44.json) · [book19](results/book19/book19.json) · [book107](results/book107/book107.json) · [book28](results/book28/book28.json) · [book75](results/book75/book75.json) · [book135](results/book135/book135.json) |
| 2/7 | [比较抽样代表点](#v2-c7) | 14 / 18 | [book20](results/book20/book20.json) · [book75](results/book75/book75.json) · [book48](results/book48/book48.json) · [book23](results/book23/book23.json) |
| 2/8 | [连接图如何影响谱聚类](#v2-c8) | 10 / 14 | [book115](results/book115/book115.json) · [book48](results/book48/book48.json) · [book79](results/book79/book79.json) · [book20](results/book20/book20.json) |
| 2/9 | [给位置适当权重](#v2-c9) | 10 / 12 | [book99](results/book99/book99.json) · [book21](results/book21/book21.json) · [book127](results/book127/book127.json) · [book67](results/book67/book67.json) · [book111](results/book111/book111.json) |
| 2/10 | [人口下限与可行区数](#v2-c10) | 12 / 15 | [book123](results/book123/book123.json) · [book32](results/book32/book32.json) · [book21](results/book21/book21.json) · [book119](results/book119/book119.json) · [book67](results/book67/book67.json) |
| 2/11 | [比较区域化搜索方法](#v2-c11) | 19 / 22 | [book34](results/book34/book34.json) · [book59](results/book59/book59.json) · [book83](results/book83/book83.json) · [book22](results/book22/book22.json) · [book136](results/book136/book136.json) · [book87](results/book87/book87.json) · [book91](results/book91/book91.json) |
| 2/12 | [检查两个分区的重叠](#v2-c12) | 15 / 17 | [book63](results/book63/book63.json) · [book22](results/book22/book22.json) · [book95](results/book95/book95.json) · [book139](results/book139/book139.json) · [book131](results/book131/book131.json) |

<a id="v1-c1"></a>

## 1/1　从教材找数据

**Chicago CCA Profiles (2020)　·　Sample Data**

选择 Chicago CCA Profiles (2020)。在表格中找到 area_num_1，在地图上点选任意一个社区。

77 个社区。取消选择后，表格和直方图也应同时清空高亮。

[§1.2.1](https://lanselin.github.io/introbook_vol1/a-quick-tour-of-geoda.html#data-entry)　[book17](results/book17/book17.json)

**Chicago CCA Profiles (2020)　·　Table · Tools · Map · Explore · Time · Space · Clusters**

打开表格选中 Douglas，再试 Cartogram、Map Movie 和 Category Editor。用工具栏右端的 Moran、距离、LISA 三个下拉菜单查找分析工具。按 Home 或 End 到工具栏两端，左右键移动。

两端 25 个图标与原版主工具栏顺序一致。依次打开和关闭分析视图时，应保留选中的记录 35。

[§1.2](https://lanselin.github.io/introbook_vol1/a-quick-tour-of-geoda.html) · [§1.2.1](https://lanselin.github.io/introbook_vol1/a-quick-tour-of-geoda.html#data-entry) · [§1.2.2](https://lanselin.github.io/introbook_vol1/a-quick-tour-of-geoda.html#data-manipulation) · [§1.2.3](https://lanselin.github.io/introbook_vol1/a-quick-tour-of-geoda.html#gis-operations) · [§1.2.4](https://lanselin.github.io/introbook_vol1/a-quick-tour-of-geoda.html#weights-manager) · [§1.2.5](https://lanselin.github.io/introbook_vol1/a-quick-tour-of-geoda.html#mapping-and-geovisualization) · [§1.2.6](https://lanselin.github.io/introbook_vol1/a-quick-tour-of-geoda.html#exploratory-data-analysis-eda) · [§1.2.7](https://lanselin.github.io/introbook_vol1/a-quick-tour-of-geoda.html#space-time-analysis) · [§1.2.8](https://lanselin.github.io/introbook_vol1/a-quick-tour-of-geoda.html#spatial-autocorrelation-analysis) · [§1.2.9](https://lanselin.github.io/introbook_vol1/a-quick-tour-of-geoda.html#cluster-analysis)　[book31](results/book31/book31.json)

> 右键 Save 或 Table 可打开对应菜单。Close 会先提示，确认后桌面关闭工作区，网页返回初始示例。

**Chicago CCA Profiles (2020)　·　Open → Textbook → Vol. 1 · Chapter 13**

搜索 Chicago72，先看操作说明，再打开 Chicago72.gdan。在 Table 中选第一条记录，同时观察地图、散点图和直方图。也可以在第 2 章查找 Chicago45，浏览同一 GeoPackage 的两张表。

工程中的第一条记录是 Douglas，键为 35。GeoPackage 的 Other areas 含 44 个社区，坐标系为 EPSG:4326。

[§1](https://lanselin.github.io/introbook_vol1/introduction.html) · [§1.1](https://lanselin.github.io/introbook_vol1/overview-of-volume-1.html) · [§1.2.1](https://lanselin.github.io/introbook_vol1/a-quick-tour-of-geoda.html#data-entry) · [§1.3](https://lanselin.github.io/introbook_vol1/sample-data-sets.html)　[book74](results/book74/book74.json)

| 教材原文 | 有案例的报告 |
|---|---|
| [1](https://lanselin.github.io/introbook_vol1/introduction.html) | [book74](results/book74/book74.json) |
| [1.1](https://lanselin.github.io/introbook_vol1/overview-of-volume-1.html) | [book74](results/book74/book74.json) |
| [1.2](https://lanselin.github.io/introbook_vol1/a-quick-tour-of-geoda.html) | [book31](results/book31/book31.json) |
| [1.2.1](https://lanselin.github.io/introbook_vol1/a-quick-tour-of-geoda.html#data-entry) | [book17](results/book17/book17.json) · [book31](results/book31/book31.json) · [book74](results/book74/book74.json) · [book126](results/book126/book126.json) · [book138](results/book138/book138.json) |
| [1.2.2](https://lanselin.github.io/introbook_vol1/a-quick-tour-of-geoda.html#data-manipulation) | [book31](results/book31/book31.json) |
| [1.2.3](https://lanselin.github.io/introbook_vol1/a-quick-tour-of-geoda.html#gis-operations) | [book31](results/book31/book31.json) |
| [1.2.4](https://lanselin.github.io/introbook_vol1/a-quick-tour-of-geoda.html#weights-manager) | [book31](results/book31/book31.json) · [book137](results/book137/book137.json) |
| [1.2.5](https://lanselin.github.io/introbook_vol1/a-quick-tour-of-geoda.html#mapping-and-geovisualization) | [book31](results/book31/book31.json) |
| [1.2.6](https://lanselin.github.io/introbook_vol1/a-quick-tour-of-geoda.html#exploratory-data-analysis-eda) | [book31](results/book31/book31.json) |
| [1.2.7](https://lanselin.github.io/introbook_vol1/a-quick-tour-of-geoda.html#space-time-analysis) | [book31](results/book31/book31.json) |
| [1.2.8](https://lanselin.github.io/introbook_vol1/a-quick-tour-of-geoda.html#spatial-autocorrelation-analysis) | [book31](results/book31/book31.json) |
| [1.2.9](https://lanselin.github.io/introbook_vol1/a-quick-tour-of-geoda.html#cluster-analysis) | [book31](results/book31/book31.json) |
| [1.3](https://lanselin.github.io/introbook_vol1/sample-data-sets.html) | [book17](results/book17/book17.json) · [book74](results/book74/book74.json) · [book126](results/book126/book126.json) |

<a id="v1-c2"></a>

## 1/2　从日期筛选到地图

**Chicago Carjackings (2020)　·　Table → Calculator → Selection Tool**

用 Calculator 从 Date 提取月份，保存为 Month。打开 Selection Tool，选 Month，设上下界均为 11。排序再将选中行置顶。

全年 1,412 行，11 月 207 行。排序前后高亮的记录键应相同。

[§2.5.1.1](https://lanselin.github.io/introbook_vol1/queries.html#new-selection) · [§2.5.1.2](https://lanselin.github.io/introbook_vol1/queries.html#otherselectionoptions) · [§2.5.2](https://lanselin.github.io/introbook_vol1/queries.html#indicator-variable)　[book17](results/book17/book17.json)

**Chicago CCA Profiles (2020)　·　File → Open → Database**

打开配套文件 Chicago45.gpkg，检查列表中每张空间表的坐标系和记录数。先选 features。

features 含 33 个社区，使用 EPSG:32616。Other areas 含 44 个社区，使用 EPSG:4326。

[§2.2.1.1](https://lanselin.github.io/introbook_vol1/spatial-data.html#spatial-file-formats)　[book45](results/book45/book45.json)

> 配套文件由 ChicagoCCA 分表生成，可在本章顶部下载。本例只涉及本地 GeoPackage。

**Chicago CCA Profiles (2020)　·　File → Open → Web**

对允许跨域读取的 HTTPS 服务，直接读取 GeoJSON，或选择 WFS，再列出图层并选取其中一个。打开表格，检查图层和选中对象。

离线验收使用九点和 ChicagoCCA。后者有 77 个社区，选择 35 号后人口为 21,325。

[§2.2.3](https://lanselin.github.io/introbook_vol1/spatial-data.html#otherinput)　[book53](results/book53/book53.json)

> 课堂测试用本地响应模拟服务，未向公网发送数据。WFS 需支持以 GeoJSON 返回要素。

**Chicago Carjackings (2020)　·　Table → Selection Tool → Save Selection**

以自定义月、日、年和 12 小时时间格式解析 Date，筛选 11 月，再选已有数值列 Flag。只勾选 Selected 并填入 1，确认记录数后执行，再撤销。

1,412 条记录中选中 207 条。其余 1,205 条保留原值和缺失值，撤销后选区保留。

[§2.5.1](https://lanselin.github.io/introbook_vol1/queries.html#selectiontool) · [§2.5.1.1](https://lanselin.github.io/introbook_vol1/queries.html#new-selection)　[book57](results/book57/book57.json)

> 示例在 Table57.gdan 中预先创建了 Flag。恢复仅对当前一次字段更新有效。

**Chicago CCA Profiles (2020)　·　File → Open → Chicago65.xlsx / .ods / .dbf / .csv**

选择 ChicagoCCA 工作表，手工把 districtno 设成 Text，把 TOT_POP 设成 Integer。再选 Carjackings 表，用 ID 作行键、Longitude 与 Latitude 建点，Date 选择美国日期和时间。

社区表有 77 行，总人口 2,708,500。事件表有 1,412 行，首条 ID 12243012，时间为 2020-12-11 23:45:00。

[§2.2](https://lanselin.github.io/introbook_vol1/spatial-data.html) · [§2.2.2](https://lanselin.github.io/introbook_vol1/spatial-data.html#tabularfiles) · [§2.3](https://lanselin.github.io/introbook_vol1/creating-spatial-layers.html) · [§2.3.1](https://lanselin.github.io/introbook_vol1/creating-spatial-layers.html#pointfromcoord)　[book65](results/book65/book65.json)

> 练习文件由公开空间数据的原始字段导出。旧版 .xls 请先另存为 .xlsx。

**Chicago Carjackings (2020)　·　Tools → Shape → Create Grid**

从离线练习下载 Chicago77.shp 和 Chicago77.prj。打开 2020 年劫车点，Grid Bounding Box 选 From a spatial data source，同时选这两个文件。输入 10 行、5 列。

读入芝加哥 77 个社区边界，按 EPSG:4326 的范围创建 50 格。点图层保留在项目中。

[§2.3](https://lanselin.github.io/introbook_vol1/creating-spatial-layers.html) · [§2.3.2](https://lanselin.github.io/introbook_vol1/creating-spatial-layers.html#grid)　[book77](results/book77/book77.json)

> 可用二维 Shapefile 或 GeoJSON。缺失坐标系时要手选。

**Chicago CCA Profiles (2020)　·　File → Open → File → Input file**

选择 ESRI Shapefile。用 Browse 打开 Chicago82.zip，检查第 1 行 Douglas。再打开 Cars82.zip，或直接把它拖入对话框。

77 个社区，第 1 行 ID 为 35，人口为 21,325。1,412 个事件点中第 1 行 ID 为 12243012。这两份练习包使用原始几何和部分属性。

[§2.2.1](https://lanselin.github.io/introbook_vol1/spatial-data.html#gis-files) · [§2.2.1.1](https://lanselin.github.io/introbook_vol1/spatial-data.html#spatial-file-formats) · [§2.2.1.2](https://lanselin.github.io/introbook_vol1/spatial-data.html#polygon-layers) · [§2.2.1.4](https://lanselin.github.io/introbook_vol1/spatial-data.html#point-layers)　[book82](results/book82/book82.json)

> 支持一个 ZIP 内一个二维点或面图层。GeoDa Next 导出包可还原键和字段名，普通压缩包沿用 DBF 字段名。

**Chicago CCA Profiles (2020)　·　Table → Calculator**

以 INCPERCAP 为第一列，比较均值中心化、MAD、极差调整和 Z 标准化。将 Z 分数存为 IncomeZ。双变量操作时加上 TOT_POP。

77 个社区的 IncomeZ 均值为 0，样本标准差为 1。切换操作要重新预览。

[§2.4.2.3](https://lanselin.github.io/introbook_vol1/table-manipulations.html#variablestandardization)　[book96](results/book96/book96.json)

**Chicago Carjackings (2020)　·　Table → Calculator**

日期选 Date，使用月、日、年和 12 小时制。依次按月和小时提取，选中目标时段再把小时保存为 Hour96。

11 月有 207 条记录，午夜 0 时有 75 条，中午 12 时有 44 条。

[§2.4.2.5](https://lanselin.github.io/introbook_vol1/table-manipulations.html#datetimefunctions)　[book96](results/book96/book96.json)

**Chicago Carjackings (2020)　·　File → Open → Chicago97.csv → Table → Create Points**

先按纯表格打开文件。分别用经纬度和州平面 X、Y 创建点。先预览各自分布，再用另存为导出。

两次均得到 1,412 个点。经纬度预览宽高比约 1.028，Illinois East 预览约 0.775。主地图会重投影以匹配底图。

[§2.2.2](https://lanselin.github.io/introbook_vol1/spatial-data.html#tabularfiles) · [§2.3](https://lanselin.github.io/introbook_vol1/creating-spatial-layers.html) · [§2.3.1](https://lanselin.github.io/introbook_vol1/creating-spatial-layers.html#pointfromcoord) · [§2.3.1.1](https://lanselin.github.io/introbook_vol1/creating-spatial-layers.html#firstprojection) · [§2.3.2](https://lanselin.github.io/introbook_vol1/creating-spatial-layers.html#grid)　[book97](results/book97/book97.json)

**Chicago CCA Profiles (2020)　·　File → Open → Chicago101.geojson → Save As → GML**

打开样本，另存为 GML 3.2，检查多边形顶点并重新打开。再从 Connect to Data Source 的 Recent 返回刚才选过的文件。

图 2.6 中的 Douglas 六项可核对字段、28 个坐标值与样本一致。77 个社区共有 52,641 个顶点。

[§2.2.1](https://lanselin.github.io/introbook_vol1/spatial-data.html#gis-files) · [§2.2.1.1](https://lanselin.github.io/introbook_vol1/spatial-data.html#spatial-file-formats) · [§2.2.1.2](https://lanselin.github.io/introbook_vol1/spatial-data.html#polygon-layers) · [§2.2.1.3](https://lanselin.github.io/introbook_vol1/spatial-data.html#file-format-conversion)　[book101](results/book101/book101.json)

> 当前样本不带原图里重复的 area_numbe 列。Recent 仅保留本次会话内用户选择的八个本地文件。

**Chicago Carjackings (2020)　·　Table → Selection Tool → Move Selected to Top → Calculator**

提取 Month 和 Day。先选 11 月，再取 21 日交集。试试并入 12 月、反选和恢复原条件。将 11 月移至顶部后编号，再按 ID 降序重做。

11 月有 207 条，11 月 21 日有 16 条。11 月与 12 月合计 356 条。反选 11 月得到 1,205 条。按显示顺序编号会改变名次，保留记录 ID。

[§2.4.1.4](https://lanselin.github.io/introbook_vol1/table-manipulations.html#operations-on-the-table) · [§2.4.2.1](https://lanselin.github.io/introbook_vol1/table-manipulations.html#special-functions) · [§2.5.1.1](https://lanselin.github.io/introbook_vol1/queries.html#new-selection) · [§2.5.1.2](https://lanselin.github.io/introbook_vol1/queries.html#otherselectionoptions) · [§2.5.2](https://lanselin.github.io/introbook_vol1/queries.html#indicator-variable)　[book104](results/book104/book104.json)

**Chicago CCA Profiles (2020)　·　File → Open → Chicago101.geojson → Table → Merge**

加载 Chicago105.csv，选择匹配键，勾选需要添加的列。在 DBF 兼容选项下检查字段名和冲突提示，再完成合并。

图 2.23 中前 10 行、每行可取得 9 项属性，共 90 个值与教材一致。

[§2.4](https://lanselin.github.io/introbook_vol1/table-manipulations.html) · [§2.4.3](https://lanselin.github.io/introbook_vol1/table-manipulations.html#tablemerge)　[book105](results/book105/book105.json)

> 只有使用 DBF 命名限制时才需要把字段名缩短到 10 字符。

**Chicago CCA Profiles (2020)　·　Table → Delete Variable(s)**

选择 DOUGLAS 一行，勾选 MEDINC、TOT_POP、community，核对后输入 DELETE 3 确认。检查剩余字段，再点 Undo Deletion。

字段数从 232 降至 229，再恢复为 232。77 行的 231 项原值全部恢复，总人口显示为 21,325。社区 35 保持选中。

[§2.4.1](https://lanselin.github.io/introbook_vol1/table-manipulations.html#variable-properties) · [§2.4.1.1](https://lanselin.github.io/introbook_vol1/table-manipulations.html#varproperties) · [§2.4.1.3](https://lanselin.github.io/introbook_vol1/table-manipulations.html#othervarops)　[book109](results/book109/book109.json)

**Ceará Zika　·　File → Open → Ceara113.csv → Table → Import Encoded CSV…**

为 CSV 选 Western · Windows-1252，Unique ID 选 mun_name。选中 Acaraú，再将 Ceara113.tsv 作为新图层载入。检查自动识别的 UTF-16 LE，切回原表。

184 行，58 个含重音符号的市名，人口合计 8,452,380。Acaraú 的键和选区在图层切换后保留。

[§2.4.1.3](https://lanselin.github.io/introbook_vol1/table-manipulations.html#othervarops)　[book113](results/book113/book113.json)

> 按编码导入会重新读取文件。修复当前表内的乱码请用 Table → Encode…，先核对修改预览。

**Chicago CCA Profiles (2020)　·　Table → Calculator → Bivariate → Result → Add Variable**

用 TOT_POP 和 2010_POP 求差并插入到首列。将比值以三位小数插到 TOT_POP 左侧，再从 Table → Add Variable 追加文本列。

Douglas 的人口差为 3,087，比值显示 1.169。所有社区的人口变化合计为 12,902。

[§2.4.1.3](https://lanselin.github.io/introbook_vol1/table-manipulations.html#othervarops) · [§2.4.2](https://lanselin.github.io/introbook_vol1/table-manipulations.html#calculator) · [§2.4.2.4](https://lanselin.github.io/introbook_vol1/table-manipulations.html#bivariate-operations)　[book117](results/book117/book117.json)

> 教材图 2.21 只列运算符，数值由原始数据复算。

| 教材原文 | 有案例的报告 |
|---|---|
| [2](https://lanselin.github.io/introbook_vol1/CHBasicoperations.html) | — |
| [2.1](https://lanselin.github.io/introbook_vol1/topics-covered.html) | — |
| [2.2](https://lanselin.github.io/introbook_vol1/spatial-data.html) | [book65](results/book65/book65.json) |
| [2.2.1](https://lanselin.github.io/introbook_vol1/spatial-data.html#gis-files) | [book82](results/book82/book82.json) · [book101](results/book101/book101.json) |
| [2.2.1.1](https://lanselin.github.io/introbook_vol1/spatial-data.html#spatial-file-formats) | [book29](results/book29/book29.json) · [book45](results/book45/book45.json) · [book82](results/book82/book82.json) · [book101](results/book101/book101.json) |
| [2.2.1.2](https://lanselin.github.io/introbook_vol1/spatial-data.html#polygon-layers) | [book29](results/book29/book29.json) · [book82](results/book82/book82.json) · [book101](results/book101/book101.json) |
| [2.2.1.3](https://lanselin.github.io/introbook_vol1/spatial-data.html#file-format-conversion) | [book29](results/book29/book29.json) · [book101](results/book101/book101.json) |
| [2.2.1.4](https://lanselin.github.io/introbook_vol1/spatial-data.html#point-layers) | [book29](results/book29/book29.json) · [book82](results/book82/book82.json) |
| [2.2.2](https://lanselin.github.io/introbook_vol1/spatial-data.html#tabularfiles) | [book17](results/book17/book17.json) · [book65](results/book65/book65.json) · [book97](results/book97/book97.json) |
| [2.2.3](https://lanselin.github.io/introbook_vol1/spatial-data.html#otherinput) | [book45](results/book45/book45.json) · [book53](results/book53/book53.json) |
| [2.3](https://lanselin.github.io/introbook_vol1/creating-spatial-layers.html) | [book65](results/book65/book65.json) · [book77](results/book77/book77.json) · [book97](results/book97/book97.json) |
| [2.3.1](https://lanselin.github.io/introbook_vol1/creating-spatial-layers.html#pointfromcoord) | [book17](results/book17/book17.json) · [book65](results/book65/book65.json) · [book97](results/book97/book97.json) |
| [2.3.1.1](https://lanselin.github.io/introbook_vol1/creating-spatial-layers.html#firstprojection) | [book29](results/book29/book29.json) · [book97](results/book97/book97.json) |
| [2.3.2](https://lanselin.github.io/introbook_vol1/creating-spatial-layers.html#grid) | [book17](results/book17/book17.json) · [book77](results/book77/book77.json) · [book97](results/book97/book97.json) |
| [2.4](https://lanselin.github.io/introbook_vol1/table-manipulations.html) | [book105](results/book105/book105.json) |
| [2.4.1](https://lanselin.github.io/introbook_vol1/table-manipulations.html#variable-properties) | [book57](results/book57/book57.json) · [book109](results/book109/book109.json) |
| [2.4.1.1](https://lanselin.github.io/introbook_vol1/table-manipulations.html#varproperties) | [book18](results/book18/book18.json) · [book109](results/book109/book109.json) |
| [2.4.1.2](https://lanselin.github.io/introbook_vol1/table-manipulations.html#editdate) | [book18](results/book18/book18.json) · [book57](results/book57/book57.json) |
| [2.4.1.3](https://lanselin.github.io/introbook_vol1/table-manipulations.html#othervarops) | [book18](results/book18/book18.json) · [book109](results/book109/book109.json) · [book113](results/book113/book113.json) · [book117](results/book117/book117.json) |
| [2.4.1.4](https://lanselin.github.io/introbook_vol1/table-manipulations.html#operations-on-the-table) | [book17](results/book17/book17.json) · [book104](results/book104/book104.json) · [book138](results/book138/book138.json) |
| [2.4.2](https://lanselin.github.io/introbook_vol1/table-manipulations.html#calculator) | [book27](results/book27/book27.json) · [book117](results/book117/book117.json) · [book121](results/book121/book121.json) |
| [2.4.2.1](https://lanselin.github.io/introbook_vol1/table-manipulations.html#special-functions) | [book17](results/book17/book17.json) · [book104](results/book104/book104.json) |
| [2.4.2.2](https://lanselin.github.io/introbook_vol1/table-manipulations.html#shuffle) | [book17](results/book17/book17.json) · [book96](results/book96/book96.json) · [book121](results/book121/book121.json) |
| [2.4.2.3](https://lanselin.github.io/introbook_vol1/table-manipulations.html#variablestandardization) | [book17](results/book17/book17.json) · [book96](results/book96/book96.json) |
| [2.4.2.4](https://lanselin.github.io/introbook_vol1/table-manipulations.html#bivariate-operations) | [book17](results/book17/book17.json) · [book27](results/book27/book27.json) · [book96](results/book96/book96.json) · [book117](results/book117/book117.json) |
| [2.4.2.5](https://lanselin.github.io/introbook_vol1/table-manipulations.html#datetimefunctions) | [book17](results/book17/book17.json) · [book96](results/book96/book96.json) |
| [2.4.3](https://lanselin.github.io/introbook_vol1/table-manipulations.html#tablemerge) | [book17](results/book17/book17.json) · [book45](results/book45/book45.json) · [book105](results/book105/book105.json) |
| [2.5](https://lanselin.github.io/introbook_vol1/queries.html) | — |
| [2.5.1](https://lanselin.github.io/introbook_vol1/queries.html#selectiontool) | [book57](results/book57/book57.json) · [book96](results/book96/book96.json) |
| [2.5.1.1](https://lanselin.github.io/introbook_vol1/queries.html#new-selection) | [book17](results/book17/book17.json) · [book57](results/book57/book57.json) · [book104](results/book104/book104.json) |
| [2.5.1.2](https://lanselin.github.io/introbook_vol1/queries.html#otherselectionoptions) | [book17](results/book17/book17.json) · [book104](results/book104/book104.json) |
| [2.5.2](https://lanselin.github.io/introbook_vol1/queries.html#indicator-variable) | [book17](results/book17/book17.json) · [book57](results/book57/book57.json) · [book104](results/book104/book104.json) |
| [2.5.3](https://lanselin.github.io/introbook_vol1/queries.html#saveselected) | [book18](results/book18/book18.json) |
| [2.5.4](https://lanselin.github.io/introbook_vol1/queries.html#spatialselection) | [book57](results/book57/book57.json) |
| [2.5.4.1](https://lanselin.github.io/introbook_vol1/queries.html#selectionbyshape) | [book18](results/book18/book18.json) |
| [2.5.4.2](https://lanselin.github.io/introbook_vol1/queries.html#selection-on-map-classification) | [book29](results/book29/book29.json) |
| [2.5.4.3](https://lanselin.github.io/introbook_vol1/queries.html#saveselectedvar2) | [book29](results/book29/book29.json) · [book57](results/book57/book57.json) |

<a id="v1-c3"></a>

## 1/3　从社区合并到区

**Chicago CCA Profiles (2020)　·　Table → Aggregate**

用 districtno 分组。对 2000_POP、2010_POP 和 TOT_POP 依次求和。点选第一组，回看地图中的社区。

9 个区。三列全市总数依次为 2,895,668、2,695,598 和 2,708,500。第一个区包含 12 个社区。

[§3.5.1](https://lanselin.github.io/introbook_vol1/aggregation.html#dissolve) · [§3.5.2](https://lanselin.github.io/introbook_vol1/aggregation.html#tableaggregate)　[book17](results/book17/book17.json)

**Chicago CCA Profiles (2020)　·　File → Save As…**

将社区面导出为 GML，选 UTM Zone 16N（EPSG 32616）。打开 Carjackings，再用 Add Layer 加入 GML。激活面图层并选中 Douglas，拖动图层改变绘制顺序。

仍应选中第 35 号社区，TOT_POP 为 21325。全部 77 个社区的形状应与原来一致。

[§3.2.1](https://lanselin.github.io/introbook_vol1/projections.html#coordinate-reference-system-crs) · [§3.2.2](https://lanselin.github.io/introbook_vol1/projections.html#selecting-a-projection) · [§3.2.2.1](https://lanselin.github.io/introbook_vol1/projections.html#specifying-the-crs)　[book29](results/book29/book29.json)

**Chicago CCA Profiles (2020)　·　Table → Merge → Stack**

打开 Chicago45.gpkg 的 features，再选同一库的 Other areas。用 Use matching fields，选择两边的 area_num_1 和所有匹配列。在预览中选 Douglas，执行 Stack。

新图层共 77 个社区，合计人口 2,708,500。Douglas 的人口为 21,325。原图层保留，只有其中已有的社区可回选。

[§3.6.2](https://lanselin.github.io/introbook_vol1/multilayer.html#automatic-reprojection)　[book45](results/book45/book45.json)

**Prim’s algorithm · 9 illustrative points　·　Map → Minimum Spanning Tree → Display Minimum Spanning Tree**

勾选 Trace Prim’s algorithm，从第一行开始。观察第 4 点到第 5、第 6 点的并列边。重选最后一个点作为起点。

按行号破除并列时，加入顺序为 1、2、4、5、6、7、8、9、3。8 条边的总长约为 144.04942，换起点后总长不变。

[§3.4](https://lanselin.github.io/introbook_vol1/minspantree.html) · [§3.4.1](https://lanselin.github.io/introbook_vol1/minspantree.html#concept) · [§3.4.1.1](https://lanselin.github.io/introbook_vol1/minspantree.html#worked-example---prims-algorithm-for-mst) · [§3.4.2](https://lanselin.github.io/introbook_vol1/minspantree.html#minimum-spanning-tree-options)　[book49](results/book49/book49.json)

> 点坐标依照第一卷图 3.11 录入，36 个两两距离按图 3.12 复核。

**Chicago CCA Profiles (2020)　·　Map → Multilayer → Inter-layer Linkage**

在 Carjackings 和 ChicagoCCA 两个图层之间传递 11 月选区。反向查看社区与所有事件的关联，选择未匹配记录。

11 月选中的事件落入 55 个社区。查看所有月份仍无匹配的社区为 18 和 47。

[§3.8.2](https://lanselin.github.io/introbook_vol1/linkedmultilayer.html#visualizing-linked-selections)　[book57](results/book57/book57.json)

**Chicago CCA Profiles (2020)　·　File → Open → Join61.gdan → Table → Spatial Join**

按位置将 Carjackings 分配给社区，点选未匹配记录并查看 ID。切换为社区汇总，检查没有记录的社区，保存字段后核对 Table。

1,412 条记录匹配 1,409 条。未匹配的 ID 是 12008441、12202245、12206880。18 和 47 号社区没有记录。

[§3.7](https://lanselin.github.io/introbook_vol1/spatialjoin.html) · [§3.7.1](https://lanselin.github.io/introbook_vol1/spatialjoin.html#spatial-assign) · [§3.7.2](https://lanselin.github.io/introbook_vol1/spatialjoin.html#spatial-count)　[book61](results/book61/book61.json)

> ChicagoOverlap 复制 26 号社区作为 1026，额外形成 74 个重复匹配。NullableDay 的缺失值也是测试用的。

**Chicago Carjackings (2020)　·　Tools → Shape → Create Grid → Spatial Join**

用 Chicago77.shp 和 Chicago77.prj 定义 10 行、5 列的格网。激活格网层，选择 Carjackings 作为点来源，做 Spatial Count，再查看零值格。

1,412 条记录全部落入格网，19 格没有记录，最多的一格有 246 条。

[§3.7](https://lanselin.github.io/introbook_vol1/spatialjoin.html) · [§3.7.2](https://lanselin.github.io/introbook_vol1/spatialjoin.html#spatial-count)　[book77](results/book77/book77.json)

**Chicago CCA Profiles (2020)　·　Map Layer Settings → Zoom to Selected**

打开 Layers81.gdan，在图层列表右键选择 Zoom to Selected，再用 Layer Full Extent 恢复范围。右键点图层，把 Change Point Radius 调为 7。切换激活层检查关联选区。

选中的 14 个社区联动 297 条劫车记录。返回社区层，14 个社区仍然选中。

[§3.6](https://lanselin.github.io/introbook_vol1/multilayer.html) · [§3.6.1](https://lanselin.github.io/introbook_vol1/multilayer.html#loadmultiplelayers) · [§3.6.1.1](https://lanselin.github.io/introbook_vol1/multilayer.html#map-layer-setting-options) · [§3.6.2](https://lanselin.github.io/introbook_vol1/multilayer.html#automatic-reprojection) · [§3.6.3](https://lanselin.github.io/introbook_vol1/multilayer.html#selection-in-multiple-layers) · [§3.8.2](https://lanselin.github.io/introbook_vol1/linkedmultilayer.html#visualizing-linked-selections)　[book81](results/book81/book81.json)

> 14 个社区的 ID 从教材图 3.23 的高亮边界读取，也用图示选框和平均中心点独立核对。正文没有列出这组 ID。

**Chicago CCA Profiles (2020)　·　Table → Aggregate / Tools → Dissolve**

按 districtno 分组，双击或用箭头移入 2000_POP、2010_POP、TOT_POP，选择 Sum，比较汇总表和合并后的地图。

77 个社区组成 9 区，AGG_COUNT 合计 77。各区的 2000_POP、2010_POP 与图 3.18 相符。

[§3.5](https://lanselin.github.io/introbook_vol1/aggregation.html) · [§3.5.1](https://lanselin.github.io/introbook_vol1/aggregation.html#dissolve) · [§3.5.2](https://lanselin.github.io/introbook_vol1/aggregation.html#tableaggregate)　[book85](results/book85/book85.json)

> 当前官方数据 TOT_POP 汇总为 2,708,500，图 3.18 合计为 2,708,522。相差 22 人，两个版本分别保留。

**Chicago CCA Profiles (2020)　·　File → Save As → Copy CRS from file**

先在离线练习中下载 Cars89.zip。打开社区面，另存为 Shapefile，复制点文件的坐标系。打开刚导出的 ZIP 检查社区与坐标。

复制到 EPSG:3435，Illinois East，单位为美制测量英尺。1,412 个原始点的首点为 1,171,154 与 1,859,576。重新打开的社区面共 77 个。

[§3.2](https://lanselin.github.io/introbook_vol1/projections.html) · [§3.2.1](https://lanselin.github.io/introbook_vol1/projections.html#coordinate-reference-system-crs) · [§3.2.2](https://lanselin.github.io/introbook_vol1/projections.html#selecting-a-projection) · [§3.2.2.1](https://lanselin.github.io/introbook_vol1/projections.html#specifying-the-crs) · [§3.2.3](https://lanselin.github.io/introbook_vol1/projections.html#reprojection)　[book89](results/book89/book89.json)

> 这份练习使用原始投影坐标和匹配的 PRJ 文件。

**Chicago CCA Profiles (2020)　·　Map → Shape Centers / Thiessen Polygons**

选 Illinois East 投影，分别保存 Mean Centers 和 Centroids 的两列坐标，再导出泰森多边形。改用 Carjackings，检查坐标重复的事件。

77 个社区共 308 个坐标，图 3.6 可读的 40 个数值在小数点后六位一致。泰森面有 77 个，劫车记录中 32 行的坐标重复。

[§3.3](https://lanselin.github.io/introbook_vol1/points2polygons.html) · [§3.3.1](https://lanselin.github.io/introbook_vol1/points2polygons.html#centroid) · [§3.3.1.1](https://lanselin.github.io/introbook_vol1/points2polygons.html#shape-center-options) · [§3.3.2](https://lanselin.github.io/introbook_vol1/points2polygons.html#tessellations) · [§3.3.2.1](https://lanselin.github.io/introbook_vol1/points2polygons.html#thiessen-polygons-options)　[book93](results/book93/book93.json)

**Chicago Carjackings (2020)　·　File → Open → Chicago97.csv → Table → Create Points**

使用 Illinois East 的原始平面坐标创建点图。用 Map 中的 Mean Centers 查看源坐标，再创建网格并检查中心。

创建的点保持 EPSG:3435 和美制测量英尺。导出的 1,412 个点逐条对照源坐标，练习中 50 个格网的中心也保持相同单位。

[§3.2.1](https://lanselin.github.io/introbook_vol1/projections.html#coordinate-reference-system-crs) · [§3.2.2.1](https://lanselin.github.io/introbook_vol1/projections.html#specifying-the-crs) · [§3.3.1](https://lanselin.github.io/introbook_vol1/points2polygons.html#centroid)　[book97](results/book97/book97.json)

| 教材原文 | 有案例的报告 |
|---|---|
| [3](https://lanselin.github.io/introbook_vol1/CHgisoperations.html) | — |
| [3.1](https://lanselin.github.io/introbook_vol1/topics-covered-1.html) | — |
| [3.2](https://lanselin.github.io/introbook_vol1/projections.html) | [book89](results/book89/book89.json) |
| [3.2.1](https://lanselin.github.io/introbook_vol1/projections.html#coordinate-reference-system-crs) | [book29](results/book29/book29.json) · [book89](results/book89/book89.json) · [book97](results/book97/book97.json) |
| [3.2.2](https://lanselin.github.io/introbook_vol1/projections.html#selecting-a-projection) | [book29](results/book29/book29.json) · [book89](results/book89/book89.json) |
| [3.2.2.1](https://lanselin.github.io/introbook_vol1/projections.html#specifying-the-crs) | [book29](results/book29/book29.json) · [book89](results/book89/book89.json) · [book97](results/book97/book97.json) |
| [3.2.3](https://lanselin.github.io/introbook_vol1/projections.html#reprojection) | [book18](results/book18/book18.json) · [book29](results/book29/book29.json) · [book45](results/book45/book45.json) · [book89](results/book89/book89.json) |
| [3.3](https://lanselin.github.io/introbook_vol1/points2polygons.html) | [book93](results/book93/book93.json) |
| [3.3.1](https://lanselin.github.io/introbook_vol1/points2polygons.html#centroid) | [book18](results/book18/book18.json) · [book93](results/book93/book93.json) · [book97](results/book97/book97.json) |
| [3.3.1.1](https://lanselin.github.io/introbook_vol1/points2polygons.html#shape-center-options) | [book18](results/book18/book18.json) · [book93](results/book93/book93.json) |
| [3.3.2](https://lanselin.github.io/introbook_vol1/points2polygons.html#tessellations) | [book18](results/book18/book18.json) · [book93](results/book93/book93.json) |
| [3.3.2.1](https://lanselin.github.io/introbook_vol1/points2polygons.html#thiessen-polygons-options) | [book18](results/book18/book18.json) · [book93](results/book93/book93.json) |
| [3.4](https://lanselin.github.io/introbook_vol1/minspantree.html) | [book49](results/book49/book49.json) |
| [3.4.1](https://lanselin.github.io/introbook_vol1/minspantree.html#concept) | [book49](results/book49/book49.json) |
| [3.4.1.1](https://lanselin.github.io/introbook_vol1/minspantree.html#worked-example---prims-algorithm-for-mst) | [book49](results/book49/book49.json) |
| [3.4.2](https://lanselin.github.io/introbook_vol1/minspantree.html#minimum-spanning-tree-options) | [book18](results/book18/book18.json) · [book49](results/book49/book49.json) |
| [3.5](https://lanselin.github.io/introbook_vol1/aggregation.html) | [book85](results/book85/book85.json) |
| [3.5.1](https://lanselin.github.io/introbook_vol1/aggregation.html#dissolve) | [book17](results/book17/book17.json) · [book85](results/book85/book85.json) |
| [3.5.2](https://lanselin.github.io/introbook_vol1/aggregation.html#tableaggregate) | [book17](results/book17/book17.json) · [book85](results/book85/book85.json) |
| [3.6](https://lanselin.github.io/introbook_vol1/multilayer.html) | [book81](results/book81/book81.json) |
| [3.6.1](https://lanselin.github.io/introbook_vol1/multilayer.html#loadmultiplelayers) | [book29](results/book29/book29.json) · [book81](results/book81/book81.json) |
| [3.6.1.1](https://lanselin.github.io/introbook_vol1/multilayer.html#map-layer-setting-options) | [book19](results/book19/book19.json) · [book81](results/book81/book81.json) |
| [3.6.1.2](https://lanselin.github.io/introbook_vol1/multilayer.html#layer-position) | [book29](results/book29/book29.json) |
| [3.6.2](https://lanselin.github.io/introbook_vol1/multilayer.html#automatic-reprojection) | [book29](results/book29/book29.json) · [book45](results/book45/book45.json) · [book81](results/book81/book81.json) |
| [3.6.3](https://lanselin.github.io/introbook_vol1/multilayer.html#selection-in-multiple-layers) | [book19](results/book19/book19.json) · [book81](results/book81/book81.json) |
| [3.7](https://lanselin.github.io/introbook_vol1/spatialjoin.html) | [book61](results/book61/book61.json) · [book77](results/book77/book77.json) |
| [3.7.1](https://lanselin.github.io/introbook_vol1/spatialjoin.html#spatial-assign) | [book18](results/book18/book18.json) · [book61](results/book61/book61.json) |
| [3.7.2](https://lanselin.github.io/introbook_vol1/spatialjoin.html#spatial-count) | [book18](results/book18/book18.json) · [book61](results/book61/book61.json) · [book77](results/book77/book77.json) |
| [3.8](https://lanselin.github.io/introbook_vol1/linkedmultilayer.html) | [book57](results/book57/book57.json) |
| [3.8.1](https://lanselin.github.io/introbook_vol1/linkedmultilayer.html#specifying-an-inter-layer-linkage) | [book19](results/book19/book19.json) |
| [3.8.2](https://lanselin.github.io/introbook_vol1/linkedmultilayer.html#visualizing-linked-selections) | [book19](results/book19/book19.json) · [book57](results/book57/book57.json) · [book81](results/book81/book81.json) |

<a id="v1-c4"></a>

## 1/4　在两张地图间复用界限

**Ceará Zika　·　Map → Custom Breaks → Create New Custom**

选 sanitation，设 5 类，分界设为 0.4、0.6、0.8、0.9。应用后切换到 infra，沿用分界。

两组频数分别为 0、75、95、12、2 和 16、139、28、1、0。第一类为空也应保留。

[§4.6.1](https://lanselin.github.io/introbook_vol1/customclassification.html#category-editor) · [§4.6.2](https://lanselin.github.io/introbook_vol1/customclassification.html#applications-of-custom-categories)　[book19](results/book19/book19.json)

**Ceará Zika　·　Map → Natural Breaks → Legend Options → Save Image As**

在 Natural Breaks Map 中选 5 类和 housing，使用经典 GeoDa 算法。点击最高档，右键更改颜色、轮廓和数值精度。框选放大、平移后复位，导出 900 × 600 的图片。

图 4.7 的频数为 13、41、69、55、6。改用精确 Jenks 后为 9、36、66、67、6。缩放中保留 6 个市镇，PNG 和 BMP 为 300 dpi，SVG 保留矢量图形。

[§4.3.1](https://lanselin.github.io/introbook_vol1/thematic-maps-overview.html#choropleth-map) · [§4.3.2](https://lanselin.github.io/introbook_vol1/thematic-maps-overview.html#map-classification) · [§4.3.3](https://lanselin.github.io/introbook_vol1/thematic-maps-overview.html#legend-and-color) · [§4.4.3](https://lanselin.github.io/introbook_vol1/commonclassifications.html#natural-breaks-map) · [§4.5.1](https://lanselin.github.io/introbook_vol1/mapoptions.html#maplegend) · [§4.5.2](https://lanselin.github.io/introbook_vol1/mapoptions.html#maptoolbar) · [§4.5.5](https://lanselin.github.io/introbook_vol1/mapoptions.html#savemapimage)　[book33](results/book33/book33.json)

**Ceará Zika　·　Map toolbar → Base Map**

对 housing 建 5 类自然断点地图，选中最高档。切换 Light 与 Monochrome，调整专题图透明度，打开地名后再选 No Basemap。

透明度 69% 和 40% 对应图层不透明度 31% 和 60%。底图含 Fortaleza，关闭后选区仍是 6 个市镇。

[§4.5.3](https://lanselin.github.io/introbook_vol1/mapoptions.html#mapbaselayer) · [§4.5.3.1](https://lanselin.github.io/introbook_vol1/mapoptions.html#detailedlayeroptions)　[book39](results/book39/book39.json)

> 使用 Natural Earth 离线底图，未连接外部街道或卫星影像服务。

**Ceará Zika　·　Map → Quantile Map → View ranks in Table**

用 housing 分 5 类。查看第 3 类两端的并列值，在表格中来回定位，再右键切换边界与轮廓。

5 类分别有 37、36、38、37、36 条。第 3 类包含第 74 至 111 名，0.823 的 4 条和 0.84 的 3 条都留在同一组。

[§4.4.1.1](https://lanselin.github.io/introbook_vol1/commonclassifications.html#problemwquantile)　[book47](results/book47/book47.json)

**Ceará Zika　·　Map → Custom Breaks → Custom1**

把断点设为 0.4、0.6、0.8、0.9，先看自动标签，再改成五个自定义等级。切换 sanitation 和 infra。

sanitation 的最高一组有 2 个市镇。infra 的最低一组有 16 个市镇，最高一组为空。

[§4.6.1.1](https://lanselin.github.io/introbook_vol1/customclassification.html#design) · [§4.6.1.3](https://lanselin.github.io/introbook_vol1/customclassification.html#categorylabels)　[book47](results/book47/book47.json)

**Ceará Zika　·　Map → Compare Maps… → Second classification**

两边都选 housing，Map Type 和 Second classification 都设为 Equal Intervals · 5。勾选 Show histogram，点第五档。把左图切换成 Quantile 和 Natural Breaks，观察地图图例与交叉表。在第三根柱内画框，松开后把选框拖到第四根。

等距五档为 8、21、75、73、7。第五档的 7 个市镇换成自然断点后有 6 个还在第五档、1 个落入第四档。移动选框后选中数从 75 变为 73。

[§4.2](https://lanselin.github.io/introbook_vol1/eda2esda.html) · [§4.2.1](https://lanselin.github.io/introbook_vol1/eda2esda.html#eda) · [§4.2.2](https://lanselin.github.io/introbook_vol1/eda2esda.html#mapping-as-exploration) · [§4.2.4](https://lanselin.github.io/introbook_vol1/eda2esda.html#linking-and-brushing) · [§4.3](https://lanselin.github.io/introbook_vol1/thematic-maps-overview.html) · [§4.4](https://lanselin.github.io/introbook_vol1/commonclassifications.html) · [§4.4.1](https://lanselin.github.io/introbook_vol1/commonclassifications.html#quantile-map) · [§4.4.2](https://lanselin.github.io/introbook_vol1/commonclassifications.html#equalintervals) · [§4.4.3](https://lanselin.github.io/introbook_vol1/commonclassifications.html#natural-breaks-map)　[book73](results/book73/book73.json)

> 等距才按直方图解释。使用不等距断点时右图显示类别频数，横轴是类别编号。

**Oaxaca Development　·　Space → Univariate Local Moran’s I → Compare with Box Map**

选 p_PHA10、一阶 Queen、99,999 次置换。切换到 Box Map 进行比较。点 High–High，再勾选 Opposite sides of mean and median，查看列表中的单个市镇及其邻居。

233 个市镇落在高–高象限，其中 42 个显著。4 个显著市镇低于中位数，却高于均值。

[§4.2.3](https://lanselin.github.io/introbook_vol1/eda2esda.html#exploratory-spatial-data-analysis-esda) · [§4.2.4](https://lanselin.github.io/introbook_vol1/eda2esda.html#linking-and-brushing)　[book86](results/book86/book86.json)

**Ceará Zika　·　Map → Custom Breaks → Category Editor → GeoDa project**

打开 Ceará 样本。在 GeoDa project 中打开配套的 .gda 分类文件，预览并应用到 sanitation。点图例最后一档。切换到 infra，再次应用，点第一档，另存为 .gda。

sanitation 最高档有 2 个市镇，infra 最低档有 16 个。重新导入同名分类会保留原有定义并给新分类加序号。

[§4.6](https://lanselin.github.io/introbook_vol1/customclassification.html) · [§4.6.1.3](https://lanselin.github.io/introbook_vol1/customclassification.html#categorylabels) · [§4.6.2](https://lanselin.github.io/introbook_vol1/customclassification.html#applications-of-custom-categories) · [§4.6.3](https://lanselin.github.io/introbook_vol1/customclassification.html#customprojectfile)　[book98](results/book98/book98.json)

> 另存为 .gda 仅写入一个自定义分类，引用同名 GeoJSON。用 .gdan 保存完整的 GeoDa Next 项目。

**Ceará Zika　·　File → Open → File → GeoDa project (.gda) + GeoJSON**

用练习按钮载入 Ceara102.gda 和配套图层，或一次选取项目文件及其同名 GeoJSON。点 Open，选中 sanitation 最高档，打开 Category Editor 将变量切换到 infra。

按 0.4、0.6、0.8、0.9 切分，前者各组 0、75、95、12、2，后者 16、139、28、1、0。

[§4.6.2](https://lanselin.github.io/introbook_vol1/customclassification.html#applications-of-custom-categories) · [§4.6.3](https://lanselin.github.io/introbook_vol1/customclassification.html#customprojectfile)　[book102](results/book102/book102.json)

> 仅支持单层 GeoJSON 和自定义分类。原项目中的数据库连接、权重和时间设置不会导入。

**Ceará Zika　·　Map → Natural Breaks → Legend Options**

把 housing 分为 5 组，点最高档。右键色块依次尝试 Sequential、Diverging、Thematic。试一次取消，再点 Reverse colors 并应用，选择最低档。

图 4.7 的五组有 9、36、66、67、6 个市镇。改变配色会保留原有 6 个市镇的选区，点击最低档后联动 9 个。

[§4.5](https://lanselin.github.io/introbook_vol1/mapoptions.html) · [§4.5.1](https://lanselin.github.io/introbook_vol1/mapoptions.html#maplegend) · [§4.6.1.1](https://lanselin.github.io/introbook_vol1/customclassification.html#design)　[book106](results/book106/book106.json)

**Ceará Zika　·　File → Open → Textbook → Ceara102.gda → Explore → Histogram**

打开配套项目，地图保留 sanitation。直方图选 infra，分类选 IBEU & Services，再点 Compare with map，逐格查看分类差异并切换 Lower、Same class 和 Higher。

五档中两个指标属于同一档的有 75 个市镇，基础设施档次较低的有 103 个，较高的有 6 个。地图第三档和直方图第二档的交集有 74 个。

[§4.6.2](https://lanselin.github.io/introbook_vol1/customclassification.html#applications-of-custom-categories) · [§4.6.3](https://lanselin.github.io/introbook_vol1/customclassification.html#customprojectfile)　[book114](results/book114/book114.json)

> 两列均按项目中的相同断点和边界规则处理。

**Ceará Zika　·　File → Save Project for GeoDa (.gda)…**

创建两套分类。分别把 sanitation 和 infra 指定为关联字段，图层名称用 Ceara。保存后将 .gda 与原 GeoJSON 一起选中，在 Apply classification 中选择第二套。

使用练习项目的五档断点时，基础设施最低档恢复为 16 个市镇，分类名、标签和颜色一并保留。

[§4.6.2](https://lanselin.github.io/introbook_vol1/customclassification.html#applications-of-custom-categories) · [§4.6.3](https://lanselin.github.io/introbook_vol1/customclassification.html#customprojectfile)　[book118](results/book118/book118.json)

> 需要另存或保留同名 GeoJSON。仅导出采用原版混合边界的自定义分类，完整工作区仍用 .gdan。

| 教材原文 | 有案例的报告 |
|---|---|
| [4](https://lanselin.github.io/introbook_vol1/CHmappingprimer.html) | — |
| [4.1](https://lanselin.github.io/introbook_vol1/topics-covered-2.html) | — |
| [4.2](https://lanselin.github.io/introbook_vol1/eda2esda.html) | [book73](results/book73/book73.json) |
| [4.2.1](https://lanselin.github.io/introbook_vol1/eda2esda.html#eda) | [book73](results/book73/book73.json) |
| [4.2.2](https://lanselin.github.io/introbook_vol1/eda2esda.html#mapping-as-exploration) | [book73](results/book73/book73.json) |
| [4.2.3](https://lanselin.github.io/introbook_vol1/eda2esda.html#exploratory-spatial-data-analysis-esda) | [book86](results/book86/book86.json) |
| [4.2.4](https://lanselin.github.io/introbook_vol1/eda2esda.html#linking-and-brushing) | [book19](results/book19/book19.json) · [book73](results/book73/book73.json) · [book86](results/book86/book86.json) |
| [4.3](https://lanselin.github.io/introbook_vol1/thematic-maps-overview.html) | [book73](results/book73/book73.json) |
| [4.3.1](https://lanselin.github.io/introbook_vol1/thematic-maps-overview.html#choropleth-map) | [book33](results/book33/book33.json) |
| [4.3.2](https://lanselin.github.io/introbook_vol1/thematic-maps-overview.html#map-classification) | [book33](results/book33/book33.json) |
| [4.3.3](https://lanselin.github.io/introbook_vol1/thematic-maps-overview.html#legend-and-color) | [book33](results/book33/book33.json) |
| [4.3.4](https://lanselin.github.io/introbook_vol1/thematic-maps-overview.html#implementation) | [book47](results/book47/book47.json) |
| [4.4](https://lanselin.github.io/introbook_vol1/commonclassifications.html) | [book73](results/book73/book73.json) |
| [4.4.1](https://lanselin.github.io/introbook_vol1/commonclassifications.html#quantile-map) | [book19](results/book19/book19.json) · [book73](results/book73/book73.json) |
| [4.4.1.1](https://lanselin.github.io/introbook_vol1/commonclassifications.html#problemwquantile) | [book47](results/book47/book47.json) |
| [4.4.2](https://lanselin.github.io/introbook_vol1/commonclassifications.html#equalintervals) | [book19](results/book19/book19.json) · [book73](results/book73/book73.json) |
| [4.4.3](https://lanselin.github.io/introbook_vol1/commonclassifications.html#natural-breaks-map) | [book19](results/book19/book19.json) · [book33](results/book33/book33.json) · [book73](results/book73/book73.json) |
| [4.5](https://lanselin.github.io/introbook_vol1/mapoptions.html) | [book106](results/book106/book106.json) |
| [4.5.1](https://lanselin.github.io/introbook_vol1/mapoptions.html#maplegend) | [book33](results/book33/book33.json) · [book106](results/book106/book106.json) |
| [4.5.2](https://lanselin.github.io/introbook_vol1/mapoptions.html#maptoolbar) | [book33](results/book33/book33.json) |
| [4.5.3](https://lanselin.github.io/introbook_vol1/mapoptions.html#mapbaselayer) | [book39](results/book39/book39.json) |
| [4.5.3.1](https://lanselin.github.io/introbook_vol1/mapoptions.html#detailedlayeroptions) | [book39](results/book39/book39.json) |
| [4.5.4](https://lanselin.github.io/introbook_vol1/mapoptions.html#saving-the-classification-as-a-categorical-variable) | [book19](results/book19/book19.json) |
| [4.5.5](https://lanselin.github.io/introbook_vol1/mapoptions.html#savemapimage) | [book33](results/book33/book33.json) |
| [4.5.6](https://lanselin.github.io/introbook_vol1/mapoptions.html#other-map-options) | [book47](results/book47/book47.json) |
| [4.6](https://lanselin.github.io/introbook_vol1/customclassification.html) | [book98](results/book98/book98.json) |
| [4.6.1](https://lanselin.github.io/introbook_vol1/customclassification.html#category-editor) | [book19](results/book19/book19.json) |
| [4.6.1.1](https://lanselin.github.io/introbook_vol1/customclassification.html#design) | [book47](results/book47/book47.json) · [book106](results/book106/book106.json) |
| [4.6.1.2](https://lanselin.github.io/introbook_vol1/customclassification.html#editing-break-points) | [book19](results/book19/book19.json) |
| [4.6.1.3](https://lanselin.github.io/introbook_vol1/customclassification.html#categorylabels) | [book47](results/book47/book47.json) · [book98](results/book98/book98.json) |
| [4.6.2](https://lanselin.github.io/introbook_vol1/customclassification.html#applications-of-custom-categories) | [book19](results/book19/book19.json) · [book98](results/book98/book98.json) · [book102](results/book102/book102.json) · [book114](results/book114/book114.json) · [book118](results/book118/book118.json) |
| [4.6.3](https://lanselin.github.io/introbook_vol1/customclassification.html#customprojectfile) | [book19](results/book19/book19.json) · [book98](results/book98/book98.json) · [book102](results/book102/book102.json) · [book114](results/book114/book114.json) · [book118](results/book118/book118.json) |

<a id="v1-c5"></a>

## 1/5　观察地图随数值变化

**Ceará Zika　·　Map → Map Movie**

以 sanitation 升序播放。停在第 21 条，核对当前阈值和地图高亮。

阈值约为 0.536，累计选中 21 个市镇。

[§5.5](https://lanselin.github.io/introbook_vol1/mapanimation.html)　[book19](results/book19/book19.json)

**Ceará Zika　·　Map → Unique Values / Co-location**

用 zika_d 建图，拖动图例或按 Alt 加上下方向键交换类别，选中 1。再与 mic_d 做 Co-location。

32 个市镇有记录，其中 17 个两列都为 1。两列都为 0 的有 115 个，不同的有 52 个。

[§5.3.1](https://lanselin.github.io/introbook_vol1/mapcategoricalvars.html#uniquevalues) · [§5.3.2](https://lanselin.github.io/introbook_vol1/mapcategoricalvars.html#colocation)　[book36](results/book36/book36.json)

**Ceará Zika　·　Map → Cartogram → Improve Cartogram**

先用 housing 着色。保留并排地图，增加 100 次迭代，试用时间预算和停止，再切换 Box Map 的 1.5 与 3.0 倍阈值，保存类别。

在两种阈值下，低端异常值从 6 个变为 0 个，高端从 1 个变为 0 个。地图和圆形图都能选中 Baixio，housing 约为 0.879。

[§5.2](https://lanselin.github.io/introbook_vol1/extremevaluemaps.html) · [§5.3](https://lanselin.github.io/introbook_vol1/mapcategoricalvars.html) · [§5.4](https://lanselin.github.io/introbook_vol1/cartogram.html) · [§5.4.1](https://lanselin.github.io/introbook_vol1/cartogram.html#principle) · [§5.4.2](https://lanselin.github.io/introbook_vol1/cartogram.html#creating-a-cartogram)　[book60](results/book60/book60.json)

> 该市镇通过图 5.10 的地理边界与位置匹配，教材正文未列出 ID。

| 教材原文 | 有案例的报告 |
|---|---|
| [5](https://lanselin.github.io/introbook_vol1/CHStatisticalMaps.html) | — |
| [5.1](https://lanselin.github.io/introbook_vol1/topics-covered-3.html) | — |
| [5.2](https://lanselin.github.io/introbook_vol1/extremevaluemaps.html) | [book60](results/book60/book60.json) |
| [5.2.1](https://lanselin.github.io/introbook_vol1/extremevaluemaps.html#percentile-map) | [book19](results/book19/book19.json) |
| [5.2.2](https://lanselin.github.io/introbook_vol1/extremevaluemaps.html#boxmap) | [book19](results/book19/book19.json) |
| [5.2.3](https://lanselin.github.io/introbook_vol1/extremevaluemaps.html#standarddeviationmap) | [book19](results/book19/book19.json) |
| [5.3](https://lanselin.github.io/introbook_vol1/mapcategoricalvars.html) | [book60](results/book60/book60.json) |
| [5.3.1](https://lanselin.github.io/introbook_vol1/mapcategoricalvars.html#uniquevalues) | [book36](results/book36/book36.json) |
| [5.3.2](https://lanselin.github.io/introbook_vol1/mapcategoricalvars.html#colocation) | [book36](results/book36/book36.json) |
| [5.3.2.1](https://lanselin.github.io/introbook_vol1/mapcategoricalvars.html#binary-categories) | [book19](results/book19/book19.json) |
| [5.3.2.2](https://lanselin.github.io/introbook_vol1/mapcategoricalvars.html#multiple-categories) | [book19](results/book19/book19.json) |
| [5.4](https://lanselin.github.io/introbook_vol1/cartogram.html) | [book60](results/book60/book60.json) |
| [5.4.1](https://lanselin.github.io/introbook_vol1/cartogram.html#principle) | [book60](results/book60/book60.json) |
| [5.4.2](https://lanselin.github.io/introbook_vol1/cartogram.html#creating-a-cartogram) | [book19](results/book19/book19.json) · [book60](results/book60/book60.json) |
| [5.5](https://lanselin.github.io/introbook_vol1/mapanimation.html) | [book19](results/book19/book19.json) · [book125](results/book125/book125.json) |

<a id="v1-c6"></a>

## 1/6　极端率和分母

**Ceará Zika　·　Table → Calculator**

比较 acu_zik_3q 与 pop_zikv 形成的粗率和经验贝叶斯平滑率。再改用 gdp 和 pop 查看相对风险。

样本共 184 个市镇。检查分母缺失时的空白，以及小分母记录的平滑前后差异。

[§6.2.2](https://lanselin.github.io/introbook_vol1/choropleth-maps-for-rates.html#rawratemap) · [§6.2.2.1](https://lanselin.github.io/introbook_vol1/choropleth-maps-for-rates.html#ratesintable) · [§6.3.2](https://lanselin.github.io/introbook_vol1/excess-risk---smr---lq.html#excess-risk-map) · [§6.3.2.1](https://lanselin.github.io/introbook_vol1/excess-risk---smr---lq.html#saving-and-calculating-excess-risk) · [§6.4.3](https://lanselin.github.io/introbook_vol1/ratesmoothing.html#empirical-bayes-smoothed-rate-map) · [§6.4.3.1](https://lanselin.github.io/introbook_vol1/ratesmoothing.html#the-effect-of-smoothing) · [§6.4.3.2](https://lanselin.github.io/introbook_vol1/ratesmoothing.html#EBintable)　[book20](results/book20/book20.json)

**Ceará Zika　·　Rates → Empirical Bayes**

选 acu_zik_3q 和 pop_zikv，展开 How smoothing changes a rate，依次定位最小和最大分母。

Guaramiranga 分母 3720，0 例的平滑率为每十万约 5.5。Fortaleza 分母 2591188，原始观测值的权重更大。

[§6.2.2](https://lanselin.github.io/introbook_vol1/choropleth-maps-for-rates.html#rawratemap) · [§6.3.1](https://lanselin.github.io/introbook_vol1/excess-risk---smr---lq.html#relative-risk) · [§6.3.2](https://lanselin.github.io/introbook_vol1/excess-risk---smr---lq.html#excess-risk-map) · [§6.4.1](https://lanselin.github.io/introbook_vol1/ratesmoothing.html#varianceinstability) · [§6.4.2](https://lanselin.github.io/introbook_vol1/ratesmoothing.html#borrowing-strength) · [§6.4.2.2](https://lanselin.github.io/introbook_vol1/ratesmoothing.html#empiricalbayes) · [§6.4.3.1](https://lanselin.github.io/introbook_vol1/ratesmoothing.html#the-effect-of-smoothing)　[book30](results/book30/book30.json)

**Ceará Zika　·　Map → Compare Maps**

选 Box Map，系数 1.5。先对照 pop 和 popdens，再用 gdp 和 gdpcap。点击右上界离群值交叉格。

两张人口地图分别有 10 和 13 个上界离群值。GDP 和人均 GDP 分别有 25 和 18 个，共有 17 个。

[§6.2.1](https://lanselin.github.io/introbook_vol1/choropleth-maps-for-rates.html#spatially-extensive-and-spatially-intensive-variables)　[book36](results/book36/book36.json)

**Ceará Zika　·　Map → Rates → Excess Risk / Empirical Bayes**

先看 GDP 与人口的比值和相对风险，再换成 Zika 事件数和人口，比较零事件地区的平滑值。试着框选 Guaramiranga、Mulungu、Pacoti，检查两幅图与 Table 的选区。

184 个市镇按六分位分组的人数为 31、30、31、31、30、31。选择不同的市镇可检查估计如何随分母变化。

[§6.2](https://lanselin.github.io/introbook_vol1/choropleth-maps-for-rates.html) · [§6.2.2](https://lanselin.github.io/introbook_vol1/choropleth-maps-for-rates.html#rawratemap) · [§6.3](https://lanselin.github.io/introbook_vol1/excess-risk---smr---lq.html) · [§6.3.1](https://lanselin.github.io/introbook_vol1/excess-risk---smr---lq.html#relative-risk) · [§6.3.2](https://lanselin.github.io/introbook_vol1/excess-risk---smr---lq.html#excess-risk-map) · [§6.4](https://lanselin.github.io/introbook_vol1/ratesmoothing.html) · [§6.4.1](https://lanselin.github.io/introbook_vol1/ratesmoothing.html#varianceinstability) · [§6.4.2](https://lanselin.github.io/introbook_vol1/ratesmoothing.html#borrowing-strength) · [§6.4.2.1](https://lanselin.github.io/introbook_vol1/ratesmoothing.html#bayes-law) · [§6.4.2.2](https://lanselin.github.io/introbook_vol1/ratesmoothing.html#empiricalbayes) · [§6.4.3](https://lanselin.github.io/introbook_vol1/ratesmoothing.html#empirical-bayes-smoothed-rate-map) · [§6.4.3.1](https://lanselin.github.io/introbook_vol1/ratesmoothing.html#the-effect-of-smoothing) · [§6.4.3.2](https://lanselin.github.io/introbook_vol1/ratesmoothing.html#EBintable)　[book64](results/book64/book64.json)

> 这里给出的三个市镇用于复现框选操作。教材图中没有标注这些地名。

| 教材原文 | 有案例的报告 |
|---|---|
| [6](https://lanselin.github.io/introbook_vol1/CHratemaps.html) | — |
| [6.1](https://lanselin.github.io/introbook_vol1/topics-covered-4.html) | — |
| [6.2](https://lanselin.github.io/introbook_vol1/choropleth-maps-for-rates.html) | [book64](results/book64/book64.json) |
| [6.2.1](https://lanselin.github.io/introbook_vol1/choropleth-maps-for-rates.html#spatially-extensive-and-spatially-intensive-variables) | [book36](results/book36/book36.json) |
| [6.2.2](https://lanselin.github.io/introbook_vol1/choropleth-maps-for-rates.html#rawratemap) | [book20](results/book20/book20.json) · [book30](results/book30/book30.json) · [book64](results/book64/book64.json) |
| [6.2.2.1](https://lanselin.github.io/introbook_vol1/choropleth-maps-for-rates.html#ratesintable) | [book20](results/book20/book20.json) · [book27](results/book27/book27.json) |
| [6.3](https://lanselin.github.io/introbook_vol1/excess-risk---smr---lq.html) | [book64](results/book64/book64.json) |
| [6.3.1](https://lanselin.github.io/introbook_vol1/excess-risk---smr---lq.html#relative-risk) | [book30](results/book30/book30.json) · [book64](results/book64/book64.json) |
| [6.3.2](https://lanselin.github.io/introbook_vol1/excess-risk---smr---lq.html#excess-risk-map) | [book20](results/book20/book20.json) · [book30](results/book30/book30.json) · [book64](results/book64/book64.json) |
| [6.3.2.1](https://lanselin.github.io/introbook_vol1/excess-risk---smr---lq.html#saving-and-calculating-excess-risk) | [book20](results/book20/book20.json) |
| [6.4](https://lanselin.github.io/introbook_vol1/ratesmoothing.html) | [book64](results/book64/book64.json) |
| [6.4.1](https://lanselin.github.io/introbook_vol1/ratesmoothing.html#varianceinstability) | [book30](results/book30/book30.json) · [book64](results/book64/book64.json) |
| [6.4.2](https://lanselin.github.io/introbook_vol1/ratesmoothing.html#borrowing-strength) | [book30](results/book30/book30.json) · [book64](results/book64/book64.json) |
| [6.4.2.1](https://lanselin.github.io/introbook_vol1/ratesmoothing.html#bayes-law) | [book64](results/book64/book64.json) |
| [6.4.2.2](https://lanselin.github.io/introbook_vol1/ratesmoothing.html#empiricalbayes) | [book30](results/book30/book30.json) · [book64](results/book64/book64.json) |
| [6.4.3](https://lanselin.github.io/introbook_vol1/ratesmoothing.html#empirical-bayes-smoothed-rate-map) | [book20](results/book20/book20.json) · [book64](results/book64/book64.json) |
| [6.4.3.1](https://lanselin.github.io/introbook_vol1/ratesmoothing.html#the-effect-of-smoothing) | [book20](results/book20/book20.json) · [book30](results/book30/book30.json) · [book64](results/book64/book64.json) |
| [6.4.3.2](https://lanselin.github.io/introbook_vol1/ratesmoothing.html#EBintable) | [book20](results/book20/book20.json) · [book64](results/book64/book64.json) |

<a id="v1-c7"></a>

## 1/7　分组选区与回归线

**Oaxaca Development　·　Explore → Scatter Plot**

用 ppov_20 作 X，pfood_20 作 Y。比较全样本、选中和其余地区。按 35 到 77.3 的范围选择 X，移动选框。

第一组选中 206 个，余下 364 个。Chow 检验 F 约 3.254，p 约 0.03935。

[§7.3.1.1](https://lanselin.github.io/introbook_vol1/scatterplot.html#viewoptions) · [§7.3.1.2](https://lanselin.github.io/introbook_vol1/scatterplot.html#data-options)　[book20](results/book20/book20.json)

> 选择范围由教材图片复原，原文未公布逐行键。

**Oaxaca Development　·　Explore → Averages Chart / Scatter Plot → Regimes Regression**

选 ppov_20 和 c_ptot12。地图用 ALTID 分 6 类。按图 7.21–7.26 框选，从选框内部拖动，比较移动中和松开时的均值和分组回归。

复验中六个区域依次为 213、215、87、93、77、33 个市镇。松开前后保留相同的键、均值、检验统计量和拟合结果。

[§7.5.1](https://lanselin.github.io/introbook_vol1/spatialheterogeneity.html#averageschartcross) · [§7.5.1.2](https://lanselin.github.io/introbook_vol1/spatialheterogeneity.html#map-brushing-and-the-averages-chart)　[book43](results/book43/book43.json)

> 教材截图没有完整列出选区 ID，复验采用可重复的地图范围。

**Oaxaca Development　·　Explore → Histogram**

用 ALTID 做直方图，对照六分位地图。框选一片地区，保留并移动选框，检查各档高亮数与选区计数。

前两档为 26、73，合计 99 个市镇。两次示范选区分别为 213 和 215 个市镇。

[§7.2.1](https://lanselin.github.io/introbook_vol1/analyzing-the-distribution-of-a-single-variable.html#histogram) · [§7.2.1.2](https://lanselin.github.io/introbook_vol1/analyzing-the-distribution-of-a-single-variable.html#bar-charts) · [§7.2.1.3](https://lanselin.github.io/introbook_vol1/analyzing-the-distribution-of-a-single-variable.html#descriptive-statistics) · [§7.2.1.4](https://lanselin.github.io/introbook_vol1/analyzing-the-distribution-of-a-single-variable.html#linkmaphistogram)　[book68](results/book68/book68.json)

> 教材图 7.6 正文把合计写成了 73。选框按可重复的地理范围设置，图 7.7 未给精确范围。

**Oaxaca Development　·　Explore → Scatter Plot Matrix → Estimates**

依次选 ppov_20、pfood_20、c_ptot12 和 ALTID。点 Compare pairs，X 选贫困率、Y 选食品不安全率。输入 35 到 77.3，点 Select，交换坐标轴，再切换到标准化。

12 个斜率中仅 pfood_20 与 c_ptot12 两个方向未达 5% 显著性。206 条选中记录的斜率检验 p 为 0.542，Chow 检验 p 为 0.039。标准化后双向相关系数都约为 0.301412。

[§7.3](https://lanselin.github.io/introbook_vol1/scatterplot.html) · [§7.3.1.1](https://lanselin.github.io/introbook_vol1/scatterplot.html#viewoptions) · [§7.4](https://lanselin.github.io/introbook_vol1/scatter-plot-matrix.html) · [§7.4.1.1](https://lanselin.github.io/introbook_vol1/scatter-plot-matrix.html#scatter-plot-matrix-options) · [§7.4.1.2](https://lanselin.github.io/introbook_vol1/scatter-plot-matrix.html#correlation-matrix)　[book110](results/book110/book110.json)

> 精确范围用于复现图 7.11，切换标准化后范围仍用原始单位。

| 教材原文 | 有案例的报告 |
|---|---|
| [7](https://lanselin.github.io/introbook_vol1/CHunivariateEDA.html) | — |
| [7.1](https://lanselin.github.io/introbook_vol1/topics-covered-5.html) | — |
| [7.2](https://lanselin.github.io/introbook_vol1/analyzing-the-distribution-of-a-single-variable.html) | [book68](results/book68/book68.json) |
| [7.2.1](https://lanselin.github.io/introbook_vol1/analyzing-the-distribution-of-a-single-variable.html#histogram) | [book20](results/book20/book20.json) · [book68](results/book68/book68.json) |
| [7.2.1.1](https://lanselin.github.io/introbook_vol1/analyzing-the-distribution-of-a-single-variable.html#histogram-basics) | [book20](results/book20/book20.json) |
| [7.2.1.2](https://lanselin.github.io/introbook_vol1/analyzing-the-distribution-of-a-single-variable.html#bar-charts) | [book20](results/book20/book20.json) · [book68](results/book68/book68.json) · [book130](results/book130/book130.json) |
| [7.2.1.3](https://lanselin.github.io/introbook_vol1/analyzing-the-distribution-of-a-single-variable.html#descriptive-statistics) | [book20](results/book20/book20.json) · [book68](results/book68/book68.json) · [book130](results/book130/book130.json) |
| [7.2.1.4](https://lanselin.github.io/introbook_vol1/analyzing-the-distribution-of-a-single-variable.html#linkmaphistogram) | [book20](results/book20/book20.json) · [book68](results/book68/book68.json) · [book130](results/book130/book130.json) |
| [7.2.2](https://lanselin.github.io/introbook_vol1/analyzing-the-distribution-of-a-single-variable.html#box-plot) | [book20](results/book20/book20.json) |
| [7.2.2.1](https://lanselin.github.io/introbook_vol1/analyzing-the-distribution-of-a-single-variable.html#implementation-1) | [book20](results/book20/book20.json) · [book30](results/book30/book30.json) |
| [7.2.2.2](https://lanselin.github.io/introbook_vol1/analyzing-the-distribution-of-a-single-variable.html#box-plot-and-box-map) | [book20](results/book20/book20.json) |
| [7.2.2.3](https://lanselin.github.io/introbook_vol1/analyzing-the-distribution-of-a-single-variable.html#boxplotoptions) | [book30](results/book30/book30.json) |
| [7.3](https://lanselin.github.io/introbook_vol1/scatterplot.html) | [book110](results/book110/book110.json) |
| [7.3.1](https://lanselin.github.io/introbook_vol1/scatterplot.html#scatplotbasics) | [book20](results/book20/book20.json) |
| [7.3.1.1](https://lanselin.github.io/introbook_vol1/scatterplot.html#viewoptions) | [book20](results/book20/book20.json) · [book110](results/book110/book110.json) |
| [7.3.1.2](https://lanselin.github.io/introbook_vol1/scatterplot.html#data-options) | [book20](results/book20/book20.json) |
| [7.3.2](https://lanselin.github.io/introbook_vol1/scatterplot.html#lowess) | [book20](results/book20/book20.json) |
| [7.3.2.1](https://lanselin.github.io/introbook_vol1/scatterplot.html#lowessparameters) | [book20](results/book20/book20.json) |
| [7.4](https://lanselin.github.io/introbook_vol1/scatter-plot-matrix.html) | [book110](results/book110/book110.json) |
| [7.4.1](https://lanselin.github.io/introbook_vol1/scatter-plot-matrix.html#implementation-2) | [book20](results/book20/book20.json) |
| [7.4.1.1](https://lanselin.github.io/introbook_vol1/scatter-plot-matrix.html#scatter-plot-matrix-options) | [book20](results/book20/book20.json) · [book110](results/book110/book110.json) |
| [7.4.1.2](https://lanselin.github.io/introbook_vol1/scatter-plot-matrix.html#correlation-matrix) | [book20](results/book20/book20.json) · [book110](results/book110/book110.json) |
| [7.4.1.3](https://lanselin.github.io/introbook_vol1/scatter-plot-matrix.html#lowess-scatter-plot-matrix) | [book20](results/book20/book20.json) |
| [7.5](https://lanselin.github.io/introbook_vol1/spatialheterogeneity.html) | [book43](results/book43/book43.json) |
| [7.5.1](https://lanselin.github.io/introbook_vol1/spatialheterogeneity.html#averageschartcross) | [book43](results/book43/book43.json) |
| [7.5.1.1](https://lanselin.github.io/introbook_vol1/spatialheterogeneity.html#selected-and-unselected-observations) | [book20](results/book20/book20.json) |
| [7.5.1.2](https://lanselin.github.io/introbook_vol1/spatialheterogeneity.html#map-brushing-and-the-averages-chart) | [book20](results/book20/book20.json) · [book43](results/book43/book43.json) |
| [7.5.1.3](https://lanselin.github.io/introbook_vol1/spatialheterogeneity.html#averages-chart-options) | [book20](results/book20/book20.json) |
| [7.5.2](https://lanselin.github.io/introbook_vol1/spatialheterogeneity.html#scatterbrushing) | [book43](results/book43/book43.json) |
| [7.5.2.1](https://lanselin.github.io/introbook_vol1/spatialheterogeneity.html#scatter-plot-brushing) | [book20](results/book20/book20.json) |
| [7.5.2.2](https://lanselin.github.io/introbook_vol1/spatialheterogeneity.html#map-brushing-and-scatter-plot) | [book20](results/book20/book20.json) · [book43](results/book43/book43.json) |

<a id="v1-c8"></a>

## 1/8　在三维空间中移动选区

**Oaxaca Development　·　Explore → 3D Scatter Plot**

旋转视图，切换到体选择，移动并加宽长方体。回到平行坐标图查看选中地区。

三个变量各自限定在中间 20% 的范围，再把第一维扩大到 40%。选中集应包含原有成员。

[§8.5.1](https://lanselin.github.io/introbook_vol1/parallel-coordinate-plot.html#implementation-6) · [§8.5.1.2](https://lanselin.github.io/introbook_vol1/parallel-coordinate-plot.html#brushing-the-pcp) · [§8.5.2](https://lanselin.github.io/introbook_vol1/parallel-coordinate-plot.html#clusters-and-outliers-in-pcp)　[book20](results/book20/book20.json)

**Oaxaca Development　·　Explore → Parallel Coordinate Plot**

打开右键菜单选择标准化。将 pepov_20 往上移一轴，选取高于两个标准差的观测。

应有 21 行，同时在各图和表格中选中。

[§8.2.1](https://lanselin.github.io/introbook_vol1/the-curse-of-dimensionality.html#emptyspaceproblem) · [§8.3.1.2](https://lanselin.github.io/introbook_vol1/three-variables-bubble-chart-and-3-d-scatter-plot.html#bubble-chart-options) · [§8.3.1.3](https://lanselin.github.io/introbook_vol1/three-variables-bubble-chart-and-3-d-scatter-plot.html#bubblechartcategory) · [§8.3.2.2](https://lanselin.github.io/introbook_vol1/three-variables-bubble-chart-and-3-d-scatter-plot.html#interacting-with-the-3-d-scatter-plot) · [§8.3.2.3](https://lanselin.github.io/introbook_vol1/three-variables-bubble-chart-and-3-d-scatter-plot.html#threedselection) · [§8.3.2.4](https://lanselin.github.io/introbook_vol1/three-variables-bubble-chart-and-3-d-scatter-plot.html#d-scatter-options) · [§8.4.1.1](https://lanselin.github.io/introbook_vol1/conditionalplots.html#conditional-plot-options) · [§8.4.2](https://lanselin.github.io/introbook_vol1/conditionalplots.html#conditionalgraphs) · [§8.5.1.1](https://lanselin.github.io/introbook_vol1/parallel-coordinate-plot.html#pcp-options) · [§8.5.1.2](https://lanselin.github.io/introbook_vol1/parallel-coordinate-plot.html#brushing-the-pcp) · [§8.5.2](https://lanselin.github.io/introbook_vol1/parallel-coordinate-plot.html#clusters-and-outliers-in-pcp)　[book30](results/book30/book30.json)

**Oaxaca Development　·　Explore → Bubble Chart / 3D Scatter Plot → Variables**

打开变量对话框，选 peduc_20、pserv_20 和 pepov_20。核对颜色与大小后，再在三维图中查找最近邻。

570 条记录，三维最近点为 20156、20405，距离为 0.45825757。取消更改时保留原来的三个字段。

[§8.2](https://lanselin.github.io/introbook_vol1/the-curse-of-dimensionality.html) · [§8.3](https://lanselin.github.io/introbook_vol1/three-variables-bubble-chart-and-3-d-scatter-plot.html) · [§8.3.1.1](https://lanselin.github.io/introbook_vol1/three-variables-bubble-chart-and-3-d-scatter-plot.html#implementation-3) · [§8.3.2.1](https://lanselin.github.io/introbook_vol1/three-variables-bubble-chart-and-3-d-scatter-plot.html#implementation-4)　[book40](results/book40/book40.json)

> 使用本章的真实字段验证距离，教材中的随机点示例未提供种子。

**Oaxaca Development　·　Explore → Parallel Coordinate Plot**

用 Include / Exclude 选择指标。右键切换统计量与小数精度，点轴名分类，拖动轴调整位置。在 peduc_20 低端和 pepov_20 高端分别框选。

最低三条线的 ID 为 20035、20157、20350，最高贫困线为 20450。3D 视图也应选中同一市镇。

[§8.5](https://lanselin.github.io/introbook_vol1/parallel-coordinate-plot.html) · [§8.5.1](https://lanselin.github.io/introbook_vol1/parallel-coordinate-plot.html#implementation-6) · [§8.5.1.1](https://lanselin.github.io/introbook_vol1/parallel-coordinate-plot.html#pcp-options) · [§8.5.1.2](https://lanselin.github.io/introbook_vol1/parallel-coordinate-plot.html#brushing-the-pcp) · [§8.5.2](https://lanselin.github.io/introbook_vol1/parallel-coordinate-plot.html#clusters-and-outliers-in-pcp)　[book68](results/book68/book68.json)

**Oaxaca Development　·　Explore → Conditional Scatter Plot**

设置 Horizontal Cells 和 Vertical Cells，先用分位数，再用 Unique Values。选右上格，显示 LOWESS，调整并重置平滑参数，切换为仅按单轴分组。

图 8.15 中三组大小为 190、191、189。图 8.16 的六组为 109、81、46、145、64、125。选中 81 个市镇，逐格拟合保持不变。

[§8.4.1](https://lanselin.github.io/introbook_vol1/conditionalplots.html#implementation-5) · [§8.4.1.1](https://lanselin.github.io/introbook_vol1/conditionalplots.html#conditional-plot-options) · [§8.4.2](https://lanselin.github.io/introbook_vol1/conditionalplots.html#conditionalgraphs)　[book112](results/book112/book112.json)

| 教材原文 | 有案例的报告 |
|---|---|
| [8](https://lanselin.github.io/introbook_vol1/CHmultieda.html) | — |
| [8.1](https://lanselin.github.io/introbook_vol1/topics-covered-6.html) | — |
| [8.2](https://lanselin.github.io/introbook_vol1/the-curse-of-dimensionality.html) | [book40](results/book40/book40.json) |
| [8.2.1](https://lanselin.github.io/introbook_vol1/the-curse-of-dimensionality.html#emptyspaceproblem) | [book30](results/book30/book30.json) |
| [8.3](https://lanselin.github.io/introbook_vol1/three-variables-bubble-chart-and-3-d-scatter-plot.html) | [book40](results/book40/book40.json) |
| [8.3.1](https://lanselin.github.io/introbook_vol1/three-variables-bubble-chart-and-3-d-scatter-plot.html#bubblechart) | [book20](results/book20/book20.json) |
| [8.3.1.1](https://lanselin.github.io/introbook_vol1/three-variables-bubble-chart-and-3-d-scatter-plot.html#implementation-3) | [book40](results/book40/book40.json) |
| [8.3.1.2](https://lanselin.github.io/introbook_vol1/three-variables-bubble-chart-and-3-d-scatter-plot.html#bubble-chart-options) | [book30](results/book30/book30.json) |
| [8.3.1.3](https://lanselin.github.io/introbook_vol1/three-variables-bubble-chart-and-3-d-scatter-plot.html#bubblechartcategory) | [book30](results/book30/book30.json) |
| [8.3.2](https://lanselin.github.io/introbook_vol1/three-variables-bubble-chart-and-3-d-scatter-plot.html#threedscatplot) | [book20](results/book20/book20.json) |
| [8.3.2.1](https://lanselin.github.io/introbook_vol1/three-variables-bubble-chart-and-3-d-scatter-plot.html#implementation-4) | [book40](results/book40/book40.json) |
| [8.3.2.2](https://lanselin.github.io/introbook_vol1/three-variables-bubble-chart-and-3-d-scatter-plot.html#interacting-with-the-3-d-scatter-plot) | [book30](results/book30/book30.json) |
| [8.3.2.3](https://lanselin.github.io/introbook_vol1/three-variables-bubble-chart-and-3-d-scatter-plot.html#threedselection) | [book30](results/book30/book30.json) |
| [8.3.2.4](https://lanselin.github.io/introbook_vol1/three-variables-bubble-chart-and-3-d-scatter-plot.html#d-scatter-options) | [book30](results/book30/book30.json) |
| [8.4](https://lanselin.github.io/introbook_vol1/conditionalplots.html) | — |
| [8.4.1](https://lanselin.github.io/introbook_vol1/conditionalplots.html#implementation-5) | [book20](results/book20/book20.json) · [book112](results/book112/book112.json) |
| [8.4.1.1](https://lanselin.github.io/introbook_vol1/conditionalplots.html#conditional-plot-options) | [book30](results/book30/book30.json) · [book112](results/book112/book112.json) |
| [8.4.2](https://lanselin.github.io/introbook_vol1/conditionalplots.html#conditionalgraphs) | [book20](results/book20/book20.json) · [book30](results/book30/book30.json) · [book112](results/book112/book112.json) |
| [8.4.3](https://lanselin.github.io/introbook_vol1/conditionalplots.html#conditionalmaps) | [book20](results/book20/book20.json) |
| [8.5](https://lanselin.github.io/introbook_vol1/parallel-coordinate-plot.html) | [book68](results/book68/book68.json) |
| [8.5.1](https://lanselin.github.io/introbook_vol1/parallel-coordinate-plot.html#implementation-6) | [book20](results/book20/book20.json) · [book68](results/book68/book68.json) |
| [8.5.1.1](https://lanselin.github.io/introbook_vol1/parallel-coordinate-plot.html#pcp-options) | [book30](results/book30/book30.json) · [book68](results/book68/book68.json) |
| [8.5.1.2](https://lanselin.github.io/introbook_vol1/parallel-coordinate-plot.html#brushing-the-pcp) | [book20](results/book20/book20.json) · [book30](results/book30/book30.json) · [book68](results/book68/book68.json) |
| [8.5.2](https://lanselin.github.io/introbook_vol1/parallel-coordinate-plot.html#clusters-and-outliers-in-pcp) | [book20](results/book20/book20.json) · [book30](results/book30/book30.json) · [book68](results/book68/book68.json) |

<a id="v1-c9"></a>

## 1/9　比较三个时间截面

**Oaxaca Development　·　Time → Time Editor**

按 2000、2010、2020 分组，建立 p_P614NS、p_PJOB、p_PHA、p_CAR。用 Time Player 切换时期，比较 p_P614NS 的箱线图。

三个时期各有 570 行。观察同一地区跨期联动，三个时期的上端离群点数为 16、13、22。

[§9.2.1](https://lanselin.github.io/introbook_vol1/time-editor.html#creatinggroupedvars) · [§9.2.1.1](https://lanselin.github.io/introbook_vol1/time-editor.html#groupproject) · [§9.2.1.2](https://lanselin.github.io/introbook_vol1/time-editor.html#savingspacetimedata) · [§9.3.1](https://lanselin.github.io/introbook_vol1/time-player---comparative-statics.html#box-plot-over-time) · [§9.3.1.1](https://lanselin.github.io/introbook_vol1/time-player---comparative-statics.html#dynamic-box-plot-options) · [§9.3.2](https://lanselin.github.io/introbook_vol1/time-player---comparative-statics.html#scatter-plot-with-a-time-lagged-variable) · [§9.3.3](https://lanselin.github.io/introbook_vol1/time-player---comparative-statics.html#thematic-map-over-time) · [§9.4.2.1](https://lanselin.github.io/introbook_vol1/treatment-effect-analysis---averages-chart.html#implementation-7)　[book21](results/book21/book21.json)

**Oaxaca Development　·　Time → Time Editor · Table → Calculator**

按 2000、2010、2020 建立 PHA 和 PTOT 两组。在 Rates 里选择两组的 All Times，比例因子选 100，输出 HEALTH 后在 Time Editor 核对新组。

20001 三期分别约为 1.104%、2.675% 和 94.293%。分母固定在 2000 年会得到完全不同的结果。

[§9.2](https://lanselin.github.io/introbook_vol1/time-editor.html) · [§9.2.1](https://lanselin.github.io/introbook_vol1/time-editor.html#creatinggroupedvars)　[book27](results/book27/book27.json)

**Oaxaca Development　·　Time → Time Editor / Time Player → Map → Custom Breaks**

将 p_CAR 的三个年度分为一组。先切换 6 分位地图，再定义 0 到 66 的六段等距图，切换年度并反向播放。

2000、2010、2020 年至少 33% 的市镇分别有 5、48、84 个。反向播放回 2000 年后仍选中原来的 5 个。

[§9.3](https://lanselin.github.io/introbook_vol1/time-player---comparative-statics.html) · [§9.3.3](https://lanselin.github.io/introbook_vol1/time-player---comparative-statics.html#thematic-map-over-time)　[book43](results/book43/book43.json)

**Oaxaca Development　·　Explore → Averages Chart**

选择 p_PHA，按 ALTID 的最高两组六分位选 190 个市镇。比较 2000 和 2020 年的组间差异与全样本跨期差异，再做双重差分，预览并导出回归列。

两期面板有 1,140 行。双重差分系数绝对值约 9.902147，交换年份后符号翻转。

[§9.4](https://lanselin.github.io/introbook_vol1/treatment-effect-analysis---averages-chart.html) · [§9.4.1](https://lanselin.github.io/introbook_vol1/treatment-effect-analysis---averages-chart.html#difference-in-means) · [§9.4.2](https://lanselin.github.io/introbook_vol1/treatment-effect-analysis---averages-chart.html#difference-in-difference-did) · [§9.4.2.1](https://lanselin.github.io/introbook_vol1/treatment-effect-analysis---averages-chart.html#implementation-7) · [§9.4.2.2](https://lanselin.github.io/introbook_vol1/treatment-effect-analysis---averages-chart.html#interpretation-and-options-of-diff-in-diff-results)　[book116](results/book116/book116.json)

> 2020 年显示均值相减为 5.61，用未舍入值计算得到 5.616627。

| 教材原文 | 有案例的报告 |
|---|---|
| [9](https://lanselin.github.io/introbook_vol1/CHspacetimeEDA.html) | — |
| [9.1](https://lanselin.github.io/introbook_vol1/topics-covered-7.html) | — |
| [9.2](https://lanselin.github.io/introbook_vol1/time-editor.html) | [book27](results/book27/book27.json) |
| [9.2.1](https://lanselin.github.io/introbook_vol1/time-editor.html#creatinggroupedvars) | [book21](results/book21/book21.json) · [book27](results/book27/book27.json) |
| [9.2.1.1](https://lanselin.github.io/introbook_vol1/time-editor.html#groupproject) | [book21](results/book21/book21.json) · [book137](results/book137/book137.json) |
| [9.2.1.2](https://lanselin.github.io/introbook_vol1/time-editor.html#savingspacetimedata) | [book21](results/book21/book21.json) |
| [9.3](https://lanselin.github.io/introbook_vol1/time-player---comparative-statics.html) | [book43](results/book43/book43.json) · [book137](results/book137/book137.json) |
| [9.3.1](https://lanselin.github.io/introbook_vol1/time-player---comparative-statics.html#box-plot-over-time) | [book21](results/book21/book21.json) |
| [9.3.1.1](https://lanselin.github.io/introbook_vol1/time-player---comparative-statics.html#dynamic-box-plot-options) | [book21](results/book21/book21.json) |
| [9.3.2](https://lanselin.github.io/introbook_vol1/time-player---comparative-statics.html#scatter-plot-with-a-time-lagged-variable) | [book21](results/book21/book21.json) |
| [9.3.3](https://lanselin.github.io/introbook_vol1/time-player---comparative-statics.html#thematic-map-over-time) | [book21](results/book21/book21.json) · [book43](results/book43/book43.json) |
| [9.4](https://lanselin.github.io/introbook_vol1/treatment-effect-analysis---averages-chart.html) | [book116](results/book116/book116.json) |
| [9.4.1](https://lanselin.github.io/introbook_vol1/treatment-effect-analysis---averages-chart.html#difference-in-means) | [book20](results/book20/book20.json) · [book116](results/book116/book116.json) |
| [9.4.2](https://lanselin.github.io/introbook_vol1/treatment-effect-analysis---averages-chart.html#difference-in-difference-did) | [book20](results/book20/book20.json) · [book116](results/book116/book116.json) |
| [9.4.2.1](https://lanselin.github.io/introbook_vol1/treatment-effect-analysis---averages-chart.html#implementation-7) | [book20](results/book20/book20.json) · [book21](results/book21/book21.json) · [book116](results/book116/book116.json) |
| [9.4.2.2](https://lanselin.github.io/introbook_vol1/treatment-effect-analysis---averages-chart.html#interpretation-and-options-of-diff-in-diff-results) | [book20](results/book20/book20.json) · [book116](results/book116/book116.json) |

<a id="v1-c10"></a>

## 1/10　Queen 与 Rook

**Ceará Zika　·　Tools → Weights Manager**

ID 选 code7。建立一阶 Queen 与 Rook，切换 Connectivity Histogram，点击 Queen 中邻居数为 6 的柱，再换成 Rook。

Queen 有 1,000 条有向连接，Rook 有 936 条。36 个选中市镇在 Rook 的 4、5、6 栏分别为 2、12、22。

[§10.3.1](https://lanselin.github.io/introbook_vol1/creating-contiguity-weigths.html#contweightsmanager) · [§10.3.1.1](https://lanselin.github.io/introbook_vol1/creating-contiguity-weigths.html#id-variable) · [§10.3.2](https://lanselin.github.io/introbook_vol1/creating-contiguity-weigths.html#rook-contiguity) · [§10.3.2.1](https://lanselin.github.io/introbook_vol1/creating-contiguity-weigths.html#gal-file) · [§10.3.3](https://lanselin.github.io/introbook_vol1/creating-contiguity-weigths.html#queen-contiguity) · [§10.3.4](https://lanselin.github.io/introbook_vol1/creating-contiguity-weigths.html#implhigherordercont) · [§10.3.5](https://lanselin.github.io/introbook_vol1/creating-contiguity-weigths.html#weightsprojectfile) · [§10.3.6](https://lanselin.github.io/introbook_vol1/creating-contiguity-weigths.html#existingweights) · [§10.3.7](https://lanselin.github.io/introbook_vol1/creating-contiguity-weigths.html#space-time-weights) · [§10.4.1](https://lanselin.github.io/introbook_vol1/weightscharacteristics.html#weightsummarychars) · [§10.4.2](https://lanselin.github.io/introbook_vol1/weightscharacteristics.html#connectivityhistogram) · [§10.4.2.1](https://lanselin.github.io/introbook_vol1/weightscharacteristics.html#neighbor-cardinality) · [§10.4.3](https://lanselin.github.io/introbook_vol1/weightscharacteristics.html#connectivity-map) · [§10.4.4](https://lanselin.github.io/introbook_vol1/weightscharacteristics.html#connectivity-graph) · [§10.4.5.2](https://lanselin.github.io/introbook_vol1/weightscharacteristics.html#connectivity-option-in-the-table)　[book22](results/book22/book22.json)

**Italy Community Banks　·　Tools → Weights Manager → Select Isolates**

在 73 km 距离带中选择孤岛，打开地图的 Connectivity 显示。保留选区并换成 6 个最近邻。

两家孤立银行是 269 和 287。距离带下没有相邻行，切换后高亮 12 个相邻点。邻居不会自动加入选区。

[§10.4.5](https://lanselin.github.io/introbook_vol1/weightscharacteristics.html#connectivity-option) · [§10.4.5.1](https://lanselin.github.io/introbook_vol1/weightscharacteristics.html#mapconnectivityoption)　[book35](results/book35/book35.json)

**Oaxaca Development　·　Tools → Weights Manager → Matrix**

查看 20001 的一阶 Queen 行。再生成二阶矩阵，比较是否包含低阶邻居。另试 Region 与 GRAD00 的联合分块。

一阶 6 个，严格二阶 13 个，包含一阶合计 19 个。联合分块有 14110 条有向边、7 个孤岛。

[§10.2.1](https://lanselin.github.io/introbook_vol1/the-concept-of-spatial-weights.html#spatial-weights-matrix) · [§10.2.1.1](https://lanselin.github.io/introbook_vol1/the-concept-of-spatial-weights.html#row-standardizing-spatial-weights) · [§10.2.2](https://lanselin.github.io/introbook_vol1/the-concept-of-spatial-weights.html#types-of-contiguity) · [§10.2.3](https://lanselin.github.io/introbook_vol1/the-concept-of-spatial-weights.html#higherorder) · [§10.2.3.1](https://lanselin.github.io/introbook_vol1/the-concept-of-spatial-weights.html#redundantpaths)　[book38](results/book38/book38.json)

**Ceará Zika　·　Tools → Weights Manager → Connectivity Histogram**

分别创建一阶 Queen、Rook，比较两幅直方图。点 Display Statistics，再点 Queen 的 6 邻居柱。查看两种邻接度数不一致的记录、仅有 1 个邻居的市镇，保存 Rook 度数。

共有 184 个市镇，Queen、Rook 的有向连接数为 1,000 和 936。Queen 的 36 个六邻居市镇在 Rook 中按 4、5、6 邻居分为 2、12、22 个。

[§10.2.4](https://lanselin.github.io/introbook_vol1/the-concept-of-spatial-weights.html#practical-considerations) · [§10.3.2](https://lanselin.github.io/introbook_vol1/creating-contiguity-weigths.html#rook-contiguity) · [§10.3.3](https://lanselin.github.io/introbook_vol1/creating-contiguity-weigths.html#queen-contiguity) · [§10.4.1](https://lanselin.github.io/introbook_vol1/weightscharacteristics.html#weightsummarychars) · [§10.4.2](https://lanselin.github.io/introbook_vol1/weightscharacteristics.html#connectivityhistogram) · [§10.4.2.1](https://lanselin.github.io/introbook_vol1/weightscharacteristics.html#neighbor-cardinality)　[book108](results/book108/book108.json)

| 教材原文 | 有案例的报告 |
|---|---|
| [10](https://lanselin.github.io/introbook_vol1/CHcontiguityweights.html) | — |
| [10.1](https://lanselin.github.io/introbook_vol1/topics-covered-8.html) | — |
| [10.2](https://lanselin.github.io/introbook_vol1/the-concept-of-spatial-weights.html) | — |
| [10.2.1](https://lanselin.github.io/introbook_vol1/the-concept-of-spatial-weights.html#spatial-weights-matrix) | [book38](results/book38/book38.json) |
| [10.2.1.1](https://lanselin.github.io/introbook_vol1/the-concept-of-spatial-weights.html#row-standardizing-spatial-weights) | [book38](results/book38/book38.json) |
| [10.2.2](https://lanselin.github.io/introbook_vol1/the-concept-of-spatial-weights.html#types-of-contiguity) | [book38](results/book38/book38.json) |
| [10.2.3](https://lanselin.github.io/introbook_vol1/the-concept-of-spatial-weights.html#higherorder) | [book38](results/book38/book38.json) |
| [10.2.3.1](https://lanselin.github.io/introbook_vol1/the-concept-of-spatial-weights.html#redundantpaths) | [book38](results/book38/book38.json) |
| [10.2.4](https://lanselin.github.io/introbook_vol1/the-concept-of-spatial-weights.html#practical-considerations) | [book108](results/book108/book108.json) |
| [10.3](https://lanselin.github.io/introbook_vol1/creating-contiguity-weigths.html) | — |
| [10.3.1](https://lanselin.github.io/introbook_vol1/creating-contiguity-weigths.html#contweightsmanager) | [book22](results/book22/book22.json) |
| [10.3.1.1](https://lanselin.github.io/introbook_vol1/creating-contiguity-weigths.html#id-variable) | [book22](results/book22/book22.json) |
| [10.3.2](https://lanselin.github.io/introbook_vol1/creating-contiguity-weigths.html#rook-contiguity) | [book22](results/book22/book22.json) · [book108](results/book108/book108.json) |
| [10.3.2.1](https://lanselin.github.io/introbook_vol1/creating-contiguity-weigths.html#gal-file) | [book22](results/book22/book22.json) |
| [10.3.3](https://lanselin.github.io/introbook_vol1/creating-contiguity-weigths.html#queen-contiguity) | [book22](results/book22/book22.json) · [book108](results/book108/book108.json) |
| [10.3.4](https://lanselin.github.io/introbook_vol1/creating-contiguity-weigths.html#implhigherordercont) | [book22](results/book22/book22.json) |
| [10.3.5](https://lanselin.github.io/introbook_vol1/creating-contiguity-weigths.html#weightsprojectfile) | [book22](results/book22/book22.json) |
| [10.3.6](https://lanselin.github.io/introbook_vol1/creating-contiguity-weigths.html#existingweights) | [book22](results/book22/book22.json) |
| [10.3.7](https://lanselin.github.io/introbook_vol1/creating-contiguity-weigths.html#space-time-weights) | [book22](results/book22/book22.json) |
| [10.4](https://lanselin.github.io/introbook_vol1/weightscharacteristics.html) | — |
| [10.4.1](https://lanselin.github.io/introbook_vol1/weightscharacteristics.html#weightsummarychars) | [book22](results/book22/book22.json) · [book108](results/book108/book108.json) |
| [10.4.2](https://lanselin.github.io/introbook_vol1/weightscharacteristics.html#connectivityhistogram) | [book22](results/book22/book22.json) · [book108](results/book108/book108.json) |
| [10.4.2.1](https://lanselin.github.io/introbook_vol1/weightscharacteristics.html#neighbor-cardinality) | [book22](results/book22/book22.json) · [book108](results/book108/book108.json) |
| [10.4.3](https://lanselin.github.io/introbook_vol1/weightscharacteristics.html#connectivity-map) | [book22](results/book22/book22.json) |
| [10.4.4](https://lanselin.github.io/introbook_vol1/weightscharacteristics.html#connectivity-graph) | [book22](results/book22/book22.json) |
| [10.4.5](https://lanselin.github.io/introbook_vol1/weightscharacteristics.html#connectivity-option) | [book35](results/book35/book35.json) |
| [10.4.5.1](https://lanselin.github.io/introbook_vol1/weightscharacteristics.html#mapconnectivityoption) | [book35](results/book35/book35.json) |
| [10.4.5.2](https://lanselin.github.io/introbook_vol1/weightscharacteristics.html#connectivity-option-in-the-table) | [book22](results/book22/book22.json) |

<a id="v1-c11"></a>

## 1/11　定位没有邻居的银行

**Italy Community Banks　·　Tools → Weights Manager → Distance Weight**

以 idd 为 ID。选 X and Y coordinates，使用 COORD_X、COORD_Y 和欧氏距离。阈值改成 73000，点击邻居数为 0 的柱。

自动阈值约 124,659.981 米。73 公里时共 5,358 条有向连接，孤岛为 269 和 287。

[§11.4.1](https://lanselin.github.io/introbook_vol1/distancewtimplementation.html#distance-band-weights) · [§11.4.1.1](https://lanselin.github.io/introbook_vol1/distancewtimplementation.html#gwt-file) · [§11.4.1.2](https://lanselin.github.io/introbook_vol1/distancewtimplementation.html#weights-characteristics)　[book22](results/book22/book22.json)

**Oaxaca Development　·　Time → Time Editor**

使用一阶 Queen 权重和三个年份的分组变量。在空间时间权重导出区查看各期的首条记录。

1710 个时空观察的编号分为三块。1、571 和 1141 的邻居编号整体相差 570，选择对应地区时，底图上始终为 6 个邻居。

[§11.5.4](https://lanselin.github.io/introbook_vol1/broadening-the-concept-of-contiguity.html#spacetimeweights)　[book32](results/book32/book32.json)

**Italy Community Banks　·　Tools → Weights Manager → Connectivity**

查看 K6 的连接长度，选择最长一条，再选择长度达到 150 km 的连接。

最长的边连接 279 和 215，长 174.885 km。共 3 条有向边达到 150 km，联动 6 家银行。

[§11.4.3.2](https://lanselin.github.io/introbook_vol1/distancewtimplementation.html#caveat) · [§11.5.2](https://lanselin.github.io/introbook_vol1/broadening-the-concept-of-contiguity.html#distance-based-weights-for-polygons) · [§11.5.3](https://lanselin.github.io/introbook_vol1/broadening-the-concept-of-contiguity.html#blockweights)　[book38](results/book38/book38.json)

**Italy Community Banks　·　Tools → Weights Manager → Intersection / Union / Make Symmetric**

建立 73 km 距离带和 6 近邻。选择两张权重表检查交集和并集。对 6 近邻分别采用任一方向和双向都相邻的规则。

交集 1509 条、并集 5415 条。任一方向得到 1954 条有向边，双向要求得到 1178 条并产生 3 家孤立银行，ID 为 187、191、269。

[§11.2.1](https://lanselin.github.io/introbook_vol1/distance-metrics.html#distance-in-a-cartesian-coordinate-system) · [§11.3](https://lanselin.github.io/introbook_vol1/distancebasedweights.html) · [§11.3.1](https://lanselin.github.io/introbook_vol1/distancebasedweights.html#distancebandweights) · [§11.3.2](https://lanselin.github.io/introbook_vol1/distancebasedweights.html#knnweights) · [§11.3.3](https://lanselin.github.io/introbook_vol1/distancebasedweights.html#general-distance-weights) · [§11.6](https://lanselin.github.io/introbook_vol1/manipulating-weights.html) · [§11.6.1](https://lanselin.github.io/introbook_vol1/manipulating-weights.html#weightsintersection) · [§11.6.2](https://lanselin.github.io/introbook_vol1/manipulating-weights.html#weightsmakesymmetric)　[book42](results/book42/book42.json)

**Italy Community Banks　·　Tools → Weights Manager → Distance Band**

按默认阈值建立权重，检查连通分量和第 1 号的邻居。尝试 73 km，先点 No 再确认，最后比较 6 个最近邻。

默认阈值约 124.660 km，分成 242 和 19 两组，第 1 号有 28 个邻居。73 km 下 269 与 287 成为孤岛。

[§11.4](https://lanselin.github.io/introbook_vol1/distancewtimplementation.html) · [§11.4.1](https://lanselin.github.io/introbook_vol1/distancewtimplementation.html#distance-band-weights) · [§11.4.1.1](https://lanselin.github.io/introbook_vol1/distancewtimplementation.html#gwt-file) · [§11.4.1.2](https://lanselin.github.io/introbook_vol1/distancewtimplementation.html#weights-characteristics) · [§11.4.2](https://lanselin.github.io/introbook_vol1/distancewtimplementation.html#weightsisolates) · [§11.4.3](https://lanselin.github.io/introbook_vol1/distancewtimplementation.html#k-nearest-neighbor-weights) · [§11.4.3.1](https://lanselin.github.io/introbook_vol1/distancewtimplementation.html#weights-characteristics-1)　[book120](results/book120/book120.json)

| 教材原文 | 有案例的报告 |
|---|---|
| [11](https://lanselin.github.io/introbook_vol1/CHdistanceweights.html) | — |
| [11.1](https://lanselin.github.io/introbook_vol1/topics-covered-9.html) | — |
| [11.2](https://lanselin.github.io/introbook_vol1/distance-metrics.html) | — |
| [11.2.1](https://lanselin.github.io/introbook_vol1/distance-metrics.html#distance-in-a-cartesian-coordinate-system) | [book22](results/book22/book22.json) · [book42](results/book42/book42.json) |
| [11.2.2](https://lanselin.github.io/introbook_vol1/distance-metrics.html#great-circle-distance) | [book22](results/book22/book22.json) |
| [11.2.3](https://lanselin.github.io/introbook_vol1/distance-metrics.html#general-distance) | [book22](results/book22/book22.json) |
| [11.3](https://lanselin.github.io/introbook_vol1/distancebasedweights.html) | [book42](results/book42/book42.json) |
| [11.3.1](https://lanselin.github.io/introbook_vol1/distancebasedweights.html#distancebandweights) | [book42](results/book42/book42.json) |
| [11.3.2](https://lanselin.github.io/introbook_vol1/distancebasedweights.html#knnweights) | [book42](results/book42/book42.json) |
| [11.3.3](https://lanselin.github.io/introbook_vol1/distancebasedweights.html#general-distance-weights) | [book42](results/book42/book42.json) |
| [11.4](https://lanselin.github.io/introbook_vol1/distancewtimplementation.html) | [book120](results/book120/book120.json) |
| [11.4.1](https://lanselin.github.io/introbook_vol1/distancewtimplementation.html#distance-band-weights) | [book22](results/book22/book22.json) · [book120](results/book120/book120.json) |
| [11.4.1.1](https://lanselin.github.io/introbook_vol1/distancewtimplementation.html#gwt-file) | [book22](results/book22/book22.json) · [book120](results/book120/book120.json) |
| [11.4.1.2](https://lanselin.github.io/introbook_vol1/distancewtimplementation.html#weights-characteristics) | [book22](results/book22/book22.json) · [book120](results/book120/book120.json) |
| [11.4.2](https://lanselin.github.io/introbook_vol1/distancewtimplementation.html#weightsisolates) | [book22](results/book22/book22.json) · [book120](results/book120/book120.json) |
| [11.4.2.1](https://lanselin.github.io/introbook_vol1/distancewtimplementation.html#how-to-deal-with-isolates) | [book35](results/book35/book35.json) |
| [11.4.3](https://lanselin.github.io/introbook_vol1/distancewtimplementation.html#k-nearest-neighbor-weights) | [book22](results/book22/book22.json) · [book120](results/book120/book120.json) |
| [11.4.3.1](https://lanselin.github.io/introbook_vol1/distancewtimplementation.html#weights-characteristics-1) | [book22](results/book22/book22.json) · [book120](results/book120/book120.json) |
| [11.4.3.2](https://lanselin.github.io/introbook_vol1/distancewtimplementation.html#caveat) | [book38](results/book38/book38.json) |
| [11.4.4](https://lanselin.github.io/introbook_vol1/distancewtimplementation.html#generaldistanceweights) | [book22](results/book22/book22.json) |
| [11.5](https://lanselin.github.io/introbook_vol1/broadening-the-concept-of-contiguity.html) | — |
| [11.5.1](https://lanselin.github.io/introbook_vol1/broadening-the-concept-of-contiguity.html#contigpoints) | [book22](results/book22/book22.json) |
| [11.5.1.1](https://lanselin.github.io/introbook_vol1/broadening-the-concept-of-contiguity.html#weights-characteristics-2) | [book22](results/book22/book22.json) |
| [11.5.2](https://lanselin.github.io/introbook_vol1/broadening-the-concept-of-contiguity.html#distance-based-weights-for-polygons) | [book38](results/book38/book38.json) |
| [11.5.3](https://lanselin.github.io/introbook_vol1/broadening-the-concept-of-contiguity.html#blockweights) | [book22](results/book22/book22.json) · [book38](results/book38/book38.json) |
| [11.5.3.1](https://lanselin.github.io/introbook_vol1/broadening-the-concept-of-contiguity.html#weights-characteristics-3) | [book22](results/book22/book22.json) |
| [11.5.4](https://lanselin.github.io/introbook_vol1/broadening-the-concept-of-contiguity.html#spacetimeweights) | [book32](results/book32/book32.json) |
| [11.6](https://lanselin.github.io/introbook_vol1/manipulating-weights.html) | [book42](results/book42/book42.json) |
| [11.6.1](https://lanselin.github.io/introbook_vol1/manipulating-weights.html#weightsintersection) | [book22](results/book22/book22.json) · [book42](results/book42/book42.json) |
| [11.6.2](https://lanselin.github.io/introbook_vol1/manipulating-weights.html#weightsmakesymmetric) | [book22](results/book22/book22.json) · [book42](results/book42/book42.json) |

<a id="v1-c12"></a>

## 1/12　空间平均与空间和

**Italy Community Banks　·　Table → Calculator**

先用 COORD_X 和 COORD_Y 创建 6 近邻权重。对 SERV_16 计算邻居均值、总和、中位数，再加入自身。

第一行的均值为 0.605840，总和为 3.635042，中位数为 0.637403。计入自身的窗口平均为 0.610750。

[§12.4.1](https://lanselin.github.io/introbook_vol1/spatialratesmoothing.html#spatial-rate-smoothing) · [§12.4.1.1](https://lanselin.github.io/introbook_vol1/spatialratesmoothing.html#spatialsmoothratemap)　[book22](results/book22/book22.json)

**Oaxaca Development　·　Table → Calculator → Rates / Spatial Lag**

在 20001 对照 Queen 和 6 近邻空间平滑率。用逆距近邻矩阵分别算 DIS20 和 PTOT20 的空间滞后，再做除法。

Queen 平滑率 0.103271126。近邻平滑率 0.113559322。对分子、分母加权后相除为 0.120080829。按 Region 分块计算空间 EB 为 0.053500614。

[§12.2.1.3](https://lanselin.github.io/introbook_vol1/spatial-weights-as-distance-functions.html#gwt-file-1) · [§12.2.2.4](https://lanselin.github.io/introbook_vol1/spatial-weights-as-distance-functions.html#kwt-file)　[book32](results/book32/book32.json)

**Oaxaca Development　·　Rates → Empirical Bayes → Compare Rates**

比较 DIS20 / PTOT20 的原始率和经验贝叶斯估计，点击平滑后最大值。

范围从 0.0149–0.3161 缩到 0.0174–0.2164，相关系数为 0.984。平滑后最高的市镇为 20503。

[§12.3.2.3](https://lanselin.github.io/introbook_vol1/spatial-transformations.html#spatial-window-inverse-distance-sum) · [§12.4.1.2](https://lanselin.github.io/introbook_vol1/spatialratesmoothing.html#spatialsmoothintable) · [§12.4.2.2](https://lanselin.github.io/introbook_vol1/spatialratesmoothing.html#spatial-empirical-bayes-smoothed-rate-in-table)　[book35](results/book35/book35.json)

**Italy Community Banks　·　Tools → Weights Manager → Table → Calculator → Spatial Lag**

选择 SERV_16。比较 6 近邻的平均数和窗口均值，再用原始米制坐标和 XKM、YKM 分别生成逆距离权重，查看 ID 1 的权重和贡献。选择邻居 95 并试用 Epanechnikov，保存为 EPA_SERV16。

均值为 0.6058404，加上自身后约为 0.6107501。用千米作距离的潜力为 0.09370002，换成米约为 0.0000937。在 73 千米内没有邻居的 269 和 287 保持缺失。

[§12.3](https://lanselin.github.io/introbook_vol1/spatial-transformations.html) · [§12.3.1](https://lanselin.github.io/introbook_vol1/spatial-transformations.html#spatiallylaggedvars) · [§12.3.1.1](https://lanselin.github.io/introbook_vol1/spatial-transformations.html#creatingspatiallag) · [§12.3.1.2](https://lanselin.github.io/introbook_vol1/spatial-transformations.html#spatial-lag-as-a-sum-of-neighboring-values) · [§12.3.1.3](https://lanselin.github.io/introbook_vol1/spatial-transformations.html#medianspatiallag) · [§12.3.1.4](https://lanselin.github.io/introbook_vol1/spatial-transformations.html#spatialwindowtransform) · [§12.3.2](https://lanselin.github.io/introbook_vol1/spatial-transformations.html#using-inverse-distance-weights---potential-measure) · [§12.3.2.1](https://lanselin.github.io/introbook_vol1/spatial-transformations.html#default-inverse-distance-weights-setting) · [§12.3.2.2](https://lanselin.github.io/introbook_vol1/spatial-transformations.html#row-standardized-inverse-distance-weights) · [§12.3.2.3](https://lanselin.github.io/introbook_vol1/spatial-transformations.html#spatial-window-inverse-distance-sum) · [§12.3.3](https://lanselin.github.io/introbook_vol1/spatial-transformations.html#kernelspatiallag)　[book69](results/book69/book69.json)

| 教材原文 | 有案例的报告 |
|---|---|
| [12](https://lanselin.github.io/introbook_vol1/CHAdvancedweights.html) | — |
| [12.1](https://lanselin.github.io/introbook_vol1/topics-covered-10.html) | — |
| [12.2](https://lanselin.github.io/introbook_vol1/spatial-weights-as-distance-functions.html) | — |
| [12.2.1](https://lanselin.github.io/introbook_vol1/spatial-weights-as-distance-functions.html#invdistanceweights) | [book22](results/book22/book22.json) |
| [12.2.1.1](https://lanselin.github.io/introbook_vol1/spatial-weights-as-distance-functions.html#implementation-8) | [book22](results/book22/book22.json) |
| [12.2.1.2](https://lanselin.github.io/introbook_vol1/spatial-weights-as-distance-functions.html#knninversedist) | [book22](results/book22/book22.json) |
| [12.2.1.3](https://lanselin.github.io/introbook_vol1/spatial-weights-as-distance-functions.html#gwt-file-1) | [book32](results/book32/book32.json) |
| [12.2.2](https://lanselin.github.io/introbook_vol1/spatial-weights-as-distance-functions.html#kernelweights) | [book22](results/book22/book22.json) |
| [12.2.2.1](https://lanselin.github.io/introbook_vol1/spatial-weights-as-distance-functions.html#specification-of-the-kernel-weights) | [book22](results/book22/book22.json) |
| [12.2.2.2](https://lanselin.github.io/introbook_vol1/spatial-weights-as-distance-functions.html#creating-kernel-weights) | [book22](results/book22/book22.json) |
| [12.2.2.3](https://lanselin.github.io/introbook_vol1/spatial-weights-as-distance-functions.html#characteristics-of-kernel-weights) | [book22](results/book22/book22.json) |
| [12.2.2.4](https://lanselin.github.io/introbook_vol1/spatial-weights-as-distance-functions.html#kwt-file) | [book32](results/book32/book32.json) |
| [12.3](https://lanselin.github.io/introbook_vol1/spatial-transformations.html) | [book69](results/book69/book69.json) |
| [12.3.1](https://lanselin.github.io/introbook_vol1/spatial-transformations.html#spatiallylaggedvars) | [book22](results/book22/book22.json) · [book69](results/book69/book69.json) |
| [12.3.1.1](https://lanselin.github.io/introbook_vol1/spatial-transformations.html#creatingspatiallag) | [book22](results/book22/book22.json) · [book69](results/book69/book69.json) |
| [12.3.1.2](https://lanselin.github.io/introbook_vol1/spatial-transformations.html#spatial-lag-as-a-sum-of-neighboring-values) | [book22](results/book22/book22.json) · [book69](results/book69/book69.json) |
| [12.3.1.3](https://lanselin.github.io/introbook_vol1/spatial-transformations.html#medianspatiallag) | [book22](results/book22/book22.json) · [book69](results/book69/book69.json) |
| [12.3.1.4](https://lanselin.github.io/introbook_vol1/spatial-transformations.html#spatialwindowtransform) | [book22](results/book22/book22.json) · [book69](results/book69/book69.json) |
| [12.3.2](https://lanselin.github.io/introbook_vol1/spatial-transformations.html#using-inverse-distance-weights---potential-measure) | [book69](results/book69/book69.json) |
| [12.3.2.1](https://lanselin.github.io/introbook_vol1/spatial-transformations.html#default-inverse-distance-weights-setting) | [book22](results/book22/book22.json) · [book69](results/book69/book69.json) |
| [12.3.2.2](https://lanselin.github.io/introbook_vol1/spatial-transformations.html#row-standardized-inverse-distance-weights) | [book22](results/book22/book22.json) · [book69](results/book69/book69.json) |
| [12.3.2.3](https://lanselin.github.io/introbook_vol1/spatial-transformations.html#spatial-window-inverse-distance-sum) | [book35](results/book35/book35.json) · [book69](results/book69/book69.json) |
| [12.3.3](https://lanselin.github.io/introbook_vol1/spatial-transformations.html#kernelspatiallag) | [book22](results/book22/book22.json) · [book69](results/book69/book69.json) |
| [12.4](https://lanselin.github.io/introbook_vol1/spatialratesmoothing.html) | [book124](results/book124/book124.json) |
| [12.4.0.1](https://lanselin.github.io/introbook_vol1/spatialratesmoothing.html#oaxacadisability) | [book38](results/book38/book38.json) · [book124](results/book124/book124.json) |
| [12.4.1](https://lanselin.github.io/introbook_vol1/spatialratesmoothing.html#spatial-rate-smoothing) | [book22](results/book22/book22.json) · [book124](results/book124/book124.json) |
| [12.4.1.1](https://lanselin.github.io/introbook_vol1/spatialratesmoothing.html#spatialsmoothratemap) | [book22](results/book22/book22.json) · [book124](results/book124/book124.json) |
| [12.4.1.2](https://lanselin.github.io/introbook_vol1/spatialratesmoothing.html#spatialsmoothintable) | [book35](results/book35/book35.json) · [book124](results/book124/book124.json) |
| [12.4.2](https://lanselin.github.io/introbook_vol1/spatialratesmoothing.html#spatial-empirical-bayes-smoothing) | [book22](results/book22/book22.json) · [book124](results/book124/book124.json) |
| [12.4.2.1](https://lanselin.github.io/introbook_vol1/spatialratesmoothing.html#spatial-empirical-bayes-smoothed-rate-map) | [book22](results/book22/book22.json) · [book124](results/book124/book124.json) |
| [12.4.2.2](https://lanselin.github.io/introbook_vol1/spatialratesmoothing.html#spatial-empirical-bayes-smoothed-rate-in-table) | [book35](results/book35/book35.json) |

<a id="v1-c13"></a>

## 1/13　全局 Moran 及随机化

**Chicago CCA Profiles (2020)　·　Space → Univariate Moran’s I**

用 INCPERCAP 和一阶 Queen。设种子 123456789，做 999 次置换，再点选右上象限。

I 约 0.601129，z 约 8.822277，伪 p 为 0.001。右上象限有 19 个社区。

[§13.5.1](https://lanselin.github.io/introbook_vol1/morans-i.html#moransIstatistic) · [§13.6.1](https://lanselin.github.io/introbook_vol1/vizmoranscatterplot.html#creating-a-moran-scatter-plot) · [§13.6.2](https://lanselin.github.io/introbook_vol1/vizmoranscatterplot.html#moran-scatter-plot-options) · [§13.6.2.1](https://lanselin.github.io/introbook_vol1/vizmoranscatterplot.html#randomization-1) · [§13.6.2.2](https://lanselin.github.io/introbook_vol1/vizmoranscatterplot.html#reproducing-results---the-random-seed)　[book23](results/book23/book23.json)

**Chicago CCA Profiles (2020)　·　Space → Univariate Moran’s I → Analytical Inference**

用 INCPERCAP 和 Queen。勾选 LOWESS，打开解析推断窗，依次点击最大和最小标准化乘积的社区对。再用 Rook 对照。

Queen 的 I 为 0.601129，Geary c 为 0.373341。正态和随机化假设下 z 分别为 8.5405、8.7000。两次分别选中 7 和 8、33 和 34。

[§13.5.2.1](https://lanselin.github.io/introbook_vol1/morans-i.html#analytical-inference) · [§13.6.2.3](https://lanselin.github.io/introbook_vol1/vizmoranscatterplot.html#lowess-smoother)　[book34](results/book34/book34.json)

> 两行尾概率使用正态近似，独立按教材公式核算。原版比对限于观测 I，置换伪 p 请使用 Randomization。

**Chicago CCA Profiles (2020)　·　Table → Calculator → Univariate → SHUFFLE**

选择 INCPERCAP，指定种子 123456789，生成 R_INCOME。在 Map → Compare Maps 用 8 分位数比较两列。

两列保留同一组数值和每类频数。8 个社区在原来的类别，最大交叉格有 4 个。Queen 的 I 从 0.601129 变为 0.168060。

[§13.2.3](https://lanselin.github.io/introbook_vol1/spatial-randomness.html#simulating-spatial-randomness)　[book39](results/book39/book39.json)

> 教材未指定重排种子。这里记录一份可重放的随机排列。

**Spatial Randomness · 10 × 10 (simulated)　·　Map → Compare Maps → Quantile Map · 6**

并排显示 POSITIVE 和 NEGATIVE。再用 Space → Univariate Moran’s I 配合一阶 Rook，分别计算 IID、POSITIVE 和 NEGATIVE。

I 分别为 −0.13808、0.53041 和 −0.79073。SAR 系数和样本 Moran’s I 有区别。

[§13.3.1](https://lanselin.github.io/introbook_vol1/positive-and-negative-spatial-autocorrelation.html#positive-spatial-autocorrelation) · [§13.3.2](https://lanselin.github.io/introbook_vol1/positive-and-negative-spatial-autocorrelation.html#negative-spatial-autocorrelation)　[book39](results/book39/book39.json)

> 按图 13.2、13.5、13.6 的 10 × 10 网格与系数 ±0.9 生成。随机种子及 Rook 邻接为本练习指定。

**Chicago CCA Profiles (2020)　·　File → Open → Chicago72.gdan → Space → Univariate Moran’s I**

依次对照 Queen 与 8 近邻。框选南部 22 个社区，比较动态重算和保留全图滞后的结果。保存 MORAN_STD、MORAN_LAG，在 Explore → Scatter Plot 查看分组斜率和 Chow 检验。

选区跨越 58 条有向边。动态 I 约 0.0061 与 0.5826，固定全图滞后后斜率约 0.2178 与 0.5898。Chow F(2, 73) 约 5.7685，p 约 0.00472。

[§13.5](https://lanselin.github.io/introbook_vol1/morans-i.html) · [§13.5.2](https://lanselin.github.io/introbook_vol1/morans-i.html#inference) · [§13.5.2.2](https://lanselin.github.io/introbook_vol1/morans-i.html#permutationinference) · [§13.5.3](https://lanselin.github.io/introbook_vol1/morans-i.html#MoransIinterp) · [§13.5.3.1](https://lanselin.github.io/introbook_vol1/morans-i.html#comparison-of-morans-i-results) · [§13.6](https://lanselin.github.io/introbook_vol1/vizmoranscatterplot.html) · [§13.6.1](https://lanselin.github.io/introbook_vol1/vizmoranscatterplot.html#creating-a-moran-scatter-plot) · [§13.6.2](https://lanselin.github.io/introbook_vol1/vizmoranscatterplot.html#moran-scatter-plot-options) · [§13.6.2.1](https://lanselin.github.io/introbook_vol1/vizmoranscatterplot.html#randomization-1) · [§13.6.2.2](https://lanselin.github.io/introbook_vol1/vizmoranscatterplot.html#reproducing-results---the-random-seed) · [§13.6.3](https://lanselin.github.io/introbook_vol1/vizmoranscatterplot.html#brushing-the-moran-scatter-plot) · [§13.6.3.1](https://lanselin.github.io/introbook_vol1/vizmoranscatterplot.html#static-and-dynamic-spatial-weights)　[book72](results/book72/book72.json)

> 图 13.14 和图 13.15 未列出 ID，示例窗口按书中计数和斜率推定。

| 教材原文 | 有案例的报告 |
|---|---|
| [13](https://lanselin.github.io/introbook_vol1/CHglobalsa.html) | — |
| [13.1](https://lanselin.github.io/introbook_vol1/topics-covered-11.html) | — |
| [13.2](https://lanselin.github.io/introbook_vol1/spatial-randomness.html) | — |
| [13.2.1](https://lanselin.github.io/introbook_vol1/spatial-randomness.html#parametric-approach) | [book34](results/book34/book34.json) |
| [13.2.2](https://lanselin.github.io/introbook_vol1/spatial-randomness.html#randomization) | [book23](results/book23/book23.json) |
| [13.2.3](https://lanselin.github.io/introbook_vol1/spatial-randomness.html#simulating-spatial-randomness) | [book39](results/book39/book39.json) |
| [13.3](https://lanselin.github.io/introbook_vol1/positive-and-negative-spatial-autocorrelation.html) | [book122](results/book122/book122.json) |
| [13.3.1](https://lanselin.github.io/introbook_vol1/positive-and-negative-spatial-autocorrelation.html#positive-spatial-autocorrelation) | [book39](results/book39/book39.json) · [book122](results/book122/book122.json) |
| [13.3.2](https://lanselin.github.io/introbook_vol1/positive-and-negative-spatial-autocorrelation.html#negative-spatial-autocorrelation) | [book39](results/book39/book39.json) · [book122](results/book122/book122.json) |
| [13.4](https://lanselin.github.io/introbook_vol1/spatialautostat.html) | [book122](results/book122/book122.json) |
| [13.4.1](https://lanselin.github.io/introbook_vol1/spatialautostat.html#attribute-similarity) | [book34](results/book34/book34.json) |
| [13.4.2](https://lanselin.github.io/introbook_vol1/spatialautostat.html#locationalsimilarity) | [book34](results/book34/book34.json) |
| [13.4.3](https://lanselin.github.io/introbook_vol1/spatialautostat.html#examplesautostats) | [book34](results/book34/book34.json) |
| [13.4.3.1](https://lanselin.github.io/introbook_vol1/spatialautostat.html#cross-product) | [book34](results/book34/book34.json) · [book122](results/book122/book122.json) |
| [13.4.3.2](https://lanselin.github.io/introbook_vol1/spatialautostat.html#gearyc) | [book34](results/book34/book34.json) · [book122](results/book122/book122.json) |
| [13.4.3.3](https://lanselin.github.io/introbook_vol1/spatialautostat.html#absolute-difference) | [book34](results/book34/book34.json) · [book122](results/book122/book122.json) |
| [13.5](https://lanselin.github.io/introbook_vol1/morans-i.html) | [book72](results/book72/book72.json) |
| [13.5.1](https://lanselin.github.io/introbook_vol1/morans-i.html#moransIstatistic) | [book23](results/book23/book23.json) |
| [13.5.2](https://lanselin.github.io/introbook_vol1/morans-i.html#inference) | [book72](results/book72/book72.json) |
| [13.5.2.1](https://lanselin.github.io/introbook_vol1/morans-i.html#analytical-inference) | [book34](results/book34/book34.json) |
| [13.5.2.2](https://lanselin.github.io/introbook_vol1/morans-i.html#permutationinference) | [book23](results/book23/book23.json) · [book72](results/book72/book72.json) |
| [13.5.3](https://lanselin.github.io/introbook_vol1/morans-i.html#MoransIinterp) | [book72](results/book72/book72.json) |
| [13.5.3.1](https://lanselin.github.io/introbook_vol1/morans-i.html#comparison-of-morans-i-results) | [book23](results/book23/book23.json) · [book72](results/book72/book72.json) |
| [13.5.4](https://lanselin.github.io/introbook_vol1/morans-i.html#moran-scatter-plot) | [book23](results/book23/book23.json) |
| [13.5.4.1](https://lanselin.github.io/introbook_vol1/morans-i.html#categories-of-spatial-autocorrelation) | [book23](results/book23/book23.json) |
| [13.6](https://lanselin.github.io/introbook_vol1/vizmoranscatterplot.html) | [book72](results/book72/book72.json) |
| [13.6.1](https://lanselin.github.io/introbook_vol1/vizmoranscatterplot.html#creating-a-moran-scatter-plot) | [book23](results/book23/book23.json) · [book72](results/book72/book72.json) |
| [13.6.2](https://lanselin.github.io/introbook_vol1/vizmoranscatterplot.html#moran-scatter-plot-options) | [book23](results/book23/book23.json) · [book72](results/book72/book72.json) · [book128](results/book128/book128.json) |
| [13.6.2.1](https://lanselin.github.io/introbook_vol1/vizmoranscatterplot.html#randomization-1) | [book23](results/book23/book23.json) · [book72](results/book72/book72.json) · [book128](results/book128/book128.json) |
| [13.6.2.2](https://lanselin.github.io/introbook_vol1/vizmoranscatterplot.html#reproducing-results---the-random-seed) | [book23](results/book23/book23.json) · [book72](results/book72/book72.json) · [book128](results/book128/book128.json) |
| [13.6.2.3](https://lanselin.github.io/introbook_vol1/vizmoranscatterplot.html#lowess-smoother) | [book34](results/book34/book34.json) |
| [13.6.3](https://lanselin.github.io/introbook_vol1/vizmoranscatterplot.html#brushing-the-moran-scatter-plot) | [book23](results/book23/book23.json) · [book72](results/book72/book72.json) |
| [13.6.3.1](https://lanselin.github.io/introbook_vol1/vizmoranscatterplot.html#static-and-dynamic-spatial-weights) | [book23](results/book23/book23.json) · [book72](results/book72/book72.json) |

<a id="v1-c14"></a>

## 1/14　时间变化的空间相关

**Oaxaca Development　·　Space → Differential Moran’s I**

在 Time Editor 中定义 p_PHA 的三个时期。以 2020 减 2010，用 Queen 计算差值的 Moran。再运行 Bivariate Moran’s I 比较这两个截面。

差值 I 约 0.278891。以 p_PHA20 和邻居的 p_PHA10 计算的双变量 I 约 −0.008251。

[§14.2.1](https://lanselin.github.io/introbook_vol1/specialized-moran-scatter-plots.html#differentialmorani) · [§14.2.1.1](https://lanselin.github.io/introbook_vol1/specialized-moran-scatter-plots.html#implementation-9) · [§14.2.2](https://lanselin.github.io/introbook_vol1/specialized-moran-scatter-plots.html#EBmoranscatter) · [§14.2.2.1](https://lanselin.github.io/introbook_vol1/specialized-moran-scatter-plots.html#ebmoranimplementation) · [§14.3.1](https://lanselin.github.io/introbook_vol1/bivariate-spatial-correlation.html#bivariatemorscat) · [§14.3.1.1](https://lanselin.github.io/introbook_vol1/bivariate-spatial-correlation.html#creating-a-bivariate-moran-scatter-plot) · [§14.4.1](https://lanselin.github.io/introbook_vol1/manyfacesspacetime.html#serial-temporal-correlation) · [§14.4.2](https://lanselin.github.io/introbook_vol1/manyfacesspacetime.html#serial-temporal-correlation-between-spatial-lags) · [§14.4.3](https://lanselin.github.io/introbook_vol1/manyfacesspacetime.html#space-time-regression) · [§14.4.4](https://lanselin.github.io/introbook_vol1/manyfacesspacetime.html#serial-and-space-time-regression)　[book23](results/book23/book23.json)

**Oaxaca Development　·　Time → Time Editor → Space → Differential Moran’s I → Compare Periods**

将两期 p_PHA 分组，在同一权重与随机种子下比较两个箱形图和 Moran 散点图。用 999 次置换核对 z 值，再从离群值组反查数据表。

均值分别约 53.4 和 75.8。选中 14 个低端离群值后，切换散点图仍保留同样的市镇。

[§14.2](https://lanselin.github.io/introbook_vol1/specialized-moran-scatter-plots.html) · [§14.2.1](https://lanselin.github.io/introbook_vol1/specialized-moran-scatter-plots.html#differentialmorani) · [§14.2.1.1](https://lanselin.github.io/introbook_vol1/specialized-moran-scatter-plots.html#implementation-9)　[book76](results/book76/book76.json)

> 2010 年 z 值与当前原版一致，约为 8.37193，书中为 8.371。

**Oaxaca Development　·　Time → Time Editor → Space → Bivariate Moran’s I → Regression**

把 p_PHA 的时间列编组，对照 2020 和 2010。切换时间、邻居和时空关系，交换坐标轴。保存 Z2020、Z2010、W2020、W2010。以 Z2020 为因变量、Z2010 和 W2010 为自变量做 OLS。

保存 570 × 4 个数值。时空相关约为 −0.027918。两期的邻居高值交集有 171 个市镇，交换时空坐标轴前后高值交集均为 173 个。

[§14.3](https://lanselin.github.io/introbook_vol1/bivariate-spatial-correlation.html) · [§14.3.1](https://lanselin.github.io/introbook_vol1/bivariate-spatial-correlation.html#bivariatemorscat) · [§14.3.1.1](https://lanselin.github.io/introbook_vol1/bivariate-spatial-correlation.html#creating-a-bivariate-moran-scatter-plot) · [§14.4](https://lanselin.github.io/introbook_vol1/manyfacesspacetime.html) · [§14.4.1](https://lanselin.github.io/introbook_vol1/manyfacesspacetime.html#serial-temporal-correlation) · [§14.4.2](https://lanselin.github.io/introbook_vol1/manyfacesspacetime.html#serial-temporal-correlation-between-spatial-lags) · [§14.4.3](https://lanselin.github.io/introbook_vol1/manyfacesspacetime.html#space-time-regression) · [§14.4.4](https://lanselin.github.io/introbook_vol1/manyfacesspacetime.html#serial-and-space-time-regression)　[book100](results/book100/book100.json)

| 教材原文 | 有案例的报告 |
|---|---|
| [14](https://lanselin.github.io/introbook_vol1/CHadvancedglobalsa.html) | — |
| [14.1](https://lanselin.github.io/introbook_vol1/topics-covered-12.html) | — |
| [14.2](https://lanselin.github.io/introbook_vol1/specialized-moran-scatter-plots.html) | [book76](results/book76/book76.json) |
| [14.2.1](https://lanselin.github.io/introbook_vol1/specialized-moran-scatter-plots.html#differentialmorani) | [book23](results/book23/book23.json) · [book76](results/book76/book76.json) |
| [14.2.1.1](https://lanselin.github.io/introbook_vol1/specialized-moran-scatter-plots.html#implementation-9) | [book23](results/book23/book23.json) · [book76](results/book76/book76.json) |
| [14.2.2](https://lanselin.github.io/introbook_vol1/specialized-moran-scatter-plots.html#EBmoranscatter) | [book23](results/book23/book23.json) · [book132](results/book132/book132.json) |
| [14.2.2.1](https://lanselin.github.io/introbook_vol1/specialized-moran-scatter-plots.html#ebmoranimplementation) | [book23](results/book23/book23.json) · [book132](results/book132/book132.json) |
| [14.3](https://lanselin.github.io/introbook_vol1/bivariate-spatial-correlation.html) | [book100](results/book100/book100.json) |
| [14.3.1](https://lanselin.github.io/introbook_vol1/bivariate-spatial-correlation.html#bivariatemorscat) | [book23](results/book23/book23.json) · [book100](results/book100/book100.json) |
| [14.3.1.1](https://lanselin.github.io/introbook_vol1/bivariate-spatial-correlation.html#creating-a-bivariate-moran-scatter-plot) | [book23](results/book23/book23.json) · [book100](results/book100/book100.json) |
| [14.4](https://lanselin.github.io/introbook_vol1/manyfacesspacetime.html) | [book100](results/book100/book100.json) |
| [14.4.1](https://lanselin.github.io/introbook_vol1/manyfacesspacetime.html#serial-temporal-correlation) | [book23](results/book23/book23.json) · [book100](results/book100/book100.json) |
| [14.4.2](https://lanselin.github.io/introbook_vol1/manyfacesspacetime.html#serial-temporal-correlation-between-spatial-lags) | [book23](results/book23/book23.json) · [book100](results/book100/book100.json) |
| [14.4.3](https://lanselin.github.io/introbook_vol1/manyfacesspacetime.html#space-time-regression) | [book23](results/book23/book23.json) · [book100](results/book100/book100.json) |
| [14.4.4](https://lanselin.github.io/introbook_vol1/manyfacesspacetime.html#serial-and-space-time-regression) | [book23](results/book23/book23.json) · [book100](results/book100/book100.json) |

<a id="v1-c15"></a>

## 1/15　空间相关随距离衰减

**Italy Community Banks　·　Space → Spatial Correlogram**

选 LLP_16，以 COORD_X 和 COORD_Y 为坐标。将 Max Distance 设为 150000，分 15 箱。再到 Distance Scatter Plot，比较不同 LOESS 跨度。

6,579 对。首箱约 0.503389，首次过零约 52.2 公里。最后一箱有 593 对，共涉及 228 个不同端点。

[§15.3.1](https://lanselin.github.io/introbook_vol1/spatial-correlogram.html#creating-a-spatial-correlogram) · [§15.3.1.1](https://lanselin.github.io/introbook_vol1/spatial-correlogram.html#interpretation) · [§15.3.2](https://lanselin.github.io/introbook_vol1/spatial-correlogram.html#correlogramoptions) · [§15.3.2.1](https://lanselin.github.io/introbook_vol1/spatial-correlogram.html#correlogramoptions1) · [§15.3.2.2](https://lanselin.github.io/introbook_vol1/spatial-correlogram.html#correlogramoptions2) · [§15.4.1](https://lanselin.github.io/introbook_vol1/smoothed-distance-scatter-plot.html#scatplotmultivariate) · [§15.4.2](https://lanselin.github.io/introbook_vol1/smoothed-distance-scatter-plot.html#creating-a-smoothed-distance-scatter-plot) · [§15.4.3](https://lanselin.github.io/introbook_vol1/smoothed-distance-scatter-plot.html#smoothdistscatoptions) · [§15.4.3.1](https://lanselin.github.io/introbook_vol1/smoothed-distance-scatter-plot.html#loesssetup)　[book23](results/book23/book23.json)

> 全距离末箱实算 104 对，书中写 102。半径取最大两点距离的一半时实算 24,320 对，书中写 17,095。

**Italy Community Banks　·　Space → Spatial Correlogram / Distance Scatter Plot**

查看 15 个距离组的 LOWESS，试调带宽，再点击第一组。打开 Distance Scatter Plot，调整 LOESS Setup、配色和纵轴上限，导出 CSV。

6,579 个点对，第一组联动 102 个观测。切换到距离散点图后可检查相同选区的 3,748 个关联点对。

[§15.2](https://lanselin.github.io/introbook_vol1/non-parametric-approaches.html) · [§15.3](https://lanselin.github.io/introbook_vol1/spatial-correlogram.html) · [§15.3.1](https://lanselin.github.io/introbook_vol1/spatial-correlogram.html#creating-a-spatial-correlogram) · [§15.3.1.1](https://lanselin.github.io/introbook_vol1/spatial-correlogram.html#interpretation) · [§15.3.2](https://lanselin.github.io/introbook_vol1/spatial-correlogram.html#correlogramoptions) · [§15.3.2.1](https://lanselin.github.io/introbook_vol1/spatial-correlogram.html#correlogramoptions1) · [§15.4](https://lanselin.github.io/introbook_vol1/smoothed-distance-scatter-plot.html) · [§15.4.2](https://lanselin.github.io/introbook_vol1/smoothed-distance-scatter-plot.html#creating-a-smoothed-distance-scatter-plot) · [§15.4.3](https://lanselin.github.io/introbook_vol1/smoothed-distance-scatter-plot.html#smoothdistscatoptions) · [§15.4.3.1](https://lanselin.github.io/introbook_vol1/smoothed-distance-scatter-plot.html#loesssetup)　[book76](results/book76/book76.json)

**Italy Community Banks　·　Space → Spatial Correlogram / Distance Scatter Plot**

设置距离上限 150,000 米、15 组，随机抽取 100 万对，种子 123456789。对比 Distinct unordered pairs 与 Original GeoDa，再比较欧氏距离和曼哈顿距离。

不重复的点对中有 6,579 对在距离内。原版抽样保留 197,151 对，含 3,947 对同一条记录。点选第一组联动 260 家银行。

[§15.3.2.2](https://lanselin.github.io/introbook_vol1/spatial-correlogram.html#correlogramoptions2) · [§15.4.1](https://lanselin.github.io/introbook_vol1/smoothed-distance-scatter-plot.html#scatplotmultivariate) · [§15.4.2](https://lanselin.github.io/introbook_vol1/smoothed-distance-scatter-plot.html#creating-a-smoothed-distance-scatter-plot) · [§15.4.3](https://lanselin.github.io/introbook_vol1/smoothed-distance-scatter-plot.html#smoothdistscatoptions) · [§15.4.3.1](https://lanselin.github.io/introbook_vol1/smoothed-distance-scatter-plot.html#loesssetup)　[book80](results/book80/book80.json)

> 原版抽样允许重复且遗漏末条记录。距离散点图也提供原版曼哈顿距离开平方的选项。

| 教材原文 | 有案例的报告 |
|---|---|
| [15](https://lanselin.github.io/introbook_vol1/CHnonparametricspauto.html) | — |
| [15.1](https://lanselin.github.io/introbook_vol1/topics-covered-13.html) | — |
| [15.2](https://lanselin.github.io/introbook_vol1/non-parametric-approaches.html) | [book76](results/book76/book76.json) |
| [15.3](https://lanselin.github.io/introbook_vol1/spatial-correlogram.html) | [book76](results/book76/book76.json) |
| [15.3.1](https://lanselin.github.io/introbook_vol1/spatial-correlogram.html#creating-a-spatial-correlogram) | [book23](results/book23/book23.json) · [book76](results/book76/book76.json) |
| [15.3.1.1](https://lanselin.github.io/introbook_vol1/spatial-correlogram.html#interpretation) | [book23](results/book23/book23.json) · [book76](results/book76/book76.json) |
| [15.3.2](https://lanselin.github.io/introbook_vol1/spatial-correlogram.html#correlogramoptions) | [book23](results/book23/book23.json) · [book76](results/book76/book76.json) |
| [15.3.2.1](https://lanselin.github.io/introbook_vol1/spatial-correlogram.html#correlogramoptions1) | [book23](results/book23/book23.json) · [book76](results/book76/book76.json) |
| [15.3.2.2](https://lanselin.github.io/introbook_vol1/spatial-correlogram.html#correlogramoptions2) | [book23](results/book23/book23.json) · [book80](results/book80/book80.json) |
| [15.4](https://lanselin.github.io/introbook_vol1/smoothed-distance-scatter-plot.html) | [book76](results/book76/book76.json) |
| [15.4.1](https://lanselin.github.io/introbook_vol1/smoothed-distance-scatter-plot.html#scatplotmultivariate) | [book23](results/book23/book23.json) · [book80](results/book80/book80.json) |
| [15.4.2](https://lanselin.github.io/introbook_vol1/smoothed-distance-scatter-plot.html#creating-a-smoothed-distance-scatter-plot) | [book23](results/book23/book23.json) · [book76](results/book76/book76.json) · [book80](results/book80/book80.json) |
| [15.4.3](https://lanselin.github.io/introbook_vol1/smoothed-distance-scatter-plot.html#smoothdistscatoptions) | [book23](results/book23/book23.json) · [book76](results/book76/book76.json) · [book80](results/book80/book80.json) |
| [15.4.3.1](https://lanselin.github.io/introbook_vol1/smoothed-distance-scatter-plot.html#loesssetup) | [book23](results/book23/book23.json) · [book76](results/book76/book76.json) · [book80](results/book80/book80.json) |

<a id="v1-c16"></a>

## 1/16　从散点象限到局部显著性

**Oaxaca Development　·　Space → Univariate Local Moran’s I…**

选 p_PHA10 和 Queen，以 123456789 为种子，6 段随机数流，先做 999 次置换。点击 High–High，再将阈值改为 0.01。

第一象限共 233 行，其中 40 行显著。0.01 水平下四种显著类别合计 44 行。换成 99,999 次，FDR 保留 17 个核心。

[§16.3.1](https://lanselin.github.io/introbook_vol1/local-moran.html#formulation) · [§16.3.2](https://lanselin.github.io/introbook_vol1/local-moran.html#implementation-10) · [§16.3.2.1](https://lanselin.github.io/introbook_vol1/local-moran.html#significance-map-and-cluster-map) · [§16.3.2.2](https://lanselin.github.io/introbook_vol1/local-moran.html#randomization-options) · [§16.3.2.3](https://lanselin.github.io/introbook_vol1/local-moran.html#saving-the-local-moran-statistic) · [§16.3.2.4](https://lanselin.github.io/introbook_vol1/local-moran.html#other-options) · [§16.4.1](https://lanselin.github.io/introbook_vol1/clustersandoutliers.html#clusters) · [§16.4.2](https://lanselin.github.io/introbook_vol1/clustersandoutliers.html#spatial-outliers) · [§16.5.1.1](https://lanselin.github.io/introbook_vol1/sigandinterpretation.html#adjusting-p-values) · [§16.5.1.2](https://lanselin.github.io/introbook_vol1/sigandinterpretation.html#bonferroni-bound) · [§16.5.1.3](https://lanselin.github.io/introbook_vol1/sigandinterpretation.html#false-discovery-rate-fdr) · [§16.6](https://lanselin.github.io/introbook_vol1/condclustermap.html)　[book24](results/book24/book24.json)

**Oaxaca Development　·　Space → Univariate Local Moran’s I → Custom Inference → Ranked Tests**

选 p_PHA10、一阶 Queen 和 99,999 次置换。按 FDR，再点第 17 名的 ID，在地图和表格查看该市镇。可将排名、临界值和伪 p 值保存到表格。

未经调整有 117 个显著市镇，Bonferroni 保留 2 个，GeoDa 的 FDR 保留 17 个。第 17 名为 20050，伪 p 值为 0.00139。

[§16.5.1](https://lanselin.github.io/introbook_vol1/sigandinterpretation.html#multiple-comparisons) · [§16.5.1.1](https://lanselin.github.io/introbook_vol1/sigandinterpretation.html#adjusting-p-values) · [§16.5.1.2](https://lanselin.github.io/introbook_vol1/sigandinterpretation.html#bonferroni-bound) · [§16.5.1.3](https://lanselin.github.io/introbook_vol1/sigandinterpretation.html#false-discovery-rate-fdr)　[book46](results/book46/book46.json)

> 使用种子 123456789 和 6 个置换分段。GeoDa 在首次未通过时停止。

**Oaxaca Development　·　Space → Univariate Local Moran’s I → Sensitivity**

选 p_PHA10 和一阶 Queen，先运行 999 次置换，再改为 99,999 次。比较 Bonferroni 和 FDR。依次选择 FDR 的核心、邻居以及两者并集。

999 次时最小伪 p 值为 0.001，无法通过 0.05 / 570 的 Bonferroni 阈值。99,999 次时 FDR 保留 17 个核心，另有 84 个邻居，合计 101 个。

[§16.2](https://lanselin.github.io/introbook_vol1/LISAprinciple.html) · [§16.3](https://lanselin.github.io/introbook_vol1/local-moran.html) · [§16.4](https://lanselin.github.io/introbook_vol1/clustersandoutliers.html) · [§16.5](https://lanselin.github.io/introbook_vol1/sigandinterpretation.html) · [§16.5.2](https://lanselin.github.io/introbook_vol1/sigandinterpretation.html#interpretation-of-significance) · [§16.5.3](https://lanselin.github.io/introbook_vol1/sigandinterpretation.html#clusterinterpretation)　[book58](results/book58/book58.json)

**Oaxaca Development　·　Space → Univariate Local Moran’s I → Compare with Box Map**

用 p_PHA10 和 Queen，置换 99,999 次，p ≤ 0.05。在 High–Low 中勾选均值和中位数两侧的记录，点 20260，再点该行的邻居数。

均值约 53.4，中位数约 56.9。20260 的 6 个邻居里，5 个在第一四分位组，1 个在最高组。

[§16.4](https://lanselin.github.io/introbook_vol1/clustersandoutliers.html) · [§16.4.1](https://lanselin.github.io/introbook_vol1/clustersandoutliers.html#clusters) · [§16.4.2](https://lanselin.github.io/introbook_vol1/clustersandoutliers.html#spatial-outliers)　[book86](results/book86/book86.json)

> 显著 High–Low 为 15，符合图 16.7。按样例与当前原版计算，高–低象限有 108 个，正文写作 106 个。

| 教材原文 | 有案例的报告 |
|---|---|
| [16](https://lanselin.github.io/introbook_vol1/CHLISA.html) | — |
| [16.1](https://lanselin.github.io/introbook_vol1/topics-covered-14.html) | — |
| [16.2](https://lanselin.github.io/introbook_vol1/LISAprinciple.html) | [book58](results/book58/book58.json) |
| [16.3](https://lanselin.github.io/introbook_vol1/local-moran.html) | [book58](results/book58/book58.json) |
| [16.3.1](https://lanselin.github.io/introbook_vol1/local-moran.html#formulation) | [book24](results/book24/book24.json) |
| [16.3.2](https://lanselin.github.io/introbook_vol1/local-moran.html#implementation-10) | [book24](results/book24/book24.json) |
| [16.3.2.1](https://lanselin.github.io/introbook_vol1/local-moran.html#significance-map-and-cluster-map) | [book24](results/book24/book24.json) · [book136](results/book136/book136.json) |
| [16.3.2.2](https://lanselin.github.io/introbook_vol1/local-moran.html#randomization-options) | [book24](results/book24/book24.json) |
| [16.3.2.3](https://lanselin.github.io/introbook_vol1/local-moran.html#saving-the-local-moran-statistic) | [book24](results/book24/book24.json) |
| [16.3.2.4](https://lanselin.github.io/introbook_vol1/local-moran.html#other-options) | [book24](results/book24/book24.json) · [book136](results/book136/book136.json) |
| [16.4](https://lanselin.github.io/introbook_vol1/clustersandoutliers.html) | [book58](results/book58/book58.json) · [book86](results/book86/book86.json) |
| [16.4.1](https://lanselin.github.io/introbook_vol1/clustersandoutliers.html#clusters) | [book24](results/book24/book24.json) · [book86](results/book86/book86.json) |
| [16.4.2](https://lanselin.github.io/introbook_vol1/clustersandoutliers.html#spatial-outliers) | [book24](results/book24/book24.json) · [book86](results/book86/book86.json) |
| [16.5](https://lanselin.github.io/introbook_vol1/sigandinterpretation.html) | [book58](results/book58/book58.json) |
| [16.5.1](https://lanselin.github.io/introbook_vol1/sigandinterpretation.html#multiple-comparisons) | [book46](results/book46/book46.json) |
| [16.5.1.1](https://lanselin.github.io/introbook_vol1/sigandinterpretation.html#adjusting-p-values) | [book24](results/book24/book24.json) · [book46](results/book46/book46.json) |
| [16.5.1.2](https://lanselin.github.io/introbook_vol1/sigandinterpretation.html#bonferroni-bound) | [book24](results/book24/book24.json) · [book46](results/book46/book46.json) |
| [16.5.1.3](https://lanselin.github.io/introbook_vol1/sigandinterpretation.html#false-discovery-rate-fdr) | [book24](results/book24/book24.json) · [book46](results/book46/book46.json) |
| [16.5.2](https://lanselin.github.io/introbook_vol1/sigandinterpretation.html#interpretation-of-significance) | [book58](results/book58/book58.json) |
| [16.5.3](https://lanselin.github.io/introbook_vol1/sigandinterpretation.html#clusterinterpretation) | [book58](results/book58/book58.json) |
| [16.6](https://lanselin.github.io/introbook_vol1/condclustermap.html) | [book24](results/book24/book24.json) |

<a id="v1-c17"></a>

## 1/17　比较统计量给出的热点

**Oaxaca Development　·　Space → Local G 与 Local G***

选 p_PHA10 和 Queen，以 123456789 为种子，6 段随机数流。分别运行 Local G 和 Local G*，比较热点的行键。

999 次置换时两者都选中 52 个热点。99,999 次时两者都得到 54 个热点和 63 个冷点。

[§17.2.1.1](https://lanselin.github.io/introbook_vol1/extensions-of-the-local-moran.html#implementation-11) · [§17.2.1.2](https://lanselin.github.io/introbook_vol1/extensions-of-the-local-moran.html#clusters-and-spatial-outliers) · [§17.2.1.3](https://lanselin.github.io/introbook_vol1/extensions-of-the-local-moran.html#median-moran-cluster-map) · [§17.2.2.1](https://lanselin.github.io/introbook_vol1/extensions-of-the-local-moran.html#implementation-12) · [§17.2.3.1](https://lanselin.github.io/introbook_vol1/extensions-of-the-local-moran.html#implementation-13) · [§17.3.1](https://lanselin.github.io/introbook_vol1/local-geary.html#implementation-14) · [§17.3.2](https://lanselin.github.io/introbook_vol1/local-geary.html#LGearyclusters) · [§17.4.1](https://lanselin.github.io/introbook_vol1/getis-ord-statistics.html#implementation-15) · [§17.4.2](https://lanselin.github.io/introbook_vol1/getis-ord-statistics.html#clusters-and-outliers) · [§17.4.3](https://lanselin.github.io/introbook_vol1/getis-ord-statistics.html#comparing-g-statistics-and-local-moran)　[book24](results/book24/book24.json)

> Median Local Moran 的原版分类在两轴使用同一中位数，按教材绘制时两轴的中位数分别约为 0.1613 和 0.1786。

**Oaxaca Development　·　Space → Univariate Local Moran’s I → Compare Cluster Maps → Cross Table**

用 p_PHA10、一阶 Queen、99,999 次置换，阈值 0.05。依次与 Median Local Moran、Local Geary 和 Getis-Ord G 比较。点交叉表的单元格和列合计，观察两张地图的同一组选区。

中位数法显著 99 个。两种统计量共同的高高聚类为 16 个。Geary 的 16 个负关联中有 15 个属于 Moran 的空间异常值。G 的 54 个热点中，42 个高高、12 个低高。

[§17.2.1](https://lanselin.github.io/introbook_vol1/extensions-of-the-local-moran.html#median-local-moran) · [§17.3.3](https://lanselin.github.io/introbook_vol1/local-geary.html#GearyandLocalMoran) · [§17.3.3.1](https://lanselin.github.io/introbook_vol1/local-geary.html#clusters-1) · [§17.3.3.2](https://lanselin.github.io/introbook_vol1/local-geary.html#spatial-outliers-1) · [§17.4.3.1](https://lanselin.github.io/introbook_vol1/getis-ord-statistics.html#clusters-2) · [§17.4.3.2](https://lanselin.github.io/introbook_vol1/getis-ord-statistics.html#spatial-outliers-2)　[book46](results/book46/book46.json)

**Oaxaca Development　·　Space → Differential Local Moran’s I → Compare Cluster Maps**

在 Time Editor 中将 p_PHA 按 2000、2010、2020 年分组。选择 2020 减 2010，Queen、99,999 次置换、0.05。与 p_PHA10、p_PHA20 逐一比较，再用 Save Results 保存 DIFF_VAL2。

变化的高高聚类有 57 个市镇，其中 36 个在 2010 年属于低低聚类，9 个在 2020 年属于高高聚类。DIFF_VAL2 保存原始变化量。

[§17.2.2](https://lanselin.github.io/introbook_vol1/extensions-of-the-local-moran.html#differential-local-moran) · [§17.2.2.2](https://lanselin.github.io/introbook_vol1/extensions-of-the-local-moran.html#interpretation-1)　[book50](results/book50/book50.json)

> 高低相对于平均变化。图中重合只表示部分市镇重合。

**Oaxaca Development　·　Space → Local Moran’s I with EB Rate → Save Results**

用 DIS20 和 PTOT20、Queen、99,999 次置换。比较 p_DIS20 后保存 EB Rates。在 p_PHA10 上分别保存 Local Geary、G 与 G* 的结果。

EB 的高高聚类有 50 个，原始率有 47 个，交集 46 个。Geary 的负关联代码是 4。G 和 G* 各有 54 个热点和 63 个冷点。

[§17.2.3](https://lanselin.github.io/introbook_vol1/extensions-of-the-local-moran.html#local-moran-with-eb-rate) · [§17.2.3.2](https://lanselin.github.io/introbook_vol1/extensions-of-the-local-moran.html#saving-the-results)　[book50](results/book50/book50.json)

> 此设置下高高聚类净增 3 个，其中新增 4 个、减少 1 个。程序为已存在的字段自动建议新名称，避免覆盖。

**Oaxaca Development　·　Space → Univariate Local Moran’s I → Compare Cluster Maps → Sensitivity**

用 p_PHA10、Queen 和 99,999 次置换，与 Median Local Moran 比较。点 A only、Both 和 B only，在两个地图上查看对应市镇。

0.05 时两图共同显著 84 个，只有第一张图显著 33 个，只有第二张显著 15 个。两图分别使用 FDR 后共同显著 3 个。

[§17.2](https://lanselin.github.io/introbook_vol1/extensions-of-the-local-moran.html) · [§17.5](https://lanselin.github.io/introbook_vol1/which-local-statistic-to-use.html)　[book58](results/book58/book58.json)

> 本表只比较是否显著。要比较高高、低低等具体类型，使用 Cross Table。

| 教材原文 | 有案例的报告 |
|---|---|
| [17](https://lanselin.github.io/introbook_vol1/chotherlisa.html) | — |
| [17.1](https://lanselin.github.io/introbook_vol1/topics-covered-15.html) | — |
| [17.2](https://lanselin.github.io/introbook_vol1/extensions-of-the-local-moran.html) | [book58](results/book58/book58.json) |
| [17.2.1](https://lanselin.github.io/introbook_vol1/extensions-of-the-local-moran.html#median-local-moran) | [book46](results/book46/book46.json) |
| [17.2.1.1](https://lanselin.github.io/introbook_vol1/extensions-of-the-local-moran.html#implementation-11) | [book24](results/book24/book24.json) |
| [17.2.1.2](https://lanselin.github.io/introbook_vol1/extensions-of-the-local-moran.html#clusters-and-spatial-outliers) | [book24](results/book24/book24.json) |
| [17.2.1.3](https://lanselin.github.io/introbook_vol1/extensions-of-the-local-moran.html#median-moran-cluster-map) | [book24](results/book24/book24.json) |
| [17.2.2](https://lanselin.github.io/introbook_vol1/extensions-of-the-local-moran.html#differential-local-moran) | [book50](results/book50/book50.json) |
| [17.2.2.1](https://lanselin.github.io/introbook_vol1/extensions-of-the-local-moran.html#implementation-12) | [book24](results/book24/book24.json) |
| [17.2.2.2](https://lanselin.github.io/introbook_vol1/extensions-of-the-local-moran.html#interpretation-1) | [book50](results/book50/book50.json) |
| [17.2.3](https://lanselin.github.io/introbook_vol1/extensions-of-the-local-moran.html#local-moran-with-eb-rate) | [book50](results/book50/book50.json) |
| [17.2.3.1](https://lanselin.github.io/introbook_vol1/extensions-of-the-local-moran.html#implementation-13) | [book24](results/book24/book24.json) |
| [17.2.3.2](https://lanselin.github.io/introbook_vol1/extensions-of-the-local-moran.html#saving-the-results) | [book50](results/book50/book50.json) |
| [17.3](https://lanselin.github.io/introbook_vol1/local-geary.html) | — |
| [17.3.1](https://lanselin.github.io/introbook_vol1/local-geary.html#implementation-14) | [book24](results/book24/book24.json) |
| [17.3.1.1](https://lanselin.github.io/introbook_vol1/local-geary.html#localGsave) | [book50](results/book50/book50.json) |
| [17.3.2](https://lanselin.github.io/introbook_vol1/local-geary.html#LGearyclusters) | [book24](results/book24/book24.json) |
| [17.3.3](https://lanselin.github.io/introbook_vol1/local-geary.html#GearyandLocalMoran) | [book46](results/book46/book46.json) |
| [17.3.3.1](https://lanselin.github.io/introbook_vol1/local-geary.html#clusters-1) | [book46](results/book46/book46.json) |
| [17.3.3.2](https://lanselin.github.io/introbook_vol1/local-geary.html#spatial-outliers-1) | [book46](results/book46/book46.json) |
| [17.4](https://lanselin.github.io/introbook_vol1/getis-ord-statistics.html) | — |
| [17.4.1](https://lanselin.github.io/introbook_vol1/getis-ord-statistics.html#implementation-15) | [book24](results/book24/book24.json) |
| [17.4.1.1](https://lanselin.github.io/introbook_vol1/getis-ord-statistics.html#saving-the-results-1) | [book50](results/book50/book50.json) |
| [17.4.2](https://lanselin.github.io/introbook_vol1/getis-ord-statistics.html#clusters-and-outliers) | [book24](results/book24/book24.json) |
| [17.4.3](https://lanselin.github.io/introbook_vol1/getis-ord-statistics.html#comparing-g-statistics-and-local-moran) | [book24](results/book24/book24.json) |
| [17.4.3.1](https://lanselin.github.io/introbook_vol1/getis-ord-statistics.html#clusters-2) | [book46](results/book46/book46.json) |
| [17.4.3.2](https://lanselin.github.io/introbook_vol1/getis-ord-statistics.html#spatial-outliers-2) | [book46](results/book46/book46.json) |
| [17.5](https://lanselin.github.io/introbook_vol1/which-local-statistic-to-use.html) | [book58](results/book58/book58.json) |

<a id="v1-c18"></a>

## 1/18　交换变量，检查局部关联方向

**Chicago SDOH (2014)　·　Space → Bivariate Local Moran’s I**

使用 ChldPvt14 与 EP_CROWD，Illinois East（EPSG 3435）和 6 个最近邻。设种子 123456789、6 个分段、99,999 次置换、显著性水平 0.01，再交换变量。

低–高核心从 15 个变为 38 个。把 EP_UNINSUR 作为第三个变量加入 Local Neighbor Match Test，有 10 个地区的两套近邻恰好重叠 2 个。

[§18.3.1](https://lanselin.github.io/introbook_vol1/bivlocalmoran.html#implementation-16) · [§18.3.1.1](https://lanselin.github.io/introbook_vol1/bivlocalmoran.html#univariate-description-of-two-variables) · [§18.3.1.2](https://lanselin.github.io/introbook_vol1/bivlocalmoran.html#univariate-local-moran-for-each-variable) · [§18.3.1.3](https://lanselin.github.io/introbook_vol1/bivlocalmoran.html#bivariate-analysis) · [§18.3.1.4](https://lanselin.github.io/introbook_vol1/bivlocalmoran.html#options) · [§18.4.1](https://lanselin.github.io/introbook_vol1/multivariate-local-geary.html#multilocalGearyimpl) · [§18.4.1.1](https://lanselin.github.io/introbook_vol1/multivariate-local-geary.html#univariate-analysis-of-multiple-variables) · [§18.4.1.2](https://lanselin.github.io/introbook_vol1/multivariate-local-geary.html#multivariate-local-geary-analysis) · [§18.4.1.3](https://lanselin.github.io/introbook_vol1/multivariate-local-geary.html#options-1) · [§18.5.1](https://lanselin.github.io/introbook_vol1/localneighbormatch.html#implementation-17) · [§18.5.1.1](https://lanselin.github.io/introbook_vol1/localneighbormatch.html#intersection-between-connectivity-graphs) · [§18.5.1.2](https://lanselin.github.io/introbook_vol1/localneighbormatch.html#testing-the-local-neighbor-match) · [§18.5.2](https://lanselin.github.io/introbook_vol1/localneighbormatch.html#local-neighbor-match-and-multivariate-local-geary)　[book25](results/book25/book25.json)

> 双变量局部 Moran 有方向性。空间邻居使用投影坐标，直接使用经纬度会改变结果。

**Chicago SDOH (2014)　·　Space → Bivariate Local Moran’s I → Compare Cluster Maps**

选择 ChldPvt14 和 EP_CROWD，6 个近邻、EPSG:3435、99,999 次置换、显著性 0.01。选 Reverse X and Y，打开 Cross Table。

两个方向共同的高高聚类为 15 个，低低为 74 个。低高异常值从 15 个变为 38 个。

[§18.3](https://lanselin.github.io/introbook_vol1/bivlocalmoran.html) · [§18.3.2](https://lanselin.github.io/introbook_vol1/bivlocalmoran.html#interpretation-2)　[book54](results/book54/book54.json)

**Chicago SDOH (2014)　·　Space → Multivariate Local Geary → Select All → Connected Cores**

选 ChldPvt14、EP_CROWD、EP_UNINSUR。使用 EPSG:3435 的 6 近邻，99,999 次置换，在 0.01 下使用 Bonferroni。选 Mutual 的第 2 组，再试 Either direction。

校正后保留 23 个核心。互为邻居的第 2 组含三个区，其儿童贫困率标准分都约为 −1.3904。允许单向连接时该组有 4 个区。

[§18.4](https://lanselin.github.io/introbook_vol1/multivariate-local-geary.html) · [§18.4.2](https://lanselin.github.io/introbook_vol1/multivariate-local-geary.html#interpretation-3) · [§18.4.2.1](https://lanselin.github.io/introbook_vol1/multivariate-local-geary.html#multivariate-clusters-and-pcp)　[book54](results/book54/book54.json)

> 连接方式只影响已显著核心的分组，权重矩阵和显著性检验保持不变。

**Chicago SDOH (2014)　·　Space → Local Neighbor Match Test**

变量选 ChldPvt14、EP_CROWD、EP_UNINSUR，使用 EPSG 3435。查看双重匹配后与 Multivariate Local Geary 比较。设 99,999 次置换，启用 Bonferroni。依次选 Both 和 Match only。

10 个匹配地区中 6 个通过校正后的 Geary 检验，另外 4 个可以逐一查看各自的 10 条邻接记录。仅 Geary 显著的有 17 个。

[§18.2](https://lanselin.github.io/introbook_vol1/the-multivariate-spatial-autocorrelation-problem.html) · [§18.5](https://lanselin.github.io/introbook_vol1/localneighbormatch.html) · [§18.5.1](https://lanselin.github.io/introbook_vol1/localneighbormatch.html#implementation-17) · [§18.5.1.1](https://lanselin.github.io/introbook_vol1/localneighbormatch.html#intersection-between-connectivity-graphs) · [§18.5.1.2](https://lanselin.github.io/introbook_vol1/localneighbormatch.html#testing-the-local-neighbor-match) · [§18.5.2](https://lanselin.github.io/introbook_vol1/localneighbormatch.html#local-neighbor-match-and-multivariate-local-geary)　[book84](results/book84/book84.json)

| 教材原文 | 有案例的报告 |
|---|---|
| [18](https://lanselin.github.io/introbook_vol1/CHmultilisa.html) | — |
| [18.1](https://lanselin.github.io/introbook_vol1/topics-covered-16.html) | — |
| [18.2](https://lanselin.github.io/introbook_vol1/the-multivariate-spatial-autocorrelation-problem.html) | [book84](results/book84/book84.json) |
| [18.3](https://lanselin.github.io/introbook_vol1/bivlocalmoran.html) | [book54](results/book54/book54.json) |
| [18.3.1](https://lanselin.github.io/introbook_vol1/bivlocalmoran.html#implementation-16) | [book25](results/book25/book25.json) |
| [18.3.1.1](https://lanselin.github.io/introbook_vol1/bivlocalmoran.html#univariate-description-of-two-variables) | [book25](results/book25/book25.json) |
| [18.3.1.2](https://lanselin.github.io/introbook_vol1/bivlocalmoran.html#univariate-local-moran-for-each-variable) | [book25](results/book25/book25.json) |
| [18.3.1.3](https://lanselin.github.io/introbook_vol1/bivlocalmoran.html#bivariate-analysis) | [book25](results/book25/book25.json) |
| [18.3.1.4](https://lanselin.github.io/introbook_vol1/bivlocalmoran.html#options) | [book25](results/book25/book25.json) |
| [18.3.2](https://lanselin.github.io/introbook_vol1/bivlocalmoran.html#interpretation-2) | [book54](results/book54/book54.json) |
| [18.4](https://lanselin.github.io/introbook_vol1/multivariate-local-geary.html) | [book54](results/book54/book54.json) |
| [18.4.1](https://lanselin.github.io/introbook_vol1/multivariate-local-geary.html#multilocalGearyimpl) | [book25](results/book25/book25.json) |
| [18.4.1.1](https://lanselin.github.io/introbook_vol1/multivariate-local-geary.html#univariate-analysis-of-multiple-variables) | [book25](results/book25/book25.json) |
| [18.4.1.2](https://lanselin.github.io/introbook_vol1/multivariate-local-geary.html#multivariate-local-geary-analysis) | [book25](results/book25/book25.json) |
| [18.4.1.3](https://lanselin.github.io/introbook_vol1/multivariate-local-geary.html#options-1) | [book25](results/book25/book25.json) |
| [18.4.2](https://lanselin.github.io/introbook_vol1/multivariate-local-geary.html#interpretation-3) | [book54](results/book54/book54.json) |
| [18.4.2.1](https://lanselin.github.io/introbook_vol1/multivariate-local-geary.html#multivariate-clusters-and-pcp) | [book54](results/book54/book54.json) |
| [18.5](https://lanselin.github.io/introbook_vol1/localneighbormatch.html) | [book84](results/book84/book84.json) |
| [18.5.1](https://lanselin.github.io/introbook_vol1/localneighbormatch.html#implementation-17) | [book25](results/book25/book25.json) · [book84](results/book84/book84.json) |
| [18.5.1.1](https://lanselin.github.io/introbook_vol1/localneighbormatch.html#intersection-between-connectivity-graphs) | [book25](results/book25/book25.json) · [book84](results/book84/book84.json) |
| [18.5.1.2](https://lanselin.github.io/introbook_vol1/localneighbormatch.html#testing-the-local-neighbor-match) | [book25](results/book25/book25.json) · [book84](results/book84/book84.json) |
| [18.5.2](https://lanselin.github.io/introbook_vol1/localneighbormatch.html#local-neighbor-match-and-multivariate-local-geary) | [book25](results/book25/book25.json) · [book84](results/book84/book84.json) |

<a id="v1-c19"></a>

## 1/19　识别分位数内的局部相邻关系

**Chicago SDOH (2014)　·　Space → Univariate Quantile LISA**

选 ChldPvt14、5 分位中的第 5 组，用一阶 Queen、种子 123456789、6 个分段和 99,999 次置换。把显著性阈值设为 0.05，再与第 18 章高–高核心比较。

最高组有 158 个地区，78 个显著。在第 18 章的 101 个高–高核心里，有 69 个也在本次显著名单。

[§19.2.1](https://lanselin.github.io/introbook_vol1/univariate-local-join-count-statistic.html#implementation-18) · [§19.2.1.1](https://lanselin.github.io/introbook_vol1/univariate-local-join-count-statistic.html#local-significance-map) · [§19.2.1.2](https://lanselin.github.io/introbook_vol1/univariate-local-join-count-statistic.html#saving-the-results-2) · [§19.3.1](https://lanselin.github.io/introbook_vol1/bivariate-local-join-count-statistic.html#implementation-19) · [§19.4.1](https://lanselin.github.io/introbook_vol1/co-location-local-join-count-statistic.html#implementation-20) · [§19.5.1](https://lanselin.github.io/introbook_vol1/quantile-lisa.html#implementation-21) · [§19.5.2](https://lanselin.github.io/introbook_vol1/quantile-lisa.html#univariate-quantile-lisa) · [§19.5.3](https://lanselin.github.io/introbook_vol1/quantile-lisa.html#bivariate-and-multivariate-quantile-lisa) · [§19.5.3.1](https://lanselin.github.io/introbook_vol1/quantile-lisa.html#spatial-outliers-3) · [§19.5.3.2](https://lanselin.github.io/introbook_vol1/quantile-lisa.html#multivariate-co-location)　[book25](results/book25/book25.json)

> 图 19.6 的正文给出 61 个。这里的 69 个与原版源码计算一致，阈值改为 0.01 时为 62 个。

**Chicago SDOH (2014)　·　Space → Local Join Count → Indicator Map**

使用一阶 Queen 和 99,999 次置换，依次检查 Hisp、Blk 和两个方向的双变量连接。选最严格的 p 值，查看显著点及其邻居。保存 JC、NN 和 PP_VAL。

p ≤ 0.01 时 Hisp 和 Blk 分别有 103、188 个显著核心。双变量两个方向分别得到 12 和 7 个。17031843500 有 11 个邻居。

[§19.2](https://lanselin.github.io/introbook_vol1/univariate-local-join-count-statistic.html) · [§19.2.1](https://lanselin.github.io/introbook_vol1/univariate-local-join-count-statistic.html#implementation-18) · [§19.2.1.1](https://lanselin.github.io/introbook_vol1/univariate-local-join-count-statistic.html#local-significance-map) · [§19.2.1.2](https://lanselin.github.io/introbook_vol1/univariate-local-join-count-statistic.html#saving-the-results-2) · [§19.3](https://lanselin.github.io/introbook_vol1/bivariate-local-join-count-statistic.html) · [§19.3.1](https://lanselin.github.io/introbook_vol1/bivariate-local-join-count-statistic.html#implementation-19) · [§19.4](https://lanselin.github.io/introbook_vol1/co-location-local-join-count-statistic.html) · [§19.4.1](https://lanselin.github.io/introbook_vol1/co-location-local-join-count-statistic.html#implementation-20)　[book88](results/book88/book88.json)

> 勾选 Focal locations only 时仅为焦点记录写入 JC、NN，原版默认给全部有效记录写入这两列。

**Chicago SDOH (2014)　·　Space → Univariate Quantile LISA / Multivariate Quantile LISA**

一阶 Queen，置换 99,999 次。先看 ChldPvt14 的最高五分位，再加上 EP_CROWD 和 EP_UNINSUR 的最高五分位。选择与局部 Geary 重叠、独有的街区，再存入表格。

单变量在 0.01 下有 62 个显著核心。三变量时，分位数 LISA 与 Geary 各有 8 和 35 个，两者重叠 2 个。

[§19.5](https://lanselin.github.io/introbook_vol1/quantile-lisa.html) · [§19.5.1](https://lanselin.github.io/introbook_vol1/quantile-lisa.html#implementation-21) · [§19.5.2](https://lanselin.github.io/introbook_vol1/quantile-lisa.html#univariate-quantile-lisa) · [§19.5.3](https://lanselin.github.io/introbook_vol1/quantile-lisa.html#bivariate-and-multivariate-quantile-lisa) · [§19.5.3.1](https://lanselin.github.io/introbook_vol1/quantile-lisa.html#spatial-outliers-3) · [§19.5.3.2](https://lanselin.github.io/introbook_vol1/quantile-lisa.html#multivariate-co-location)　[book92](results/book92/book92.json)

> 图 19.6 正文给出 61 个。当前样本和原版固定置换下，0.05 水平得到 69 个。

| 教材原文 | 有案例的报告 |
|---|---|
| [19](https://lanselin.github.io/introbook_vol1/CHdiscretelisa.html) | — |
| [19.1](https://lanselin.github.io/introbook_vol1/topics-covered-17.html) | — |
| [19.2](https://lanselin.github.io/introbook_vol1/univariate-local-join-count-statistic.html) | [book88](results/book88/book88.json) |
| [19.2.1](https://lanselin.github.io/introbook_vol1/univariate-local-join-count-statistic.html#implementation-18) | [book25](results/book25/book25.json) · [book88](results/book88/book88.json) |
| [19.2.1.1](https://lanselin.github.io/introbook_vol1/univariate-local-join-count-statistic.html#local-significance-map) | [book25](results/book25/book25.json) · [book88](results/book88/book88.json) |
| [19.2.1.2](https://lanselin.github.io/introbook_vol1/univariate-local-join-count-statistic.html#saving-the-results-2) | [book25](results/book25/book25.json) · [book88](results/book88/book88.json) |
| [19.3](https://lanselin.github.io/introbook_vol1/bivariate-local-join-count-statistic.html) | [book88](results/book88/book88.json) |
| [19.3.1](https://lanselin.github.io/introbook_vol1/bivariate-local-join-count-statistic.html#implementation-19) | [book25](results/book25/book25.json) · [book88](results/book88/book88.json) |
| [19.4](https://lanselin.github.io/introbook_vol1/co-location-local-join-count-statistic.html) | [book88](results/book88/book88.json) |
| [19.4.1](https://lanselin.github.io/introbook_vol1/co-location-local-join-count-statistic.html#implementation-20) | [book25](results/book25/book25.json) · [book88](results/book88/book88.json) |
| [19.5](https://lanselin.github.io/introbook_vol1/quantile-lisa.html) | [book92](results/book92/book92.json) |
| [19.5.1](https://lanselin.github.io/introbook_vol1/quantile-lisa.html#implementation-21) | [book25](results/book25/book25.json) · [book92](results/book92/book92.json) |
| [19.5.2](https://lanselin.github.io/introbook_vol1/quantile-lisa.html#univariate-quantile-lisa) | [book25](results/book25/book25.json) · [book92](results/book92/book92.json) |
| [19.5.3](https://lanselin.github.io/introbook_vol1/quantile-lisa.html#bivariate-and-multivariate-quantile-lisa) | [book25](results/book25/book25.json) · [book92](results/book92/book92.json) |
| [19.5.3.1](https://lanselin.github.io/introbook_vol1/quantile-lisa.html#spatial-outliers-3) | [book25](results/book25/book25.json) · [book92](results/book92/book92.json) |
| [19.5.3.2](https://lanselin.github.io/introbook_vol1/quantile-lisa.html#multivariate-co-location) | [book25](results/book25/book25.json) · [book92](results/book92/book92.json) |

<a id="v1-c20"></a>

## 1/20　调整密度阈值，辨认噪声点

**Italy Community Banks　·　Clusters → DBScan**

使用以公里为单位的 XKM 与 YKM，原始量纲，半径 50、最少点数 10。切换 DBSCAN*，再把树状图切割距离改成 73。

DBSCAN 有 7 个簇，70 个噪声点。用 DBSCAN* 时噪声增至 149 个，距离增至 73 后降为 53 个。此时最大簇含 151 家银行。

[§20.2.1](https://lanselin.github.io/introbook_vol1/heat-map.html#implementation-22) · [§20.2.1.1](https://lanselin.github.io/introbook_vol1/heat-map.html#options-2) · [§20.3.3](https://lanselin.github.io/introbook_vol1/dbscan.html#implementation-23) · [§20.3.3.1](https://lanselin.github.io/introbook_vol1/dbscan.html#cluster-map-and-summary) · [§20.3.3.2](https://lanselin.github.io/introbook_vol1/dbscan.html#sensitivity-analysis) · [§20.3.3.3](https://lanselin.github.io/introbook_vol1/dbscan.html#border-points-and-minimum-points) · [§20.4.2](https://lanselin.github.io/introbook_vol1/dbscanstar.html#implementation-24) · [§20.4.2.1](https://lanselin.github.io/introbook_vol1/dbscanstar.html#dbscandendrogram) · [§20.5.3](https://lanselin.github.io/introbook_vol1/HDBSCAN.html#cluster-membership) · [§20.5.4](https://lanselin.github.io/introbook_vol1/HDBSCAN.html#outliers) · [§20.5.5](https://lanselin.github.io/introbook_vol1/HDBSCAN.html#implementation-25) · [§20.5.5.1](https://lanselin.github.io/introbook_vol1/HDBSCAN.html#exploring-the-condensed-tree) · [§20.5.5.2](https://lanselin.github.io/introbook_vol1/HDBSCAN.html#cluster-membership-1)　[book26](results/book26/book26.json)

> HDBSCAN 两个最小值均为 10 时，默认得到 6 个簇、78 个噪声点。选择 Fig. 20.18 · Classic GeoDa 可按旧版等长边顺序得到 7 个簇、69 个噪声点。

**Prim’s algorithm · 9 illustrative points　·　Clusters → DBSCAN**

用九点示例，邻域半径 20，MinPts 为 4。检查第一个点被暂列为噪声，再按步推进到第 2 点的邻域。

核心点为 2、4、5，边界点为 1、6、7，噪声点为 3、8、9。第一个点在扩展邻域后成为边界点。

[§20.3.1.1](https://lanselin.github.io/introbook_vol1/dbscan.html#core-border-and-noise-points) · [§20.3.1.2](https://lanselin.github.io/introbook_vol1/dbscan.html#reachability) · [§20.3.2.1](https://lanselin.github.io/introbook_vol1/dbscan.html#illustration)　[book51](results/book51/book51.json)

> 路径与逐步回放适用于 100 个点以内的讲解示例。

**Italy Community Banks　·　Clusters → HDBSCAN → Save Results → Heat Map**

用 COORD_X 和 COORD_Y 的米制坐标，保存 CL 和 HDB_CORE。在热力图右键菜单中选 Specify Core Distance，使用保存列。

261 家银行的核心距离与原版逐行相同。图例与属性表能互相定位。

[§20.5.5.3](https://lanselin.github.io/introbook_vol1/HDBSCAN.html#coredistmap)　[book51](results/book51/book51.json)

> 默认得到 6 簇、78 个噪声点。选择 Options → Classic GeoDa tie order 可得到图 20.18 的 7 簇、69 个噪声点。

**Prim’s algorithm · 9 illustrative points　·　Clusters → HDBSCAN**

用九点示例，分别选最少点数 2 和 4。按步剪去互达距离最长的边。点击分支，检查各个点对稳定性的贡献，再改变显示精度。

课堂舍入下 C2 为 0.041400，C3 为 0.022408。使用完整坐标计算分别约为 0.041365 和 0.022393。

[§20.4.1](https://lanselin.github.io/introbook_vol1/dbscanstar.html#mutual-reachability-distance) · [§20.5.1](https://lanselin.github.io/introbook_vol1/HDBSCAN.html#important-concepts-1) · [§20.5.1.1](https://lanselin.github.io/introbook_vol1/HDBSCAN.html#level-set) · [§20.5.1.2](https://lanselin.github.io/introbook_vol1/HDBSCAN.html#persistence-and-excess-of-mass) · [§20.5.1.3](https://lanselin.github.io/introbook_vol1/HDBSCAN.html#condensed-dendrogram) · [§20.5.2](https://lanselin.github.io/introbook_vol1/HDBSCAN.html#hdbscan-algorithm) · [§20.5.2.1](https://lanselin.github.io/introbook_vol1/HDBSCAN.html#minimum-spanning-tree) · [§20.5.2.2](https://lanselin.github.io/introbook_vol1/HDBSCAN.html#clusterstability)　[book56](results/book56/book56.json)

> 图 20.13 用作层级示意。图 20.14 的第 8 点标为 18.03，按原始坐标计算为 15，和后续图示一致。

**Italy Community Banks　·　Clusters → HDBSCAN → Display**

选择 XKM 与 YKM、Raw、Euclidean，最少点数和最小簇都取 10。切换 Membership probability 与 GLOSH，分别点最高一组。在 Condensed Tree 上滚动缩放，点选分支后重置。

按自然断点分六组，默认成员概率最高组有 71 家银行，离群得分最高组有 20 家。第二簇 41 家，缩放不改变联动。

[§20.5.5.1](https://lanselin.github.io/introbook_vol1/HDBSCAN.html#exploring-the-condensed-tree) · [§20.5.5.2](https://lanselin.github.io/introbook_vol1/HDBSCAN.html#cluster-membership-1)　[book78](results/book78/book78.json)

> 本例使用默认边顺序复算图 20.21 的分组方法。图 20.18 使用 Classic GeoDa tie order。GeoDa legacy scores 单独控制原版末枝评分。

**Italy Community Banks　·　Clusters → DBSCAN → Border points and search order**

使用 XKM、YKM，半径 50，Min Points 设为 8。检查 C10，点 Reached earlier 回选边界点。切换 Reverse order，选 Select changed 并点最近的核心点。

原始顺序下得到 10 个簇，拟合约 0.960。核心 431 的邻域有 8 个点，475 和 476 先被 C3 接收。反向遍历则这两个点归入 C10，其成员数增至 8。

[§20.3](https://lanselin.github.io/introbook_vol1/dbscan.html) · [§20.3.1](https://lanselin.github.io/introbook_vol1/dbscan.html#important-concepts) · [§20.3.2](https://lanselin.github.io/introbook_vol1/dbscan.html#dbscan-algorithm) · [§20.3.3.3](https://lanselin.github.io/introbook_vol1/dbscan.html#border-points-and-minimum-points)　[book94](results/book94/book94.json)

> 预览按原始核心组编号，保留已拟合结果。顺序比较最多支持 1,000 条记录。

| 教材原文 | 有案例的报告 |
|---|---|
| [20](https://lanselin.github.io/introbook_vol1/CHdensityclustering.html) | — |
| [20.1](https://lanselin.github.io/introbook_vol1/topics-covered-18.html) | — |
| [20.2](https://lanselin.github.io/introbook_vol1/heat-map.html) | — |
| [20.2.1](https://lanselin.github.io/introbook_vol1/heat-map.html#implementation-22) | [book26](results/book26/book26.json) |
| [20.2.1.1](https://lanselin.github.io/introbook_vol1/heat-map.html#options-2) | [book26](results/book26/book26.json) |
| [20.3](https://lanselin.github.io/introbook_vol1/dbscan.html) | [book94](results/book94/book94.json) |
| [20.3.1](https://lanselin.github.io/introbook_vol1/dbscan.html#important-concepts) | [book94](results/book94/book94.json) |
| [20.3.1.1](https://lanselin.github.io/introbook_vol1/dbscan.html#core-border-and-noise-points) | [book51](results/book51/book51.json) |
| [20.3.1.2](https://lanselin.github.io/introbook_vol1/dbscan.html#reachability) | [book51](results/book51/book51.json) |
| [20.3.2](https://lanselin.github.io/introbook_vol1/dbscan.html#dbscan-algorithm) | [book94](results/book94/book94.json) |
| [20.3.2.1](https://lanselin.github.io/introbook_vol1/dbscan.html#illustration) | [book51](results/book51/book51.json) |
| [20.3.3](https://lanselin.github.io/introbook_vol1/dbscan.html#implementation-23) | [book26](results/book26/book26.json) |
| [20.3.3.1](https://lanselin.github.io/introbook_vol1/dbscan.html#cluster-map-and-summary) | [book26](results/book26/book26.json) |
| [20.3.3.2](https://lanselin.github.io/introbook_vol1/dbscan.html#sensitivity-analysis) | [book26](results/book26/book26.json) |
| [20.3.3.3](https://lanselin.github.io/introbook_vol1/dbscan.html#border-points-and-minimum-points) | [book26](results/book26/book26.json) · [book94](results/book94/book94.json) |
| [20.4](https://lanselin.github.io/introbook_vol1/dbscanstar.html) | — |
| [20.4.1](https://lanselin.github.io/introbook_vol1/dbscanstar.html#mutual-reachability-distance) | [book51](results/book51/book51.json) · [book56](results/book56/book56.json) |
| [20.4.2](https://lanselin.github.io/introbook_vol1/dbscanstar.html#implementation-24) | [book26](results/book26/book26.json) |
| [20.4.2.1](https://lanselin.github.io/introbook_vol1/dbscanstar.html#dbscandendrogram) | [book26](results/book26/book26.json) |
| [20.5](https://lanselin.github.io/introbook_vol1/HDBSCAN.html) | — |
| [20.5.1](https://lanselin.github.io/introbook_vol1/HDBSCAN.html#important-concepts-1) | [book56](results/book56/book56.json) |
| [20.5.1.1](https://lanselin.github.io/introbook_vol1/HDBSCAN.html#level-set) | [book56](results/book56/book56.json) |
| [20.5.1.2](https://lanselin.github.io/introbook_vol1/HDBSCAN.html#persistence-and-excess-of-mass) | [book56](results/book56/book56.json) |
| [20.5.1.3](https://lanselin.github.io/introbook_vol1/HDBSCAN.html#condensed-dendrogram) | [book56](results/book56/book56.json) |
| [20.5.2](https://lanselin.github.io/introbook_vol1/HDBSCAN.html#hdbscan-algorithm) | [book56](results/book56/book56.json) |
| [20.5.2.1](https://lanselin.github.io/introbook_vol1/HDBSCAN.html#minimum-spanning-tree) | [book56](results/book56/book56.json) |
| [20.5.2.2](https://lanselin.github.io/introbook_vol1/HDBSCAN.html#clusterstability) | [book56](results/book56/book56.json) |
| [20.5.3](https://lanselin.github.io/introbook_vol1/HDBSCAN.html#cluster-membership) | [book26](results/book26/book26.json) |
| [20.5.4](https://lanselin.github.io/introbook_vol1/HDBSCAN.html#outliers) | [book26](results/book26/book26.json) |
| [20.5.5](https://lanselin.github.io/introbook_vol1/HDBSCAN.html#implementation-25) | [book26](results/book26/book26.json) |
| [20.5.5.1](https://lanselin.github.io/introbook_vol1/HDBSCAN.html#exploring-the-condensed-tree) | [book26](results/book26/book26.json) · [book78](results/book78/book78.json) |
| [20.5.5.2](https://lanselin.github.io/introbook_vol1/HDBSCAN.html#cluster-membership-1) | [book26](results/book26/book26.json) · [book78](results/book78/book78.json) |
| [20.5.5.3](https://lanselin.github.io/introbook_vol1/HDBSCAN.html#coredistmap) | [book51](results/book51/book51.json) |

<a id="v1-c21"></a>

## 1/21　检验空间聚合对回归的影响

**Chicago CCA Profiles (2020)　·　Explore → Scatter Plot · Tools → Dissolve**

用 2000_POP 作为横轴，TOT_POP 作为纵轴。按 districtno 融合，取两列的和，点击 Add Layer 后用 sum_2000_POP 和 sum_TOT_POP 再画散点图。

77 个社区的斜率约 0.896678、R² 约 0.900961。合为 9 个区后，斜率约 0.810316、R² 约 0.947429。聚合后关联增强，不能据此推断个人层面的关系。

[§21](https://lanselin.github.io/introbook_vol1/CHlimits.html)　[book26](results/book26/book26.json)

> 本章讨论可变空间单元问题。这里借用第 3 章数据设计尺度敏感性练习，数字由原始数据独立推导。

| 教材原文 | 有案例的报告 |
|---|---|
| [21](https://lanselin.github.io/introbook_vol1/CHlimits.html) | [book26](results/book26/book26.json) |

<a id="v2-c1"></a>

## 2/1　多变量样本

**Italy Community Banks　·　Sample Data**

选 Italy Community Banks，找到 idd 和 2013 年的金融指标。先检查记录键，再比较金额、比率等不同量纲。

261 家银行。聚类或降维前先确认所选标准化方法。

[§1.2](https://lanselin.github.io/introbook_vol2/sample-data-sets.html)　[book17](results/book17/book17.json)

**Italy Community Banks　·　Open → Textbook → Vol. 2 · Chapter 3**

输入 TE_OUT_13，查看本例的菜单路径与数据来源。点击 Open Italy Community Banks，选中第一行，到 Clusters 菜单定位 Multidimensional Scaling。

数据集有 261 家银行，首条记录的键为 1。完成案例后可在课程目录展开 Check your result，对照教材与实际参数。

[§1](https://lanselin.github.io/introbook_vol2/introduction.html) · [§1.1](https://lanselin.github.io/introbook_vol2/overview-of-volume-2.html)　[book74](results/book74/book74.json)

| 教材原文 | 有案例的报告 |
|---|---|
| [1](https://lanselin.github.io/introbook_vol2/introduction.html) | [book74](results/book74/book74.json) |
| [1.1](https://lanselin.github.io/introbook_vol2/overview-of-volume-2.html) | [book74](results/book74/book74.json) |
| [1.2](https://lanselin.github.io/introbook_vol2/sample-data-sets.html) | [book17](results/book17/book17.json) |

<a id="v2-c2"></a>

## 2/2　多少主成分足够

**Italy Community Banks　·　Clusters → PCA**

使用 2013 年十个属性并标准化。先看累计比例，再从贡献图回到地图，保存前两个得分。

累计解释比例到第 7 个主成分约 91.63%，到第 8 个约 95.87%。主成分符号可整体翻转。

[§2.3.1](https://lanselin.github.io/introbook_vol2/principal-components.html#implementation) · [§2.3.1.1](https://lanselin.github.io/introbook_vol2/principal-components.html#saving-the-principal-components) · [§2.3.2.1](https://lanselin.github.io/introbook_vol2/principal-components.html#pcaexplainedvar) · [§2.4.1](https://lanselin.github.io/introbook_vol2/vizpca.html#scatter-plot) · [§2.4.2](https://lanselin.github.io/introbook_vol2/vizpca.html#multivariate-decomposition) · [§2.5.1](https://lanselin.github.io/introbook_vol2/spatializing-principal-components.html#principal-component-map)　[book17](results/book17/book17.json)

**Italy Community Banks　·　Clusters → PCA · Tools → Weights Manager · Space → Univariate Local Geary**

保存前两个得分并用 PC2 创建 1.5 倍四分位距的 Box Map。用 COORD_X 和 COORD_Y 创建 Thiessen Queen。对 PC1 执行 99,999 次置换，6 个分段、种子 123456789、阈值 0.01。

反转 PC2 符号后，224 和 385 仍是异常值，颜色所在的尾部交换。PC1 有 39 个显著地点，其中 19 个低–低。

[§2.5](https://lanselin.github.io/introbook_vol2/spatializing-principal-components.html) · [§2.5.1](https://lanselin.github.io/introbook_vol2/spatializing-principal-components.html#principal-component-map) · [§2.5.2](https://lanselin.github.io/introbook_vol2/spatializing-principal-components.html#univariate-cluster-map) · [§2.5.3](https://lanselin.github.io/introbook_vol2/spatializing-principal-components.html#principal-components-as-multivariate-cluster-maps)　[book27](results/book27/book27.json)

> CAPRAT13、EQLN_13、INTR_13 的多元局部 Geary 有 42 个显著地点，图 2.14 为 43 个。ID 91 的模拟 p 值为 0.01005。

**Italy Community Banks　·　Clusters → PCA → Results**

选择 2013 年的十个变量，按标准分计算。右键查看摘要，在得分面板选第 2 行。切换 PC2 并反转符号。

前两行 PC1 为 2.2624、1.1769。PC2 的前三个相关系数平方为 NPL 52.6%、LLP 36.1% 和 Z 31.1%。反号后这些比例不变。

[§2.3.1.2](https://lanselin.github.io/introbook_vol2/principal-components.html#saving-the-result-summary) · [§2.3.2.2](https://lanselin.github.io/introbook_vol2/principal-components.html#variable-loadings) · [§2.3.2.3](https://lanselin.github.io/introbook_vol2/principal-components.html#loadingsandpca) · [§2.3.2.4](https://lanselin.github.io/introbook_vol2/principal-components.html#substantive-interpretation---squared-correlation)　[book38](results/book38/book38.json)

> LLP 的名次由样本计算得出。摘要检查发生在系统文件保存前。

**Italy Community Banks　·　Clusters → PCA → Reconstruct values from principal components**

先展开 Textbook example，检查矩阵乘法和两个特征值。用十个标准化指标运行 SVD，选第 2 条记录的 INTR_13，比较保留 1、8、10 个主成分。

向量 (1, 2) 变换为 (7, 7)。前八个成分解释约 95.869% 的方差。全部还原后 ID 8 的原始值为 0.0154723，标准化值约 0.185052。

[§2.2](https://lanselin.github.io/introbook_vol2/matrix-algebra-review.html) · [§2.2.1](https://lanselin.github.io/introbook_vol2/matrix-algebra-review.html#eigenvalues-and-eigenvectors) · [§2.2.2](https://lanselin.github.io/introbook_vol2/matrix-algebra-review.html#matrix-decompositions) · [§2.2.2.1](https://lanselin.github.io/introbook_vol2/matrix-algebra-review.html#spectraldecomposition) · [§2.2.2.2](https://lanselin.github.io/introbook_vol2/matrix-algebra-review.html#svd) · [§2.3](https://lanselin.github.io/introbook_vol2/principal-components.html) · [§2.3.2](https://lanselin.github.io/introbook_vol2/principal-components.html#pcainterpretation) · [§2.4](https://lanselin.github.io/introbook_vol2/vizpca.html)　[book62](results/book62/book62.json)

| 教材原文 | 有案例的报告 |
|---|---|
| [2](https://lanselin.github.io/introbook_vol2/CHPCA.html) | — |
| [2.1](https://lanselin.github.io/introbook_vol2/topics-covered.html) | — |
| [2.2](https://lanselin.github.io/introbook_vol2/matrix-algebra-review.html) | [book62](results/book62/book62.json) |
| [2.2.1](https://lanselin.github.io/introbook_vol2/matrix-algebra-review.html#eigenvalues-and-eigenvectors) | [book62](results/book62/book62.json) |
| [2.2.2](https://lanselin.github.io/introbook_vol2/matrix-algebra-review.html#matrix-decompositions) | [book62](results/book62/book62.json) |
| [2.2.2.1](https://lanselin.github.io/introbook_vol2/matrix-algebra-review.html#spectraldecomposition) | [book62](results/book62/book62.json) |
| [2.2.2.2](https://lanselin.github.io/introbook_vol2/matrix-algebra-review.html#svd) | [book62](results/book62/book62.json) |
| [2.3](https://lanselin.github.io/introbook_vol2/principal-components.html) | [book62](results/book62/book62.json) |
| [2.3.1](https://lanselin.github.io/introbook_vol2/principal-components.html#implementation) | [book17](results/book17/book17.json) · [book140](results/book140/book140.json) |
| [2.3.1.1](https://lanselin.github.io/introbook_vol2/principal-components.html#saving-the-principal-components) | [book17](results/book17/book17.json) |
| [2.3.1.2](https://lanselin.github.io/introbook_vol2/principal-components.html#saving-the-result-summary) | [book38](results/book38/book38.json) |
| [2.3.2](https://lanselin.github.io/introbook_vol2/principal-components.html#pcainterpretation) | [book62](results/book62/book62.json) |
| [2.3.2.1](https://lanselin.github.io/introbook_vol2/principal-components.html#pcaexplainedvar) | [book17](results/book17/book17.json) |
| [2.3.2.2](https://lanselin.github.io/introbook_vol2/principal-components.html#variable-loadings) | [book38](results/book38/book38.json) |
| [2.3.2.3](https://lanselin.github.io/introbook_vol2/principal-components.html#loadingsandpca) | [book38](results/book38/book38.json) |
| [2.3.2.4](https://lanselin.github.io/introbook_vol2/principal-components.html#substantive-interpretation---squared-correlation) | [book38](results/book38/book38.json) |
| [2.4](https://lanselin.github.io/introbook_vol2/vizpca.html) | [book62](results/book62/book62.json) |
| [2.4.1](https://lanselin.github.io/introbook_vol2/vizpca.html#scatter-plot) | [book17](results/book17/book17.json) |
| [2.4.2](https://lanselin.github.io/introbook_vol2/vizpca.html#multivariate-decomposition) | [book17](results/book17/book17.json) |
| [2.5](https://lanselin.github.io/introbook_vol2/spatializing-principal-components.html) | [book27](results/book27/book27.json) |
| [2.5.1](https://lanselin.github.io/introbook_vol2/spatializing-principal-components.html#principal-component-map) | [book17](results/book17/book17.json) · [book27](results/book27/book27.json) |
| [2.5.2](https://lanselin.github.io/introbook_vol2/spatializing-principal-components.html#univariate-cluster-map) | [book27](results/book27/book27.json) |
| [2.5.3](https://lanselin.github.io/introbook_vol2/spatializing-principal-components.html#principal-components-as-multivariate-cluster-maps) | [book27](results/book27/book27.json) |

<a id="v2-c3"></a>

## 2/3　比较二维距离保真度

**Italy Community Banks　·　Clusters → Multidimensional Scaling**

使用与 PCA 相同的十列，分别运行经典 MDS 和欧氏距离 SMACOF。比较秩相关和应力。

经典 MDS 的秩相关约 0.804，应力约 0.394。比较点对距离，不用旋转后的坐标方向判定优劣。

[§3.2.2](https://lanselin.github.io/introbook_vol2/classic-metric-scaling.html#MDSimplementation) · [§3.2.2.1](https://lanselin.github.io/introbook_vol2/classic-metric-scaling.html#saving-the-mds-coordinates) · [§3.3.2](https://lanselin.github.io/introbook_vol2/smacof.html#implementation-1) · [§3.3.2.1](https://lanselin.github.io/introbook_vol2/smacof.html#manhattan-block-distance) · [§3.5.2.1](https://lanselin.github.io/introbook_vol2/spatializemds.html#attribute-and-geographical-neighbors) · [§3.5.2.2](https://lanselin.github.io/introbook_vol2/spatializemds.html#MDSneighborsimilarity) · [§3.5.3](https://lanselin.github.io/introbook_vol2/spatializemds.html#mdsneighbormatch)　[book17](results/book17/book17.json)

**Italy Community Banks　·　Clusters → Multidimensional Scaling · Tools → Weights Manager**

使用 SMACOF 两维，右键 Create Weights，创建 6 近邻及其与地理近邻的交集。到权重管理器查看两张连接直方图。

两张权重表分别含 1566 和 109 条有向边。交集图中 173 个孤立点，67 个只有一个邻居，另有 21 个有两个邻居。

[§3.5.2](https://lanselin.github.io/introbook_vol2/spatializemds.html#mds-spatial-weights) · [§3.5.2.1](https://lanselin.github.io/introbook_vol2/spatializemds.html#attribute-and-geographical-neighbors) · [§3.5.2.2](https://lanselin.github.io/introbook_vol2/spatializemds.html#MDSneighborsimilarity) · [§3.5.3](https://lanselin.github.io/introbook_vol2/spatializemds.html#mdsneighbormatch)　[book30](results/book30/book30.json)

**Italy Community Banks　·　Clusters → MDS → Nearest Neighbors**

选 2013 年十列，先在二维 SMACOF 中检查 250 和 268，再切换到 PCP。用三维经典 MDS 选择 41 的三个邻居并旋转 90°。

REGCODE 为 4 的有 63 家。三维 stress 0.295，秩相关 0.866。旋转前最大投影距离小于 0.314，旋转后大于 6.13。

[§3.4.1](https://lanselin.github.io/introbook_vol2/vizmds.html#mds-and-parallel-coordinate-plot) · [§3.4.2](https://lanselin.github.io/introbook_vol2/vizmds.html#MDScategories) · [§3.4.3](https://lanselin.github.io/introbook_vol2/vizmds.html#d-mds)　[book39](results/book39/book39.json)

> 教材未标注这些点的 ID。选定相同银行以便重复核对。

**Italy Community Banks　·　Clusters → PCA / MDS → Save Results → Explore → Scatter Plot**

用 2013 年十个变量，保存两列主成分、经典 MDS、幂迭代和 SMACOF 坐标。保存经典和幂迭代结果时反转第一轴符号，比较各组坐标。

第一轴镜像斜率为 −1，第二轴为 1。SMACOF 的两轴 R² 约为 0.894 和 0.831，刷选 50 家银行。

[§3.2.2.2](https://lanselin.github.io/introbook_vol2/classic-metric-scaling.html#mds-and-pca) · [§3.2.2.3](https://lanselin.github.io/introbook_vol2/classic-metric-scaling.html#power-approximation) · [§3.3.2.2](https://lanselin.github.io/introbook_vol2/smacof.html#smacofvsclassic)　[book41](results/book41/book41.json)

**Italy Community Banks　·　Clusters → Multidimensional Scaling → Inspect fit and iterations**

先用 Power Iteration，比较 V1、V2，选第 2 行和第 8 行。再用 SMACOF 的两种距离，点击 Use selection，查看第 25 步和最后一步。

ID 8 和 36 的内积与双中心化结果均为 −0.244227。两种距离分别迭代 421 和 713 次，最终报告的 stress 为 0.593 和 0.363。

[§3.2](https://lanselin.github.io/introbook_vol2/classic-metric-scaling.html) · [§3.2.1](https://lanselin.github.io/introbook_vol2/classic-metric-scaling.html#mathematical-details) · [§3.2.1.1](https://lanselin.github.io/introbook_vol2/classic-metric-scaling.html#classic-metric-mds-and-principal-components) · [§3.2.1.2](https://lanselin.github.io/introbook_vol2/classic-metric-scaling.html#poweriteration) · [§3.2.1.3](https://lanselin.github.io/introbook_vol2/classic-metric-scaling.html#Gramanddissimilarity) · [§3.3](https://lanselin.github.io/introbook_vol2/smacof.html) · [§3.3.1](https://lanselin.github.io/introbook_vol2/smacof.html#mathematical-details-1)　[book66](results/book66/book66.json)

> Raw stress 使用优化时的目标和坐标。GeoDa 的最终拟合指标另按标准化坐标计算。

**Italy Community Banks　·　Tools → Weights Manager → Clusters → Multidimensional Scaling → Compare with Map**

先用 idd 和 COORD_X、COORD_Y 建立 Thiessen Queen 权重。在 10 个标准化指标上运行 SMACOF 欧氏距离，选择 TE_OUT_13，先按六分位看地图，再选 Local Moran、99,999 次置换、p ≤ 0.01。点 High-High，并从 MDS 图反向刷选。

权重有 1,508 条有向连接。23 个高高、8 个低低、2 个低高、4 个高低。选择高高类，两侧和表格都应选中同样的 23 家银行。

[§3.4](https://lanselin.github.io/introbook_vol2/vizmds.html) · [§3.5](https://lanselin.github.io/introbook_vol2/spatializemds.html) · [§3.5.1](https://lanselin.github.io/introbook_vol2/spatializemds.html#mds-and-map)　[book70](results/book70/book70.json)

> 图 3.15 未给出随机种子。这里固定为 123456789 并使用六个分段，统计值和置换结果与原版 C++ 对照。

| 教材原文 | 有案例的报告 |
|---|---|
| [3](https://lanselin.github.io/introbook_vol2/CHMDS.html) | — |
| [3.1](https://lanselin.github.io/introbook_vol2/topics-covered-1.html) | — |
| [3.2](https://lanselin.github.io/introbook_vol2/classic-metric-scaling.html) | [book66](results/book66/book66.json) |
| [3.2.1](https://lanselin.github.io/introbook_vol2/classic-metric-scaling.html#mathematical-details) | [book66](results/book66/book66.json) |
| [3.2.1.1](https://lanselin.github.io/introbook_vol2/classic-metric-scaling.html#classic-metric-mds-and-principal-components) | [book66](results/book66/book66.json) |
| [3.2.1.2](https://lanselin.github.io/introbook_vol2/classic-metric-scaling.html#poweriteration) | [book66](results/book66/book66.json) |
| [3.2.1.3](https://lanselin.github.io/introbook_vol2/classic-metric-scaling.html#Gramanddissimilarity) | [book66](results/book66/book66.json) |
| [3.2.2](https://lanselin.github.io/introbook_vol2/classic-metric-scaling.html#MDSimplementation) | [book17](results/book17/book17.json) · [book18](results/book18/book18.json) |
| [3.2.2.1](https://lanselin.github.io/introbook_vol2/classic-metric-scaling.html#saving-the-mds-coordinates) | [book17](results/book17/book17.json) · [book18](results/book18/book18.json) |
| [3.2.2.2](https://lanselin.github.io/introbook_vol2/classic-metric-scaling.html#mds-and-pca) | [book41](results/book41/book41.json) |
| [3.2.2.3](https://lanselin.github.io/introbook_vol2/classic-metric-scaling.html#power-approximation) | [book41](results/book41/book41.json) |
| [3.3](https://lanselin.github.io/introbook_vol2/smacof.html) | [book66](results/book66/book66.json) |
| [3.3.1](https://lanselin.github.io/introbook_vol2/smacof.html#mathematical-details-1) | [book66](results/book66/book66.json) |
| [3.3.2](https://lanselin.github.io/introbook_vol2/smacof.html#implementation-1) | [book17](results/book17/book17.json) |
| [3.3.2.1](https://lanselin.github.io/introbook_vol2/smacof.html#manhattan-block-distance) | [book17](results/book17/book17.json) |
| [3.3.2.2](https://lanselin.github.io/introbook_vol2/smacof.html#smacofvsclassic) | [book41](results/book41/book41.json) |
| [3.4](https://lanselin.github.io/introbook_vol2/vizmds.html) | [book70](results/book70/book70.json) |
| [3.4.1](https://lanselin.github.io/introbook_vol2/vizmds.html#mds-and-parallel-coordinate-plot) | [book39](results/book39/book39.json) |
| [3.4.2](https://lanselin.github.io/introbook_vol2/vizmds.html#MDScategories) | [book39](results/book39/book39.json) |
| [3.4.3](https://lanselin.github.io/introbook_vol2/vizmds.html#d-mds) | [book39](results/book39/book39.json) |
| [3.5](https://lanselin.github.io/introbook_vol2/spatializemds.html) | [book70](results/book70/book70.json) |
| [3.5.1](https://lanselin.github.io/introbook_vol2/spatializemds.html#mds-and-map) | [book70](results/book70/book70.json) |
| [3.5.2](https://lanselin.github.io/introbook_vol2/spatializemds.html#mds-spatial-weights) | [book30](results/book30/book30.json) |
| [3.5.2.1](https://lanselin.github.io/introbook_vol2/spatializemds.html#attribute-and-geographical-neighbors) | [book17](results/book17/book17.json) · [book30](results/book30/book30.json) |
| [3.5.2.2](https://lanselin.github.io/introbook_vol2/spatializemds.html#MDSneighborsimilarity) | [book17](results/book17/book17.json) · [book30](results/book30/book30.json) |
| [3.5.3](https://lanselin.github.io/introbook_vol2/spatializemds.html#mdsneighbormatch) | [book17](results/book17/book17.json) · [book30](results/book30/book30.json) |
| [3.5.4](https://lanselin.github.io/introbook_vol2/spatializemds.html#hdbscan-and-mds) | [book26](results/book26/book26.json) |

<a id="v2-c4"></a>

## 2/4　比较邻域与随机种子

**Italy Community Banks　·　Clusters → t-SNE**

选择 2013 年十列，设 Perplexity 为 30、学习率为 200、迭代 5000 次。改变种子并观察局部邻域。

共有 261 行，其中两对记录在这十列上完全重复。不要仅凭最终散点位置判断邻域是否相同。

[§4.4.2.1](https://lanselin.github.io/introbook_vol2/implementation-2.html#theta) · [§4.4.2.2](https://lanselin.github.io/introbook_vol2/implementation-2.html#perplexity) · [§4.4.2.3](https://lanselin.github.io/introbook_vol2/implementation-2.html#iteration-momentum-switch) · [§4.4.3.1](https://lanselin.github.io/introbook_vol2/implementation-2.html#nearest-neighbor-match-test) · [§4.5.1](https://lanselin.github.io/introbook_vol2/comparing-distance-preserving-methods.html#comparing-t-sne-options) · [§4.5.2](https://lanselin.github.io/introbook_vol2/comparing-distance-preserving-methods.html#local-fit-with-common-coverage-percentage)　[book18](results/book18/book18.json)

> 勾选 GeoDa 1.x compatibility 并使用种子 12345，可复现原版单线程结果，默认参数下 KL 约 0.692134。旧算法处理距离并列时可能选中自身，常规分析默认排除自身。教材未提供随机种子。

**Italy Community Banks　·　Explore → t-SNE → Compare with map**

启用 GeoDa 1.x compatibility。查看第 250 步，播放、暂停和回退，再检查 2500 和 4000 步。用地图定位银行 162。在另一动量预设下比较 6 个最近邻。

两个 5,000 步实验共 202 个留存帧。每帧的位置和原版参考一致，最后一次记录的误差与最后的 KL 值可分别查看。

[§4.3.2.1](https://lanselin.github.io/introbook_vol2/t-sne.html#simplification-of-p) · [§4.4](https://lanselin.github.io/introbook_vol2/implementation-2.html) · [§4.4.2](https://lanselin.github.io/introbook_vol2/implementation-2.html#tuning-the-optimization) · [§4.4.2.1](https://lanselin.github.io/introbook_vol2/implementation-2.html#theta) · [§4.4.2.2](https://lanselin.github.io/introbook_vol2/implementation-2.html#perplexity) · [§4.4.2.3](https://lanselin.github.io/introbook_vol2/implementation-2.html#iteration-momentum-switch) · [§4.5.1](https://lanselin.github.io/introbook_vol2/comparing-distance-preserving-methods.html#comparing-t-sne-options)　[book26](results/book26/book26.json)

> 回放使用已计算的帧。当前初始配置的末次日志和最终 KL 为 0.691213 和 0.692134，教材给出 0.713598 和 0.714386。

**Italy Community Banks　·　Clusters → t-SNE → Inspect cost and Barnes–Hut cells**

勾选 GeoDa 1.x compatibility，选择 ID 162，运行后检查聚合方格，并选取一条 KL 贡献边。调整 θ 并对照精确逐点计算，再比较近邻覆盖率。

固定原版布局在 θ = 0.5 时 KL 约为 0.692134，逐点计算约为 0.724282。两组布局共有 931 条有向近邻边。

[§4.4.0.1](https://lanselin.github.io/introbook_vol2/implementation-2.html#inspecting-the-iterations) · [§4.4.1](https://lanselin.github.io/introbook_vol2/implementation-2.html#tsneanimation) · [§4.4.3](https://lanselin.github.io/introbook_vol2/implementation-2.html#interpretation-and-spatialization)　[book52](results/book52/book52.json)

> 共同近邻覆盖率为 59.45%，书中为 62.2%。原版按方格最大半宽判断是否近似，和教材文字中的对角线描述有差别。

**Italy Community Banks　·　Clusters → t-SNE → Entropy and stochastic neighbors**

用十项银行指标、困惑度 30、种子 12345，选择 ID 162 检查力并使用原版 VP 顺序。运行后反转 KL 的方向，切换两种距离权重，选择累计概率达到 50% 或 90% 的记录。

P1 到 P3 的 KL 约 0.291，反向约 0.313。原版距离权重下前 7 个邻居超过 50%，教材平方距离下前 26 个超过 90%。联动选区还包括焦点。

[§4.2](https://lanselin.github.io/introbook_vol2/basics-of-information-theory.html) · [§4.2.1](https://lanselin.github.io/introbook_vol2/basics-of-information-theory.html#stochastic-neighbors)　[book90](results/book90/book90.json)

> 书中示例对以自然对数计算的熵取 2 的幂，得到 2.614、2.318、2.105。拟合按原版使用自然指数，切换对照不改变嵌入。

| 教材原文 | 有案例的报告 |
|---|---|
| [4](https://lanselin.github.io/introbook_vol2/CHSNE.html) | — |
| [4.1](https://lanselin.github.io/introbook_vol2/topics-covered-2.html) | — |
| [4.2](https://lanselin.github.io/introbook_vol2/basics-of-information-theory.html) | [book90](results/book90/book90.json) |
| [4.2.1](https://lanselin.github.io/introbook_vol2/basics-of-information-theory.html#stochastic-neighbors) | [book90](results/book90/book90.json) |
| [4.3](https://lanselin.github.io/introbook_vol2/t-sne.html) | [book71](results/book71/book71.json) |
| [4.3.1](https://lanselin.github.io/introbook_vol2/t-sne.html#cost-function-and-optimization) | [book71](results/book71/book71.json) |
| [4.3.2](https://lanselin.github.io/introbook_vol2/t-sne.html#large-data-applications-barnes-hut) | [book71](results/book71/book71.json) |
| [4.3.2.1](https://lanselin.github.io/introbook_vol2/t-sne.html#simplification-of-p) | [book26](results/book26/book26.json) |
| [4.3.2.2](https://lanselin.github.io/introbook_vol2/t-sne.html#BarnesHutQ) | [book71](results/book71/book71.json) |
| [4.4](https://lanselin.github.io/introbook_vol2/implementation-2.html) | [book26](results/book26/book26.json) |
| [4.4.0.1](https://lanselin.github.io/introbook_vol2/implementation-2.html#inspecting-the-iterations) | [book52](results/book52/book52.json) |
| [4.4.1](https://lanselin.github.io/introbook_vol2/implementation-2.html#tsneanimation) | [book52](results/book52/book52.json) |
| [4.4.2](https://lanselin.github.io/introbook_vol2/implementation-2.html#tuning-the-optimization) | [book26](results/book26/book26.json) |
| [4.4.2.1](https://lanselin.github.io/introbook_vol2/implementation-2.html#theta) | [book18](results/book18/book18.json) · [book26](results/book26/book26.json) |
| [4.4.2.2](https://lanselin.github.io/introbook_vol2/implementation-2.html#perplexity) | [book18](results/book18/book18.json) · [book26](results/book26/book26.json) |
| [4.4.2.3](https://lanselin.github.io/introbook_vol2/implementation-2.html#iteration-momentum-switch) | [book18](results/book18/book18.json) · [book26](results/book26/book26.json) |
| [4.4.3](https://lanselin.github.io/introbook_vol2/implementation-2.html#interpretation-and-spatialization) | [book52](results/book52/book52.json) |
| [4.4.3.1](https://lanselin.github.io/introbook_vol2/implementation-2.html#nearest-neighbor-match-test) | [book18](results/book18/book18.json) |
| [4.5](https://lanselin.github.io/introbook_vol2/comparing-distance-preserving-methods.html) | [book71](results/book71/book71.json) |
| [4.5.1](https://lanselin.github.io/introbook_vol2/comparing-distance-preserving-methods.html#comparing-t-sne-options) | [book18](results/book18/book18.json) · [book26](results/book26/book26.json) · [book71](results/book71/book71.json) |
| [4.5.2](https://lanselin.github.io/introbook_vol2/comparing-distance-preserving-methods.html#local-fit-with-common-coverage-percentage) | [book18](results/book18/book18.json) · [book71](results/book71/book71.json) |

<a id="v2-c5"></a>

## 2/5　树状图的切分

**Chicago CCA Profiles (2020)　·　Clusters → Hierarchical**

选社区属性，设 Ward 与 Euclidean。移动分割线，选择一个分支，核对在地图和属性表中对应的社区。

完整树包含 76 次合并，任一有效切分的组成员总数为 77。

[§5.3.2](https://lanselin.github.io/introbook_vol2/agglomerative-clustering.html#dendrogram) · [§5.4.1](https://lanselin.github.io/introbook_vol2/implementation-3.html#hierarchicalvariables) · [§5.4.2](https://lanselin.github.io/introbook_vol2/implementation-3.html#wards-method-1) · [§5.4.3](https://lanselin.github.io/introbook_vol2/implementation-3.html#single-linkage-1) · [§5.4.4](https://lanselin.github.io/introbook_vol2/implementation-3.html#complete-linkage-1) · [§5.4.5](https://lanselin.github.io/introbook_vol2/implementation-3.html#average-linkage-1)　[book19](results/book19/book19.json)

**Single Linkage · 7 illustrative points　·　Clusters → Hierarchical Clustering → Single Linkage**

选择 X 和 Y、原始值、两组、Single Linkage 和步骤说明。查看第 3 步的并列候选，点击 3 和 4、5、7 的组合。

前两步先合并 4 和 5，再加入 7。第三步有 3 个距离同为 √5 的选项。点击候选后联动 4 个点。

[§5.3.1.1](https://lanselin.github.io/introbook_vol2/agglomerative-clustering.html#single-linkage) · [§5.3.1.2](https://lanselin.github.io/introbook_vol2/agglomerative-clustering.html#complete-linkage) · [§5.3.1.3](https://lanselin.github.io/introbook_vol2/agglomerative-clustering.html#average-linkage) · [§5.3.1.4](https://lanselin.github.io/introbook_vol2/agglomerative-clustering.html#wards-method) · [§5.3.1.5](https://lanselin.github.io/introbook_vol2/agglomerative-clustering.html#illustration---single-linkage)　[book37](results/book37/book37.json)

> 这是图 5.3 的教学示意坐标。Ward 有并列距离，使用原版兼容选项才能复现原版第四步。

**Single Linkage · 7 illustrative points　·　Clusters → Hierarchical Clustering → New distance**

对比 Single、Complete、Average 与 Ward，在第 2 步选择其他组 P。检查公式、距离和地图上的点。

七点示例共检查 105 次距离更新。每次更新均与直接计算的距离一致，数值误差小于 2 × 10⁻¹⁵。

[§5.3.1.1](https://lanselin.github.io/introbook_vol2/agglomerative-clustering.html#single-linkage) · [§5.3.1.2](https://lanselin.github.io/introbook_vol2/agglomerative-clustering.html#complete-linkage) · [§5.3.1.3](https://lanselin.github.io/introbook_vol2/agglomerative-clustering.html#average-linkage) · [§5.3.1.4](https://lanselin.github.io/introbook_vol2/agglomerative-clustering.html#wards-method) · [§5.3.1.5](https://lanselin.github.io/introbook_vol2/agglomerative-clustering.html#illustration---single-linkage)　[book37](results/book37/book37.json)

**Chicago CCA Profiles (2020)　·　Clusters → Hierarchical Clustering → Pin cut**

以标准分和 Ward 分成 5 组，固定切分结果后改为 8 组。再比较 Complete、曼哈顿距离和极差变换。

原切分与自身比较时拆开和新增的记录对均为 0。切到 8 组会拆开记录对，同一棵树不会出现新合并的记录对。

[§5.3.1](https://lanselin.github.io/introbook_vol2/agglomerative-clustering.html#linkage-and-updating-formula) · [§5.4.6](https://lanselin.github.io/introbook_vol2/implementation-3.html#sensitivity-analysis)　[book55](results/book55/book55.json)

**Chicago CCA Profiles (2020)　·　Clusters → Hierarchical → Compare pairwise dissimilarity by cut**

选择 Ward、8 组，点组内和组间堆叠柱。逐一查看最近的组内邻居与组外邻居，再切换 Complete。

77 个社区共有 2,926 对。Ward 切为 8 组后，422 对在同组，2,504 对分属不同组。

[§5.2](https://lanselin.github.io/introbook_vol2/dissimilarity.html) · [§5.3](https://lanselin.github.io/introbook_vol2/agglomerative-clustering.html)　[book103](results/book103/book103.json)

| 教材原文 | 有案例的报告 |
|---|---|
| [5](https://lanselin.github.io/introbook_vol2/CHhierarchicalclustering.html) | — |
| [5.1](https://lanselin.github.io/introbook_vol2/topics-covered-3.html) | — |
| [5.2](https://lanselin.github.io/introbook_vol2/dissimilarity.html) | [book103](results/book103/book103.json) |
| [5.3](https://lanselin.github.io/introbook_vol2/agglomerative-clustering.html) | [book103](results/book103/book103.json) |
| [5.3.1](https://lanselin.github.io/introbook_vol2/agglomerative-clustering.html#linkage-and-updating-formula) | [book55](results/book55/book55.json) |
| [5.3.1.1](https://lanselin.github.io/introbook_vol2/agglomerative-clustering.html#single-linkage) | [book37](results/book37/book37.json) |
| [5.3.1.2](https://lanselin.github.io/introbook_vol2/agglomerative-clustering.html#complete-linkage) | [book37](results/book37/book37.json) |
| [5.3.1.3](https://lanselin.github.io/introbook_vol2/agglomerative-clustering.html#average-linkage) | [book37](results/book37/book37.json) |
| [5.3.1.4](https://lanselin.github.io/introbook_vol2/agglomerative-clustering.html#wards-method) | [book37](results/book37/book37.json) |
| [5.3.1.5](https://lanselin.github.io/introbook_vol2/agglomerative-clustering.html#illustration---single-linkage) | [book37](results/book37/book37.json) |
| [5.3.2](https://lanselin.github.io/introbook_vol2/agglomerative-clustering.html#dendrogram) | [book19](results/book19/book19.json) |
| [5.4](https://lanselin.github.io/introbook_vol2/implementation-3.html) | — |
| [5.4.1](https://lanselin.github.io/introbook_vol2/implementation-3.html#hierarchicalvariables) | [book19](results/book19/book19.json) |
| [5.4.2](https://lanselin.github.io/introbook_vol2/implementation-3.html#wards-method-1) | [book19](results/book19/book19.json) |
| [5.4.3](https://lanselin.github.io/introbook_vol2/implementation-3.html#single-linkage-1) | [book19](results/book19/book19.json) |
| [5.4.4](https://lanselin.github.io/introbook_vol2/implementation-3.html#complete-linkage-1) | [book19](results/book19/book19.json) |
| [5.4.5](https://lanselin.github.io/introbook_vol2/implementation-3.html#average-linkage-1) | [book19](results/book19/book19.json) |
| [5.4.6](https://lanselin.github.io/introbook_vol2/implementation-3.html#sensitivity-analysis) | [book55](results/book55/book55.json) |

<a id="v2-c6"></a>

## 2/6　从社会指标得到分区

**Chicago SDOH (2014)　·　Clusters → K Means**

载入社会健康指标，以 8 类运行默认示例。点选最大的类别，再改变最小人口约束。

默认示例各组有 154、125、116、114、89、89、60、44 条，合计 791。

[§6.3.1](https://lanselin.github.io/introbook_vol2/implementation-4.html#digressionpca) · [§6.3.2](https://lanselin.github.io/introbook_vol2/implementation-4.html#cluster-parameters) · [§6.3.3](https://lanselin.github.io/introbook_vol2/implementation-4.html#cluster-results) · [§6.3.4.1](https://lanselin.github.io/introbook_vol2/implementation-4.html#initialization) · [§6.3.4.2](https://lanselin.github.io/introbook_vol2/implementation-4.html#kmeanselbowplot) · [§6.3.4.4](https://lanselin.github.io/introbook_vol2/implementation-4.html#kmeansminbound)　[book19](results/book19/book19.json)

**Chicago SDOH (2014)　·　Clusters → K Means · Explore → Conditional Plot → Box Plot**

保存 PC1。用同一组变量、8 个簇和种子 1 运行 K Means。将两个各有 89 条记录的簇按教材顺序排列，保存 CLkm。以组别为列展示 PC1，再到 Aggregate 或 Dissolve 按组求 Pop2014 总和。

第 7 组有 60 个普查区、人口 213285，第 8 组有 44 个、人口 122842。合计 791 个普查区、人口 2710501。

[§6.3.3.1](https://lanselin.github.io/introbook_vol2/implementation-4.html#adjustclusterlabels) · [§6.4](https://lanselin.github.io/introbook_vol2/cluster-categories-as-variables.html) · [§6.4.1](https://lanselin.github.io/introbook_vol2/cluster-categories-as-variables.html#conditional-box-plot) · [§6.4.2](https://lanselin.github.io/introbook_vol2/cluster-categories-as-variables.html#clusteraggregation)　[book28](results/book28/book28.json)

**Single Linkage · 7 illustrative points　·　Clusters → K Means → Show relocation steps**

用 X 和 Y 的原始值分成 2 组，起始中心选 4 和 7 号。逐步检查重新分配和中心更新。再取消手选种子，用 12345 检查 k-means++ 概率。

依次发生变化的是 5 号点和 4 号点，此后不再改变。点击候选点可在地图与表格中定位。

[§6.2.1](https://lanselin.github.io/introbook_vol2/the-k-means-algorithm.html#iterativerelocation) · [§6.2.2](https://lanselin.github.io/introbook_vol2/the-k-means-algorithm.html#the-choice-of-k) · [§6.2.3](https://lanselin.github.io/introbook_vol2/the-k-means-algorithm.html#kmeansplusplus)　[book44](results/book44/book44.json)

**Chicago SDOH (2014)　·　Clusters → K Means → Elbow**

用课堂案例的四个变量对比六种变换，再按标准分检查 1 至 20 组的肘部曲线。

791 条记录分 8、9、10 组时，组间平方和占比分别约为 0.685、0.710、0.729。

[§6.3.4](https://lanselin.github.io/introbook_vol2/implementation-4.html#kmeansoptions) · [§6.3.4.3](https://lanselin.github.io/introbook_vol2/implementation-4.html#standardization)　[book44](results/book44/book44.json)

**Chicago SDOH (2014)　·　Clusters → K Means → Inspect initialization re-runs**

设 8 类，初始化选 Random。运行 150 次，再设人口下限 200,000。展开计算选项，核对不同浮点运算方式下的结果。点选第一轮和最终分组的交集。

默认有 7 次满足约束，最佳是第 145 个起点。交叉格选中 69 个区域。分开乘加有 6 次满足约束，最佳为第 113 个起点。

[§6.3.4.1](https://lanselin.github.io/introbook_vol2/implementation-4.html#initialization) · [§6.3.4.4](https://lanselin.github.io/introbook_vol2/implementation-4.html#kmeansminbound)　[book75](results/book75/book75.json)

> 默认按本机原版的融合乘加取整。相同的随机种子在不同编译设置下未必生成相同起点。

**Chicago SDOH (2014)　·　Clusters → PCA → Compare signed loadings**

点 Use Kaiser count。翻转 PC2 和 PC4，把强载荷阈值从 0.30 改为 0.29，查看临界变量。勾选 Use worksheet signs，保存前四列得分，交给 K Means，First principal components 设为 0、八类、种子 1。

0.30 阈值下前四个成分的强载荷个数为 5、4、3、3。按工作表方向保存和直接变换得到相同的 791 个分组标签。

[§6.3.1](https://lanselin.github.io/introbook_vol2/implementation-4.html#digressionpca)　[book107](results/book107/book107.json)

> 正文列出的两个 PC2 变量载荷绝对值在 0.291 到 0.295 之间，需将阈值调至 0.29 才会出现。

| 教材原文 | 有案例的报告 |
|---|---|
| [6](https://lanselin.github.io/introbook_vol2/CHPartioningCluster.html) | — |
| [6.1](https://lanselin.github.io/introbook_vol2/topics-covered-4.html) | — |
| [6.2](https://lanselin.github.io/introbook_vol2/the-k-means-algorithm.html) | — |
| [6.2.1](https://lanselin.github.io/introbook_vol2/the-k-means-algorithm.html#iterativerelocation) | [book44](results/book44/book44.json) |
| [6.2.2](https://lanselin.github.io/introbook_vol2/the-k-means-algorithm.html#the-choice-of-k) | [book44](results/book44/book44.json) |
| [6.2.3](https://lanselin.github.io/introbook_vol2/the-k-means-algorithm.html#kmeansplusplus) | [book44](results/book44/book44.json) |
| [6.3](https://lanselin.github.io/introbook_vol2/implementation-4.html) | — |
| [6.3.1](https://lanselin.github.io/introbook_vol2/implementation-4.html#digressionpca) | [book19](results/book19/book19.json) · [book107](results/book107/book107.json) |
| [6.3.2](https://lanselin.github.io/introbook_vol2/implementation-4.html#cluster-parameters) | [book19](results/book19/book19.json) |
| [6.3.3](https://lanselin.github.io/introbook_vol2/implementation-4.html#cluster-results) | [book19](results/book19/book19.json) |
| [6.3.3.1](https://lanselin.github.io/introbook_vol2/implementation-4.html#adjustclusterlabels) | [book28](results/book28/book28.json) |
| [6.3.4](https://lanselin.github.io/introbook_vol2/implementation-4.html#kmeansoptions) | [book44](results/book44/book44.json) |
| [6.3.4.1](https://lanselin.github.io/introbook_vol2/implementation-4.html#initialization) | [book19](results/book19/book19.json) · [book75](results/book75/book75.json) |
| [6.3.4.2](https://lanselin.github.io/introbook_vol2/implementation-4.html#kmeanselbowplot) | [book19](results/book19/book19.json) · [book135](results/book135/book135.json) |
| [6.3.4.3](https://lanselin.github.io/introbook_vol2/implementation-4.html#standardization) | [book44](results/book44/book44.json) |
| [6.3.4.4](https://lanselin.github.io/introbook_vol2/implementation-4.html#kmeansminbound) | [book19](results/book19/book19.json) · [book75](results/book75/book75.json) |
| [6.4](https://lanselin.github.io/introbook_vol2/cluster-categories-as-variables.html) | [book28](results/book28/book28.json) |
| [6.4.1](https://lanselin.github.io/introbook_vol2/cluster-categories-as-variables.html#conditional-box-plot) | [book28](results/book28/book28.json) |
| [6.4.2](https://lanselin.github.io/introbook_vol2/cluster-categories-as-variables.html#clusteraggregation) | [book28](results/book28/book28.json) |

<a id="v2-c7"></a>

## 2/7　比较抽样代表点

**Chicago SDOH (2014)　·　Clusters → K Medoids**

选择 8 组和 Manhattan。CLARA 设 10 次抽样、每次 112 个。CLARANS 设 2 和 0.025。种子为 123456789。

全样本代价约为 584.580830 和 576.492204。第一组分别有 149 和 131 个普查区。

[§7.3.2.1](https://lanselin.github.io/introbook_vol2/kmedoids.html#clara) · [§7.3.2.2](https://lanselin.github.io/introbook_vol2/kmedoids.html#clarans) · [§7.3.2.3](https://lanselin.github.io/introbook_vol2/kmedoids.html#lab) · [§7.3.3](https://lanselin.github.io/introbook_vol2/kmedoids.html#kmedoidsimplementation) · [§7.3.4.1](https://lanselin.github.io/introbook_vol2/kmedoids.html#clara-parameters) · [§7.3.4.2](https://lanselin.github.io/introbook_vol2/kmedoids.html#clarans-parameters)　[book23](results/book23/book23.json)

> FastCLARANS 的搜索分数和最终全样本代价分开报告。

**Single Linkage · 7 illustrative points　·　Clusters → K Medoids → Classic PAM**

选 X 和 Y，保留原值，使用曼哈顿距离和 2 组。以 4、7 号为中心，按书中顺序先手选 4 换 3。再比较自动选择。

沿书中顺序，总距离从 20 变为 15、13、12。若第一步按最大降幅，7 换 1 或 2 可减少 6。

[§7.3.1](https://lanselin.github.io/introbook_vol2/kmedoids.html#the-pam-algorithm-for-k-medoids) · [§7.3.2](https://lanselin.github.io/introbook_vol2/kmedoids.html#improving-on-the-pam-algorithm) · [§7.3.4](https://lanselin.github.io/introbook_vol2/kmedoids.html#options-and-sensitivity-analysis-1)　[book48](results/book48/book48.json)

> 手选路径用于演示。标准 SWAP 优先选择总距离下降最多的交换。

**Chicago SDOH (2014)　·　Clusters → K Medians → Inspect initialization re-runs**

比较未设下限和人口下限 200,000 两次运行。点击最佳起点和第一个起点，再用交叉表核对同一批区域。

150 次中满足约束的起点降至 72 个，两次最佳均为第 80 个，示例交集为 70 个区域。

[§7.2.1](https://lanselin.github.io/introbook_vol2/k-medians.html#implementation-5) · [§7.2.2](https://lanselin.github.io/introbook_vol2/k-medians.html#options-and-sensitivity-analysis)　[book75](results/book75/book75.json)

| 教材原文 | 有案例的报告 |
|---|---|
| [7](https://lanselin.github.io/introbook_vol2/CHAdvancedClustering.html) | — |
| [7.1](https://lanselin.github.io/introbook_vol2/topics-covered-5.html) | — |
| [7.2](https://lanselin.github.io/introbook_vol2/k-medians.html) | — |
| [7.2.1](https://lanselin.github.io/introbook_vol2/k-medians.html#implementation-5) | [book20](results/book20/book20.json) · [book75](results/book75/book75.json) |
| [7.2.2](https://lanselin.github.io/introbook_vol2/k-medians.html#options-and-sensitivity-analysis) | [book20](results/book20/book20.json) · [book75](results/book75/book75.json) |
| [7.3](https://lanselin.github.io/introbook_vol2/kmedoids.html) | — |
| [7.3.1](https://lanselin.github.io/introbook_vol2/kmedoids.html#the-pam-algorithm-for-k-medoids) | [book48](results/book48/book48.json) |
| [7.3.1.1](https://lanselin.github.io/introbook_vol2/kmedoids.html#build) | [book20](results/book20/book20.json) |
| [7.3.1.2](https://lanselin.github.io/introbook_vol2/kmedoids.html#swap) | [book20](results/book20/book20.json) |
| [7.3.2](https://lanselin.github.io/introbook_vol2/kmedoids.html#improving-on-the-pam-algorithm) | [book48](results/book48/book48.json) |
| [7.3.2.1](https://lanselin.github.io/introbook_vol2/kmedoids.html#clara) | [book23](results/book23/book23.json) |
| [7.3.2.2](https://lanselin.github.io/introbook_vol2/kmedoids.html#clarans) | [book23](results/book23/book23.json) |
| [7.3.2.3](https://lanselin.github.io/introbook_vol2/kmedoids.html#lab) | [book20](results/book20/book20.json) · [book23](results/book23/book23.json) |
| [7.3.3](https://lanselin.github.io/introbook_vol2/kmedoids.html#kmedoidsimplementation) | [book20](results/book20/book20.json) · [book23](results/book23/book23.json) |
| [7.3.3.1](https://lanselin.github.io/introbook_vol2/kmedoids.html#cluster-results-1) | [book20](results/book20/book20.json) |
| [7.3.4](https://lanselin.github.io/introbook_vol2/kmedoids.html#options-and-sensitivity-analysis-1) | [book48](results/book48/book48.json) |
| [7.3.4.1](https://lanselin.github.io/introbook_vol2/kmedoids.html#clara-parameters) | [book23](results/book23/book23.json) |
| [7.3.4.2](https://lanselin.github.io/introbook_vol2/kmedoids.html#clarans-parameters) | [book23](results/book23/book23.json) |

<a id="v2-c8"></a>

## 2/8　连接图如何影响谱聚类

**Spirals (synthetic)　·　Clusters → Spectral**

在双螺旋点集上比较 KNN、Mutual KNN 和 Gaussian。观察近邻数减少后图的连通性。

共 300 个点。Mutual KNN 取 3 时有 10 个非孤立连通分量和 3 个孤立点。

[§8.5.1](https://lanselin.github.io/introbook_vol2/implementation-6.html#cluster-results-2) · [§8.5.2.1](https://lanselin.github.io/introbook_vol2/implementation-6.html#k-nearest-neighbor-affinity-matrix) · [§8.5.2.2](https://lanselin.github.io/introbook_vol2/implementation-6.html#gaussian-kernel-affinity-matrix)　[book20](results/book20/book20.json)

> 该设置的划分不唯一。与原版对照的九例中八例分区相同。

**Spirals (synthetic)　·　Clusters → Spectral Clustering → Inspect graph row**

选择 ID 1，比较 3 近邻、互为 3 近邻和参数为 0.08 的高斯相似度。查看权重、拉普拉斯矩阵、归一化值和特征坐标。

对称化后第一个点的加权度为 2.5。只保留互为近邻的边时度为 2，整张图有 10 个连通分量。

[§8.3.1](https://lanselin.github.io/introbook_vol2/clustering-as-a-graph-partitioning-problem.html#graph-laplacian) · [§8.4.1](https://lanselin.github.io/introbook_vol2/the-spectral-clustering-algorithm.html#spectraladjacency) · [§8.4.2](https://lanselin.github.io/introbook_vol2/the-spectral-clustering-algorithm.html#clustering-on-the-eigenvectors-of-the-graph-laplacian) · [§8.4.3](https://lanselin.github.io/introbook_vol2/the-spectral-clustering-algorithm.html#spectralparameters) · [§8.5.2](https://lanselin.github.io/introbook_vol2/implementation-6.html#options-and-sensitivity-analysis-2)　[book48](results/book48/book48.json)

**Spirals (synthetic)　·　Clusters → Spectral Clustering → Spectral coordinates**

取互为 3 近邻。先 Inspect lowest eigenvalues，再选 Compare single-vector projection。检查孤立点、分量和簇的交集，并保存 SPComp、SP1、SP2。

有 3 个孤立点。单向量对照下，第 10 分量落在第 2 簇的有 31 条，写入表后选区保持。

[§8.3.1](https://lanselin.github.io/introbook_vol2/clustering-as-a-graph-partitioning-problem.html#graph-laplacian) · [§8.4.2](https://lanselin.github.io/introbook_vol2/the-spectral-clustering-algorithm.html#clustering-on-the-eigenvectors-of-the-graph-laplacian) · [§8.5.2.1](https://lanselin.github.io/introbook_vol2/implementation-6.html#k-nearest-neighbor-affinity-matrix)　[book79](results/book79/book79.json)

> Spirals 是教材中的模拟数据。此参数下单向量投影能复现原版分组，不保证其他重根或历史版本得到同一个解。

**Spirals (synthetic)　·　Clusters → Spectral → Compare with K-Means and K-Medoids**

按 K-NN 3、K = 2 运行谱聚类，点击比较按钮。依次在三张图中查看跨组的边，再选同一条螺旋。

K-Means 和 K-Medoids 的割权重各为 12.5 和 10，谱聚类为 0。与真实螺旋分组的调整兰德指数依次约为 0.031606、−0.000472 和 1。

[§8.2](https://lanselin.github.io/introbook_vol2/spectral-clustering-logic.html) · [§8.3](https://lanselin.github.io/introbook_vol2/clustering-as-a-graph-partitioning-problem.html)　[book115](results/book115/book115.json)

| 教材原文 | 有案例的报告 |
|---|---|
| [8](https://lanselin.github.io/introbook_vol2/CHSpectralClustering.html) | — |
| [8.1](https://lanselin.github.io/introbook_vol2/topics-covered-6.html) | — |
| [8.2](https://lanselin.github.io/introbook_vol2/spectral-clustering-logic.html) | [book115](results/book115/book115.json) |
| [8.3](https://lanselin.github.io/introbook_vol2/clustering-as-a-graph-partitioning-problem.html) | [book115](results/book115/book115.json) |
| [8.3.1](https://lanselin.github.io/introbook_vol2/clustering-as-a-graph-partitioning-problem.html#graph-laplacian) | [book48](results/book48/book48.json) · [book79](results/book79/book79.json) |
| [8.4](https://lanselin.github.io/introbook_vol2/the-spectral-clustering-algorithm.html) | — |
| [8.4.1](https://lanselin.github.io/introbook_vol2/the-spectral-clustering-algorithm.html#spectraladjacency) | [book48](results/book48/book48.json) |
| [8.4.2](https://lanselin.github.io/introbook_vol2/the-spectral-clustering-algorithm.html#clustering-on-the-eigenvectors-of-the-graph-laplacian) | [book48](results/book48/book48.json) · [book79](results/book79/book79.json) |
| [8.4.3](https://lanselin.github.io/introbook_vol2/the-spectral-clustering-algorithm.html#spectralparameters) | [book48](results/book48/book48.json) |
| [8.5](https://lanselin.github.io/introbook_vol2/implementation-6.html) | — |
| [8.5.1](https://lanselin.github.io/introbook_vol2/implementation-6.html#cluster-results-2) | [book20](results/book20/book20.json) |
| [8.5.2](https://lanselin.github.io/introbook_vol2/implementation-6.html#options-and-sensitivity-analysis-2) | [book48](results/book48/book48.json) |
| [8.5.2.1](https://lanselin.github.io/introbook_vol2/implementation-6.html#k-nearest-neighbor-affinity-matrix) | [book20](results/book20/book20.json) · [book79](results/book79/book79.json) |
| [8.5.2.2](https://lanselin.github.io/introbook_vol2/implementation-6.html#gaussian-kernel-affinity-matrix) | [book20](results/book20/book20.json) |

<a id="v2-c9"></a>

## 2/9　给位置适当权重

**Ceará Zika　·　Clusters → SC K Means**

选 mobility、environ、housing、sanitation、infra、gdpcap。比较标准化属性与自动空间权重，使用 Make Spatial 修复不连通的分组。

自动权重约 0.890015，应用为 0.89。比较修复前后的成员变化。

[§9.2.1](https://lanselin.github.io/introbook_vol2/clustering-on-geographic-coordinates.html#implementation-7) · [§9.3.1](https://lanselin.github.io/introbook_vol2/including-geographical-coordinates-in-the-feature-set.html#implementation-8) · [§9.4.1.1](https://lanselin.github.io/introbook_vol2/spatialweightedcluster.html#connectivity-check) · [§9.4.2](https://lanselin.github.io/introbook_vol2/spatialweightedcluster.html#implementation-9) · [§9.5.1](https://lanselin.github.io/introbook_vol2/constructingspatialcontiguous.html#implementation-10)　[book21](results/book21/book21.json)

**Ceará Zika　·　Clusters → SC K Means → Use geometric centroids → Compare weights and regional methods**

先将权重设为 0.25，再执行 Auto Weighting。查看二分搜索第 7 步的第 10 组，点选较大连通分量，最后手工试 0.91。

0.88 下第 10 组分成 12 和 1 个市镇。自动搜索约 0.89 的解释率为 0.247392，0.91 同样连通且解释率为 0.271343。

[§9.4](https://lanselin.github.io/introbook_vol2/spatialweightedcluster.html) · [§9.4.1](https://lanselin.github.io/introbook_vol2/spatialweightedcluster.html#optimization) · [§9.4.1.1](https://lanselin.github.io/introbook_vol2/spatialweightedcluster.html#connectivity-check) · [§9.4.2](https://lanselin.github.io/introbook_vol2/spatialweightedcluster.html#implementation-9)　[book67](results/book67/book67.json)

> 二分搜索只能给出候选权重。0.25 下分区相同，按六个和八个字段评分分别为 0.584854、0.618359。

**Ceará Zika　·　Clusters → SC K Means → X-Centroids and Y-Centroids only**

勾选 Ceará sample projection 和 Compare Raw and Standardize (Z)。依次运行 K-Means、Ward、PAM、Spectral，点两种量纲下的交集切换地图，保存标准化方案。

按原样例的椭球墨卡托投影并标准化，前三种拟合依次为 0.941、0.937、0.933。谱聚类最大组含 20 个市镇。

[§9.2](https://lanselin.github.io/introbook_vol2/clustering-on-geographic-coordinates.html) · [§9.2.1](https://lanselin.github.io/introbook_vol2/clustering-on-geographic-coordinates.html#implementation-7)　[book99](results/book99/book99.json)

> 谱聚类的拟合为 0.931710，教材约 0.929。原样例数据库内部的坐标系编号不能作为 EPSG 编号使用。

**Ceará Zika　·　Clusters → SC K Means → Show component moves**

展开修复过程，逐步选择飞地和相邻目标组，分别查看移动前后的成员和属性拟合。

属性聚类中有 86 步迁移，组间与总离差之比约从 0.682038 降为 0.285235。三组练习的最终分区与原版一致。

[§9.5](https://lanselin.github.io/introbook_vol2/constructingspatialcontiguous.html) · [§9.5.1](https://lanselin.github.io/introbook_vol2/constructingspatialcontiguous.html#implementation-10)　[book111](results/book111/book111.json)

> 中间处理顺序存在差异。Next 固定顺序，并逐步检查每次迁移是否有效。

| 教材原文 | 有案例的报告 |
|---|---|
| [9](https://lanselin.github.io/introbook_vol2/CHspatialclassicclustering.html) | — |
| [9.1](https://lanselin.github.io/introbook_vol2/topics-covered-7.html) | — |
| [9.2](https://lanselin.github.io/introbook_vol2/clustering-on-geographic-coordinates.html) | [book99](results/book99/book99.json) |
| [9.2.1](https://lanselin.github.io/introbook_vol2/clustering-on-geographic-coordinates.html#implementation-7) | [book21](results/book21/book21.json) · [book99](results/book99/book99.json) |
| [9.3](https://lanselin.github.io/introbook_vol2/including-geographical-coordinates-in-the-feature-set.html) | [book127](results/book127/book127.json) |
| [9.3.1](https://lanselin.github.io/introbook_vol2/including-geographical-coordinates-in-the-feature-set.html#implementation-8) | [book21](results/book21/book21.json) · [book127](results/book127/book127.json) |
| [9.4](https://lanselin.github.io/introbook_vol2/spatialweightedcluster.html) | [book67](results/book67/book67.json) |
| [9.4.1](https://lanselin.github.io/introbook_vol2/spatialweightedcluster.html#optimization) | [book67](results/book67/book67.json) |
| [9.4.1.1](https://lanselin.github.io/introbook_vol2/spatialweightedcluster.html#connectivity-check) | [book21](results/book21/book21.json) · [book67](results/book67/book67.json) |
| [9.4.2](https://lanselin.github.io/introbook_vol2/spatialweightedcluster.html#implementation-9) | [book21](results/book21/book21.json) · [book67](results/book67/book67.json) |
| [9.5](https://lanselin.github.io/introbook_vol2/constructingspatialcontiguous.html) | [book111](results/book111/book111.json) |
| [9.5.1](https://lanselin.github.io/introbook_vol2/constructingspatialcontiguous.html#implementation-10) | [book21](results/book21/book21.json) · [book111](results/book111/book111.json) |

<a id="v2-c10"></a>

## 2/10　人口下限与可行区数

**Ceará Zika　·　Clusters → SKATER**

用六个发展指标，要求 7 个区。选择 pop 作为下限变量，设每区至少 845238 人。

满足约束时得到 6 个区。核查每区人口和连通性，不能把请求区数当成实际产出。

[§10.3.2](https://lanselin.github.io/introbook_vol2/skater.html#implementation-11) · [§10.3.2.2](https://lanselin.github.io/introbook_vol2/skater.html#setskaterminsize)　[book21](results/book21/book21.json)

**Arizona Counties (1990)　·　Clusters → SCHC · SKATER · REDCAP**

以 ue90 为变量，标准化，取 4 个区域，打开 Show steps。比较完整链接的前两步和 SKATER 第一次切边。

先合并 8 与 14，再加入 9。SKATER 切开 5–10、8–11、1–10，平方和分别减少约 9.821、1.442、0.958。

[§10.2.1](https://lanselin.github.io/introbook_vol2/spatially-constrained-hierarchical-clustering-schc.html#schcalgillustration) · [§10.2.1.1](https://lanselin.github.io/introbook_vol2/spatially-constrained-hierarchical-clustering-schc.html#schccompletelinkage) · [§10.3.1](https://lanselin.github.io/introbook_vol2/skater.html#skaterpruning) · [§10.4.1](https://lanselin.github.io/introbook_vol2/redcap.html#illustration---fullorder-completelinkage)　[book32](results/book32/book32.json)

**Ceará Zika　·　Clusters → SC K Means → Compare weights and regional methods**

依次查看 SCHC、SKATER、REDCAP 的解释率、空间连通和同类邻接比例。选择每种分区的第 1 组并核对地图与表格。

同类邻接比例分别为 0.678、0.794、0.662。第 1 组各有 79、107、77 个市镇。

[§10.5](https://lanselin.github.io/introbook_vol2/assessment.html)　[book67](results/book67/book67.json)

**Ceará Zika　·　Clusters → SKATER → Check remaining cuts**

令 Min Region Size 为 10，分别尝试 12、14、15 个区域，再将最小规模改为 1，用 845238 作人口下限并尝试 7 个区域。

在本例树上规模限制会使算法停在 13 组，剩余 171 条边都无法合法切开。人口限制时停在 6 组。

[§10.3.2.2](https://lanselin.github.io/introbook_vol2/skater.html#setskaterminsize)　[book119](results/book119/book119.json)

> 这里的上限属于当前树和切割顺序，不是全部可能分区的理论上限。

| 教材原文 | 有案例的报告 |
|---|---|
| [10](https://lanselin.github.io/introbook_vol2/CHspatialhierarchical.html) | — |
| [10.1](https://lanselin.github.io/introbook_vol2/topics-covered-8.html) | — |
| [10.2](https://lanselin.github.io/introbook_vol2/spatially-constrained-hierarchical-clustering-schc.html) | [book123](results/book123/book123.json) |
| [10.2.1](https://lanselin.github.io/introbook_vol2/spatially-constrained-hierarchical-clustering-schc.html#schcalgillustration) | [book32](results/book32/book32.json) |
| [10.2.1.1](https://lanselin.github.io/introbook_vol2/spatially-constrained-hierarchical-clustering-schc.html#schccompletelinkage) | [book32](results/book32/book32.json) |
| [10.2.2](https://lanselin.github.io/introbook_vol2/spatially-constrained-hierarchical-clustering-schc.html#schcimplement) | [book21](results/book21/book21.json) |
| [10.3](https://lanselin.github.io/introbook_vol2/skater.html) | — |
| [10.3.1](https://lanselin.github.io/introbook_vol2/skater.html#skaterpruning) | [book32](results/book32/book32.json) |
| [10.3.2](https://lanselin.github.io/introbook_vol2/skater.html#implementation-11) | [book21](results/book21/book21.json) |
| [10.3.2.1](https://lanselin.github.io/introbook_vol2/skater.html#saveMST) | [book21](results/book21/book21.json) |
| [10.3.2.2](https://lanselin.github.io/introbook_vol2/skater.html#setskaterminsize) | [book21](results/book21/book21.json) · [book119](results/book119/book119.json) |
| [10.4](https://lanselin.github.io/introbook_vol2/redcap.html) | [book123](results/book123/book123.json) |
| [10.4.1](https://lanselin.github.io/introbook_vol2/redcap.html#illustration---fullorder-completelinkage) | [book32](results/book32/book32.json) |
| [10.4.2](https://lanselin.github.io/introbook_vol2/redcap.html#redcapimplementation) | [book21](results/book21/book21.json) |
| [10.5](https://lanselin.github.io/introbook_vol2/assessment.html) | [book67](results/book67/book67.json) |

<a id="v2-c11"></a>

## 2/11　比较区域化搜索方法

**Ceará Zika　·　Clusters → AZP**

以六个发展指标比较 Greedy、Tabu 和以 SCHC 初始化的结果。到 max-p 调整最低人口。

Tabu 取 50 时组内平方和约 658.326264。人口下限 845238 的 max-p 示例得到 6 个区。

[§11.2.6](https://lanselin.github.io/introbook_vol2/automatic-zoning-procedure-azp.html#implementation-12) · [§11.2.7](https://lanselin.github.io/introbook_vol2/automatic-zoning-procedure-azp.html#search-options) · [§11.2.7.1](https://lanselin.github.io/introbook_vol2/automatic-zoning-procedure-azp.html#local-search) · [§11.2.7.2](https://lanselin.github.io/introbook_vol2/automatic-zoning-procedure-azp.html#tabu-search-1) · [§11.2.7.3](https://lanselin.github.io/introbook_vol2/automatic-zoning-procedure-azp.html#simulated-annealing-1) · [§11.2.8](https://lanselin.github.io/introbook_vol2/automatic-zoning-procedure-azp.html#initialization-options) · [§11.2.8.1](https://lanselin.github.io/introbook_vol2/automatic-zoning-procedure-azp.html#arisel-1) · [§11.2.8.2](https://lanselin.github.io/introbook_vol2/automatic-zoning-procedure-azp.html#initial-regions) · [§11.3.2](https://lanselin.github.io/introbook_vol2/max-p-region-problem.html#implementation-13) · [§11.3.3](https://lanselin.github.io/introbook_vol2/max-p-region-problem.html#sensitivity-analysis-1)　[book22](results/book22/book22.json)

> 固定种子的 12 项跨端测试有 4 项复现原版分区。退火的可行分区与原版仍有差异。

**Arizona Counties (1990)　·　Clusters → AZP / Max-p → Worksheet**

用 ue90、INITIAL 和一阶 Queen，打开区域 3 的候选移动。再在 Max-p 中用 PO90 和下限 250000，依次加入县 12、4、10、5。

2 号县移动会断开原区域，14 号县无改善，3 号县使组内平方和降至 2.5213。前三县人口为 234253，追加第 5 县后达到 260807。

[§11.2.1](https://lanselin.github.io/introbook_vol2/automatic-zoning-procedure-azp.html#azp-heuristic) · [§11.2.1.1](https://lanselin.github.io/introbook_vol2/automatic-zoning-procedure-azp.html#illustration) · [§11.3.1](https://lanselin.github.io/introbook_vol2/max-p-region-problem.html#max-p-heuristic) · [§11.3.1.1](https://lanselin.github.io/introbook_vol2/max-p-region-problem.html#illustration-1)　[book34](results/book34/book34.json)

> 教材示例把县 7 的人口 120739 用于县 10。按真实 PO90，县 10 的人口是 77658。

**Ceará Zika　·　Clusters → AZP → Method**

先运行 SCHC 并保存 CLschc。以指定种子 123456789 依次试用 Tabu、Simulated Annealing 和 ARiSeL，再用 CLschc 作为 Initial Regions。逐步选取迁移对象并核对组内平方和。

Tabu 第 17 步和退火第 4 步分别定位 2308609 和 2303709。和初始区域相比，手动案例中有 26 个市镇重新分配。

[§11.2.2](https://lanselin.github.io/introbook_vol2/automatic-zoning-procedure-azp.html#tabu-search) · [§11.2.3](https://lanselin.github.io/introbook_vol2/automatic-zoning-procedure-azp.html#simulated-annealing) · [§11.2.4](https://lanselin.github.io/introbook_vol2/automatic-zoning-procedure-azp.html#arisel) · [§11.2.5](https://lanselin.github.io/introbook_vol2/automatic-zoning-procedure-azp.html#using-the-outcome-from-another-cluster-routine-as-the-initial-feasible-region) · [§11.2.7](https://lanselin.github.io/introbook_vol2/automatic-zoning-procedure-azp.html#search-options) · [§11.2.8](https://lanselin.github.io/introbook_vol2/automatic-zoning-procedure-azp.html#initialization-options)　[book59](results/book59/book59.json)

> 三组贪心和 Tabu 最终划分及九个初始值与原版参考一致。退火终值与教材和原版仍有差异。

**Ceará Zika　·　Clusters → AZP → Simulated Annealing**

先以 Queen 权重、Ward 法形成 12 区，保存 CLschc。切换 AZP，勾选 Use GeoDa serial search order，种子取 123456789。对比起始方案、5 次迭代和降温系数 0.8，再改用 ARiSeL 50 次或 CLschc 起步。

默认参数下组间与总离差之比为 0.414391；在本练习最后两步分别得到 0.468780 和 0.503154。点温度轨迹检查单个候选区。

[§11.2.3](https://lanselin.github.io/introbook_vol2/automatic-zoning-procedure-azp.html#simulated-annealing) · [§11.2.4](https://lanselin.github.io/introbook_vol2/automatic-zoning-procedure-azp.html#arisel) · [§11.2.5](https://lanselin.github.io/introbook_vol2/automatic-zoning-procedure-azp.html#using-the-outcome-from-another-cluster-routine-as-the-initial-feasible-region) · [§11.2.7.3](https://lanselin.github.io/introbook_vol2/automatic-zoning-procedure-azp.html#simulated-annealing-1) · [§11.2.8.1](https://lanselin.github.io/introbook_vol2/automatic-zoning-procedure-azp.html#arisel-1) · [§11.2.8.2](https://lanselin.github.io/introbook_vol2/automatic-zoning-procedure-azp.html#initial-regions)　[book83](results/book83/book83.json)

> 串行顺序按固定版本 C++ 和 Boost 验证。随机更新结果依赖编译环境和起始参数。

**Ceará Zika　·　Clusters → Max-p → Inspect construction and finalists**

依次运行人口下限 10%、5%、3% 的预设。退火时勾选 Use GeoDa serial search order，先查看最后入围方案，再选最优方案和迁移的市镇。

三组入围数为 9、178、7，最终为 6、12、19 个区域。初始与最终归属有变化的分别为 24、73、64 条。

[§11.3.1](https://lanselin.github.io/introbook_vol2/max-p-region-problem.html#max-p-heuristic) · [§11.3.2](https://lanselin.github.io/introbook_vol2/max-p-region-problem.html#implementation-13) · [§11.3.3](https://lanselin.github.io/introbook_vol2/max-p-region-problem.html#sensitivity-analysis-1)　[book87](results/book87/book87.json)

> 固定原版运行的组间与总离差之比为 0.254543、0.381629、0.437396，和教材 0.2756、0.3846、0.4389 存在差异。

**Arizona Counties (1990)　·　Clusters → Max-p → Assign enclaves**

运行亚利桑那示例，展开 Assign enclaves，点 Compare assignments。选最优方案存为 CLinit，打开 AZP，初始区域选择 CLinit，PO90 下限取 250000。

4 种分配中有 3 种达到下限。组内平方和从 7.041656 降至 5.975405。

[§11.3.1.1](https://lanselin.github.io/introbook_vol2/max-p-region-problem.html#illustration-1)　[book91](results/book91/book91.json)

> 图 11.26 只比较两个区域。用当前数据，县 10 有 77,658 人，与 12、4 合计 234,253，未达到人口下限。

| 教材原文 | 有案例的报告 |
|---|---|
| [11](https://lanselin.github.io/introbook_vol2/CHspatialpartition.html) | — |
| [11.1](https://lanselin.github.io/introbook_vol2/topics-covered-9.html) | — |
| [11.2](https://lanselin.github.io/introbook_vol2/automatic-zoning-procedure-azp.html) | — |
| [11.2.1](https://lanselin.github.io/introbook_vol2/automatic-zoning-procedure-azp.html#azp-heuristic) | [book34](results/book34/book34.json) |
| [11.2.1.1](https://lanselin.github.io/introbook_vol2/automatic-zoning-procedure-azp.html#illustration) | [book34](results/book34/book34.json) |
| [11.2.2](https://lanselin.github.io/introbook_vol2/automatic-zoning-procedure-azp.html#tabu-search) | [book59](results/book59/book59.json) |
| [11.2.3](https://lanselin.github.io/introbook_vol2/automatic-zoning-procedure-azp.html#simulated-annealing) | [book59](results/book59/book59.json) · [book83](results/book83/book83.json) |
| [11.2.4](https://lanselin.github.io/introbook_vol2/automatic-zoning-procedure-azp.html#arisel) | [book59](results/book59/book59.json) · [book83](results/book83/book83.json) |
| [11.2.5](https://lanselin.github.io/introbook_vol2/automatic-zoning-procedure-azp.html#using-the-outcome-from-another-cluster-routine-as-the-initial-feasible-region) | [book59](results/book59/book59.json) · [book83](results/book83/book83.json) |
| [11.2.6](https://lanselin.github.io/introbook_vol2/automatic-zoning-procedure-azp.html#implementation-12) | [book22](results/book22/book22.json) · [book136](results/book136/book136.json) |
| [11.2.7](https://lanselin.github.io/introbook_vol2/automatic-zoning-procedure-azp.html#search-options) | [book22](results/book22/book22.json) · [book59](results/book59/book59.json) |
| [11.2.7.1](https://lanselin.github.io/introbook_vol2/automatic-zoning-procedure-azp.html#local-search) | [book22](results/book22/book22.json) |
| [11.2.7.2](https://lanselin.github.io/introbook_vol2/automatic-zoning-procedure-azp.html#tabu-search-1) | [book22](results/book22/book22.json) |
| [11.2.7.3](https://lanselin.github.io/introbook_vol2/automatic-zoning-procedure-azp.html#simulated-annealing-1) | [book22](results/book22/book22.json) · [book83](results/book83/book83.json) |
| [11.2.8](https://lanselin.github.io/introbook_vol2/automatic-zoning-procedure-azp.html#initialization-options) | [book22](results/book22/book22.json) · [book59](results/book59/book59.json) |
| [11.2.8.1](https://lanselin.github.io/introbook_vol2/automatic-zoning-procedure-azp.html#arisel-1) | [book22](results/book22/book22.json) · [book83](results/book83/book83.json) |
| [11.2.8.2](https://lanselin.github.io/introbook_vol2/automatic-zoning-procedure-azp.html#initial-regions) | [book22](results/book22/book22.json) · [book83](results/book83/book83.json) |
| [11.3](https://lanselin.github.io/introbook_vol2/max-p-region-problem.html) | [book136](results/book136/book136.json) |
| [11.3.1](https://lanselin.github.io/introbook_vol2/max-p-region-problem.html#max-p-heuristic) | [book34](results/book34/book34.json) · [book87](results/book87/book87.json) |
| [11.3.1.1](https://lanselin.github.io/introbook_vol2/max-p-region-problem.html#illustration-1) | [book34](results/book34/book34.json) · [book91](results/book91/book91.json) |
| [11.3.2](https://lanselin.github.io/introbook_vol2/max-p-region-problem.html#implementation-13) | [book22](results/book22/book22.json) · [book87](results/book87/book87.json) |
| [11.3.3](https://lanselin.github.io/introbook_vol2/max-p-region-problem.html#sensitivity-analysis-1) | [book22](results/book22/book22.json) · [book87](results/book87/book87.json) |

<a id="v2-c12"></a>

## 2/12　检查两个分区的重叠

**Ceará Zika　·　Clusters → Validation**

比较 Ward 与 K Means，再改为 SKATER 与 K Means，选择 SKATER 的第 2 组和 K Means 的第 3 组。

前一对的调整兰德指数约 0.352，后一对约 0.062。41 个成员中有 11 个落在所选的交集。

[§12.2.1](https://lanselin.github.io/introbook_vol2/internal-validity.html#traditional-measures-of-fit) · [§12.2.2](https://lanselin.github.io/introbook_vol2/internal-validity.html#clusterbalance) · [§12.2.3](https://lanselin.github.io/introbook_vol2/internal-validity.html#join-count-ratio) · [§12.2.4](https://lanselin.github.io/introbook_vol2/internal-validity.html#compactness) · [§12.2.5](https://lanselin.github.io/introbook_vol2/internal-validity.html#connectedness) · [§12.2.6](https://lanselin.github.io/introbook_vol2/internal-validity.html#implementation-14) · [§12.3.1.1](https://lanselin.github.io/introbook_vol2/external-validity.html#adjusted-rand-index) · [§12.3.1.2](https://lanselin.github.io/introbook_vol2/external-validity.html#normalized-information-distance) · [§12.3.2.1](https://lanselin.github.io/introbook_vol2/external-validity.html#linking-cluster-maps) · [§12.3.2.2](https://lanselin.github.io/introbook_vol2/external-validity.html#cluster-match-map)　[book22](results/book22/book22.json)

**Ceará Zika　·　File → Open → Valid63.gdan → Clusters → Validation / Cluster Match Map**

在 Compare more indicators 中加上另外六组，切换 ARI 和 NID。再用 Cluster Match Map 选 SKATER 第 2 组和 K-Means 第 3 组，保存为 CL_COM。

八个分区可作 28 组比较。K-Means 和 SKATER 的 ARI 约为 0.062。两组交集为 11 个市镇，保存后可在 Table 中反查。

[§12.2](https://lanselin.github.io/introbook_vol2/internal-validity.html) · [§12.2.1](https://lanselin.github.io/introbook_vol2/internal-validity.html#traditional-measures-of-fit) · [§12.2.2](https://lanselin.github.io/introbook_vol2/internal-validity.html#clusterbalance) · [§12.2.3](https://lanselin.github.io/introbook_vol2/internal-validity.html#join-count-ratio) · [§12.2.4](https://lanselin.github.io/introbook_vol2/internal-validity.html#compactness) · [§12.2.5](https://lanselin.github.io/introbook_vol2/internal-validity.html#connectedness) · [§12.2.6](https://lanselin.github.io/introbook_vol2/internal-validity.html#implementation-14) · [§12.3](https://lanselin.github.io/introbook_vol2/external-validity.html) · [§12.3.1](https://lanselin.github.io/introbook_vol2/external-validity.html#classic-measures) · [§12.3.1.1](https://lanselin.github.io/introbook_vol2/external-validity.html#adjusted-rand-index) · [§12.3.1.2](https://lanselin.github.io/introbook_vol2/external-validity.html#normalized-information-distance) · [§12.3.2](https://lanselin.github.io/introbook_vol2/external-validity.html#visualizing-cluster-match) · [§12.3.2.1](https://lanselin.github.io/introbook_vol2/external-validity.html#linking-cluster-maps) · [§12.3.2.2](https://lanselin.github.io/introbook_vol2/external-validity.html#cluster-match-map)　[book63](results/book63/book63.json)

> 练习使用固定分区。CLinit 等结果依赖具体划分，部分与书中截图不同，详见 volume2-notes。

**Ceará Zika　·　File → Open → Valid95.gdan → Clusters → Validation**

以 K-Means 和 Ward 为前两项，在 Compare more indicators 中选择其余六个分区，勾选 Rank solutions and inspect connectivity。切换拟合度与组内连接比例，点选连通分量和最长的最短路径。

8 组分区有 28 种两两组合。SKATER 的组内连接比例最高，K-Means 的拟合度最高。练习中的一条路径经过 24 个市镇，长 23 步。

[§12.2.1](https://lanselin.github.io/introbook_vol2/internal-validity.html#traditional-measures-of-fit) · [§12.2.2](https://lanselin.github.io/introbook_vol2/internal-validity.html#clusterbalance) · [§12.2.3](https://lanselin.github.io/introbook_vol2/internal-validity.html#join-count-ratio) · [§12.2.4](https://lanselin.github.io/introbook_vol2/internal-validity.html#compactness) · [§12.2.5](https://lanselin.github.io/introbook_vol2/internal-validity.html#connectedness) · [§12.2.6](https://lanselin.github.io/introbook_vol2/internal-validity.html#implementation-14) · [§12.3.1](https://lanselin.github.io/introbook_vol2/external-validity.html#classic-measures)　[book95](results/book95/book95.json)

> 练习项目使用固定的原版串行分区。图 12.5 的示例划分与该项目不同，按图 22/82 约为 0.2683。

| 教材原文 | 有案例的报告 |
|---|---|
| [12](https://lanselin.github.io/introbook_vol2/CHclustervalidation.html) | — |
| [12.1](https://lanselin.github.io/introbook_vol2/topics-covered-10.html) | — |
| [12.2](https://lanselin.github.io/introbook_vol2/internal-validity.html) | [book63](results/book63/book63.json) |
| [12.2.1](https://lanselin.github.io/introbook_vol2/internal-validity.html#traditional-measures-of-fit) | [book22](results/book22/book22.json) · [book63](results/book63/book63.json) · [book95](results/book95/book95.json) |
| [12.2.2](https://lanselin.github.io/introbook_vol2/internal-validity.html#clusterbalance) | [book22](results/book22/book22.json) · [book63](results/book63/book63.json) · [book95](results/book95/book95.json) |
| [12.2.3](https://lanselin.github.io/introbook_vol2/internal-validity.html#join-count-ratio) | [book22](results/book22/book22.json) · [book63](results/book63/book63.json) · [book95](results/book95/book95.json) |
| [12.2.4](https://lanselin.github.io/introbook_vol2/internal-validity.html#compactness) | [book22](results/book22/book22.json) · [book63](results/book63/book63.json) · [book95](results/book95/book95.json) |
| [12.2.5](https://lanselin.github.io/introbook_vol2/internal-validity.html#connectedness) | [book22](results/book22/book22.json) · [book63](results/book63/book63.json) · [book95](results/book95/book95.json) |
| [12.2.6](https://lanselin.github.io/introbook_vol2/internal-validity.html#implementation-14) | [book22](results/book22/book22.json) · [book63](results/book63/book63.json) · [book95](results/book95/book95.json) |
| [12.3](https://lanselin.github.io/introbook_vol2/external-validity.html) | [book63](results/book63/book63.json) |
| [12.3.1](https://lanselin.github.io/introbook_vol2/external-validity.html#classic-measures) | [book63](results/book63/book63.json) · [book95](results/book95/book95.json) |
| [12.3.1.1](https://lanselin.github.io/introbook_vol2/external-validity.html#adjusted-rand-index) | [book22](results/book22/book22.json) · [book63](results/book63/book63.json) |
| [12.3.1.2](https://lanselin.github.io/introbook_vol2/external-validity.html#normalized-information-distance) | [book22](results/book22/book22.json) · [book63](results/book63/book63.json) · [book139](results/book139/book139.json) |
| [12.3.2](https://lanselin.github.io/introbook_vol2/external-validity.html#visualizing-cluster-match) | [book63](results/book63/book63.json) |
| [12.3.2.1](https://lanselin.github.io/introbook_vol2/external-validity.html#linking-cluster-maps) | [book22](results/book22/book22.json) · [book63](results/book63/book63.json) · [book139](results/book139/book139.json) |
| [12.3.2.2](https://lanselin.github.io/introbook_vol2/external-validity.html#cluster-match-map) | [book22](results/book22/book22.json) · [book63](results/book63/book63.json) |
| [12.4](https://lanselin.github.io/introbook_vol2/beyond-clustering.html) | [book131](results/book131/book131.json) |
