# 第一卷第 1–7 章课堂操作与答案核查

[English](volume1-basic-audit.en.md) · [文档首页](README.md)

按教材小节查找实验。链接指向作者原文或本仓库验收报告。范围固定在已归档的第 17–112 批，判定依据为 [教材目录](../../tests/lessons/sections.json)、各报告的 `checks` 与同号的 [验收脚本](../../tools)。本次静态核查复读已有结果，未重新驱动桌面或做性能测试。

| 判定 | 能确认的范围 |
| --- | --- |
| 教材 | 正文给出数值，或插图可直接读出数字。仅按颜色推断的选区另列。 |
| 原版 | 比较了指定版本的源代码、界面资源、计算结果或格式读回。只说明表中列出的那部分。 |
| 自验 | 使用真实数据独立重算，或核对两端、读回、撤销和联动。缺少教材直接答案时保留这个标记。 |
| 缺口 | 区分尚无功能、操作未验收以及样本或证据不足。 |

| 章节 | 报告明确关联的小节标识 / 目录标识 | 优先核查 |
| --- | --- | --- |
| 1 | 13 / 13 | 样本选择后打开的列和行键 |
| 2 | 34 / 37 | 离线替代数据、旧表格格式 |
| 3 | 29 / 31 | 2020 年人口来源、树权重读回 |
| 4 | 30 / 32 | 自定义分类跨项目恢复 |
| 5 | 13 / 15 | 动画切换排序后保持进度和选区 |
| 6 | 16 / 18 | 六分位实际每组数量 |
| 7 | 29 / 31 | 直方图前两箱的合计、教学选框边界 |

分母包含章节标题、引言和中间标题。第 2–7 章的章节标题和各章开头的概述，以及 [§2.5](https://lanselin.github.io/introbook_vol1/queries.html) 总标题未单列报告。子节有记录也可能只验证一部分操作，不能把这个比值当成功能完成率。

## 1　入门、菜单与样本

| 出处 | 验收边界 |
| --- | --- |
| [§1.1](https://lanselin.github.io/introbook_vol1/overview-of-volume-1.html)、[§1.2.1](https://lanselin.github.io/introbook_vol1/a-quick-tour-of-geoda.html#data-entry) 至 [§1.2.9](https://lanselin.github.io/introbook_vol1/a-quick-tour-of-geoda.html#cluster-analysis) | **原版** [book31](results/book31/book31.json) 对照 GeoDa 提交 `4052f761b8c694d9a40d3902f6bed6c926881c95` 的 25 个工具栏图标和顺序。**自验** 13 条入口路线覆盖数据、表格、工具、权重、地图、探索、时间、空间分析与聚类，保留选中键 35。这些启动检查没有逐项核对分析结果。 |
| [§1.3](https://lanselin.github.io/introbook_vol1/sample-data-sets.html) | **自验** [book17](results/book17/book17.json) 固定七份样本及其指纹，Carjackings 1,412 行、Ceara 184、Oaxaca 570、ItalyBanks 261、ChicagoCCA 77、ChicagoSDOH 791、Spirals 300。[book74](results/book74/book74.json) 检查课堂练习入口和返回选区。 |

下一步按样本逐个走菜单加载，比较主键、字段类型和首尾行，再检查切换练习后是否沿用旧选区。教材概述不另设虚构数值答案。

## 2　数据源、表格与查询

| 出处 | 验收边界 |
| --- | --- |
| [§2.2.1.1](https://lanselin.github.io/introbook_vol1/spatial-data.html#spatial-file-formats) 至 [§2.2.1.4](https://lanselin.github.io/introbook_vol1/spatial-data.html#point-layers) | **自验** [book82](results/book82/book82.json) 打开压缩 Shapefile，Chicago 77 个面、52,641 个顶点、1,412 个点。**教材** [book101](results/book101/book101.json) 对照 [图 2.6](https://lanselin.github.io/introbook_vol1/pics/pics02/02_6_gml.png) 的 Douglas（35）六项现有属性和 28 个可读坐标数字。教学子集缺少重复字段 `area_numbe`，最近文件只在本次会话保存。 |
| [§2.2.2](https://lanselin.github.io/introbook_vol1/spatial-data.html#tabularfiles)、[§2.2.3](https://lanselin.github.io/introbook_vol1/spatial-data.html#otherinput) | **自验** [book65](results/book65/book65.json) 检查 CSV、DBF、XLSX、ODS，包括 GDAL 和导入读回，共 38,566 项核对。[book45](results/book45/book45.json) 的 GeoPackage 以 33 和 44 个面分表，分别为 EPSG 32616、4326。[book53](results/book53/book53.json) 通过离线服务样例检验 GeoJSON 和 WFS 1.0、1.1、2.0。阶段 206 另测 Excel 97–2003 二进制工作簿、选表和文本代码。**缺口** 本地 GeoPackage 不能证明远程 PostGIS 可用。阶段 204 已在两端通过 PDOK 公开 WFS 2.0 及 GeoDa Center GeoJSON 实测。 |
| [§2.3.1](https://lanselin.github.io/introbook_vol1/creating-spatial-layers.html#pointfromcoord) 至 [§2.3.2](https://lanselin.github.io/introbook_vol1/creating-spatial-layers.html#grid) | **自验** [book97](results/book97/book97.json) 以 1,412 条案件坐标生成点，并在重开项目后核对 EPSG 3435 美国测量英尺和 4326 经纬度。[book77](results/book77/book77.json) 生成 50 格，其中 19 格无案，最大 246。 |
| [§2.4.1.1](https://lanselin.github.io/introbook_vol1/table-manipulations.html#varproperties) 至 [§2.4.1.4](https://lanselin.github.io/introbook_vol1/table-manipulations.html#operations-on-the-table) | **自验** [book18](results/book18/book18.json)、[book57](results/book57/book57.json)、[book104](results/book104/book104.json) 验证显示精度、日期时间转换和选择置顶。[book109](results/book109/book109.json) 删除 3 列并撤销，列数 232 → 229 → 232，恢复 231 个单元格，`TOT_POP` 显示为 21,325。 |
| [§2.4.2.1](https://lanselin.github.io/introbook_vol1/table-manipulations.html#special-functions) 至 [§2.4.2.5](https://lanselin.github.io/introbook_vol1/table-manipulations.html#datetimefunctions) | **原版与自验** [book96](results/book96/book96.json) 对应五种转换的 385 个数，核对 8,472 个日期时间提取值和 385 个双变量结果。固定种子的 Shuffle 验证重放，未主张和原版生成同一排列。[book104](results/book104/book104.json) 另查排序后的 ENUMERATE。 |
| [§2.4.3](https://lanselin.github.io/introbook_vol1/table-manipulations.html#tablemerge) | **教材** [book105](results/book105/book105.json) 对照图 2.23 的 10 行 × 9 列，坐标仅精确到图上六位小数。**自验** 由官方已合并版本拆分并打乱输入重组，未取得原书独立 CSV。DBF 列名有 10 字符限制。 |
| [§2.5.1](https://lanselin.github.io/introbook_vol1/queries.html#selectiontool) 至 [§2.5.4.3](https://lanselin.github.io/introbook_vol1/queries.html#saveselectedvar2) | **教材** [book104](results/book104/book104.json) 复现图 2.25 的 11 月 207 起。**自验** 11 月 21 日 16 起，11–12 月共 356 起，非 11 月 1,205 起。[book57](results/book57/book57.json) 核对变量写回及撤销保留选区，[book18](results/book18/book18.json)、[book29](results/book29/book29.json) 检查导出后重读，包括 GeoPackage 和 Shapefile。 |

**优先补证据**　找回图 2.23 两份原始输入时对主键、字段别名和未截断数值重新核对。编码选择、新增变量位置和计算器覆盖已有列另有 [编码](../../tests/integration/scenarios/text-encoding.cjs)、[位置](../../tests/integration/scenarios/result-column.cjs)、[覆盖](../../tests/integration/scenarios/confirm-replacement.cjs) 操作脚本，在本次归档边界之外。下一轮增加包含重音的键、重复行、取消覆盖与撤销后逐列比对。

## 3　投影、几何和多图层

| 出处 | 验收边界 |
| --- | --- |
| [§3.2.1](https://lanselin.github.io/introbook_vol1/projections.html#coordinate-reference-system-crs) 至 [§3.2.3](https://lanselin.github.io/introbook_vol1/projections.html#reprojection) | **自验** [book89](results/book89/book89.json)、[book97](results/book97/book97.json) 对照 Chicago 首点，EPSG 3435 为约 1,171,154、1,859,576 美国测量英尺。回读覆盖 32616、4326、3857、3435 这些样例，不外推到所有投影。 |
| [§3.3.1](https://lanselin.github.io/introbook_vol1/points2polygons.html#centroid) 至 [§3.3.2.1](https://lanselin.github.io/introbook_vol1/points2polygons.html#thiessen-polygons-options) | **教材** [book93](results/book93/book93.json) 对照 [图 3.6](https://lanselin.github.io/introbook_vol1/pics/pics03/03_6_centers_table.png) 读出 40 个六位小数。**自验** 77 个区共 308 个重心和平均中心坐标、77 个 Thiessen 面以及案件中 32 条重复点记录。 |
| [§3.4.1](https://lanselin.github.io/introbook_vol1/minspantree.html#concept) 至 [§3.4.2](https://lanselin.github.io/introbook_vol1/minspantree.html#minimum-spanning-tree-options) | **教材** [book49](results/book49/book49.json) 复原图 3.11–3.15 的九点、36 对距离与顺序 1、2、4、5、6、7、8、9、3。**自验** 阈值约 29.154759，八边合计约 144.049417。Chicago 77 个区得到 76 条边。**缺口** 此批没有通过实际 UI 将导出的树权重再交给权重管理器核对。 |
| [§3.5.1](https://lanselin.github.io/introbook_vol1/aggregation.html#dissolve) 至 [§3.5.2](https://lanselin.github.io/introbook_vol1/aggregation.html#tableaggregate) | **教材差异** [book85](results/book85/book85.json) 按 9 个区汇总。77 个社区、2000 年人口 2,895,668 和 2010 年人口 2,695,598 均吻合。[图 3.18](https://lanselin.github.io/introbook_vol1/pics/pics03/03_18_chicagodistricttable.png) 的 2020 年总和为 2,708,522，当前官方样本为 2,708,500，按区号排序的样本减图值为 −4、−2、−2、−1、−3、−3、−2、−1、−4。保留差额 −22，原因待核查。 |
| [§3.6.1](https://lanselin.github.io/introbook_vol1/multilayer.html#loadmultiplelayers) 至 [§3.6.3](https://lanselin.github.io/introbook_vol1/multilayer.html#selection-in-multiple-layers) | **自验** [book81](results/book81/book81.json) 按[图 3.23](https://lanselin.github.io/introbook_vol1/pics/pics03/03_23_selectoncomm.png)高亮范围读取 14 个区，关联 297 起案件。区号由图示判读，正文未给出清单。当前支持显式切换活动层，与原版默认首层操作有别。 |
| [§3.7.1](https://lanselin.github.io/introbook_vol1/spatialjoin.html#spatial-assign)、[§3.7.2](https://lanselin.github.io/introbook_vol1/spatialjoin.html#spatial-count) | **教材与自验** [book61](results/book61/book61.json) 空间匹配 1,409 起，`SA = −1` 三起为 12008441、12202245、12206880。另测重叠匹配和空值，区 18、47 没有案件。 |
| [§3.8.1](https://lanselin.github.io/introbook_vol1/linkedmultilayer.html#specifying-an-inter-layer-linkage)、[§3.8.2](https://lanselin.github.io/introbook_vol1/linkedmultilayer.html#visualizing-linked-selections) | **自验** [book19](results/book19/book19.json)、[book57](results/book57/book57.json) 按属性 `Commu_Area` 关联 1,412 起，首三起 → 区 26、31、68 → 反选 117 起，11 月 207 起 → 55 区。按键关联可包含空间未命中点，不能混用上行的 1,409。图 3.30 未列明全部键。 |

**优先补证据**　先锁定图 3.18 所用 2020 年人口列和版本，再比较各社区差异。权重往返独立检查 9 个节点、8 对无向边及距离，拒绝重复键和坐标单位混用。

## 4　专题图与分类

| 出处 | 验收边界 |
| --- | --- |
| [§4.2.1](https://lanselin.github.io/introbook_vol1/eda2esda.html#eda) 至 [§4.2.4](https://lanselin.github.io/introbook_vol1/eda2esda.html#linking-and-brushing) | **自验** [book73](results/book73/book73.json)、[book86](results/book86/book86.json) 联合后文空间分析交叉检查 Oaxaca，均值 53.382986、中位数 56.874593。高高象限 233 个区，其中显著 42 个。高低象限按数据得 108 个，与[§16.4](https://lanselin.github.io/introbook_vol1/clustersandoutliers.html) 正文的 106 有差异，不能把象限数当成显著数。 |
| [§4.3.1](https://lanselin.github.io/introbook_vol1/thematic-maps-overview.html#choropleth-map) 至 [§4.4.3](https://lanselin.github.io/introbook_vol1/commonclassifications.html#natural-breaks-map) | **教材与自验** [book19](results/book19/book19.json)、[book47](results/book47/book47.json)、[book73](results/book73/book73.json) 对照图 4.3–4.7。`housing` 五分位人数为 37、36、38、37、36。第 74–111 位包括 4 个 0.823 和 3 个 0.84，同值整体分入同一组。等距分类为 8、21、75、73、7，自然断点为 9、36、66、67、6。 |
| [§4.5.1](https://lanselin.github.io/introbook_vol1/mapoptions.html#maplegend) 至 [§4.5.6](https://lanselin.github.io/introbook_vol1/mapoptions.html#other-map-options) | **原版** [book106](results/book106/book106.json) 核对 27 套配色。**自验** [book33](results/book33/book33.json) 检查图例、缩放与导出 900 × 600 的 PNG、BMP、SVG 和分辨率参数。[book39](results/book39/book39.json) 的 Fortaleza 使用离线 Natural Earth，透明度 69%、40% 对应不透明度 31%、60%。未检验远程底图服务。 |
| [§4.6.1](https://lanselin.github.io/introbook_vol1/customclassification.html#category-editor) 至 [§4.6.3](https://lanselin.github.io/introbook_vol1/customclassification.html#customprojectfile) | **教材与自验** [book19](results/book19/book19.json)、[book47](results/book47/book47.json) 使用断点 0.4、0.6、0.8、0.9，`sanitation` 计数 0、75、95、12、2，`infra` 为 16、139、28、1、0。[book19](results/book19/book19.json) 分类保存验证 184 个代码，UI 直接读表只查前 100 行。[book98](results/book98/book98.json)、[book102](results/book102/book102.json) 的原版 `.gda` 交换限于一个 GeoJSON 图层和用户分类，未覆盖完整项目语义。 |

下一步用同一组边界和空值分别保存原版 `.gda` 及本项目 `.gdan`，重开后比较全部行键、分类、颜色和标签，分别标注支持的字段。

## 5　极值、分类变量、变形图与动画

| 出处 | 验收边界 |
| --- | --- |
| [§5.2.1](https://lanselin.github.io/introbook_vol1/extremevaluemaps.html#percentile-map) 至 [§5.2.3](https://lanselin.github.io/introbook_vol1/extremevaluemaps.html#standarddeviationmap) | **自验** [book19](results/book19/book19.json) 检查百分位类别 2、16、74、74、16、2，标准差类别 8、18、61、78、15、4。箱形图倍数 1.5 时低、高端极值分别 6、1，倍数 3 时均为 0。 |
| [§5.3.1](https://lanselin.github.io/introbook_vol1/mapcategoricalvars.html#uniquevalues) 至 [§5.3.2.2](https://lanselin.github.io/introbook_vol1/mapcategoricalvars.html#multiple-categories) | **教材与自验** [book36](results/book36/book36.json) 的 184 个市中有 32 个 Zika 阳性，两变量均为 1 的有 17 个，均为 0 的有 115 个，另 52 个不一致。[图 5.7](results/co-location/co-legend141.png) 的图例按 Others、0、1 排列。图 5.8 的两幅原变量地图各有 32、54 个阳性。Desktop MCP 和 WebMCP 逐行核对了仅突出编码 1 的结果并保存新列。 |
| [§5.4.1](https://lanselin.github.io/introbook_vol1/cartogram.html#principle)、[§5.4.2](https://lanselin.github.io/introbook_vol1/cartogram.html#creating-a-cartogram) | **原版** [book60](results/book60/book60.json) 对照 C++ 的 100 和 200 次迭代，184 个圆的位置变化均可复算。图 5.10 的 Baixio（2301802）由图示推断，未当作作者明示的键。 |
| [§5.5](https://lanselin.github.io/introbook_vol1/mapanimation.html) | **教材** [book19](results/book19/book19.json) 在图 5.11–5.12 的 `sanitation` 阈值 0.536 处累计选择 21 个区，并同步显示在 `infra`。**自验** 关闭累计只选 2301208。[Map Movie](results/movie-seek/movie-cutoff141.png) 的 `movieSeek` 用 Desktop MCP 与 WebMCP 验证直接阈值、降序、184 条全选及保留手动选区的跨层恢复。单元测试覆盖循环边界。[单字段 Animation 对照](classic-ui-audit.md#animation)已验证两端从第 2 帧倒放到第 1 帧，暂停、恢复后循环至第 184 帧。旧版的实际播放速率仍待核对。 |

**优先补操作**　在第 21 帧切换升降序，保持当前名次并重新核对两图、总选区及表中每一个键。跳到首尾逐步进退，区分手动跳转与自动播放，检查暂停后无多余选择提交。

## 6　率、相对风险和经验贝叶斯平滑

| 出处 | 验收边界 |
| --- | --- |
| [§6.2.1](https://lanselin.github.io/introbook_vol1/choropleth-maps-for-rates.html#spatially-extensive-and-spatially-intensive-variables) 至 [§6.2.2.1](https://lanselin.github.io/introbook_vol1/choropleth-maps-for-rates.html#ratesintable) | **原版与自验** [book20](results/book20/book20.json) 的 1,472 个计算值有 C++ 参照。[book36](results/book36/book36.json) 在人口、密度、GDP、人均 GDP 四图分别查得高端异常值 10、13、25、18 个，后两图共同异常 17 个。人均 GDP 的原始列只保留三位小数。 |
| [§6.3.1](https://lanselin.github.io/introbook_vol1/excess-risk---smr---lq.html#relative-risk) 至 [§6.3.2.1](https://lanselin.github.io/introbook_vol1/excess-risk---smr---lq.html#saving-and-calculating-excess-risk) | **教材与自验** [book30](results/book30/book30.json)、[book64](results/book64/book64.json) 以 GDP 合计 77,865,442 除以人口 8,452,380 生成参考率。相对值超过 1 的有 9 个，最大为 Quixeré（2311504），实算 4.343995912，按教材保留两位为 4.34。 |
| [§6.4.1](https://lanselin.github.io/introbook_vol1/ratesmoothing.html#varianceinstability) 至 [§6.4.3.2](https://lanselin.github.io/introbook_vol1/ratesmoothing.html#EBintable) | **原版与教材** [book20](results/book20/book20.json)、[book30](results/book30/book30.json)、[book64](results/book64/book64.json) 验证 2,262 例 / 8,904,459 人，约每十万人 25.4 例。152 个市原始率为零。Guaramiranga 人口 3,720，粗率为零，经验贝叶斯平滑后每十万人 5.547721333 例。图 6.9 的三市组合用可重复的选区检验，正文没有明确逐一列名。 |

**教材差异**　[§6.4.3](https://lanselin.github.io/introbook_vol1/ratesmoothing.html#empirical-bayes-smoothed-rate-map) 正文称每类 31 或 32 个。184 个市分成六类，即使每类 31 个也需要 186 个。[计算测试](../../tests/integration/rate-maps.cjs) 给出平滑后 31、30、31、31、30、31，粗率为 0、0、0、152、1、31。自动验收应同时守住总数 184、零值并列和各组行键。下一轮直接导出每一类并与计数核对。

## 7　单变量分布、散点图与空间异质性

| 出处 | 验收边界 |
| --- | --- |
| [§7.2.1.1](https://lanselin.github.io/introbook_vol1/analyzing-the-distribution-of-a-single-variable.html#histogram-basics) 至 [§7.2.1.4](https://lanselin.github.io/introbook_vol1/analyzing-the-distribution-of-a-single-variable.html#linkmaphistogram) | **教材差异** 图 7.6 附文把最低两箱选中数写成 73。[book68](results/book68/book68.json) 从 570 个 Oaxaca 市的样本重算，九箱为 26、73、123、191、80、42、16、15、4。第二箱单独为 73，前两箱合计 99。 |
| [§7.2.2.1](https://lanselin.github.io/introbook_vol1/analyzing-the-distribution-of-a-single-variable.html#implementation-1) 至 [§7.2.2.3](https://lanselin.github.io/introbook_vol1/analyzing-the-distribution-of-a-single-variable.html#boxplotoptions) | **教材与自验** [book20](results/book20/book20.json)、[book30](results/book30/book30.json) 核查 `c_ptot12` 上端异常值，倍数从 1.5 改成 3 后由 15 降至 5。 |
| [§7.3.1](https://lanselin.github.io/introbook_vol1/scatterplot.html#scatplotbasics) 至 [§7.4.1.3](https://lanselin.github.io/introbook_vol1/scatter-plot-matrix.html#lowess-scatter-plot-matrix) | **原版与自验** [book20](results/book20/book20.json)、[book110](results/book110/book110.json) 使用 `ppov_20` 区间 35 至 77.3，分成 206 和 364 个，Chow 统计量 3.2539、p 值 0.039345267，选中组斜率 p 值 0.541814，全体相关系数 0.301412。矩阵检查 12 个有方向的回归，10 个显著，另查四组 LOWESS 参数。 |
| [§7.5.1](https://lanselin.github.io/introbook_vol1/spatialheterogeneity.html#averageschartcross) 至 [§7.5.2.2](https://lanselin.github.io/introbook_vol1/spatialheterogeneity.html#map-brushing-and-scatter-plot) | **教材与自验** [book20](results/book20/book20.json)、[book43](results/book43/book43.json) 按 `Region = 8` 分成 121 和 449 个，两组均值 17.65、29.09，F 为 64.992716。移动刷选的六组选中数为 213、215、87、93、77、33，选框边界从插图推断。 |

**优先补证据**　把单选第二箱、两箱合选和取消第一箱连成一次操作，逐次核对 73 → 99 → 73 的行键。对于由图示推断的选框，保留数据空间边界并检查边界内外最近两行，防止只固定计数却换了样本。
