# GeoDa 与 GeoDa Next 逐项功能对照

本轮以本机旧版 GeoDa、[教材第一卷 §2.2](https://lanselin.github.io/introbook_vol1/spatial-data.html)、旧版 `rc/toolbar.xrc` 和 `GeoDa.cpp` 为参照。新版本基于 2216249 加上本次 UI 修改。对照范围是 macOS Desktop 和 Chromium Web。

**如何读表**　“实看”表示在旧版中看到了窗口或菜单，“操作”表示还执行了相应步骤，“源码”表示依据旧版资源和事件绑定。Next 两端都实际触发了以下 25 个按钮。前四个用文件和表格流程检查，后 21 个检查点击后的目标窗口。下拉按钮各走一条路径。经典图标另按顺序、标题与位图摘要核对。弹出窗口成功只证明入口有效，统计结果、所有参数、取消与再次打开仍需按行补测。

## 主工具栏，从左到右

|序号|按钮|旧版行为和依据|Next 两端本轮验证|差异或下一项检查|
|---:|---|---|---|---|
|1|Open|操作，空项目的文件夹打开 Connect to Data Source|双栏，单击 Chicago 示例载入 77 行，关闭对话框保留工作区|旧版已有项目时禁用，Next 仍允许切换数据|
|2|Close|操作，关闭当前项目，留下主工具栏|弹出确认，取消后继续使用当前项目|确认分支有差异。Desktop 关闭工作区，Web 重载示例|
|3|Save|源码，Save Project 与保存源数据分开|Desktop 拦截另存并取消，Web 拦截下载并核对 .gda 文件名|Next 写 DuckDB 项目。未验证覆盖源文件或另存选中记录|
|4|Table|操作，地图打开时没有表格，单击后独立显示|手动打开、关闭、再打开，选中一行，后续各窗口保持选区|Desktop 为独立窗口，Web 为可关闭面板。表格工具会按需打开，纯表数据直接显示|
|5|Tools|实看，工具集合，包括权重、空间连接、聚合等|展开后选 Weights Manager|仍需按项对照新建网格、空间连接、Dissolve|
|6|Weights Manager|源码，独立权重管理器|直接进入权重管理器|创建、加载、切换默认权重与删除提示待核|
|7|Maps and Rates|操作，Quantile Map 先选 2–10 类，再选变量|展开后选 Category Editor。另用当前地图控件验证四分位分组|教材的先选类数、再选变量、新建地图整条路径待核|
|8|Cartogram|源码，打开变形地图|出现设定窗口，确认有两个选择框及 Circle Size|创建后大小、颜色、迭代控制待核|
|9|Map Movie|源码，打开地图动画|进入 Map Movie|顺序、速度、暂停和重置待核|
|10|Category Editor|源码，管理自定义分类|直接进入分类编辑器|断点更新、保存及重开待核|
|11|Histogram|实看，Variable Settings|打开直方图窗口|单变量选择、取消和组数设置待核|
|12|Box Plot|实看，单个 X 变量|打开箱线图窗口|单变量选择、铰链系数与异常点联动待核|
|13|Scatter Plot|实看，Independent X 与 Dependent Y|打开散点图窗口|Next 有 X/Y 两列。交换轴、取消、重开待核|
|14|Scatter Plot Matrix|实看，多变量 Add / Remove|进入矩阵窗口|逐个增删、变量顺序及最少变量数待核|
|15|Bubble Chart|实看，X、Y、大小、颜色|进入气泡图窗口|Next 有四个角色。大小改变后的默认颜色待核|
|16|3D Scatter Plot|实看，X、Y、Z|进入三维散点图窗口|轴顺序、旋转、选择盒待核|
|17|Parallel Coordinate Plot|实看，Exclude / Include|进入平行坐标图窗口|变量移入、移出和重排待核|
|18|Conditional Plot|源码，按条件分组展示图表|从菜单选 Box Plot，确认变量设置。另检查 Map 菜单的 Conditional Map|行、列、仅一个条件和空分面待核|
|19|Clusters|源码，聚类与降维菜单|从菜单选 PCA|层次聚类、DBSCAN 等入口及各自参数待逐项核验|
|20|Moran Scatter Plot|实看，Space 下的 Moran 系列|从菜单选 Univariate Moran’s I|双变量、差分、EB 及无权重状态待核|
|21|Spatial Correlogram|源码，相关图菜单|从菜单选 Distance Scatter Plot|Spatial Correlogram 本身的距离分组待核|
|22|Cluster Maps|实看，局部空间统计入口|从菜单选 Univariate Local Moran’s I|结果图类型、显著性、置换、保存及右键项待核|
|23|Time|源码，旧版要求时间变量，工具栏唤起时间选择器|从菜单选 Time Editor|Next 在普通样本上也可进入编辑器。播放器与编辑器的职责需区分|
|24|Averages Chart|实看，Selected / Unselected 与双重差分|打开均值图窗口|两组默认值、时间段、差分检验需分别对照|
|25|Regression|源码，经典回归窗口|打开回归窗口|变量分配、模型选择、报告和保存预测值未在此轮验证|

## 打开项目、连接数据和表格

|操作|本机旧版|Next 本轮结果或限制|
|---|---|---|
|File → New|Connect to Data Source|进入 File 与 Sample Data 双栏，同一页面也能选择 Recent|
|File → New From Recent|最近项目入口|直接定位 Recent，即便曾隐藏右栏也能访问|
|File → Open Project|直接显示系统选文件框，取消不打开项目|Desktop、Web 以及 Cmd/Ctrl+O 直接选一个 .gda 或 .gdan。自动检查拦截文件选择边界，未实际读写用户项目|
|File 页|浏览、拖放、连接、关闭|支持浏览和拖放。Web 需要用户同时给出关联文件。旧 XML .gda 加 GeoJSON 等配套文件走数据源窗口中的 Legacy XML 入口|
|Database 页|看到 PostgreSQL 主机、端口、数据库、用户、密码|Next 当前为本地 GeoPackage。不能等同于服务器连接|
|Web 页|看到 GeoJSON 地址输入框|Next 有 GeoJSON 和 WFS，未做在线服务互通验证|
|Sample Data|缩略图，单击 Ceará Zika 打开地图|单击加载，可搜索和按教材卷筛选。Textbook 为扩展页|
|隐藏右栏|旧版有不再显示选项|Next 单独记住隐藏 Recent 和 Sample Data 的选择|
|首次打开空间数据|示例只出现一张地图，Table 不自动出现|移除强制显示 Table。Next 仍有示例和起始图表，尚未还原空工作区|
|Table → Selection Tool|实看 New / From / Append、区间、未定义值、邻居、反选|本轮验证表选与地图联动。各模式及组合条件待核|
|Table → Calculator|实看 Special、Univariate、Bivariate、Spatial Lag、Rates、Date/Time|六页的可用字段、默认值、缺失值处理和提交结果待逐页核对|

## 地图窗口工具栏

按旧版窗口实看顺序对照 Next 的地图工具定义。除选区颜色外，本组为入口与代码对照，未将下列按钮计入已操作的 25 个主工具栏按钮。

|序号|旧版按钮|Next 行为和待核事项|
|---:|---|---|
|1|Select|保留面分类色，淡化未选面，细框无蓝色遮罩。继续核对矩形、圆、线与修饰键|
|2|Invert Select|有反选命令，待核空选区、全选时的统计|
|3|Add Map Layer|有添加图层入口，Next 上限为 20 层|
|4|Map Layer Settings|按图层数选择设置入口，待核单层与多层切换|
|5|Zoom In|切换放大模式，待核鼠标锚点|
|6|Zoom Out|切换缩小模式，待核缩放限制|
|7|Pan|切换平移模式，待核触控板与拖动手势|
|8|Full Extent|相机复位，待核多图层范围|
|9|Base Map|打开底图设置，已有覆盖时另有显示开关|
|10|Refresh|保留当前相机并请求刷新，待核底图重新绘制|
|额外|Palette|Next 的色带快捷入口，保留在地图窗口|

## Ceará 实测记录

旧版打开 Ceará Zika，Map → Quantile Map → 4 → acu_mic_4q，184 条，框选 33 条。选中面仍显示各自原色，其他区域变浅。旧版图例在左侧，Next 图例在上方，默认配色也不同。

Next 用相同数据、变量和类数，表格选择前 33 行来覆盖两个有数据的类别及缺失值。两次选择的记录集合不同。桌面端 Metal 核对了 32,361 个选中面内部像素，WebGPU 检查三种选中色。两端返回相同的 33 个键。

|组别|旧版总数|Next 总数|Next 选中数|
|---|---:|---:|---:|
|第一组|0|0|0|
|第二组|0|0|0|
|第三组|93|93|18|
|第四组|26|26|5|
|缺失|65|65|10|

截图里的四个非空组对应另一套分级。新数据默认使用 GeoDa 分位数规则，仍默认五类。此处手动设为四类，保留并列断点产生的空组。已有项目显式保存的分类设置继续使用。散点图、直方图和主地图点符号仍采用各自的高亮方式。

## 复核依据

- `tests/integration/visit31.cjs`、`desktop-visit31.cjs`、`web-visit31.js` 与 `tools/book31_gate.py` 记录按钮顺序、经典位图、路由、文件选择和表格行为。参考位图版本见 `tests/reference/toolbar31-legacy.json`。
- `tests/integration/visit142.cjs` 与两端驱动记录类别、颜色及选中键。桌面像素检查需要启用 pixel-probe。自动化联动测试会主动打开表格作为观察窗口。
- 新旧选区使用同一套记录选择接口。修改集中在绘制和界面入口，未新增 MCP 或 WebMCP 命令，未将两端工具协议作为此轮端到端验收项。
