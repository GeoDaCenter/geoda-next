# 多图层项目与跨端复核

[English](projects.en.md) · [文档首页](README.md)

[运行说明](../../README.md) · [桌面地图回读](results/guerry-layers.png) · [M3 数据](results/m3.json) · [M4 首批数值](results/m4-start.json)

## 在两端打开同一个项目

1. 用桌面工具栏的 **Open** 打开 Guerry，或在 Web 工作区使用默认样例。用 **+ Layer** 叠加另一个文件。CSV 预览可选分隔符、唯一 ID 和坐标列。没有坐标时保留表格和图表，停用该层的地图拾取。
2. 下拉菜单最上面一项显示在最前面。箭头调整图层顺序，Show 控制可见性，滑块调整透明度。用滚轮围绕鼠标缩放，Fit 回到所有空间图层的共同范围。两端默认使用六块 MapLibre 西欧示例 MVT。超出范围时，默认只显示分析图层。点击地图工具栏 **Base Map**，或右键 **Basemap…**，选择 **Natural Earth · World** 即可离线查看海岸、河流和地名。按[教材 §4.5.3](https://lanselin.github.io/introbook_vol1/mapoptions.html) 在 Ceará 上把 **Change Map Transparency** 从 0.69 改到 0.40，点击 **Apply**。透明度只影响底图打开时的活动图层，关闭底图会恢复图层自身的不透明度。
3. 活动层决定地图拾取、散点、直方图和表格使用的行。每一层单独保留选区和专题设置。相同 ID 可以出现在不同层中，切换图层不会自动连接同名 ID。图层遮挡时可以隐藏上层或调整顺序。
4. 使用 **File → Save Project** 或工具栏的 **Save** 保存单个 DuckDB 文件 `.gda`。浏览器会下载同一格式。把文件移到空目录，在另一端用 **Open → File → Browse** 直接打开。无需拷贝原始数据文件或权重文件。分享前请检查全部图层，包括隐藏的图层和字段。

地图工具栏提供[可编辑色带、离线道路和四套在线主题](map-tools.md)。项目保留主题选择，重新打开后可手动恢复联网。

## GeoDa Next 项目数据库

| 文件 | 如何使用 |
| --- | --- |
| GeoDa Next 的 DuckDB `.gda` | 默认格式。保存当前加载的数据、几何、行键、字段类型与编辑结果，保留地图及联动状态。 |
| 较早的 GeoDa Next `.gdan` | 用 **Open** 直接打开，再用 **Save** 写成新的数据库。 |
| 原版 GeoDa 的 XML `.gda` | 通过 **Open → File** 拖入或浏览选择项目、单个 GeoJSON 和引用的 GAL 或 GWT 文件。也可先选项目，再按提示补齐文件。支持自定义分类及每期都有数值字段的时间组，初次导入从首期开始。项目设置与权重合计上限为 256 KiB。 |
| 交给原版 GeoDa 的 XML | 用 **File → Export Legacy GeoDa XML** 导出单层分类和时间组。请另存同名 GeoJSON。XML 不包含当前选区、数据和权重，原版 GeoDa 无法直接打开新数据库。 |

新格式保留活动图层、图层顺序、透明度、可见性、跨层关联、每层选区、主题分类、地图视角、底图、地图工具、权重、时间组和当前期。已提交的 Moran 与 LISA 分析按保存的配置重新计算。属性表保存排序、分页、列序、隐藏列及列宽。影响字段索引的编辑和分析变化会重置表格布局。

每个图层可保存最多 16 个已配置的独立窗口。切换或重排图层时，窗口和选区仍属于原图层。多变量图和聚类结果按变量及参数重算，自动恢复上限为 1,000 行和 32 个变量。独立窗口的位置和大小会适配当前屏幕。若保存时所有独立窗口排成一行，重开时会在能容纳各窗口最小宽度的情况下保持并排，原先叠放的窗口不会被自动平铺。在线底图需重新授权。可恢复的图种列在[试用范围](teaching-preview.md#窗口和表格)。

保存的是加载并编辑后的数据。原始文件的字节、撤销历史、临时置顶顺序、主窗口位置、未提交的对话框内容和 SQL 编辑器临时表不在快照中。项目最多 20 层，内核快照上限 384 MiB，数据库上限 512 MiB。读写时需要额外内存。

### 用 DuckDB 查看数据

数据库版本 1 由三个表组成。`gda_project` 记录版本和全局设置，`gda_layers` 每层一行，`gda_features` 每条观测一行。行号从 0 开始。属性数组的顺序见图层设置中的 `dataset.columns`，属性和几何使用 JSON 文本。几何使用内核快照的结构。建议只读查询，直接改表会破坏内核校验和。

```sql
SELECT layer_id, layer_name, count(*) AS observations
FROM gda_layers JOIN gda_features USING (layer_id)
GROUP BY layer_id, layer_name
ORDER BY layer_id;

SELECT slot, row_key, attributes, geometry
FROM gda_features WHERE layer_id = 0 ORDER BY slot LIMIT 3;
```

桌面端先在临时目录生成数据库，再读回并逐字节核对内核快照，最后同步临时文件并重命名到目标路径。浏览器在独立 Worker 中生成数据库，通过同样的回读检查后下载。两端打开时先检查表结构、版本、记录数和行序，再交由 Rust 校验数据和状态。失败时保留当前项目。

### 跨端验证

- [完整项目往返](results/book138/book138.json)使用 85 条 Guerry 记录和 125 条中文测试数据。在桌面把源文件移走，单独重开项目，检查[第二页的选中行](results/book138/table138.png)。浏览器打开同一项目后切换到平移工具并选中另一条记录，重新保存，再由桌面打开验证。
- [旧 XML 导入与导出](results/book137/book137.json)检查[时间组切换](results/book137/timePlayer137.png)和[两种权重](results/book137/weights22137.png)。[回归脚本](../../tests/integration/project-db.cjs)检查行键顺序、权重数值、错误输入和写入失败时的恢复。
- Chicago 示例包含 77 个社区和 1,412 条事件。重开后仍选中 207 条记录，联动 55 个社区。查看[地图](results/project-db/Chicago-Map.png)、[工具栏](results/project-db/Chicago-toolbar.png)、[表格](results/project-db/Chicago-table.png)、[散点图](results/project-db/Chicago-Scatter.png)和[直方图](results/project-db/Chicago-Histogram.png)。

## 格式与恢复

- 支持带表头的 UTF-8 CSV、TSV，可用逗号、分号、制表符或竖线分隔。引号、转义双引号、跨行字符串和 BOM 均有测试。空白字段为缺失值。保留前导零 ID，缺省行键按输入顺序生成。至少需要一列数值，只有一列数值时散点两轴都取该列。指定坐标后，坐标缺失或无效将取消本次导入。
- GeoJSON、Shapefile 和空间 CSV 共用投影转换，支持 EPSG 4326、3857 和 WGS84 UTM 南北各 60 个分区。XY 按经度、纬度或东、北顺序输入。项目记录源坐标系，几何保存为 WGS84，渲染时投到 Web Mercator，原始属性列保留源单位。地图纬度范围约为南北 85.05° 之间。
- [内核快照](../../crates/core/src/project.rs)和[数据库读写](../../apps/shared/project-db.ts)共同定义恢复规则。单层 CRC32 用于发现数据损坏。Web Worker 的崩溃恢复依赖内存中的快照和最后一次确认的选择，无法替代主动保存。

## 可复现验证

使用 `npm run test:m3`。脚本先执行共享内核、Wasm、真实窗口和 24 个[原有检查点](parity.md)。如 PATH 中有 ogr2ogr，还会对原版 Shapefile 和 GeoJSON 各 44,461 个顶点独立重投影。这次两种文件转回经纬度的最大误差分别为 2.132 × 10⁻¹⁴ 度和 6.054 × 10⁻¹¹ 度。

[测试夹具](../../tests/integration/prepare_layers.py)取 Guerry 的 85 行、26 列属性，倒序写入 CSV。每个面的第一个顶点转换为 EPSG 3857 点坐标，仅供投影测试。另加一列含 29 个缺失的数字和一列带引号、分隔符及换行的文本。桌面通过真实 CSV 预览导入，浏览器独立解析同一文件。两端的坐标最大差约 7.11 × 10⁻¹⁵ 度。

| 验证 | 结果 |
|---|---|
| 桌面 → Web | 两个图层、面选区 19 行、点选区 1 行，原样重存字节一致 |
| 四视图发起刷选 | 巴黎 1 行、散点 19 行、直方图 12 行、表格 1 行，逐键、逐箱、OLS 和图例一致 |
| Web 编辑和 Worker 重启 | 变更变量、自然断点、两层选区、透明度、相机和底图后，重启前后项目字节一致 |
| Web → 桌面 | 重存字节一致，点层恢复 01，面层恢复 29、30、42、56、79、81、82，断点 13945、19602、26747 |
| 渲染 | Metal 与 Chrome 各自读取实际像素。另测 12 种图层合成情况，Chrome 重开项目后的完整颜色缓冲区摘要一致 |

[验收程序](../../tests/integration/check-layer-parity.cjs)会检查上述结果与原始属性、几何和独立回归参照。测试通过后，在输出的 `runs/parity-*/` 下可以找到 `Guerry.gdan` 双图层示例、`Guerry-map.png`、传输文件及报告。输入由测试代码驱动，原生文件对话框、手工下载及物理鼠标延迟不在这组验证中。

## 自动进入 M4

[入口脚本](../../tests/integration/m4-reference.sh)核对 M3 通过标记和回读项目 SHA-256。原生 Rust 和 Chrome Worker 分别加载回读的项目，从面层重建 Queen 和 Rook 权重。原生端另测 GAL 读写。这里只开放了计算内核、命令行示例和 Worker 消息。

Queen 使用精确共享顶点，Rook 使用方向无关的完整共边。按二进制邻接行标准化，孤岛的空间滞后为零。全局 Moran’s I 使用全部行计算均值与方差，用 n/S₀ 修正。拒绝行键顺序不匹配、缺失数值和常量变量。没有做容差吸附或拓扑修复。Guerry 部分原始面在 GEOS 有效性检查中未通过，因此结果仅适用于这里明确指定的顶点和边规则。

[独立 Python 参照](../../tests/integration/weights.py)直接读取原始 GeoJSON，以十进制坐标逐对比较，用分数计算统计量。两种权重在本样本中相同，均有 420 条有向邻接，每行 2 至 8 个邻居。另有只共享角点的单元测试区分两种规则。85 个空间滞后与参考值相同，Litercy 全局 Moran’s I 约为 0.717605262809136，绝对误差约 1.11 × 10⁻¹⁶。随后的[空间分析工作区](spatial.md)加入了置换、Local Moran、权重管理界面和联动制图。
