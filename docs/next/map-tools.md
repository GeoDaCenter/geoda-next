# 地图窗口和 AI 操作

[English](map-tools.en.md) · [文档首页](README.md)

桌面和 Web 都可右键点击地图，选择 **Layers & style…** 切换地图变量、分类和活动图层。地图工具栏保留图层、平移、框选、缩放、全图和底图等操作。Web 主地图右上角的 × 只关闭该地图，选择 **Map → Show Map** 可恢复。散点图和直方图分别在各自窗口选择变量。同一工作区的多张地图继续共用视角和当前工具。

[地图和工具栏](results/map141/dark.png) · [下拉色带](results/map141/picker141.png) · [色带编辑](results/map141/palette141.png) · [底图主题](results/map141/basemap141.png)

## 配色和底图

- 点击图例上的 ⋮ 或右键选择 **Legend Options…**，在 **Color scheme** 中展开下拉列表。24 套预设分为 GeoDa 原版、顺序色、发散色和分类色。可搜索名称或分组，用方向键预览选项，按 Enter 选择或 Esc 收起。也可以逐个编辑色块。支持 2 到 10 类。反转时保留缺失值颜色和分类断点。点击 **OK** 应用，**Cancel** 放弃。
- **Base Map** 提供离线世界轮廓、西欧示例瓦片和带公路、边界及地名的 Natural Earth 区域底图。离线道路经过简化，适合区域浏览。
- 选择 Positron、Liberty、Bright 或 Dark，然后点击 **Apply**。预览是示意图。MapLibre GL JS 从 [OpenFreeMap](https://openfreemap.org/quick_start/) 请求样式、矢量瓦片、字体和图标，范围会透露地图的大致位置。应用不向瓦片提供商上传属性表或自有几何。底图数据来自 [OpenMapTiles](https://openmaptiles.org/) 和 [OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright)。
- 在线底图由两端共用的 MapLibre 渲染器生成。相机停止移动后，应用按 Web Mercator 坐标合成最新底图和 GPU 专题图。瓦片加载期间或连接不可用时显示 Natural Earth，连接恢复后自动重试。在线图像是有限范围的栅格快照，极宽的视口或导出尺寸可能在边缘显示离线底图。导出文件保留已加载的在线图像和署名。
- 项目保存主题、透明度和颜色。重新加载后先显示离线底图，点击 **Connect to OpenFreeMap** 恢复联网。瓦片和联网授权不写入项目。

## 桌面 MCP

正常启动时关闭接口。需要 AI 操作时，在仓库中运行 `npm run start:maps` 或 `./GeoDa\ Next.command --map-mcp`，打开要操作的项目。在支持 MCP stdio 的客户端中注册下列命令，将路径改为本机检出位置。Node 使用 24 或更高版本。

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

适用于 Codex 的 TOML 示例

```toml
[mcp_servers.geoda-next]
command = "node"
args = ["/path/to/geoda-next/tools/map-mcp.cjs"]
```

适配器通过当前用户私有目录下的 Unix socket 操作已开启接口的桌面会话。多个会话时用环境变量 `GEODA_MAP_PID` 指定进程号。允许访问此目录的同用户本地程序也能调用地图工具。关闭应用即停止服务。

## WebMCP

页面在支持 [WebMCP](https://developer.chrome.com/docs/ai/webmcp) 的浏览器自动注册同名工具。开发测试可在 Chrome 中启用 `chrome://flags/#enable-webmcp-testing` 并重启浏览器。使用支持 WebMCP 的客户端访问已打开的工作区。无此接口时，所有图形控件仍可用。

| 工具 | 调用参数示例 | 作用 |
| --- | --- | --- |
| `geoda_map_state` | `{}` | 获取字段、分类、色带、图层、相机、工具、图例、底图和可用来源 |
| `geoda_map_window`（仅 WebMCP） | `{"visible":false}` | 关闭主地图，保留项目、选择和其他视图。传 `true` 重新显示，传 `{}` 查询。界面中可用 Map → Show Map 重开 |
| `geoda_map_legend` | `{"position":[0.75,0.4],"width":287,"precision":2,"background":"#f7f0ed","scientific":true}` | 调整当前图层的图例。位置为水平和垂直可移动距离的比例，范围 0–1。`width` 为 140–480 逻辑像素，传 `0` 恢复自动宽度。传 `{"dock":true}` 恢复左侧停靠。也可设置 `outlines` 和 `outline` |
| `geoda_map_palette` | `{"preset":"lagoon","reverse":true}` | 选择色带，也可用 `colors` 传入与有效类数相同的十六进制颜色数组 |
| `geoda_map_basemap` | `{"source":"dark","online":true,"transparency":35}` | 切换主题。离线可用 `atlas`、`earth` 或有覆盖时的 `maplibre`，用 `none` 关闭 |
| `geoda_map_view` | `{"camera":[0.5,0.5,2]}` | 设置归一化中心和 1 到 24 倍缩放，也可指定 `tool` 或 `fit`。单独传 `{"statusBar":false}` 隐藏地图底部的选择状态栏，用 `geoda_map_state` 读取 `statusBar` |
| `geoda_map_layer` | `{"index":0,"opacity":0.7}` | 按从零开始的图层索引设置不透明度或 `visible`。附加层可用同一索引和工作区返回的 `layerId` 另设 `radius`（点半径 1–32）、`fill`、`outline`、`outlines` 或 `boundary`（仅面外边界），`resetStyle:true` 恢复默认样式及不透明度 |

先读状态，按可用来源和类别数提交修改。在线主题需显式传入 `online: true`。返回的设置表示地图引擎已接受修改，在线瓦片异步加载，可再读取状态中的 `tiles`。新增地图命令时同时更新 [共享声明和校验](../../apps/shared/mapCommands.mjs) 和 [双端测试](../../tests/integration/map-automation.cjs)。

## 工作区和联动窗口

常规启动时先调用 `geoda_workspace_state`。返回 `empty: true` 时可按 `samples` 选择内置数据，也可以在界面打开项目。关闭项目后，旧的 `epoch` 和窗口标识失效。示例中的版本号应替换成当前值。工具不能通过打开示例覆盖已打开的项目。

这些[工作区工具](../../apps/shared/workspaceCommands.mjs)共用上述连接方式。启用后，客户端可以读取打开图层的属性、修改单元格、改变选区及开关分析窗口。请为可信客户端启用。接口不接受文件路径、SQL 或任意脚本。写入只改变内存中的项目，用户可在应用中保存。下表中的版本和窗口 ID 仅为示例。

| 工具 | 调用参数示例 | 作用 |
| --- | --- | --- |
| `geoda_workspace_state` | `{}` | 返回数据版本、选区版本、行数、字段、时间组和各窗口 ID、就绪状态、变量及设置。`layers` 含各层 `visible` 和 `selectedCount`（本层选区）。切层后可传 `{"epoch":"8"}` 限定读取新版本，或 `{"epoch":"8","revision":"3"}` 同时限定选区。读取期间选区发生变化会报错，避免将旧行键与新窗口混用 |
| `geoda_layer_add` | `{"epoch":"7","format":"kml","layer":"Schools"}` | 在添加图层窗口预选格式和图层，由用户选择文件并确认。KML、GeoPackage、SQLite 和 File Geodatabase 支持 layer。示例数据可单独用 name 指定 |
| `geoda_layer_activate` | `{"epoch":"7","index":0,"layerId":"7@0"}` | 用工作区里的图层序号和 ID 切换数据，恢复该层的窗口。切换后重新读取窗口 ID。添加覆盖层可能改变顺序，按当前列表取得 `index` 和 `layerId` |
| `geoda_calculator` | `{"epoch":"7","op":"normal","seed":383,"resultGroup":"p_CAR"}` | 预览现有时间组各期结果。单、双变量和日期计算中用组名按时期匹配，物理字段名固定为指定列。`geoda_spatial_lag` 和 `geoda_rate_calculate` 也支持 `resultGroup`。仅另传 `confirm` 等于组名才覆盖整个组，跳过空时期，可一次撤销。新建单列用 `field`，正态或均匀随机可指定 `integer:true` 向零截断。默认使用经典 MT19937，旧版 Next 教案使用 `stream:"splitmix"`。 |
| `geoda_table_preview` | `{"epoch":"7","filter":"missing","search":"102"}` | 只读当前 Calculator、Merge 或 Join 的待写入值。每页 100 行，下一页传 `page` 为 1 和第一页返回的 `previewId`。搜索按行键部分匹配。替换时还可筛选 `changed`、`cleared` 和 `filled`，`before` 显示原值。关闭或重新生成预览后原 ID 失效。 |
| `geoda_open_sample` | `{"name":"Oaxaca"}` | 仅在空工作区打开内置示例，返回新 epoch。名称见空工作区的 samples |
| `geoda_project_info` | `{"epoch":"7"}` | 活动图层、记录数、属性数、分组、选区、权重、源 EPSG 和 WGS 84 边界。不返回本地路径 |
| `geoda_save_as` | `{"epoch":"7","format":"shp","dbfAliases":[["2000_POP","POP2000"]]}` | 预填另存为。仅 dbf 或 shp 可预填最多 64 对原名与输出名，输出名为 1–10 个英文字母、数字或下划线，首位不能是数字，忽略大小写后必须唯一。仍由用户检查并保存。 |
| `geoda_table_show` | `{"epoch":"7"}` | 显示或聚焦 Table，保留选区 |
| `geoda_table_add` | `{"epoch":"7","name":"Score","kind":"number","initial":"0","digits":2}` | 新增字段，默认插入首列。可指定 before 为现有字段名。kind 可取 number、integer、text |
| `geoda_table_rename` | `{"epoch":"8","field":"Score","name":"Result"}` | 保留类型及显示设置，返回新 epoch、字段名、从零开始的位置及列数 |
| `geoda_table_read` | `{"epoch":"7","fields":["p_CAR00"],"limit":20}` | 按源顺序读取行键和字段，支持 offset 和 selectedOnly，也可单独传 key |
| `geoda_selection` | `{"epoch":"7","revision":"1","keys":["1","2"],"mode":"replace"}` | 按行键替换、添加、移除或切换选区，单次最多 100 行 |
| `geoda_table_cell` | `{"epoch":"7","key":"1","field":"p_CAR00","input":"5.5"}` | 按源行键编辑，设缺失值时用 missing=true 代替 input |
| `geoda_table_type` | `{"epoch":"7","field":"Date","target":"datetime","pattern":"%m/%e/%Y %I:%M:%S %p","action":"preview"}` | 检查整列并列出失败行键、预览值、关联窗口及时间组。用 apply 提交，无效值会阻止写入 |
| `geoda_table_history` | `{"epoch":"8","action":"undo"}` | 撤销或重做活动图层最近一次表格修改 |
| `geoda_time_group` | `{"epoch":"7","name":"Cars","labels":["2000","2010","2020"],"fields":["p_CAR00","p_CAR10","p_CAR20"]}` | 按时期次序创建分组，更改已有组需 replace=true |
| `geoda_time_seek` | `{"epoch":"7","index":2}` | 移动时间播放器，首期序号为 0。可加 `showPlayer: true` 打开或唤回播放器及分组编辑器，保留未提交的分组草稿 |
| `geoda_view_open` | `{"epoch":"7","kind":"mapView","fields":["p_CAR00"],"sync":true,"reference":"p_CAR00","preset":"gold"}` | 新建独立地图，跟随播放器并固定分级断点 |
| `geoda_view_update` | `{"epoch":"7","id":"7/3","fields":["p_CAR10"],"sync":false}` | 只更新指定窗口，保留其他设置 |
| `geoda_neighbor_match` | `{"epoch":"7","id":"7/4","group":"matchOnly"}` | 读取只通过邻居匹配检验的地区和重合邻居 |
| `geoda_view_close` | `{"epoch":"7","id":"7/3"}` | 关闭指定的已配置窗口 |

先读工作区。每次表格修改后使用新的 `epoch` 和窗口 ID。选区写入还需要最近的 `revision`。工作区只返回前 200 个选中行键，更多行请用表格读取分页获取。图层改变、行键失效或窗口已关闭时，重新读取工作区再决定是否继续。

### 核对待写入的行

`geoda_table_read` 读取已经写入的值。`geoda_table_preview` 读取表格工具中已生成的预览。两者用 `key` 对齐，显示顺序可能不同。预览请求不会改动界面上的页码、选区和筛选，也不会重新运行计算。

例如在 Oaxaca 表格里预览复制 `p_CAR00` 到 `CheckCars`，用当前 `epoch` 请求第一页，记下返回的 `previewId`。第二次请求带上相同的版本号、预览 ID 和 `page` 为 5。此时 [界面](results/preview-views/calculator-page141.png) 与 [Desktop MCP 和 WebMCP 共同结果](results/map141/table-preview.json) 都有 570 行，末页 70 行。工具返回的 `fields` 与每行的 `values` 按位置对应。

`totalRows` 是整列行数，`totalMatches` 是筛选后行数。多列合并时，任一列缺失即可命中 `missing`。若页面过大，可用 `search` 缩小行键范围并从第 0 页开始。预览失效时，停止合并已读页面，重新核对目标列。

### 共址地图与原变量地图

在独立单变量地图、共址图和率图中，右键选择 Connectivity。空间平滑率的计算权重 `weightsName` 和绘制连线的矩阵 `mapGraph.matrix` 彼此独立。使用 `geoda_view_open` 或 `geoda_view_update` 设置 `"mapGraph":{"matrix":"CearaQueen","showGraph":true,"showNeighbors":true}`。矩阵必须已存在。每个窗口独立保存图层设置，`summary.mapGraph` 返回可见边数和邻居数。传入 `"mapGraph":{}` 清除叠加和矩阵依赖。

在 Ceará 上读取 `geoda_workspace_state`。用当前的 `epoch` 替换示例值，通过 `geoda_view_open` 打开图 5.7 的共址地图。

```json
{"epoch":"7","kind":"colocation","fields":["zika_d","mic_d"],"coScheme":"unique"}
```

- 选择 2 至 16 个不同的整数变量。比较前核对各列代码含义。用 `geoda_view_update` 传入 `excludeCodes:[0]`，让共同为 0 的位置与不匹配的位置一起归入 Others。空数组恢复全部类别。
- `summary.matches` 给出筛选前的共同编码和计数。`summary.legend` 按显示顺序返回色块、标签、可见性和计数。改变顺序时，`coOrder` 应包含所有 `key`，包括隐藏项、Others 和存在时的 No data。可用 `coColors` 依次传入十六进制颜色。LISA 等预设仅为已有的编码提供标签和颜色。
- `geoda_analysis_rows` 按源记录键分页返回分类代码。`geoda_colocation_save` 接受 `epoch`、`id`、可选的新列名 `field`（默认为 `CO_I`，重名时拒绝写入），返回新版本、列名、记录数和 Others 的编码。缺失值为 null。写入后重新读取窗口列表。
- 用 `kind:"mapView"`、`style:"unique"` 和一个数值字段打开独立地图，每列支持至多 64 个非缺失值类别。自动创建共址地图、分页读取和保存其结果支持至多 50,000 行。每页最多读取 100 行。

### 第六章率地图和第七章直方图

两个端都从 `geoda_workspace_state` 读取当前 `epoch` 和选区 `revision`。把以下示例的版本和窗口 ID 替换为返回值。

- [图 6.9](https://lanselin.github.io/introbook_vol1/pics/pics05/05_09_smoothedmaps.png) 对应 Ceará 数据。用 `geoda_view_open` 传入 `{"epoch":"7","kind":"eb","fields":["acu_zik_3q","pop_zikv"],"classification":"geoquantile","classes":6,"rateScale":1,"referenceRate":"rate"}`。两个独立窗口的 `summary.legend` 分别保留自己的分类。原始率图是 `role=referenceRate` 的窗口。前三类为空，152 条零值仍属于第四类。
- `geoda_rate_save` 接受 `{"epoch":"7","id":"7/2","field":"RAW_RATE","categoryField":"RAW_CAT"}`。至少给一个新列名。写入所选窗口的率和类别后，重新读取数据版本和窗口列表。用 `role=referenceRate` 的窗口 ID 时保存对照图本身的数据。对照图右键也可单独保存率值或类别，原始率图默认列名分别为 `R_RAW_RT` 和 `CATEGORIES`。
- [图 7.5](https://lanselin.github.io/introbook_vol1/pics/pics07/07_05_histogramstats.png) 用 Oaxaca 数据打开 `{"epoch":"7","kind":"HISTOGRAM","fields":["ppov_20"],"intervals":7,"showStats":true,"binColumns":true,"displayDigits":3,"axisDigits":1}`。直方图还接受 `histogramMethod` 为 `unique`、`histogram` 或已有的 `custom:标题`，`multicolor` 控制按柱着色。项目保存显示选项，重新打开时用 Rust 重新计算成员。
- [图 7.6](https://lanselin.github.io/introbook_vol1/pics/pics07/07_06_linkhistmap.png) 用 `CATMAX20` 的唯一值和 `ALTID` 的六分位地图。直方图窗口的 `summary.bins` 给出类别、边界和频数。用 `geoda_class_select` 传入 `{"epoch":"7","id":"7/1","revision":"0","categories":[1,2],"mode":"replace"}` 可选中 99 条。选区操作还支持 `add`、`subtract` 和 `toggle`。第二类的值为 2，按样本标准差得到 −1.224。教材截图的 −0.397 对应七等分的上界 3.28571。
- 类别编号从 1 开始。率地图和直方图最多 1000 行时可按类选择，或通过 `geoda_analysis_rows` 按行键读取数值与类别，每页最多 100 行。直方图缺失值的类别为 null。普通的 `geoda_selection` 仍限制一次提交 100 个键。

### 率计算、箱线图、散点矩阵和均值图

Desktop MCP 和 WebMCP 使用相同的工具和字段顺序。每次写入后用 `geoda_workspace_state` 获取新的 `epoch`。刷选后等待对应窗口的 `ready` 为真，再读取与 `revision` 一致的分组结果。

- [§6.3](https://lanselin.github.io/introbook_vol1/excess-risk---smr---lq.html) 用 `geoda_rate_calculate` 和 `{"epoch":"7","kind":"risk","fields":["gdp","pop"],"offset":0,"limit":100}` 直接预览超额风险。变量依次为事件和基数。可选 `rate`、`risk`、`eb`、`spatialrate`、`spatialeb`。空间方法接受 `weightsName`，超额风险始终不缩放。最多 1000 行。移除分页参数并指定新列名 `field` 才会写入所有行。对已经打开的平滑率地图，`geoda_rate_save` 可同时传 `field`、`rawField` 和 `categoryField`，两种率共用地图的倍率。
- [§7.2](https://lanselin.github.io/introbook_vol1/analyzing-the-distribution-of-a-single-variable.html) 用 `geoda_view_open` 打开 `{"epoch":"7","kind":"box","fields":["c_ptot12"],"hinge":1.5}`。类别 1、2、3 对应下端异常、正常区间和上端异常。用 `geoda_class_select` 选 `categories:[1,3]`，或用 `geoda_analysis_rows` 查看源行。Oaxaca 的上端异常数在 `hinge` 调至 3 后从 15 降至 5。
- [§7.4](https://lanselin.github.io/introbook_vol1/scatter-plot-matrix.html) 用 `{"epoch":"7","kind":"matrix","fields":["ppov_20","pfood_20","c_ptot12","ALTID"],"standard":true}` 打开相关矩阵。用 `geoda_matrix_cells` 传入 `epoch`、`id`、`offset` 和 `limit` 查看非对角单元。行是 Y，列是 X，序号从 0 开始。标准化时 `value` 是全体相关系数，原始值模式下是斜率。启用 `regimes` 后，`selected` 和 `other` 是在同一坐标系拟合的组内斜率。单独的 `SCATTER` 窗口还在 `summary` 中提供完整拟合和分组检验。
- [§7.5](https://lanselin.github.io/introbook_vol1/spatialheterogeneity.html) 打开 Oaxaca-Averages.gda，或选中 Region 为 8 的地区并打开 `{"epoch":"7","kind":"averages","fields":["pfood_20"]}`。在 `summary.periods` 读取各组均值和标准差，在 `summary.comparison` 读取 ANOVA。指定两列和 `periods:[0,1]` 可比较两个时期。使用时间组时，`seriesName` 必须对应按顺序列出的完整时间组。项目保留参数及选区，重新打开时计算结果。

### 第七章图表与精度 / Plot controls

- 用 `geoda_view_open` 传入 `{"epoch":"7","kind":"SCATTER","fields":["ppov_20","pfood_20"],"standard":false}`。字段顺序为 X、Y。用返回的窗口 ID 调用 `geoda_view_update`，设置 `standard`、`linear`、`regimes`、`lowess`、`span`、`iterations` 和 `delta`。交换字段顺序即可换轴。
- 直方图和箱线图用 `displayDigits`，散点图用 `digits`。三者均用 `axisDigits` 设置坐标轴精度。`displayFixed` 和 `axisFixed` 分别保留末尾零，显示格式不改变断点或计算。
- `geoda_analysis_rows` 对最多 1000 条记录的散点图按原始行键分页，返回当前轴顺序的 `coordinates`。标准化后返回标准化坐标，不完整的观测对为 null。每次最多 100 条。
- **English** — Open a plot with `geoda_view_open`. To swap scatter axes, send the reversed field list with the view ID and epoch to `geoda_view_update`. Read displayed X and Y values with `geoda_analysis_rows`. Missing pairs return null. Use `axisDigits` for ticks and `displayDigits` for histogram and box statistics or `digits` for scatter statistics. Set `axisFixed` or `displayFixed` to keep trailing zeros. The same arguments work in MCP and WebMCP.

### Cartogram

主地图的 `geoda_map_state.legend.position` 在停靠时为 `null`。独立专题图和变形图可通过 `geoda_view_open` 和 `geoda_view_update` 设置 `legendPosition`、`legendWidth`、`dockLegend`、`legendBackground`、`displayDigits` 和 `scientific`。`legendWidth` 与主地图的 `width` 使用相同范围。拖动图例靠近地图中心的一侧边缘调整宽度，双击边缘恢复自动宽度。图例位置、宽度与样式随 .gda 保存。变形图支持 `style: "themeless"` 保留圆的面积和位置，移除颜色分类。

对照第一卷 [§5.4](https://lanselin.github.io/introbook_vol1/cartogram.html) 的[图 5.9](https://lanselin.github.io/introbook_vol1/pics/pics04/04_28_cartogram.png)和[图 5.10](https://lanselin.github.io/introbook_vol1/pics/pics04/04_29_linkedcartogram.png)。从 **Map → Cartogram** 打开变量对话框，选择 Circle Size，Circle Color 默认跟随。单独选择颜色变量即可解除同步。右键 **Improve Cartogram** 可以继续迭代，**Show linked map** 打开独立地图。窗口工具栏支持选择、反选、缩放、平移和恢复全图。

用 `geoda_workspace_state` 获取当前 `epoch` 后调用 `geoda_view_open`，例如在 Ceará 上使用以下设置。

```json
{"epoch":"7","kind":"cartogram","fields":["housing","housing"],"style":"box15","cartIterations":200,"linkedMap":true}
```

按[第一卷 §4.6](https://lanselin.github.io/introbook_vol1/customclassification.html)复用断点时，用当前项目的 `epoch` 调用 `geoda_custom_breaks`。以下参数预览 Ceará 的 sanitation，返回的五个计数应为 0、75、95、12、2。

```json
{"epoch":"7","action":"preview","field":"sanitation","title":"Services","breaks":[0.4,0.6,0.8,0.9],"colors":["#fffacd","#ffcc55","#e07939","#d04821","#834312"]}
```

将同一请求的 `action` 改为 `create` 才会新增项目方案，主地图保持原分类。可选 `labels` 与颜色一一对应，`boundary` 默认 `mixed`。通过 `geoda_view_open` 或 `geoda_view_update` 使用返回的 `style`（此处为 `custom:Services`）。例如在变形图用 `fields: ["housing","infra"]` 保持大小变量并切换颜色变量。也可在独立 `mapView` 中复用。改名与删除目前使用界面。

- 变形图的 `shape` 可选 `rectangle`、`circle`、`line`。布尔值 `status` 控制窗口的状态栏。
- `fields` 依次指定大小和颜色。大小列必须完整。颜色默认按 1.5 倍四分位距分类。`geoda_view_update` 接受 `cartIterations` 总次数、`cartCamera`（归一化中心 x、y、缩放倍数）、`cartOrder`（从 0 开始的分类编号排列）和 `cartColors`（按分类编号排列的十六进制颜色）。
- `geoda_analysis_rows` 分页读取行键、从 1 开始的颜色分类编码和布局坐标系中的圆心与半径。坐标仅用于变形图。`geoda_cartogram_save` 接受 `epoch`、`id` 和新列名 `field`，将分类编码写到表中，返回更新后的数据版本。
- 自动化适用于 2 至 1000 行，最多 20000 次迭代，迭代次数乘行数平方不得超过 5 亿。保存的项目按变量与迭代次数重新计算布局。恢复窗口时，超出自动迭代预算的布局需点击 **Recompute**。

### Map Movie

`geoda_view_open` 和 `geoda_view_update` 都支持定位。先用 `geoda_workspace_state` 读取当前 `epoch` 和 `revision`，将示例中的版本替换为返回的值。

```json
{"epoch":"7","revision":"0","kind":"movie","fields":["sanitation"],"cutoff":0.536,"cumulative":true}
```

传一个字段时，Animation 按该字段排序，联动已有的地图和表格。为兼容已有项目和调用，显式传两个字段仍会显示原先的联动地图。最多 1000 条记录。定位时在 `frame` 和 `cutoff` 中选一项，并带上最新选区版本。帧从 1 开始，0 清空选区。阈值作用于显示值，包含所有相同的六位小数边界值。默认升序，`descending:true` 改为降序。若只更新播放参数，请省略定位和版本，保留当前选区。速度 `speed` 取每秒 1 至 10 帧。返回的 `view.summary` 包含记录总数、选中数、关联状态和当前记录的源值及显示值。切换图层或读回项目时不会自动播放或重新选择。

### HDBSCAN 等长边

调用 `geoda_view_open` 时可传入以下设置。先打开 ItalyBanks，并用当前图层的版本替换示例值。

```json
{"epoch":"7","kind":"hdbscan30","fields":["XKM","YKM"],"minPts":10,"minSize":10,"distance":"euclidean","transform":"raw","tieOrder":"classic","mapSpace":"input"}
```

`tieOrder` 缺省为 `current`。改用 `classic` 可以重现旧版 macOS 排列等长边的顺序。设置 `legacyScores` 只影响末枝评分。相同配置也适用于 `geoda_view_update` 和项目恢复。两列数据的输入坐标图和地理位置图分别使用 `mapSpace` 的 `input` 和 `geography`。核心距离热图使用输入坐标。

`geoda_cluster_rows` 的 HDBSCAN 记录带有 `coreDistance`、`membership`、`outlier`。按 `category:5` 查询上面的例子可读到 19 条记录。改用默认边顺序可得到 6 簇、78 个噪声点。

### 权重、聚类和投影

以下工具在两端使用同一套参数。示例中的 `epoch` 和 `id` 请替换为实际返回值。切换图层时可以给 `geoda_layer_activate` 传入 `snapshot:true`，在同一响应里获取新工作区。

| 工具 | Guerry 示例 | 结果 |
| --- | --- | --- |
| `geoda_create_grid` | `{"epoch":"7","name":"Grid","rows":2,"columns":2}` | 以当前空间层的范围创建并激活网格。手填范围时同时给 bounds 数组 [xmin,ymin,xmax,ymax] 和 epsg。上限 250000 格。返回新的 epoch。 |
| `geoda_points_from_table` | `{"epoch":"7","name":"Points","x":"Longitude","y":"Latitude","epsg":4326}` | 从两个数值字段创建并激活点图层。可显式指定 skipMissing。请更新 epoch。 |
| `geoda_view_open` | `{"epoch":"7","kind":"mapView","fields":["ppov_20"],"style":"geoquantile","k":4}` | 独立地图。geoquantile、geoequal、geojenks 可选 2–10 类，省略为 5。themeless 使用同一套窗口与选区。 |
| `geoda_view_update` | `{"epoch":"7","id":"7/2","style":"geoequal","k":3,"displayDigits":2,"scientific":false}` | 只改指定窗口。切换到固定分类时省略 k。 |
| `geoda_view_open` | `{"epoch":"7","kind":"spatialrate","fields":["DIS20","PTOT20"],"weightsName":"OaxacaQueen","rateScale":1,"classes":4}` | 空间率图。可改用 spatialeb。要复现手工操作请显式传入活动权重名称、倍率和类数。旧脚本可继续使用内置 Queen。 |
| `geoda_view_save_categories` | `{"epoch":"7","id":"7/2","field":"POV_CLASS"}` | 独立图的类别序号从 1 起，缺失留空。仅限 1000 条以内。使用返回的 epoch 读表。 |
| `geoda_weights` | `{"epoch":"7","action":"preview","kind":"queen","isolates":true}` | 仅预览无邻居记录。使用 create 并指定 name 可建立权重。创建和预览可传唯一字段 idField，省略时使用记录键。inspect 支持按 key 查询邻居。 |
| `geoda_connectivity` | `{"epoch":"7","intervals":3,"statistics":true}` | 打开当前权重的直方图。传 id 可以更改已有窗口。 |
| `geoda_view_open` | `{"epoch":"7","kind":"kmeans","fields":["Crm_prs","Crm_prp","Litercy"],"k":4,"seed":17,"starts":8}` | 创建独立结果窗口，返回窗口标识。 |
| `geoda_cluster_rows` | `{"epoch":"7","id":"7/2","category":1}` | 按当前图例顺序取第一组记录。噪声用 0。 |
| `geoda_embedding_save` | `{"epoch":"7","id":"7/3","indices":[3,1],"fields":["V3","V1"],"reverse":[1]}` | 从 MDS 保存旋转前的轴，编号从 1 开始。读取当前投影用 geoda_analysis_rows。 |
| `geoda_pca_save` | `{"epoch":"7","id":"7/3","indices":[3,2],"fields":["THIRD","SECOND"],"reverse":[2]}` | 从已拟合的 PCA 按顺序保存第 3 和第 2 主成分，反转第 2 主成分符号。编号从 1 开始。使用返回的新 epoch 读取表。 |
| `geoda_analysis_rows` | `{"epoch":"7","id":"7/3","offset":0,"limit":100}` | 返回 PCA、MDS、t-SNE 屏幕坐标轴上的数值，或率图的数值及源行键。 |

率图的 `referenceRate` 可以是 `rate`。空间率图还可以使用 `eb`、`weights:矩阵名`，或在主图指定了权重后使用 `queen`。工作区以 `role: "referenceRate"` 标识独立的参考图。传入参考图 id 即可读取它的结果。用主图 id 和 `referenceRate:""` 结束比较。分析行查询限 1,000 行以内的结果，每页最多 100 行。

### 配置独立窗口

可配置的窗口包括 `lisa26`、`localBi`、`gearyMulti`、`neighborMatch`、`mapView`、`cartogram`、`compare`、`SCATTER`、`box`、`HISTOGRAM`、`matrix`、`conditional`、`bubble`、`pcp`、`3d`、`ward`、`dbscan30`、`hdbscan30`、`heat30`、`kmeans`、`kmedians`、`pam`、`spectral`、`pca`、`mds`、`tsne`、`rate`、`risk`、`eb`、`spatialrate`、`spatialeb`。散点矩阵、条件图、气泡图、平行坐标图、3D 散点图、聚类和热图的自动计算上限为 1,000 行和 32 个字段。地图返回断点和分类数，聚类返回各组大小和噪声数。DBSCAN 和热图的 radius 使用输入坐标或变换后的单位。

独立地图使用 `geoda_view_open` 或 `geoda_view_update` 的 `basemap` 选项。关掉侧栏用 `showSettings:false`。例如使用 `{"epoch":"7","kind":"mapView","fields":["p_CAR00"],"basemap":"atlas","transparency":35,"showSettings":false}` 打开本地矢量底图。在线主题需显式传 `online:true`，会向 OpenFreeMap 请求当前视野的瓦片。未授权的项目重开和离线环境只显示本地背景。工作区的 `summary.background` 返回当前实际背景，在线加载成功后为 `online`。联网许可不写入项目，也不从其他窗口继承。

散点矩阵按 `fields` 的顺序排列，至少两个不同字段。条件图按教材对话框的顺序传入水平分组、垂直分组、X 和 Y。只有 `facet:"scatter"` 使用 Y。将 `hm` 或 `vm` 设为 `none` 时省略对应字段。返回的 `counts` 从左上角起逐行排列，包括空格。下列请求均发给 `geoda_view_open`，请换成当前图层的版本号。

```json
{"epoch":"7","kind":"matrix","fields":["p_CAR00","p_CAR10","p_CAR20"],"lowess":true,"span":0.4}
```

```json
{"epoch":"7","kind":"conditional","facet":"map","fields":["p_CAR00","p_CAR10","p_CAR20"],"hk":3,"vk":3,"theme":"inline","colorCuts":[10,20]}
```

气泡图使用 X、Y 和可选的大小字段。省略第三个字段则所有气泡等大。颜色字段 `colorField` 可以独立设置。平行坐标图的轴顺序由 `fields` 决定。下列例子对应[原版多变量探索](https://geodacenter.github.io/workbook/2b_eda_multi/lab2b.html)的纽约样本。

```json
{"epoch":"7","kind":"bubble","fields":["kids2000","pubast00","rent2002"],"colorField":"rent2002","theme":"stddev","scale":0.93,"opacity":0.8}
```

```json
{"epoch":"7","kind":"pcp","fields":["kids2000","pubast00","rent2002"],"showStats":true,"digits":3}
```

```json
{"epoch":"7","kind":"3d","fields":["kids2000","pubast00","rent2002"],"angles":[-50,33],"projectTo":[2],"brushCenter":[0,0,0.4],"brushSize":[1,1,0.2]}
```

`angles` 依次为方位角和俯仰角，单位为度。投影按垂直于平面的坐标轴编号，2 对应 XY，1 对应 XZ，0 对应 YZ。选择框按各轴范围归一化，中心坐标范围为 −0.5 到 0.5，边长范围为 0.01 到 1。中心和边长必须同时传入。通过 `geoda_view_update` 传 `clearBox:true` 移除框。恢复或配置框只更改图形，手动拖动才会重新选择记录。自动操作使用 `geoda_selection` 设置行键。

### 单变量 Local Moran

打开 Oaxaca 后，先从 `geoda_workspace_state` 获取当前 `epoch`、`weightNames` 和数值字段。以下是 [图 16.2](https://lanselin.github.io/introbook_vol1/local-moran.html) 对应的 `geoda_view_open` 参数。版本号和窗口 ID 请替换为实际值。

```json
{"epoch":"7","kind":"lisa26","fields":["p_PHA10"],"weights":"","permutations":999,"seed":123456789,"ranges":6,"threshold":0.05}
```

- `weights` 为空时使用一阶 Queen，`@rook` 使用一阶 Rook，也可填写当前工作区的权重名。`@knn` 另需 `neighborCount`、`metric`（euclidean、km 或 mi）和 `epsg`。自动计算限 1,000 行和 9,999 次置换。较大配置请在窗口确认后运行。
- `geoda_view_update` 可使用 `cluster`、`significance`、`scatter` 控制可见面板，至少保留一个。用 `shape` 调整刷选形状，`status` 控制状态栏。`threshold` 是目标显著性水平，`correction` 取 alpha、fdr 或 bonferroni。返回的 `summary.cutoff` 为实际门槛。
- `clusterColors` 从不显著、High-High、Low-Low、Low-High 到 High-Low 共 5 个十六进制颜色。`significanceColors` 从不显著起按显示顺序提供 7 个颜色，未显示的档位保留备用。
- `geoda_lisa_navigate` 以 epoch、id、map 指定独立结果图。可传 `connectivity:{showGraph:true,showNeighbors:true,thickness:'strong',edgeColor:'#286793'}`。连线取该分析的权重，邻居高亮不写入项目选区。开启连线后可用 hideMap 隐藏专题要素。仅传窗口标识时读取状态，connectivity 包括可见边数、邻居数和 ready。
- 单图排版导出使用 `geoda_lisa_map`，指定 `output` 为 `png`、`bmp` 或 `svg`，例如 `"layout":{"width":1592,"height":1130,"dpi":300,"show":true,"transparent":true,"x":0.04,"y":0.05,"scale":1}`。位置按剩余可移动空间的比例计算。返回图像及布局参数，不写入文件。未传 layout 的 PNG 保留含标题及状态栏的窗口式导出。
- `geoda_lisa_map` 读取当前可见的单图或条件聚类图。以下两个请求分别读取 High-High 行和带图例的显著性图。行按源顺序分页，页码从零开始，每页最多 100 行。用行键和当前选区版本调用 `geoda_selection` 可联动选中。图片以 PNG 图像内容返回，工具不会写入本地文件或剪贴板。并排比较时使用下文的 `map:"comparison"`。

```json
{"epoch":"7","id":"7/1","map":"cluster","output":"rows","category":1}
```

```json
{"epoch":"7","id":"7/1","map":"significance","output":"png"}
```

对照[双端分类与行键](results/map141/local-moran.json)。构建后可用 `GEODA_LISA_MAP=1 npm run test:maps` 单独执行此例。

### 条件聚类地图

[图 16.15](https://lanselin.github.io/introbook_vol1/condclustermap.html) 的窗口可用 `geoda_view_open` 打开。正文写为 p_IND10，截图和数据中的变量名均为 p_PIND10。

```json
{"epoch":"7","kind":"lisa26","fields":["p_PHA10"],"horizontalField":"p_PIND10","hm":"geojenks","hk":2,"significance":false}
```

`verticalField` 指定可选的纵轴。两轴分别用 `hm` / `vm` 选择 geoquantile、geoequal 或 geojenks，用 `hk` / `vk` 指定 2 到 6 组。缺失值另列 No data。用 `geoda_view_update` 将 `horizontalField` 设为空字符串可清除两轴。项目只保存设置。窗口的 `summary.conditional` 返回断点、分组人数及各组的分类计数。

`geoda_lisa_map` 用 `cell` 指定从零开始、从左至右再从上至下编号的格子。下面读取左图的 High-High 行。PNG 导出整张图，不接受行筛选参数。

```json
{"epoch":"7","id":"7/1","map":"cluster","output":"rows","cell":0,"category":1}
```

行查询可选 `scope`，对应 **Select All** 的 `cores`、`neighbors`、`both`。从当前显著性门槛下的全部核心区出发，邻居排除核心区自身，合并时按行去重。工具先计算全图范围并返回 `scopeTotal`，再按格子和图例筛选并返回 `matches`，不会修改选区。双端[分组和框选记录](results/map141/conditional-moran.json)可用 `GEODA_LISA_MAP=conditional npm run test:maps` 单独核对。

### 第 17 章　比较局部统计量

在 Oaxaca 上调用 `geoda_view_open`，用左图原始率对照右图的 EB 标准化率。示例对应[图 17.10](https://lanselin.github.io/introbook_vol1/extensions-of-the-local-moran.html)。在界面切到 99,999 次置换后点击 **OK** 可复现书中人数。

```json
{"epoch":"7","kind":"lisa26","fields":["p_DIS20"],"compareKind":"ebLocal","compareField":"DIS20","compareSecond":"PTOT20","compareMap":"cluster"}
```

- `compareMap` 可取 cluster 或 significance。通过 `geoda_view_update` 只切换图种或显著性门槛时复用已有的置换结果。用 `compareKind:"none"` 退出比较。
- `compareKind` 可取 lisa26（换变量）、medianLocal（medianAxes 选 legacy 或 separate）、gearyLocal、getis 和 getisStar（compareStandard 控制行标准化）。diffLocal 用 compareField 减 compareSecond，ebLocal 依次取事件数和人口。两侧共用权重、种子、分区数和置换次数。
- `geoda_lisa_map` 读取下面的交叉表单元。category 取左图类别，rightCategory 取右图类别。overlap 可选 both、left、right、neither 或 omitted，分别对应两侧显著、仅左、仅右、两边均不显著和至少一边未检验。分类编号以各自图例为准。返回行按 key 对齐，含输入、z、lag、统计量、p 和类别。差值和 EB 值由 derived 返回。整张并排图使用 output 为 png，不带行筛选。

```json
{"epoch":"7","id":"7/1","map":"comparison","output":"rows","category":0,"rightCategory":1}
```

[双端局部统计量](results/map141/compare-lisa.json)及[变化记录](results/map141/compare-rates.json)分别对应 `GEODA_LISA_MAP=pair` 和 `GEODA_LISA_MAP=rates` 下的 `npm run test:maps`。两项可单独执行。

### 第 18 章　双变量 Local Moran

在 ChicagoSDOH 上用 `geoda_view_open` 打开[图 18.5](https://lanselin.github.io/introbook_vol1/bivlocalmoran.html)的两种方向。左侧取 X 与相邻区域的 Y，右侧交换两列。项目只保存一份有序字段和反向选项，修改任一字段时右图跟随交换。

```json
{"epoch":"7","kind":"localBi","fields":["ChldPvt14","EP_CROWD"],"weights":"@knn","neighborCount":6,"metric":"euclidean","epsg":3435,"threshold":0.01,"compareKind":"reverse"}
```

用 `geoda_lisa_map` 传入 `map:"comparison"`、`output:"rows"` 和 `category:3` 或 `rightCategory:3` 读取两种方向的低高记录。两者同时传入时取交集。图例、交叉表和每条记录的输入顺序都按左右方向分别返回。用 `GEODA_LISA_MAP=directions npm run test:maps` 单独核对[原版低高行键](results/map141/bivariate-directions.json)。使用 99,999 次置换时，需要在界面手动启动计算。

### 地图窗口

除 Conditional Map 的分面外，每张地图各占一个窗口。Desktop MCP 和 WebMCP 均可从 `geoda_workspace_state.windows` 读取联动窗口的 `kind: "mapOutput"`、独立的 `id`、主窗口 `sourceId`、用途 `role` 和就绪状态 `ready`。用 `geoda_view_close` 传入联动窗口的 id 可单独关闭它。修改分析参数时使用主窗口 id，更新之后重新查询窗口列表。主窗口打开时，项目随分析参数保存联动窗口位置和关闭状态。先关闭主窗口后，剩下的联动图仅在当前会话中保留。

### 第 18 章　多变量 Local Geary 与 Local Neighbor Match

在 ChicagoSDOH 上用 `geoda_view_open` 打开[平行坐标与多变量聚类图](https://lanselin.github.io/introbook_vol1/multivariate-local-geary.html#fig:multiLGpcp)。`gearyMulti` 使用 2 到 32 个不同数值字段，色带按不显著、正关联、负关联排列。交互式请求可明确指定最多 99,999 次置换。Rust 仍检查行数、邻接边数、变量数和置换次数对应的计算量。

```json
{"epoch":"7","kind":"gearyMulti","fields":["ChldPvt14","EP_CROWD","EP_UNINSUR"],"weights":"@knn","neighborCount":6,"metric":"euclidean","epsg":3435,"threshold":0.01,"correction":"bonferroni","permutations":99999,"scatter":true,"significance":false}
```

用 `geoda_lisa_map` 的 `links` 查询同一显著类别的连通分组。分组序号 `component` 与界面一样从 1 开始。省略序号可读全部核心，使用 `geoda_selection` 和最新 revision 联动选择。mutual 只认双向邻接，either 接受单向邻接。这里只改变分组，沿用原权重和 p 值。

```json
{"epoch":"7","id":"7/3","map":"cluster","output":"rows","links":"mutual","component":2}
```

Neighbor Match 默认只显示近邻重合数。可用 `geoda_view_update` 在任意同图层选区和数值字段之间切换。通过 `matchKeys` 固定最多 1,000 个唯一行键。再次刷选不会替换参照组。用 `matchPanel:"field"` 比较数值字段时，`matchOperator` 支持 eq、lt、le、gt、ge。缺失值不计入仅匹配组。用 cardinality 返回单图，graphs 显示两套近邻和交集。

```json
{"epoch":"7","id":"7/4","matchPanel":"selection","matchKeys":["17031300800","17031062600"]}
```

```json
{"epoch":"7","id":"7/4","matchPanel":"field","compareField":"ChldPvt14","matchOperator":"ge","matchValue":40}
```

以下 `geoda_view_open` 参数用于[图 18.17](https://lanselin.github.io/introbook_vol1/localneighbormatch.html#local-neighbor-match-and-multivariate-local-geary)。`threshold` 筛选重合数的精确概率，Geary 独立使用 0.01。只看重合数时可省略 matchPanel、matchPermutations 和 bonferroni，或用 graphs 同时看两张邻接图。

```json
{"epoch":"7","kind":"neighborMatch","fields":["ChldPvt14","EP_CROWD","EP_UNINSUR"],"neighborCount":6,"metric":"euclidean","epsg":3435,"matchTransform":"standardize","distance":"euclidean","threshold":0.001,"matchPanel":"gearyMulti","matchPermutations":99999,"bonferroni":true}
```

`geoda_neighbor_match` 用 group 筛选 matches、both、matchOnly 或 referenceOnly（旧的 Geary 请求仍可使用 gearyOnly），也可用 cardinality 筛重合数。每页 100 行，page 从 0 开始。零重合的 p 为 null。单独传 key 可查看两套近邻的并集、距离和排名，沿用当前变换和距离度量。只有与多变量 Geary 对比才要求至少两个标准化字段及欧氏属性距离。

```json
{"epoch":"7","id":"7/4","key":"17031300800"}
```

`overallRanks` 依次为地理和属性距离在其余所有候选中的名次。`ranks` 在前 k 名之外为 null。`boundaryTies` 表示第 k、k+1 名是否等距，等距按源行顺序决定。含缺失值的属性会报出列名，避免两个排序使用不同候选集。

用 `GEODA_LISA_MAP=reference npm run test:maps` 检查选区、字段筛选和独立的单变量距离排名。运行 `GEODA_LISA_MAP=multi npm run test:maps` 核对[两端选区、匹配数与四个例外的排名](results/map141/neighbor-match.json)。`GEODA_LISA_MAP=cores npm run test:maps` 单独核对[两种连通规则](results/map141/geary-cores.json)。

## 验证

先构建 Desktop 和 Web，运行 `npm run test:maps` 测试地图工具栏、MCP、WebMCP、色带及模拟离线回退。[双端工作区测试](../../tests/integration/workspace-automation.cjs)还核对 Oaxaca 跨期地图和 Italy Banks 聚类，验证过期数据与选区请求被拒绝。用 `GEODA_TEST_TILES=1 npm run test:maps` 额外加载四个真实主题并检查导出。需要支持 WebMCP 测试接口的 Chrome。查看[桌面记录](results/map141/desktop.json)和[浏览器记录](results/map141/web.json)。

课堂检查和打包会忽略 `GEODA_LESSON_CYCLES` 和 `GEODA_RAPID`，只执行一次双端流程。如需单独检查长期操作，运行 `GEODA_LESSON_CYCLES=3 npm run test:maps`。可选择 1 至 90 轮。每轮在 Guerry 和 Oaxaca 间切换，修改 3D 投影和平行坐标轴，检查三个时期的固定断点、绘制后的选区和表格撤销。关闭散点矩阵后应仅剩原有窗口。两端返回的计算结果、操作计数和过期请求的拒绝次数必须一致。

[公共领域的 Natural Earth 数据](https://www.naturalearthdata.com/about/terms-of-use/)由 `python3 tools/natural_earth.py runs/natural-earth` 通过 GDAL 生成。脚本固定源文件校验和，运行应用无需下载它们。
