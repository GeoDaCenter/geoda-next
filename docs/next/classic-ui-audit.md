# GeoDa 与 GeoDa Next 逐项功能对照

[English](classic-ui-audit.en.md) · [文档首页](README.md)

每次新增或修改功能先按[旧版对照开发流程](classic-development.md)确定预期，再在本表记录实际结果和未测项。

本轮以本机旧版 GeoDa、[教材第一卷 §2.2](https://lanselin.github.io/introbook_vol1/spatial-data.html)、旧版 `rc/toolbar.xrc` 和 `GeoDa.cpp` 为参照。第一轮记录基于 2216249，第二轮以 0ef02fd 为起点，单独核对项目操作、表格右键和时间选择器。对照范围是 macOS Desktop 和 Chromium Web。

**如何读表**　“实看”表示在旧版中看到了窗口或菜单，“操作”表示还执行了相应步骤，“源码”表示依据旧版资源和事件绑定。第一轮在 Next 两端触发 25 个主按钮，下拉按钮各走一条路径。第二轮从空项目启动，另走两条跨窗口的完整操作。第三轮以本机旧版 Oaxaca 项目核对第 5–7 项，分开记录窗口观察、源码依据与 Next 结果。经典图标另按顺序、标题与位图摘要核对。弹出窗口成功只证明入口有效，统计结果、所有参数、取消与再次打开仍需按行补测。

## 0.1 Teaching Preview 验收摘要 · 阶段 528

面向 Apple Silicon Mac 和支持 WebGPU 的 Chrome。按[五批计划](cheatsheet-plan.md)核对，较新记录补充此前的首轮结论。按功能查找时，先看主表最后一列和对应阶段。按教学项目查找时，参见[中文](teaching-preview.md)或[英文](teaching-preview.en.md)讲义。

|核查范围|本次证据|
|---|---|
|旧版界面|主工具栏 25 项、地图工具栏 10 项的名称顺序和中文提示，Clusters 19 项及局部统计 9 组的记录。具体按钮、右键、取消与输出见相应条目。|
|教材|[两卷索引](textbook.md)的 698 个编号中，615 个有直接报告，53 个父标题已有下级案例，30 个为 Topics Covered。覆盖按案例和参数判定。33 章共 161 个练习。|
|自动化|Cheat Sheet 61 条入口映射到可用分析、地图类型或工具。包内 86 个 MCP 工具与 WebMCP 共用参数定义，Web 另有 geoda_map_window。注册检查使用测试容器，具体调用见各阶段。|
|课堂试用包|1.30 验收 18 个项目在每端共 32 个分析与联动窗口。[项目记录](results/teaching-preview/projects.json)和[连续切层记录](results/teaching-preview/lesson45.json)各保存两端深比较一致后的单份数据。1.31 验收 45 轮连续操作。[试用清单](results/teaching-preview/preview.json)和[断网恢复](results/teaching-preview/offline.json)对应同一个 Web 构建。|

运行 `node tools/teaching-audit.mts` 可检查入口与教材记录，追加试用目录可比对工具目录、双语讲义中的项目名、项目摘要和 Web 资源。该命令不启动应用。实际开窗检查见[仓库说明](../../README.md)。

**已知差异与范围**　19.3.6 记录旧版 t-SNE 编译选项对 ItalyBanks 的影响和 Oaxaca 界面轨迹未对齐的情况。3.12 用模拟屏幕验证拔屏回落，实体双屏和物理触控板未实测。数据库测试有本机 PostgreSQL / PostGIS 证据，未完成 MySQL / Oracle 实例验证。KML 仅支持 1.8 等条目所列输入。试用包使用临时签名，未公证。Windows / Linux、24 窗压力与真实课堂反馈未纳入本次试用验收。

## 主工具栏，从左到右

|序号|按钮|旧版行为和依据|Next 两端本轮验证|差异或下一项检查|
|---:|---|---|---|---|
|1|Open|操作，空项目的文件夹打开 Connect to Data Source|双栏，单击 Chicago 示例载入 77 行，关闭对话框保留工作区。Desktop 的 Connect 和 CSV 预览分属独立窗口，Web 可拖动 Connect 标题栏|普通启动时空工具栏只启用 Open。打开项目后禁用 Open、New、Recent 和 Open Project，先关闭才能换项目。见 1.1、1.2、1.3、1.4、1.5、1.6、1.7、1.8、1.9、1.10、1.11，项目信息见 1.12，混合 FileGDB 见 1.13，混合 GeoPackage 见 1.14，切层读取见 1.15，KML 叠加见 1.16，GeoArrow 面见 1.17，语言切换见 1.18，教学项目见 1.19，双语手册见 1.20，地图整包检查见 1.21，示例与断网恢复见 1.22，试用包见 1.23，HTTP 超时见 1.24，SQLite 元数据见 1.25，PostGIS 元数据见 1.26，连接侧栏见 1.27，地图选区偏好见 1.28，切层重建见 1.29，整包开窗验收见 1.30，连续 45 轮见 1.31|
|2|Close|操作，关闭当前项目，留下主工具栏|取消保留项目。确认后复位到空工具栏，表格、地图和分析随项目关闭|保留未保存更改提示。重开 Ceará 后旧项目版本号失效|
|3|Save|操作，Save As、Save Selected As、Save Project 分开|Guerry 两期时间组 `.gda` 重开 85 行。Carjackings 另存 207 行 GeoPackage、PostGIS 新表及独立项目，核对全部行键|见 3.1–3.10。Desktop 可确认后更新当前项目，保留外部原数据。数据库仅新建表。DBF 名称可预览和修改，CSV 类型见 3.11，多排与多屏恢复见 3.12|
|4|Table|操作，地图打开时没有表格，单击后独立显示|手动打开、关闭、再打开，选中一行，后续各窗口保持选区|Desktop 为独立窗口，Web 为可关闭面板。表格工具会按需打开，纯表数据直接显示。选择工具见 4.1、4.2。计算器见 4.3–4.8，跨期结果及随机抽样见 4.3.1–2、4.5.1、4.8.1。编码见 4.9、4.9.1，数字格式见 4.9.2、4.12.3。Aggregate 见 4.10、4.10.1。Merge 见 4.11–4.11.7。变量属性见 4.12–4.12.2。日期自动匹配见 4.12.4–5|
|5|Tools|操作，Weights Manager、Shape、Spatial Join、Dissolve|手填网格默认 2×2，已有层范围、坐标列表、无图层提醒、计数连接和分组预览|无项目可独立建网格，空间连接可以在窗口里直接加数据。Shape 见 5.1、5.2–5.2.4。Spatial Join 见 5.3、5.3.1–2。Dissolve 见 5.4、5.4.1|
|6|Weights Manager|操作，空列表只可 Create 或 Load。先选 ID，再配邻接和距离|创建 Queen、加载 GAL、切换活动矩阵、查看图与交集、移除和取消|移除提示及依赖窗口处理见第三轮记录。距离与核权重见 6.1。矩阵运算见 6.2。依赖窗口见 6.3。连接度直方图见 6.4，独立连接视图见 6.5，图形样式见 6.6，地图工具栏见 6.7，直方图状态栏和图片见 6.8，保存邻居数与选区见 6.9，创建 ID 见 6.10，分块见 6.11，精度见 6.12，跨期坐标与多选见 6.13，双矩阵四窗重开见 6.14，孤立点与自连接见 6.15|
|7|Maps and Rates|操作，先选 2–10 类，再选变量，新建独立地图|四分位新图、右键改等距、图例编辑、无主题图、保存类别及五种率图|动画和自定义断点见下文。条件地图的显示精度与文本分组见 7.1、7.2，其他分面操作见第 18 项。独立地图分类描边与图例复制见 7.3，经典自然断点与精确 Jenks 见 7.4，主地图分类描边见 7.5，率图自然断点和默认值见 7.6，原窗重设见 7.7，切换单变量见 7.8，率图自定义断点见 7.9，共址图见 7.10，率图解释见 7.11，主菜单共址图和保存见 7.12，独立地图连接图见 7.13，率图连接图见 7.14，对照率图保存见 7.15，对照率图连接图见 7.16，跨期变量见 7.17，时间同步见 7.18，主地图选区透明度见 7.19，独立地图高亮见 7.20，整图导出见 7.21，独立地图工具栏见 7.22，选择形状及赋值见 7.23，状态栏见 7.24，重叠记录见 7.25，形状中心与几何图层见 7.26，点图热图见 7.27，颜色见 7.28|
|8|Cartogram|操作，Oaxaca 选大小和颜色，ChicagoCCA 切换边界、框选和反选|Ceará 184 个圆、自定义分类、追加迭代、写表、状态栏和 PNG。ChicagoCCA 验证圆周命中与 77 行写表|选择与边界详见 8.1，追加两万次及停止见 8.2，自然断点见 8.3，地理联动窗口见 8.4，图内保存选择见 8.5，跨期变量见 8.6，选区透明度见 7.20，图片布局见 8.7，联动地图恢复见 8.8|
|9|Map Movie|操作，独立 Animation 控制窗，先选一个变量|两端核对排序、播放、暂停、重置、阈值、选区与项目恢复，见 [Animation](#animation)|时间组和实际速度曲线见 9.1，播放边界与工具控制见 9.2，时间缺口和单变量行数见 9.3，并列排名见 9.4|
|10|Category Editor|操作，区分主菜单新建、图上新建和编辑已有方案|变量、标题、断点、改名、取消删除、预览写表及 Guerry 重开。时间组和断点精度见 10.1|旧版取消命名后会保留禁用的编辑器，Next 关闭新建流程。自动自然断点见 10.2，断点滑块见 10.3，单类方案见 10.4，跨期固定范围与占位符见 10.5，频数轴见 10.6，右键与保存选择见 10.7，预览图片见 10.8|
|11|Histogram|实看，变量、组数、统计与自定义分类|选择变量，右键设置组数或创建分类|两端核对 7 组和 10 组，另存分类后频数不变。12 组配色与点选见 11.1，文本分组见 11.2，轴与精度见 11.3，分期与时间缺口见 11.4，图片尺寸见 11.5，按变量恢复窗口见 11.6|
|12|Box Plot|实看，Hinge、精度、统计与配色|标题显示系数，统计在图下方|两端核对 15 与 5 个上侧离群点，精度独立。跨期视图见 12.1，刻度见 12.2，GPU 几何见 12.3，时间缺口见 12.4，图片尺寸见 12.5|
|13|Scatter Plot|实看，双列选变量、数据、平滑与分组回归|换轴、标准化、LOWESS 参数窗口|两端核对回归、取消保留选区、换轴与标准化坐标，独立跨期刻度与滞后见 13.1，自动刻度见 13.2，双轴缺测联动见 13.3，图片尺寸见 13.4，选区透明度见 13.5|
|14|Scatter Plot Matrix|操作，双击、箭头增删、上下移动、单变量提示及两项颜色|两端核对教材 12 个斜率、相关、平滑、导出、颜色与重开|见第 14 项和 14.1，保留取消回退，分期与保存选择见 14.2，位图格式见 14.3|
|15|Bubble Chart|操作，大小和颜色、图例右键、复制图例和整图入口|四列变量、大小重置、图例、坐标轴、保存、恢复和两类 PNG|见第 15 项和 15.1，保留常量大小，坐标与选取见 15.2–3，分期见 15.4，导出版面见 15.5，教学项目往返见 15.6|
|16|3D Scatter Plot|操作，Data 与 OpenGL、旋转、投影、选框、颜色|两端验证 X/Y/Z、六个滑块、三轴旋转、带权重选框、导出和重开|见 16、16.1 与 16.2，双键平移和右拖缩放见 16.3，分期见 16.4，导出菜单见 16.5（15.5 合记）|
|17|Parallel Coordinate Plot|操作，双列移入移出、圆柄排序、标准化、分类及图例菜单|两端实测鼠标与键盘排序、分位图例、刷选、复制、导出和重开|见 17、17.1–2，512 轴分段显示，时间轴见 17.3，导出版面见 17.4（15.5 合记）|
|18|Conditional Plot|操作，四种变量框、分面分类、区间与地图菜单|两端验证空分面、单条件、联动、图例、导出、重开及地图三种选区|见 18、18.1、18.2，10×10 分面见 18.3，分期见 18.4，导出见 18.5，工具栏联测见 18.6|
|19|Clusters|操作，19 项均已走查|PCA、MDS、t-SNE 与 17 种聚类、匹配与验证独立地图已复核|各项差异见 19.1–19.19 及后续复核，max-p 候选逐行核对见 19.16.2，PCA 分期、连选与报告另存见 19.1.3–4，MDS 分期、精度、单位、保存和三维图见 19.2.6–9，t-SNE 回放、日志和核心数值见 19.3.3–6，年度下限和聚类摘要见 19.4.2–3 / 19.5.2–3，质心加权与报告见 19.6.2–3 / 19.7.2–3 / 19.8.2–3，密度聚类年度、阈值与历史见 19.9.2–5 / 19.10.2–3，空间约束见 19.11.2–19.14.2，连通修复与树划分摘要见 19.11.3–19.14.3，百分比下限与摘要见 19.15.2–3 / 19.16.3–4，分期指标见 19.17.2–19.19.2，指标与独立报告见 19.17.3–19.19.3，自动加权停止条件见 19.4.4，树聚类连通性见 19.12.4–19.14.4|
|20|Moran Scatter Plot|实开四类，分组回归框选、右键和逐列保存|双端三图联动、先选后开、置换比较、复制和保存 PNG、工具读写通过|见 20.1–6，含分期、缺期及固定纵轴，另含置换分布及右键重算，孤立点确认见 20.7|
|21|Spatial Correlogram / Distance Scatter Plot|实开参数、右键、统计、LOWESS 重置、抽样、LOESS 及保存|两端对齐 10 色循环、坐标标尺与平滑曲线，CSV 和图像导出通过|见 21.1–7，含分期选择与 148,104 对实测，另核对滑块和整层半对角线|
|22|Cluster Maps|操作，局部 Moran、Geary 等分项见下表|双端项目恢复、MCP 和 WebMCP 逐项验证|见 22.1–22.9，显著性图联动与导航见 22.1.1–19，单变量散点图见 22.1.20，子窗设置见 22.1.22，自定义阈值分色见 22.1.21，差分与 EB 见 22.2.1–4，Geary 见 22.3.1，G / G* 见 22.4.1，双变量见 22.5.1–2，多变量 Geary 见 22.6.1，连接计数见 22.7.1–2，分位数见 22.8.1–2，邻居匹配见 22.9.1–8，缺期和冲突见 22.5.3 / 22.6.2，推断对话框见 22.2.5 / 22.3.2 / 22.4.2，结果字段见 22.5.4 / 22.6.3，连接计数校正见 22.7.3 / 22.8.3，共址和零连接见 22.7.4 / 22.8.4，匹配结果字段见 22.9.9，无邻居时三窗与保存见 22.1.23|
|23|Time|旧版 Oaxaca 四组工程，实跑播放器与编辑器|双端播放、滞后轴、四组导入、增删时期、移动补位、解组、时空表预览及重开通过|见 23.1–23.10，七种时空表与 GAL 已测，PostgreSQL 本机实例已测，已核对相关图时间同步，播放器复用见 23.9，分组缺期导出见 23.10|
|24|Averages Chart|旧版双重差分、全样本时期切换、Save Dummy、独立报告右键和另存|两端核对面板、反选、推断指标、重开、报告文本与工具输出|见 24.1–24.6，Save Dummy / Save Test Results 已测 SQLite 和 Parquet，PostgreSQL 本机实例已测，已核对纵轴和缺期、跨期标记与方向|
|25|Regression|操作，OLS、Spatial Lag、Spatial Error、连续运行、保存到表格、报告右键|两端核对系数、协方差、570 行预测误差与项目重开，分次读取和文本另存|见 25.1–25.4，已核对移除和重加协变量，孤立点及数值权重诊断见 25.5|

## 打开项目、连接数据和表格

|操作|本机旧版|Next 本轮结果或限制|
|---|---|---|
|File → New|Connect to Data Source|进入 File 与 Sample Data 双栏，同一页面也能选择 Recent|
|File → New From Recent|最近项目入口|直接定位 Recent，即便曾隐藏右栏也能访问|
|File → Open Project|直接显示系统选文件框，取消不打开项目|Desktop、Web 以及 Cmd/Ctrl+O 直接选一个 .gda 或 .gdan。已用新建的临时项目验证两端保存与重开，不使用用户项目|
|File 页|浏览、拖放、连接、关闭|支持浏览和拖放。桌面与 Web 都可先选旧 XML .gda 再补齐 GeoJSON 和引用的权重文件，也可一次选齐|
|Database 页|看到 PostgreSQL 主机、端口、数据库、用户、密码|支持本地 GeoPackage、SQLite/SpatiaLite 和 PostgreSQL/PostGIS 只读图层。见 1.1、1.4、1.7|
|Web 页|看到 GeoJSON 地址输入框|GeoJSON 和 WFS 2.0 真实服务两端通过，见阶段 204|
|Sample Data|缩略图，单击 Ceará Zika 打开地图|单击加载，可搜索和按教材卷筛选。Textbook 为扩展页|
|隐藏右栏|旧版有不再显示选项|Next 单独记住隐藏 Recent 和 Sample Data 的选择|
|首次打开空间数据|示例只出现一张地图，Table 不自动出现|普通启动显示空工具栏。空间数据打开一张地图。纯表格数据直接打开 Table。显式演示入口保留联动示例|
|Table → Selection Tool|实看 New / From / Append、区间、未定义值、邻居、反选|两端已核对各模式、缺失值、邻居与状态保护，赋值和时间控件见 4.1、4.2|
|Table → Calculator|实看 Special、Univariate、Bivariate、Spatial Lag、Rates、Date/Time|六页见 4.3–4.8。另保留 Expression 页|

## 第三轮 Tools、Weights Manager、Maps and Rates

在本机旧版 GeoDa 的 Oaxaca 项目中查看菜单、打开对话框和一张新的 ppov_20 四分位地图。关闭本次创建的窗口，保留已有表格和项目。没有向旧版项目写入权重或字段。以下行中，数值验证来自 Next 的 Electron 和 Chromium 两端，除非另有说明。

|入口|旧版行为或依据|Next 操作和结果|
|---|---|---|
|Tools → Shape → Points from Table|New Map Coordinates，X/Longitude 和 Y/Latitude 两个列表|SevenPoints 自动识别 X、Y。取消后通过共用接口生成 7 行点图层。保留 CRS、预览与缺失值处理|
|Shape → Create Grid|手填坐标初值 0.0，行列各 2。另有 ASCII、空间文件、已有图层范围|默认无效范围不能创建。选择 Oaxaca 范围预览 4 格。另用明确范围创建 4 格网格|
|Spatial Join|只有一个图层时提示再加载一层|不再把当前层作为自己的来源。网格与 SevenPoints 计数预览匹配 7 条，关系对共 7 个|
|Dissolve|分组、可选属性双列表、Count、Average、Max、Min、Sum|选择 Oaxaca 的 Region，另在网格按 ROW 预览两个多边形，各含 2 格。保留额外统计方法。输出见 5.4、5.4.1|
|Weights Manager → Create|未指定 ID 时参数不可用。Queen 一阶默认，含低阶和精度可选|选 ID 创建 Oaxaca 的 Queen，3,306 条有向邻接记录。查看 Connectivity Graph，取消和确认移除|
|Distance Weight|查看质心、变量、欧氏距离、距离带、KNN 默认 4、Kernel 默认 Uniform|核函数、带宽和对角线见 6.1|
|Load、切换、交集|旧版空列表下依赖矩阵的操作禁用|4 格网格用 POLY_ID 建 Queen，12 条连接。导入合成 Chain.gal，6 条连接。切回 Queen，看 Connectivity Map，选 Chain 取交集，邻居数为 1、2、2、1。Union、Make Symmetric、mutual 逐行复核见 6.2|
|Remove|旧版源码 WeightsManFrame::OnRemoveBtn 只在有依赖窗口时确认，并尝试关闭依赖窗口|依赖窗口清单与确认关闭见 6.3。取消保留矩阵|
|Map → Quantile Map → 4|实测旧版新开 Quantile: ppov_20，最后一组 142 条|Next 得到 141、144、143、142。主菜单创建独立地图，画布右键 Change Current Map Type → Equal Intervals Map → 3 只更新此窗口，计数 39、137、394|
|主地图和独立专题图的图例|左侧纵排，色块与分类对应|拖动标题栏浮动，拖回左上角停靠。单击分类联动选择，双击标题或分类打开 Legend Options。拖动时保持地图投影和可用宽度不变。主地图按图层、独立专题图和 Cartogram 按窗口在 .gda 里保存位置和样式。Web 浮动后也可点 ↤ 停靠|
|桌面地图窗口|主工具栏和地图工具栏独立|底图、图层、概览变量、图片导出、项目详情和 Spatial 使用单独窗口。底图署名随所属地图显示。数据集名称、Undo、Invert、Clear 和选中数位于主地图底部，可用 Show Status Bar 切换。隐藏时仍能通过画布右键菜单操作联动选择。Carjackings 选中 499 个点后保留各自分类色，图例不随未选点淡化|
|Cartogram 右键|旧版菜单资源 rc/menus.xrc 和 CartogramNewView.cpp 中的 Classification Themes、Improve Cartogram、Save Categories|增加 Themeless 和 2–10 类的快捷选择。Guerry 切换颜色分类时保留 85 个圆的位置与大小|
|独立图例色块右键|旧版提供分类填色、描边、精度、科学记数、背景、复制|Next 在 Legend Options 中集中设置。SevenPoints 的 X 自然断点 3 类，设两位精度并修改第一类颜色，另一张无主题图保留 7 条。按类别描边与剪贴板写入验证见 7.3|
|Save Categories|画布右键可保存分类|独立地图支持保存。自动化读回 1、1、1、2、2、3、3。缺失保留空值|
|Rates-Calculated Map|实看 Raw Rate、Excess Risk、Empirical Bayes、Spatial Rate、Spatial Empirical Bayes。Raw Rate 用事件与基数两列，Quantile Map 默认 4 类|两端从菜单打开 Raw Rate，确认默认值后生成率图。另四项的记录如下|
|Excess Risk、Empirical Bayes|前者只有 Event 与 Base，不显示 Map Themes。后者默认 Quantile Map，4 类|两端实际生成 Oaxaca DIS20 / PTOT20 图。Excess Risk 六组为 1、16、194、312、45、2，EB 四组为 142、143、143、142|
|Spatial Rate、Spatial Empirical Bayes|旧版没有权重时都弹出 No Weights Found|Next 手动打开时提示先创建或加载权重。两端确认缺权重提示，用已激活的 OaxacaQueen 生成两张图，四组均为 142、143、143、142。与上一行一起比较各图前三条记录的数值，保留 10 位有效数字，两端一致。原有脚本和项目可继续使用内置 Queen|

运行 `bash tests/integration/classic-menus.sh` 需要已构建 Desktop、Web 与 SQL 资源。四组独立流程分别由 145、146、147、148 驱动，共享 DOM 操作和结果断言。桌面使用本机 MCP 套接字，Web 使用浏览器内的 WebMCP 测试注册器。旧版截图只能核实可见的分组数值，两端一致不等于所有结果都与旧版做过数值对照。

## 第二轮对话框和右键菜单

本机旧版已打开 Oaxaca，检查后只关闭本轮新开的表格和对话框，未写入数据。两端使用同一个 Oaxaca GeoJSON 副本验证。实测左下角为 −98.552707、15.658063，右上角为 −93.867427、18.669688。

|入口|旧版观察|Next 处理与差异|
|---|---|---|
|File → Project Information|项目标题、项目路径、数据源、图层、记录和列数、范围、CRS|两端按需读取活动层，显示 570 行、属性列、表格组、选区、权重、EPSG 和 WGS 84 边界。文件路径和 PROJ 字符串见 1.12|
|Oaxaca 字段|旧版显示 412 列，包括 id 和 ID|源文件有 411 个属性，另有 Feature.id，570 行都与属性 ID 一致。Next 单列显示行键，属性数保持 411|
|表头和单元格右键|Aggregate、Merge、选择、计算器、变量、编码和数字格式|按旧版次序共用一份菜单，针对当前源字段额外提供 Rename。列管理和单列格式保留在后面|
|Rename Variable|标题、New variable name、预填字段、OK、Cancel|右键 Shape_Area 时预填并锁定目标列。测试取消后读取原始值，另外通过工具执行重命名并校验值|
|Add Variable|默认 Real，插在第一个字段前。无名称时不能添加，整数禁用小数位|两端已核对。Next 还可设置初值和日期类型|
|Delete Variable(s)|初始未选择，Delete 禁用，另有 Close|从顶部菜单进入时无预选。右键可预选当前字段。保留依赖检查和输入确认。未在旧版执行删除|
|Setup Number Formatting|Decimal、Thousands、Reset to default、OK、Cancel|两端校验分隔符不同，支持逗号小数、句点分组、空格或无分组。保存为本地显示偏好，列的显式格式优先。实数默认显示 6 位，完整精度选项见 4.12.3|
|Encode|提供现有表的多种编码|支持按列预览、转换、撤销，原始字节无法还原则拒绝写回。另保留编码文件导入，见 4.9|

## 地图窗口工具栏

按旧版窗口实看顺序对照 Next 的地图工具定义。已操作的按钮见对应阶段记录，其他行为待核。地图工具栏独立于 25 个主工具栏按钮。

|序号|旧版按钮|Next 行为和待核事项|
|---:|---|---|
|1|Select|矩形、圆和线、Shift 单击切换和拖选追加已核，见 242。主地图选区透明度见 7.19|
|2|Invert Select|Oaxaca 0 ↔ 570，Web 按钮和两端工具已核，见 242|
|3|Add Map Layer|连接窗口、叠放、自动显示图层设置和当前地图保留见 243，最多 20 层|
|4|Map Layer Settings|单层、多层、显隐计数与右键关联设置已核，见 244|
|5|Zoom In|框选按可用画布比例放大，单击不变，Shift 反向，见 245|
|6|Zoom Out|以当前中心减半，可小于全图，见 245|
|7|Pan|拖动平移，空格临时平移，物理触控板待核，见 245|
|8|Full Extent|双图层复位与项目重开已核，见 245|
|9|Base Map|快捷菜单、独立配置、实时透明度、离线和在线主题见 246。旧版自定义瓦片源与缓存清理另列差异|
|10|Refresh|实际请求与新帧、保留相机和透明度见 247|

补记，旧版地图工具栏共 10 个图标，以 Refresh 结束。Next 两端已移除色带及重复的 Layers & style 按钮。图例上的 ⋮ 和地图右键仍可修改配色。Web 主地图可单独关闭，再用 Map → Show Map 恢复。见测试 153、154。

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

## Animation

**第 9 项，Map → Map Movie。** 参照[第一卷 §5.5 图 5.11–5.12](https://lanselin.github.io/introbook_vol1/mapanimation.html)正文和本机 `~/Applications/GeoDa.app` 的 Animation 窗口。教材图中两个变量的地图由用户分别打开。实测预期是增加 1 个控制窗、0 张地图，选变量前不提交选区。旧版现场窗口显示 Oaxaca，故旧版记录与 Ceará 教材检验分开。

|证据|操作与结果|
|---|---|
|旧版实际操作|Animation 中 Variable 初始为空，播放、前后步和进度条禁用。Loop、Cumulative、Ascending order 默认开启，Reverse 关闭。选 Oaxaca 的 ppov_10，最小 20.200、最大 99。前进一次为第 190 条，切换降序仍在第一帧，变为第 352 条。勾选 Reverse 后按前进仍到第二帧，第 233 条、98.900。手动后退两次回到空帧。|
|源码及独立数据|对照旧版 `DialogTools/DataMovieDlg.cpp`。Rust 测试 `animation_matches_classic_oaxaca_steps` 按原始行号和数值核对以上三条观测，显示容差 0.0005。|
|Next 双端实际操作|桌面端另用 Map 菜单打开 Oaxaca，ppov_10 首帧为原始第 190 条、ID 20191、值 20.2，标题保持 Animation。两端通过工具栏新开单变量控制窗，核对空状态、默认项、单步、切换排序、反向播放、暂停、恢复、循环、重置和定位。Ceará 共 184 条，sanitation 升序阈值 0.536 选中 21 条。第 21 帧为原始第 14 条，ID 2301208。两端选中键与源文件逐键一致。|
|MCP / WebMCP|用同一套窗口查询和修改命令读取选区，关闭累计仅保留 2301208。关窗后用单字段和阈值重新打开。Web 采用浏览器内注册器，Desktop 使用本机套接字。|
|项目恢复|Guerry 单字段 Litercy，倒序、Reverse、速度 5、停在第 4 帧，另手选一条后保存。两端读取真实 DuckDB .gda，动画保持暂停，恢复手选记录。文件位置由测试驱动代选。|
|有意差异与未测|保留数字阈值、Reset 和每秒步数。已有双字段项目和显式双字段脚本保留联动地图。此次未实测旧版连续播放速度、时间组下拉和全部缺失的变量，也未重跑旧双字段全套。|

构建好 Desktop、Web 和 SQL 后，运行 `bash tests/integration/classic-animation.sh` 检查控制窗和选中键。`tests/integration/scenarios/project-round-trip.cjs` 负责项目恢复。测试 19 与 125 按新单字段路径检查，双字段兼容另见 `tests/integration/movie-seek.cjs`。

## Cartogram、Category Editor 和自定义断点

对照本机旧版 GeoDa 的 Oaxaca 窗口、第一卷 [§4.6 图 4.17](https://lanselin.github.io/introbook_vol1/pics/pics04/04_24_catedit.png) 和 [§5.4 图 5.9](https://lanselin.github.io/introbook_vol1/pics/pics04/04_28_cartogram.png)。旧版用 Shape_Area 控制大小，ppov_20 控制颜色，Hinge 1.5 的六类为 17、124、144、143、142、0。Next 的数值对照另用教材 Ceará。

|旧版入口与观察|Next 的实现和证据|
|---|---|
|Map → Cartogram，分别选 Circle Size 和 Circle Color|两列均选 housing 得 6、40、46、48、43、1。只改颜色分类后逐行比较 184 个圆，圆心和半径均保持原值|
|Select、Invert Selection、Zoom In、Zoom Out、Pan、Full Extent、Refresh|保留七个工具和顺序。右键 Selection Shape 可选矩形、圆形和线段。重开核对线形选择，未逐个回放所有拖动手势|
|Classification Themes → Custom Breaks → Create New Custom|沿用当前颜色字段并提示命名。已有方案在分类选择器中按名复用。新方案不覆盖主地图主题，关联地图仍在独立窗口|
|Improve Cartogram|追加 100、500、1000、5000、10000、20000 次，另可按时长运行和分批停止。验证 100 到 200 次及分批计算，不以菜单出现作为长时间运行证据|
|Color、Show Status Bar|支持轮廓、背景色和状态栏。首行显示 0.798 与 0.538。旧版 Show Map Boundary 在变形图上无效，见 8.1|
|Save Categories、Save Selection、Copy Image、Save Image As|核对了 184 个分类编码和含图例的 2028 像素宽 PNG。Save Selection 走表格指示变量，核对了空选择时禁用。未实际执行选择写表或覆盖系统剪贴板|
|Map → Custom Breaks → Create New Custom|先选变量，再命名。主地图右键使用当前字段。Category Editor 按钮直接进入编辑器。New、Edit Title 和 Delete 分开，删除需确认。本轮测试取消删除|
|Assoc. Var.、Breaks、Categories、Color Scheme、Automatic Labels、断点单选与滑块|用 0.4、0.6、0.8、0.9 分五类，sanitation 得 0、75、95、12、2，改用 infra 得 16、139、28、1、0。断点无序时禁用应用。保留空类，预览按区间宽度绘制，缺失值单列在图例|
|Save Categories to Table|编辑器将当前预览按键写入新列。主地图仍可显示 sanitation，写入 infra 的类别。Guerry 单独验证 DuckDB 项目，重开后命名方案、三类计数 23、39、23、颜色与标签、图例、状态栏和选择工具均恢复|

对照脚本见 `tests/integration`。以下各行分别使用桌面驱动 `scenarios/project-controls.desktop.cjs` 和 Chromium 驱动 `chrome.mts`，在 JSON 输出路径后加对应参数。Desktop 通过本机 MCP 套接字，Web 通过注册的 WebMCP 工具操作。

|Desktop|Web|本次证据目录|
|---|---|---|
|--cartogram-editor|--book156|runs/classic156|
|--categories|--book157|runs/classic157|
|--cartogram-output|--book158|runs/classic158|
|--save-restore|--book144|runs/classic159|
|--map-locale|--book160|runs/classic160|

### 语言与教材

在 Connect → Textbook 或离线 Classroom Exercises 选择 English 或简体中文。首次使用根据系统语言选择，其他语言回退英文。教程按同一练习记录共享变量、菜单路径、答案和练习文件。离线页按相同章节编号保留进度。构建时检查每条英文练习、说明、文件注释和章节指标，`classroom-locales.cjs` 检查离线页 33 章和 161 项练习。此项只验证内容覆盖和切换，未重新执行全部练习。

两个新窗口的主要标签和提示采用共享语言设置。切换简体中文后用新窗口核对变量标签，acu_mic_4q 的 65 个缺失值只进入图例。全局菜单见 1.18，部分错误信息和其他窗口仍有英文。后续翻译应保留项目中用户定义的字段名、标题和 MCP 参数，界面显示文字与命令标识分别维护。

## 主工具栏与第七章图表复核

在 macOS 上运行旧版 GeoDa，使用 Oaxaca 核对变量选择、右键菜单和参数窗口，再与第一卷 [§7.2](https://lanselin.github.io/introbook_vol1/analyzing-the-distribution-of-a-single-variable.html) 和 [§7.3](https://lanselin.github.io/introbook_vol1/scatterplot.html) 的图 7.5、7.8、7.10 比较。每个图表单独开窗。并排比较时可以打开两个窗口，选区联动，设置独立。

|位置|旧版实看或操作|Next 处理与验证范围|
|---|---|---|
|主工具栏|macOS 原生标题栏，25 个工具，分隔线见 `rc/toolbar.xrc`|默认 Classic HD，以 32 单位绘制的 SVG。偏好中仍可选择原始位图或现代图标。桌面原生标题显示项目名，Space 菜单保留空间分析。实测 1100 × 80，另检查 1024、800 宽，按钮都可见。|
|Histogram → Variable Settings|单列选 ppov_20|首次取消关闭窗口，换变量时取消保留原设置。7 组频数为 13、20、34、53、94、144、212。|
|Choose Intervals|输入 10，OK 或 Close|确认后切回等距分组。10 组为 7、11、17、18、37、46、58、99、127、150。|
|Histogram Classification → Create New Custom|直接进入分类编辑器，带入当前九个断点和默认标题|核对保存后十组频数不变。支持 2 至 10 个递增区间，唯一值、常量或超出范围时提示从分位数开始。可取消或另存新名称。|
|Histogram → View|唯一值、统计、坐标轴、状态栏|默认按柱对齐统计列。保留可切换的行表格，便于检查选区占比和期望数。|
|Box Plot → Hinge|1.5 与 3.0，系数显示在标题中|c_ptot12 的上侧离群点为 15 与 5。点击上侧离群点或通过工具选择第 3 类。复核下方八项统计，中位数 2.9702。|
|Box Plot → View / Color|纵轴、统计量、点色与背景色|单变量图采用居中空心点、酒红箱体、橙色中位线与绿色均值标记。大数据密集模式继续使用小方点。|
|Scatter Plot Variables|独立 X、Y 列表|选择 ppov_20 和 pfood_20，570 对，R² 0.091，截距 7.907，斜率 0.243。再次打开后取消，保留 5 条选择。|
|Selection Shape / Data|矩形、圆、线段，原值和标准化切换|核对交换字段后的坐标顺序，标准化斜率约 0.301412。|
|Smoother → Edit LOWESS Parameters|带宽、迭代、步长、Help、Reset、Apply|独立参数窗口，草稿取消不提交。核对带宽从 0.4 重置为 0.2，迭代 5 次，步长 0.02，应用后绘制平滑线。|
|Scatter Plot → View / Color|固定纵横比、分组回归、统计、原点轴、状态栏、回归线色、点色与背景色|保留分组回归与 Chow 检验，统计和坐标轴精度分别设置。未对每种颜色、开关组合做像素比对。|
|三个图的公共命令|显示精度、轴精度、选区保存、复制、另存图像|设置窗口支持定点格式。桌面通过原生保存对话框，Web 下载 PNG。本轮校验了桌面散点图 PNG，未覆盖系统剪贴板授权。|

`tests/integration/scenarios/classic-plots.cjs` 由 Electron 的 `--classic-plots` 和 Chromium 的 `--book161` 共用。桌面通过本地 MCP 套接字，Web 通过测试注册器调用 WebMCP。另用 `--toolbar-hd` 对比工具顺序、菜单、点击区域和首次取消。检查项目名和窗口类型，避免取到上一张图。

## 外观与地图配色

连接数据源窗口中的 Appearance 立即生效。File → Preferences 中的 Appearance 在 Apply 或 OK 后生效。默认跟随系统，也可选浅色或深色。桌面用户配置和浏览器站点分别记录偏好，同一端已经打开的窗口会同步更新。独立课堂 HTML 按系统外观显示。

- 默认底色在绘制时确定。更改分类、显示精度或状态栏不应固定地图和图例的背景。旧项目中已经保存的白色也视为显式设置。切换外观保留色带、底图和选区。
- MCP 和 WebMCP 的 `geoda_map_legend` 用 `background` 设置图例底色，用 `map_background` 设置地图底色。两者都接受六位十六进制颜色。未设置时按主题显示。
- `tests/integration/scenarios/appearance.cjs` 通过 Electron 的 `--appearance` 和 Chromium 的 `--book162` 驱动同一流程。检查连接窗口、表格与散点图实际显示颜色，并校验切换后仍保留 Oaxaca 的回归斜率、选中键、窗口和自定义底色。原生地图的默认底色、标题栏与分类元数据由 `dark_paper_preserves_class_colors` 检查。其他分析窗口尚未逐一做像素核验。

## 第 14 项　Scatter Plot Matrix

先运行 `~/Applications/GeoDa.app`，用 Oaxaca 副本检查 Explore → Scatter Plot Matrix、Add/Remove Variables、右键 Options、LOWESS 和精度对话框。参照[第一卷 §7.4 图 7.16–7.18](https://lanselin.github.io/introbook_vol1/scatter-plot-matrix.html)。预期只增加一个矩阵窗口，按 ppov_20、pfood_20、c_ptot12、ALTID 排列，行 Y、列 X，4 个直方图和 12 个回归。

|核对项|两端实现与验证|
|---|---|
|Variables / Include|空表不画默认图。单选后保留字段并提示继续选择，双击或箭头增删，Up / Down 重排。保留 Next 的即时预览、Done 和 Cancel。取消更改可回到原矩阵。|
|Selection Shape / Data|矩形、圆、线共用行键。570 行、6,840 个点，23 组直方图首组 3 个键。图 7.16 的 12 个斜率按三位小数逐一核对，10 个 p < 0.01。WebMCP 和 MCP 的 `geoda_matrix_cells` 均通过，标准化后首对 r = 0.301412，镜像误差不超过 1e-10。|
|Smoother / View|线性、斜率默认开，分组回归默认关。LOWESS 参数初值 0.2、5、0.02，支持重置和确认。带宽 0.6 得到 12 条曲线。坐标轴从 1 位非定点改成 2 位定点，`axisFixed` 随项目保存。刻度与教材四轴相符。|
|Color / Save Image As|独立点色和线色，空心点、左侧与底部变量名。Desktop 从所属窗口保存 2148 像素宽 PNG，Web 验证下载 Blob。旧版重复的保存菜单合并成一项。未自动操作系统颜色选择器。|
|项目与语言|桌面中文和 Web 英文各自保存、关闭、重开 DuckDB 项目，核对顺序、精度和标准化。无效选择不暴露旧的拟合结果。|

复核入口为 `tests/integration/scenarios/scatter-plot-matrix.cjs`（Desktop `--phase163`、Chromium `--book163`）和 `tests/integration/scatter-plot-matrix.mjs`。共享 Rust 拟合和 LOWESS 沿用原有实现，点命中与图层绘制共用坐标。

另以 Web `--book110` 指定 8 组，首组刷选 12 条，范围刷选、换轴和标准化后保留相同 206 个键。

## 第 15 项　Bubble Chart

- 对照本机旧版 Explore → Bubble Chart 和[第一册 §8.3 图 8.7–8.10](https://lanselin.github.io/introbook_vol1/three-variables-bubble-chart-and-3-d-scatter-plot.html)。旧版先改颜色，再选大小，颜色会重新跟随。变量窗、右键 Data、MCP / WebMCP 遵循同一规则，显式指定颜色时以指定值为准。新窗口不再按样例字段名预选。两列表示固定半径。
- 旧版 Adjust Bubble Size 的 −95 至 +80 映射到 5% 至 180%，Reset 恢复 100%。保留工具接口先前支持的 200% 上限。右键 View、Color 和图例设置精度、科学计数法、底色、轮廓、原点线和标准化。Save Categories 默认勾选 CATEGORIES。图例命令合并在对话框中，未照搬通用菜单里的地图边界项。
- 本地 runs/phase164，原生 core 与 Wasm 对照通过，570 个气泡半径相对旧版 C++ 最大绝对误差 8.0e−15 以内。大小使用总体标准差，坐标标准化使用完整观测的样本标准差。截图复查后按 ScatterNewPlotView 的五等分修正刻度，bubble-axis.test.mjs 单独核对 X 的 −1 至 64 及 Y 的 −10 至 110。
- visit164 实测 Electron 中文与 Chromium 英文。标准差六组人数 0、90、225、152、82、21，工具选择最后一组 21 条。检查缩放及重置、图例精度、关闭轮廓和原点线、取消分类写表、PNG（桌面宽 1700）、改大小联动颜色。改固定大小与 Region 八类后保存并重开 DuckDB 项目，两端 geoda_view_save_categories 写回 570 行。工具读写分类限 1000 行，复制图例到系统剪贴板未实测。

## 第 16 项　3D Scatter Plot

- 对照本机旧版 3D Plot 和[第一册 §8.3.2 图 8.11–8.13](https://lanselin.github.io/introbook_vol1/three-variables-bubble-chart-and-3-d-scatter-plot.html)。旧版在本次气泡图后沿用三变量。Next 选择 X、Y 和可用的第三列，用户可独立更改。恢复左侧 Data、Rendering，默认直接旋转，黑底、白球、黄选中，X 洋红、Y 绿色向上、Z 青色，前后面宽度为 2:1。独立控制点云、Z-Y、X-Z、X-Y 投影，滚轮缩放，Ctrl / ⌘ 拖动红框。旧版图上右键未弹出专用菜单，Options → Color 三项在 Next 可从右键进入。
- 旧版滑块中心初值 10000，半边长 1000，折算为归一化中心 0 和完整边长 0.1。连续输入走一次预览和提交，避免 StaleRevision。MCP 和 WebMCP 的 geoda_view_update 配置框，geoda_cube_select 按当前版本用 Rust 计算成员。仅恢复框不会改项目选区。
- runs/phase165 的 visit165 在 Electron 中文、Chromium 英文均使用 WebGPU。显隐点云 570 → 0 → 570，保留 X-Y 投影。调整质量及六个滑块至中心 (−0.4,−0.4,−0.4)、各边 0.2，界面命中 21 个。工具 toggle 后为 0，改变视角再 replace 的 21 个键与界面一致。核对 PNG、DuckDB 重开、移除选框及最近点对。Linked multivariate 项目校验通过。
- 保留两角视图和屏幕框选模式，未复刻任意角度的轨迹球翻滚。旧版 OpenGL 细分精度改为画布像素倍率上限。没有活动权重时禁用邻居及连接线，带权重的图形效果仍需另核。

## 第 17 项　Parallel Coordinate Plot

- 本机旧版 Explore → Parallel Coordinate Plot 与[第一册 §8.5 图 8.19、8.20、8.21](https://lanselin.github.io/introbook_vol1/parallel-coordinate-plot.html)。Exclude 进入 Include，双击可反向移出并追加到候选末尾。新建不再按数据集预选，零或一轴时禁止提交。支持单个、全部、双击和键盘移动，编辑时 Close 还原旧配置。
- 左栏默认 Themeless (570)，绿色折线。轴名按分类字段着色，圆柄移到实际轴起点。Data 切换标准化，View 含 Statistics、坐标轴、精度、状态栏，另有分类、选择形状、背景色、保存类别与图例菜单。共享 Rust 给出样本统计量，标准化后各轴共用范围、整数虚线。选中时保留原线色、减弱未选中线条。工具可读 summary.axes 和分类，geoda_class_select 联动，geoda_view_save_categories 写表。
- runs/phase166 的 visit166 在 Electron 中文、Web 英文 WebGPU 验证通过。四个变量按图 8.19，peduc_20 均值 30.7288、样本标准差 10.3429，pss_20 样本标准差 11.5710。旧版实际拖动第 3 轴到第 2 轴，Next 本次用键盘移到同一位置。切换到 pepov_20 分类后第六组 21 个，工具反选归零。PNG 桌面宽 1700，Web 检查 MIME 与数据。重开保留顺序、精度、图例，写入 570 行。另查看桌面端原始和标准化结果截图。

## 第 18 项　Conditional Plot

- 在旧版 Explore → Conditional Plot 分别打开 Map、Histogram、Scatter Plot、Box Plot。先选水平、垂直分组，再选主题变量或 X、Y。对照[第一卷 §8.4 图 8.15–18](https://lanselin.github.io/introbook_vol1/conditionalplots.html) 与 Oaxaca 实窗，默认分位数保留空格，右键 Horizontal Bins Breaks → Unique Values 可展开二元变量。旧版还可将另一轴设为 Themeless。新版允许直接留空一个条件。
- 右键对照了两个方向的分类、线性与 LOWESS、Hinge、Choose Intervals（默认 7）、Selection Shape、Map Color Classification、边界、背景、状态、保存分类和图片。共享 Rust 保留空格，直方图统一切点和频数上限。两端中英文界面及 geoda_view_open/update、geoda_class_select、geoda_view_save_categories 共享分面次序与参数，空格不可点。
- phase167 的 multivariate-plots.cjs 比对原生与 Wasm；visit167 在中文 Electron 和英文 Chrome 通过。图 8.15 中列 190、191、189，斜率 0.389、0.341、0.348；图 8.16 六格 109、81、46、145、64、125，选中第二格联动 81。单轴 Region 得到 8 个箱线图，中位数首尾 15.8、35.8。直方图改为 10 组，最高频数 51。条件地图四格 151、136、130、153，PNG、关闭后重开 .gda 和 570 行分类写回通过。
- 限制为最多 64 格。旧版地图显示位数、剪贴板实际粘贴及全部形状的鼠标操作仍需逐项验证。更新了第 112 阶段的旧断言及菜单路径，未重跑整套旧教材测试。

## 第 19 项　Clusters

旧版实际菜单顺序为 PCA、MDS、t-SNE、K Means、K Medians、K Medoids、Spectral、Hierarchical、DBScan、HDBScan、SC K Means、SCHC、skater、redcap、AZP、max-p、Cluster Match Map、Make Spatial、Validation。每种方法单独记录，不能用一个方法的结果替代整组验证。

### 19.1　PCA

- 对照[第二卷 §2.3 图 2.4–2.6](https://lanselin.github.io/introbook_vol2/principal-components.html)。旧版 Oaxaca 实窗检查了空输入、单变量错误、Shift 选取 ALTID、ppov_10、ppov_20 后 Run、Components、Save、独立编辑 PC1 / PC2 和 Close。SVD + Z 得到 2.03713、0.858591、0.104282，推荐 1 个。右键报告有 Save、编辑及复制命令。
- Next 初始不选变量，教材样本提供一键选取，支持点击取消、筛选、SVD / Eigen 和 6 种变换。Rust 返回实际平移量、比例和分母供得分与重建工作表使用。保存弹窗支持逐列勾选、改名和反转。工具 geoda_view_open/update 的 standardization 支持 raw、center、z、mad、adjust、range；结果附累计比例、建议数、载荷和相关系数平方。geoda_pca_save 依次写入所选编号。
- phase168 的 pca17 四项通过，覆盖两种求解器、六种变换、重建、非法编号原子回滚与乱序写入。visit168 通过中文 Electron 和英文 Chrome，ItalyBanks 261 行，第一特征值 2.986745，Kaiser 3，GeoDa 推荐 7，达到 95% 需 8。保存 PC2 后确认无 PC1，首行 0.4333050734。两端工具验证了 MAD + Eigen 写回反向 PC2。
- 差异保留：最多 32 个完整变量且不得超过观测数。Eigen 标准化得分已按旧版更正，见阶段 256。只读报告支持预览、全选、复制和文本下载，不允许剪切、粘贴及改写计算结果。高级工作表仍有英文说明。历史用例改为显式选取教材变量，未全量重跑。

### 19.2　MDS

- 实际操作旧版 classic metric、smacof、Power、最大迭代、收敛阈值、欧氏 / 曼哈顿、分类列、6 种变换、2 / 3 维。Oaxaca 选择 ALTID、ppov_10、ppov_20，Run 后出现 V1、V2 保存框。实测 Close 回到设置，OK 打开结果图。对照[第二卷图 3.2–3.6](https://lanselin.github.io/introbook_vol2/classic-metric-scaling.html) 和 [SMACOF](https://lanselin.github.io/introbook_vol2/smacof.html)。右键菜单含 Create Weights、Selection Shape、View、Color、Save Selection、复制和保存图片。打开旧版权重对话框，实看 Distance Weight 中的距离带、K 近邻标签。
- Next 初始空选、教材可一键选取，Run 弹出分轴勾选和命名框。关闭保存框允许保留图形而不写入表。空心点、原点轴、刻度和图下统计可调整，右键选择形状、视图、颜色、权重、PNG。geoda_view_open/update 共享显示配置。geoda_analysis_rows 读取当前投影，geoda_embedding_save 按原始轴编号写入，可反转。共享 Rust 在变换后居中计算经典距离坐标，复用 PCA 旋转和排序。
- phase169 的 mds17 对齐旧版 Oaxaca 应力 0.055、秩相关 0.994 和教材三种方法。因分解函数共用，联测 pca17。visit169 在中文 Electron 和英文 Chrome 中验证 ItalyBanks 应力 0.3940827362、秩相关 0.8036518791、关闭保存框、打开权重、圆形选择设置、原点轴开关、PNG、3 维指定轴、18 类及按 V3、负 V1 顺序写回。新增图高断言捕获并修正刷选样式覆盖。
- 仍有限制。距离带与核权重已接入，见阶段 258。状态栏、保存选择与复制入口见阶段 260。SMACOF 上限为 512 行和 2 亿次点对更新。高级诊断仍有英文。

### 19.3　t-SNE

- [卷二 §4 图 4.2–4.4](https://lanselin.github.io/introbook_vol2/implementation-2.html)。实机 Oaxaca 选择 ALTID、ppov_10、ppov_20，核对六种变换、距离、分类字段和种子对话框。默认困惑度 30、θ 0.5、5000 次、学习率 200、动量 0.5 → 0.8、第 250 次切换。改跑 300 次，最后误差 0.527452、最终代价 0.521722，回到 250 保存 V1tsne / V2tsne，右键核对权重、形状、精度、等比例、原点、统计、颜色及导出。
- Next 共享设置从空选择开始。保留教材变量按钮。图、行、CSV、权重和 V1/V2 写表跟随当前步骤。回放为稀疏帧，输入指定步可用原种子重新计算并获取该步秩相关。工具用 captureIteration、geoda_analysis_rows、geoda_embedding_save。最终代价与分组保留完整拟合的含义。
- phase170 实测 Electron/Metal 中文和 Chromium 英文，ItalyBanks 300 次，第 257 次秩相关 −0.1284646441，第 250 次经工具反序写表回读坐标 (0.0009866924, −0.0076586022)，两端一致。Rust exact_playback_step_preserves_the_fit 验证指定帧与截断拟合一致且不改变完整日志及结果。原生、Wasm 构建通过。
- 运行中停止及恢复见阶段 263。种子对话框见阶段 264，保存沿用当前图窗。未单独验证系统剪贴板。

### 19.4　K Means

- [卷二 §6.3 图 6.13、6.14、6.16](https://lanselin.github.io/introbook_vol2/implementation-4.html)。旧版 Oaxaca 三变量，4 簇，输出 KM4，实开分类地图，核对右键切换地图、保存类别、选择形状、颜色、状态、图片。初始化可选 KMeans++ 和 Random，固定 Euclidean，默认 150 次起点、1000 次迭代。Minimum Bound 选择 ALTID 后 10% 为 82284.6，等于总和乘比例。
- 共享设置从空变量开始，保留 SDOH 教材快捷键，恢复可编辑百分比、滑块与总量下限联动、固定种子开关和输出列名。地图使用左侧图例和选中描边，右键支持形状、背景色、保存类别及图片。geoda_cluster_save 采用当前图例顺序，既有字段拒绝覆盖。Rust 聚类算法未改。
- phase171 实测桌面和 Web，ChicagoSDOH 791 行，k=8，WSS 995.226476，BSS/TSS 0.685055，人口下限 271050.1。键盘互换两个 89 人组，工具保存 791 行并比对前 100 行。桌面 PNG 宽 1860，Web 验证 PNG 输出。

### 19.5　K Medians

- [卷二 §7.2 图 7.1、7.2](https://lanselin.github.io/introbook_vol2/k-medians.html)。实开旧版，同一组变量运行 4 簇 KMED4，核实固定 Manhattan、无可切换初始化项，结果图右键同 K Means。
- phase172 实测桌面中文与 Web 英文，8 簇大小 160、124、107、91、91、77、76、65。BSS/TSS 为 0.663951，簇内与总曼哈顿距离比为 0.527177。工具读取两类指标及簇中心，实写 791 行并比对前 100 行。两端断言左侧图例不遮图，复查中文深色截图。
- 独立地图见 19.4.1 / 19.5.1。质心加权沿用专门的空间聚类入口。内嵌地图导出限 3000 行以内的地理 SVG，未实测系统剪贴板。

### 19.6　K Medoids

- [卷二 §7.3 图 7.13、7.14](https://lanselin.github.io/introbook_vol2/kmedoids.html)。实开旧版 Oaxaca，逐项切换 FastPAM / FastCLARA / FastCLARANS。FastPAM 默认 LAB、Manhattan，可选 BUILD。FastCLARA 开启保留上轮中心点，FastCLARANS 初始化锁定，2 次、0.025。实跑 4 簇 KPAM4 并打开结果图右键。
- Next 将普通输入改为空选择，保留 ChicagoSDOH 的 EPSG 3435 教材预设。界面与工具共享抽样默认值，支持固定种子开关、列名、图例、颜色、选择形状、保存类别和地图导出。工具可用 fields=[]、centroid=3435/32616/3857 并读取中心点行号、记录键和坐标。表格行号从 1 开始，内部索引仍从 0 开始。
- phase173 Electron/Metal 中文和 Web 英文验证。表、图和工具核对 275、744、567、315、608、482、335、387，点击单点和全体中心点联动。BSS/TSS 0.870416，FastCLARA 10 次抽 112 条得 584.580830，FastCLARANS 得 576.492204。复查截图后补译指标并调整表格间距，额外通过打包检查。
- 独立地图与显式保存见 19.6.1，未另测剪贴板。

### 19.7　Spectral

- [卷二 §8 图 8.4、8.6、8.8](https://lanselin.github.io/introbook_vol2/implementation-6.html)。旧版 Oaxaca 三变量，分别切 K-NN、Mutual K-NN、Gaussian，前两种默认 3 邻居，Gaussian 启用 σ=0.577350。默认 Z、KMeans++、150 个起点、300 次迭代。运行高斯核四簇 SPEC4，检查右键类别保存、选择、背景与图片。
- Next 用单选下拉框切换相似度，自动建议近邻数和随变量变化的 σ，保留自定义数值。共用左图例、菜单、输出列与种子开关。工具 graphRow 从 1 起计，0 关闭，返回权重、度及两种拉普拉斯矩阵行。modeSolver 支持 standard、full、single，后两者仅限 512 行以内的近邻图。统计分开列出原变量与谱嵌入的簇内平方和。
- phase174 桌面中文、Web 英文实测 Spirals。K-NN 的 BSS/TSS 为 0.04081290，ARI=1。互近邻有 10 个连通分量和 3 个孤立点，完整解 0.00648145，单向量投影 0.02811234，163/137，与教材图 8.6 一致。高斯核 σ=0.707107 得 0.39068982。两端工具数值一致。
- 多重零特征值导致分组不唯一，单向量是显式选项，不能保证复现任意旧工程。独立地图与显式保存见 19.7.1，未单测剪贴板。

### 19.8　Hierarchical · 阶段 175

- 旧版实操（Oaxaca 副本）选择三个变量，Ward 锁定欧氏距离，Single 可更改距离。默认 k=2、Z、CL，Run 后拖红线到 6 簇，Summary 右键有 Save、Copy、Select All，保存 HIER6 后出现独立地图。安装版叶节点朝右，[第二册 §5.4 图 5.14、5.16](https://lanselin.github.io/introbook_vol2/implementation-3.html) 朝上。
- Next 保留参数栏，分开显示树、摘要与分类地图。支持两种朝向、分支和叶节点联动、切割线键盘操作、右键文本操作、地图选区形状和导出。独立保存结果和切割校验见 19.8.1。MCP/WebMCP 可设置 treeOrientation、hierarchyPage、legacy_ward、explain、dissimilarity 等，显示设置不传给 Rust；返回切点统计及小样本合并序列。
- Electron 中文与 Chromium 英文通过 visit175。ChicagoCCA 十变量，76 次合并、19 个切点，Ward k=5 的 21/15/15/13/13 及写回字段逐行匹配 CLhc5（77/77）。BSS/TSS：Ward 0.644089，Complete 0.600629；Single 0.120391、Average 0.522971 与既有独立基准一致，书中分别印为 0.120291、0.522972。验证旋转后点选、键盘切树、摘要全选、地图切换与工具写回；未对系统剪贴板内容做断言。

### 19.9　DBScan 与 DBScan* · 阶段 176

- 旧版实操（Oaxaca 副本）普通模式下 Min Cluster Size 禁用，Run 直接显示地图。切到 DBScan*，最小簇大小可改，Run 显示树状图，Save/Show Map 可用。ε=0.5、4/4 保存 DBSTAR 后地图有 538 个成员和 32 个未聚类对象。右键包括保存类别、选择形状、背景色与图像。参考[第一册 §20.3.3](https://lanselin.github.io/introbook_vol1/dbscan.html#implementation-23) 与 [§20.4.2](https://lanselin.github.io/introbook_vol1/dbscanstar.html#implementation-24) 的设置、摘要与树状图截图。
- Next 普通模式先看地图，星号模式先看带线性相互可达距离轴的树。输入平面与地理位置单独切换，保留分类填色并以描边高亮。摘要右键、地图选区和图像菜单、输出字段与中英文字典已连接。普通 Run 不自动写表，显式保存和独立图见 19.9.1。MCP/WebMCP 可选择结果页、地图空间、角色与样式，cluster_rows 给出 role 和 coreDistance。
- visit176 在 Electron/Metal 中文和 Chromium 英文通过。ItalyBanks 原始 XKM、YKM，ε=50，MinPts=10，7 簇、136 核心、55 边界、70 噪声。验证边界点填色、地理位置切换、摘要全选、工具读取 70 个噪声点、DBScan* 切点与坐标轴对应（149 个噪声点）。ε=73 时 151/33/13/11，另有 53 个噪声点，工具写入 261 行。扩展检查面板的说明还有英文，剪贴板未单独验证。

### 19.10　HDBScan · 阶段 177

- 旧版实操（Oaxaca 副本）：默认最小簇和最少点均 10，Z、Euclidean。三个变量运行后地图 3 簇，右键含形状、颜色、保存类别及图像。回到设置，切换 Dendrogram、Condensed Tree、Summary。Save 中 HDB_CORE、HDB_PVAL、HDB_OUT 三项默认勾选，可逐个取消。参考[第一册 §20.5.5](https://lanselin.github.io/introbook_vol1/HDBSCAN.html#implementation-25) 凝聚树及成员概率图。
- Next 按结果分页。凝聚树 λ 自上而下增加，带宽与颜色随 Rust 输出的退出点变化，显示点数色阶、保留分支、键盘选择、部分命中、缩放及重置。地图可选位置、得分、选择形状与背景色。界面保留显式保存，标签和三项分数可组合保存。geoda_cluster_save 支持 field / coreField / membershipField / outlierField，对重名先拒绝，使用一次表编辑。两端可读取分支及自然断点。
- visit177 在 Electron 中文和 Chromium 英文通过。ItalyBanks 教材并列边顺序，13 个分支保留 7 个，67/41/22/20/19/13/10，69 个未聚类。核对方向、分支部分选择、字段开关、重名拒绝、成员概率第一档与 GLOSH 切换。写入 261 行四列并对前 100 行逐值复核。当前 GeoDa 的等距边顺序仍是默认值；独立地图和多列保存见 19.10.1。检查页部分说明仍为英文。

### 19.11　SC K Means · 阶段 178

- 旧版 Oaxaca 副本实际操作：下界复选框、字段、百分比滑块，默认 Z、KMeans++、150 次、1000 次迭代，欧氏距离锁定。无权重时 Run 报 No Weights Found。点权重旁按钮，在 Weights Manager 以 ID 创建临时一阶 Queen。重新进入保留三个变量、k=4 和 SCK4，运行得到 4 类地图。右键核对 Connectivity、Selection Shape、Color、保存与图像操作。按 KMeansDlg.cpp，先运行 KMeans 再做连通修复。另参考[第二册 §9.4 连接检查与自动加权截图](https://lanselin.github.io/introbook_vol2/spatialweightedcluster.html#implementation-9)，区分质心加权和连通修复。
- Rust 复用 partition 和 spatial21，支持随机初始化、下界字段和合计。单独报告连通修复前后下界，修复后不足提示。两端增加种子、输出、形状、颜色、图像菜单。MCP/WebMCP 的 scmeans 支持 spatialMode、sourceClusters、权重、种子、下界及标签写回；项目仅保留参数。Next 可直接构建 Queen/Rook 或选活动权重，阶段 421 已增加直达管理器的入口。表字段需显式保存。扩展分析附页仍有英文。
- visit178 在 macOS Electron/Metal 和 Chromium/Wasm 通过。Ceará 六变量、12 簇，设置 pop 下界后初始 0.682038，连通修复 0.285235，114 条变更，全部连通。自动加权 0.8900146484375，滑块应用 0.89，拟合度 0.247392。另测随机起点 4 簇与 184 行写回。

### 19.12　SCHC · 阶段 179

- 实操旧版 Oaxaca + Queen，Ward 锁定欧氏距离，Complete 解锁，选 3 列、4 簇、SCHC4，Run 后可看 Summary 和 Save/Show Map。地图右键含连通性、选择形状、背景色、保存分类和选择、复制及保存图片。对照[教材 §10.2](https://lanselin.github.io/introbook_vol2/spatially-constrained-hierarchical-clustering-schc.html) 的 Ceará 设置和 Arizona 树图。
- 两端共享设置、树图、摘要、地图和成员联选。小样本显示叶 ID，切割线改变簇数，支持完整树和切割森林 GWT。MCP 与 WebMCP 提供 geoda_cluster_tree 和分类保存。沿用共享 Rust；结果地图仍在页签内，旧版独立结果窗口及通用地图菜单未完全复刻。
- runs/phase179，Electron Metal 中文与 Chromium 英文通过。Arizona14 ue90 Complete 4 簇，BSS/TSS 0.902224，前两次合并为 8+14 再加 9，切割 4→5→4，树 13 边、森林 10 边，Ward 6 簇大小 4/4/3/1/1/1，Single Manhattan 分类写回 14 行。修正叶 ID 与分支相叠并在桌面加边界断言。

### 19.13　SKATER · 阶段 180

- 旧版 Oaxaca 三列，Queen、5 区、最少 10、SKAT5、Save Complete Spanning Tree；启用 Minimum Bound 会停用 Min Region Size。Run 打开 5 区地图，右键含分类、连通性、选择形状、背景、选择保存及图片。参考[教材 §10.3](https://lanselin.github.io/introbook_vol2/skater.html) 末两幅 Ceará 图。
- 两端共用下界选择、百分比、目标不足提示、剩余切边诊断、分类与树导出。普通数据默认 5 区，Ceará 延续教材 12 区。MCP/WebMCP 用 numberOfRegions、minRegionSize 或 boundField + bound；返回 requested、k、各区总量和切边。保留显式保存和窗口内地图，避免运行时直接改表。
- runs/phase180 两端通过，Electron Metal 中文、Chromium 英文。184 行最少 10 时 12 区人数 36/21/21/17/14/12/11/11/11/10/10/10；人口至少 845238 时请求 7 区得到 6 区 43/40/36/32/26/7，与教材逐项一致。第一组联选 43 行，剩余可切边 0，完整树 183 边、森林 178 边，写回 184 行。

### 19.14　REDCAP · 阶段 181

- 旧版 Oaxaca 三列 Queen、5 区，默认 FullOrder-Ward，菜单依次为一阶单连接及全阶 Ward、平均、完全、单连接。切换 Complete，REDC5，Run 出 5 区地图，右键有保存分类、连通性、选择形状、背景、选择保存和图片。对照[教材 §10.4](https://lanselin.github.io/introbook_vol2/redcap.html) 首次切边表及 Ceará 摘要。
- 两端共用设置、摘要、分步页和单图切换，MCP/WebMCP 可配置并用 geoda_cluster_tree 的 compareCuts 获取共同和独有切边 ID。比较中 PNG 使用当前显示方法，分类写入明确标注 REDCAP。沿用单窗口内页签、显式写表及 Ward 仅欧氏的计算限制，未完全复刻旧版弹窗。
- runs/phase181 Electron Metal 中文、Chromium 英文通过。Ceará 12 区总平方和 1098，区内 589.912，比值 0.462740。Ward 与 SCHC 共 7 条切边，切换保持 13 个端点联选；一阶与 SKATER 共 11 条。右键 PNG 桌面宽 1860，网页文件名 SCHC.png。Arizona14 完全连接切边 5–10、8–11、1–10，减少量 9.82055、1.44152、0.95774，写回 14 行。

### 19.15　AZP · 阶段 182

- 实操旧版 Oaxaca 三列 Queen、5 区。AZP / Tabu / 模拟退火对应不同参数，模拟退火默认 0.85 / 1，改 0.8 / 5，勾选 ARiSeL 后构造次数 10，AZP5，Run 出 5 区图。右键有分类、连通性、选择形状、背景、选择保存、复制和图片。参照[教材 §11.2](https://lanselin.github.io/introbook_vol2/automatic-zoning-procedure-azp.html) 局部搜索和 ARiSeL 50 图。
- 共享 Rust 支持活动对称权重，SCHC 初始化与搜索使用相同图。Desktop/Web 整合下界滑块、左侧图例、选择形状与导出，MCP/WebMCP 支持搜索方法、约束、初始解、统计与分类写回；DuckDB 项目恢复实际种子、参数与样式。沿用区内平方和目标及显式写表，未加入其他距离目标或独立结果窗口。
- runs/phase182，活动 Rook 和内建 Rook 相等，不对称时拒绝；Native/Wasm 构建通过。两端 Ceará 固定种子 123456789，局部搜索 670.704092、Tabu 50/25 为 658.326264，SCHC 初始化后模拟退火 588.391490 → 549.596509。首区联选 95、恢复圈选和结果、写回 184 行。中文搜索轨迹及接受率另做渲染检查。局部搜索的固定基准与书中 689.208 有差异，未宣称逐区一致。

### 19.16　max-p · 阶段 183

- 实操旧版 Oaxaca 三列、Queen、Min Region Size 20、99 次构造、Tabu Search、MAX20，Run 出 22 区地图。下拉为 Greedy、Tabu Search 和 Simulated Annealing，右键含分类、连通性、选择形状、背景色、保存选择及图片。核看[教材 §11.3](https://lanselin.github.io/introbook_vol2/max-p-region-problem.html) 5% 和 3% 地图、摘要。
- Native/Wasm 的共享 Rust 使用活动权重并拒绝固定 k。Desktop/Web 增加种子开关、人口百分比、左侧联选图例、导出和中英文构造诊断。MCP/WebMCP 及项目参数分别记录 constructionAttempts 对应的构造次数与局部搜索 maxIterations。保留显式写表与窗口内结果图。
- runs/phase183，两端通过。Ceará 10% 构造 99 次、5% 与 3% 串行退火各构造 9999 次，分别得到 6/12/19 个连通区域，最小人口为 845538/438299/254382，首区联选 59，写回 184 行。后两组区域数与教材相同，区内平方和 678.971/617.740 与固定 C++ 参考相符，与书中 675.707/616.048 有差异。

### 19.17　Cluster Match Map · 阶段 184

- 旧版实操 DBSTAR → SCK4，选择源类别、CL_COM、OK，出现单个匹配图。右键 Save Categories 禁用，可用连通性、选择形状、背景、保存选择、复制及导出图片。另核对 Explore/ClusterMatchMapView.cpp 与[教材 §12.3.2.2](https://lanselin.github.io/introbook_vol2/external-validity.html#cluster-match-map)。
- 两端改用单地图、左侧目标类别含零计数和白色 Unmatched，勾选源类别即时重算，保留交叉表。保存为目标原始编号，未匹配留空。独立显式保存；GeoDa Next 不将合法负编号当作缺失标记。Rust 仅比较已有字段时跳过邻接与投影。MCP/WebMCP 通过 originIndicator / targetIndicator（field:字段名或新算法）、originIds 及 cluster_rows / cluster_save 读写。
- runs/phase184 Rust 测试覆盖负编号、非连续编号和非法选项。Electron Metal 中文与 Chromium 英文逐项复现 SKATER 第 2 组匹配 K-Means 的 6/4/11/10/8/1/0/0/0/1/0/0，匹配 41、未匹配 143、联选 11、写回 184 行。另验证 zika_d 对 micro_code 的 22 个非连续原始编码及空值。

### 19.18　Make Spatial · 阶段 185

- 旧版 Oaxaca 在 Clusters → Make Spatial 中选择三个变量、KM4、Queen、Z、SC185，Run 打开四类结果图。对照[教材 §9.5](https://lanselin.github.io/introbook_vol2/constructingspatialcontiguous.html)的地图及统计表。无须再填类别数。
- Desktop/Web 只列完整的 2–64 类整数指标，默认输出 SC，可在移动前、移动后和最终图之间切换。右键图形选择、背景、图片导出对准可见图。共享 Rust 同时保留原始单位质心和变换后平方和。MCP/WebMCP 的 makespatial 用 indicator 指定已有字段，sourceClusters 切换原始分区，traceRepair 记录步骤，cluster_save 显式写表。
- visit185 真实 Electron/Metal 中文、Chromium/Wasm 英文通过。从 K-Means 写入 CLkm 再修复，86 步、114 条变更、12 个连通簇，SC 写回 184 行。总平方和 1098，组内 784.811551，BSS/TSS 0.285235。按 GDP 质心对应，12 类的样本量、GDP 质心和组内平方和均符合教材精度，输入表末两类编号与书中相反。保留输入顺序，不强制改号。
- 差异：结果内嵌、保存须明确点击。非连续输入 ID 在统计表中保留对照，输出依旧用连续编号。右键系统剪贴板本轮未读回。

### 19.19　Validation · 阶段 186

- 实际在旧版 Oaxaca 选 Region（整数）、Queen、OK，打开 Cluster Map: Region。右键核对 Save Categories、Connectivity、Selection Shape、Background Color、Save Selection、Copy Image、Save Image As。参照[内部验证](https://lanselin.github.io/introbook_vol2/internal-validity.html)的 Ward 与 AZP-Initial 表。
- 单列可直接验证，支持整数和文本分区，追加比较可选。共享 Rust 返回子簇、熵、Simpson、邻接比、投影面积和周长、IPQ、直径与路径。Desktop/Web 单图切换、表格联动、中文主报告。MCP/WebMCP 用 validity22、originIndicator=field:列名、fields=[]。targetIndicator、additional 可扩展到八组，mapIndex 指定当前分区。保存的是从 1 开始的类别码，summary.ids 保留原标签。
- visit186 真实 Electron/Metal 和 Chromium/Wasm 通过。Ceará micro_name 和 micro_code 均为 22 类、594/1000。Ward 首簇 9 个分量，64/158；总计 212/1000，熵 2.3389、Simpson 0.1065。Ward–K Means ARI 0.351953，SCHC–REDCAP 0.910418。工具核对选中分区的直径、面积周长和 IPQ 一致性，写回 184 行。validation-recipe186 检查文本字段恢复、重命名、删除依赖和无效组合。
- 差异：Ceará 示例仍预选 Ward/K Means，可在比较分区选无。附加的比率和信息分解面板还有英文说明。文本类别是 Next 扩展。地图内嵌，右键连接性以配置中的路径检查提供，本轮未做剪贴板或独立 Save Selection 验证。最后补译、可选拟合度开关只做了构建检查。

### 20.1　Moran Scatter Plot · 阶段 187

- 旧版在 Oaxaca 实跑 ppov_20 及 ppov_20 对 lagged ppov_10。无时间组时 Differential 提示 Time Editor，EB 的对话框依次为 Event、Base、Weights。核对右键形状、精度、Regimes、Linear、LOWESS、过原点、随机化 99/199/499/999/自定义及种子、Save Results、三种颜色、状态栏和选择与图片导出。参考[第 13 章](https://lanselin.github.io/introbook_vol1/vizmoranscatterplot.html)、[差分与 EB](https://lanselin.github.io/introbook_vol1/specialized-moran-scatter-plots.html)、[双变量](https://lanselin.github.io/introbook_vol1/bivariate-spatial-correlation.html)截图。
- 共享 Rust moran23/24 计算，Desktop/Web 窗口增加颜色、状态、取消变量修改、双变量方向和暗色显示。MCP/WebMCP 用 moran、moranBi、moranDiff、moranEB，geoda_moran_results 分页读值、读取单变量解析推断或写回新列。权重空串指一阶 Queen，@rook 指 Rook，也可用已保存名称。
- visit187 在 Electron/Metal 与 Chromium/Wasm 完成控制、着色、解析推断、LOWESS、999 次置换、DuckDB .gda 保存和四窗口恢复。Oaxaca p_PHA20 为 0.286064，滞后 p_PHA10 为 −0.008251（p=0.363），差分 0.278891，DIS20/PTOT20 EB 0.268021，写回三列 570 行。moran-state187 另测跨组拒绝、范围和编辑时清除过期结果。最后补译画布提示并构建。
- 差异：没有现成矩阵仍可自动生成 Queen/Rook。旧版无权重初始提示、静态分组的叠加回归呈现、系统剪贴板及附加推断说明翻译待核。

### 21.1　Spatial Correlogram · 阶段 188

- 在旧版 Oaxaca 实开 Correlogram Parameters，核对变量、距离、10 组、Max Distance、All Pairs、Random Sample、种子和 Apply。570 个观测的全配对为 162,165。改 15 组运行并关闭参数框，图保留。右键自动化超时，Change Parameters、Edit LOWESS Parameters、View、Save Results 的菜单结构以 menus.xrc 和 CorrelParamsDlg.cpp 补核。尚未逐项实点旧版菜单和导出 CSV。
- 对照[教材 §15.3](https://lanselin.github.io/introbook_vol1/spatial-correlogram.html)的频数图、空心点、零线和双图标尺。Rust 提供最近距离最小值和最大距离，大样本标明上界。千格滑块中点估算 17,095 对，估计与实测分列。Next 统计表纵向排布，Help 就地说明。默认不重复抽样，保留旧版有放回选项。
- 桌面中文深色 Electron/Metal、Web 英文 Chromium/Wasm 实测 ItalyBanks 的 LLP_16、COORD_X/Y，150,000 内 6,579 对，15 组频数和自相关逐项对照，首次过零 52,203.683。右键 View 打开统计，末组 593 对联动 228 条，MCP/WebMCP 的 geoda_pair_rows 末页 8 个键。改 LOWESS 带宽后两端保存重开 .gda 恢复设置和分组。已修复桌面重开时距离范围与拟合并发争用。见 scenarios/correlogram.cjs 和 runs/phase188。

### 21.2　Distance Scatter Plot · 阶段 189

- 旧版 Space → Distance Scatter Plot 实开 Oaxaca。变量列表、两种距离默认 Euclidean，最大距离启用，Maximum pairwise distance 滑块 500/1000、估算 81,367 对、All Pairs，抽样数 162,165 不可编辑。切换多选和抽样时辅助功能超时，未确认旧版点击结果。菜单和对话框另查 DistancePlotView.cpp、LoessPlotCanvas.cpp、menus.xrc，对照[教材 §15.4，图 15.9–12](https://lanselin.github.io/introbook_vol1/smoothed-distance-scatter-plot.html)。
- Next 点选候选列，再点取消。Rust 按坐标来源提供半对角线上限。右键分 View、Color、Axis Option，LOESS Setup 独立改带宽、次数和拟合方式，Close 放弃草稿，保留选区。旧版 Normalize predictors 仅 D>1 生效（Algorithms/loess.c），此处唯一预测变量是地理距离，省略无效开关。Next 还提供配对检查，绘制上限 20 万。默认颜色随外观，横轴取指定阈值。经纬度对角线用两角弧长，与旧版平面对角线换算不同。
- Electron/Metal 中文深色、Chromium/Wasm 英文和 MCP/WebMCP 验证 ItalyBanks，150,000 范围 6,579 对。双变量欧氏距离、旧版曼哈顿、单变量稳健拟合三条曲线各 20 个点与 tests/reference/distance-plots.json 逐点比对，容差 1e-10 × max(1, |x|)。第 76 对键 128 和 165；配色、Y 轴 0–1.8、点开关和两个窗口保存重开通过。Web 补测传统抽样百万次（197,151 对、3,947 自身配对）和半对角线 27,338 对。见 visit189、visit80 和 runs/phase189。旧 visit23/76 更新选择器，未跑整章；CSV 导出仍待复核。

### 22.1　Univariate Local Moran’s I · 阶段 190–191

- 前项回访。重新读取旧版 Distance Scatter Plot，确认 Random Sample 后样本量可编辑，连续普通点击后仅 ppov_20 为选中状态。Next 按用户要求保留点击增删多选。
- 旧版 Oaxaca 选 ppov_20 和已有权重，Variable Settings → What windows to open?，默认仅 Cluster Map。增选 Significance Map 和 Moran Scatter Plot，打开 999 次置换的显著性图。实看地图十按钮、Options 的置换、显著性、图、选区、颜色、导出及 Save Results 三个默认勾选字段，Close 未写入原数据。旧版 Options 与右键共用项按资源补核。
- 对照[第一卷 §16.3 图 16.2–3](https://lanselin.github.io/introbook_vol1/local-moran.html)。Next 单变量分两步，空选禁用，关闭丢弃输出选择。地图和散点图分窗，保存 .gda 重开三窗保留联动。中英文入口及菜单，geoda_lisa_save 按当前显著性写所选新列，自动化允许至 99,999 次置换。子图重新置换、筛选、选择、保存及自定义推断复核见 22.1.1–4。导航和剪贴板见 22.1.5。底图、图层和多层交互见 22.1.6–10，连接图、颜色、选区及图片导出见 22.1.11–13，条件图另核。
- Electron/Metal 和 Chromium/Wasm，桌面 MCP 和 WebMCP。在 Oaxaca p_PHA10、Queen、123456789、6 段下，999 次分类 [454,40,48,12,16]，显著性 [454,72,35,9]，0.01 留 44 个，LISA_I、LISA_CL、LISA_P 全表写入。99,999 次分类 [453,42,48,12,15]，117 个显著，PNG 1600×900，另选两列写入后以键 20011 读回 1、0.02572。见 visit190、visit191 和 runs/phase190–191。旧章节脚本只调整入口，未全量回放。

### 22.2　Median / Differential / EB Local Moran · 阶段 192

- 旧版 Oaxaca，Median 第一变量和权重 → 仅显著性图及聚类图两项，默认聚类图 → 999 次窗口。差分在未分组时提示先打开 Time Editor，EB 的 Rates Variable Settings 为事件、基数及权重。参考[第一卷 §17.2 图 17.6、17.8、17.10](https://lanselin.github.io/introbook_vol1/extensions-of-the-local-moran.html)。Next 增加两步输出选择、时间组约束、独立滞后中位数和派生列保存。差分分组后的菜单、EB 三窗与右键保存见 22.2.1–4。
- visit192，Electron/Metal 中文和 Chromium/Wasm 英文，MCP/WebMCP。Oaxaca Queen 99,999 次，p_PHA10 中位数 [471,35,49,10,5]，p_PHA20 减 p_PHA10 [412,57,78,11,12]，DIS20 / PTOT20 [424,50,67,11,18]。差分与 EB 最后 70 行各自对照 lisa50 旧版参考 p 值及统计量，保存重开三种分析，写回差分 570 行，前 25 行方向正确。见 runs/phase192。

### 22.3　Univariate Local Geary · 阶段 193

- 在旧版 Oaxaca 操作 First Variable (X)、Weights → What windows to open? → 默认仅 Cluster Map。确认 999 次置换标题 C_ppov_20、从 Select 至 Refresh 十个工具、Options 的置换与种子、显著性、条件图、图与邻居、选区形状、导出，Save Results: LocalGeary 默认三列全选。对照 LocalGearyMapNewView.cpp，右键与 Options 共用 ID_LISAMAP_NEW_VIEW_MENU_OPTIONS。
- 按[第一卷 §17.3 的双窗截图](https://lanselin.github.io/introbook_vol1/local-geary.html)分开显示两图。与旧版多边形 Geary 配色对应，主图和比较图复用相同色表，悬停显示 C，中文负相关与一般的负值区分。禁用无效散点输出。十按钮及图网络显示见 22.3.1。
- visit193，Electron/Metal 中文和 Chromium/Wasm 英文、MCP 和 WebMCP。Oaxaca p_PHA10 Queen 99,999 次，聚类 [446,51,51,6,16]、显著性 [446,77,39,5,3,0]，首 100 行与旧版逐值比对。右键保存框、选中 16 个负相关地区、双图重开、阈值 .01 留 47 地区、写回 Geary_I、Geary_CL、Geary_P。桌面截图按内容定位并拒绝空图，见 runs/phase193。

### 22.4　Local G / G* · 阶段 194

- 旧版分别启动 Local G、Local G*，首步 X 和权重，次步显著性图未选、聚类图与行标准化已选。Gi 取消行标准化后标题含 pseudo p (999 perm), binary W，实看十按钮、Options、Save Results 默认 G、C_ID、PP_VAL，Close 保留源数据。G* 结果字段 G_STR 与右键共用菜单由 GetisOrdMapNewView.cpp 补核，未逐一操作每个子菜单。Next 只保留一个 Show Status Bar。
- 对照[第一卷 §17.4 的 Gi* 图](https://lanselin.github.io/introbook_vol1/getis-ord-statistics.html)。按两步配置、按 High / Low 分类，标题区分 Gi、Gi* 及权重，取消丢弃草稿。主分析 rowStandardized 独立于 compareStandard，项目和两端工具均支持。
- visit194，Electron/Metal 中文和 Chromium/Wasm 英文、MCP/WebMCP。Oaxaca p_PHA10 Queen 行标准化 99,999 次，两类统计量均 [453,54,63]，Gi* 显著性 [453,70,34,11,1,1]，各前 100 行与旧版核对。重开保留 Gi 二元、Gi* 行标准化，自动化写入 570 行 G_STR、C_ID、PP_VAL 后核对前 25 行。见 runs/phase194。

### 22.5　Bivariate Local Moran’s I · 阶段 195

- 旧版 Open Project 打开临时 ChicagoSDOH 项目，权重取旧版参考六近邻，按 OBJECTID 与地理键逐行核对。First Variable (X)、Second Variable (Y)、Weights → 默认仅 Cluster Map，可勾选 Significance Map 和 Moran Scatter Plot。实跑 ChldPvt14 w/ EP_CROWD，十个地图按钮，直接右击检查随机化、阈值、选择、图、颜色、状态和导出，打开 Save Results，核对三列默认值并关闭。
- 对照[第一卷图 18.5](https://lanselin.github.io/introbook_vol1/bivlocalmoran.html)。Next 补两步流程、禁止重复字段、交换顺序、标题和空间滞后 Y 轴、中英文字段标签。共用图层与网络工具见 295–298，双变量跨期图及邻接图见 22.5.1。
- visit195，Electron/Metal 中文和 Chromium/Wasm 英文、MCP/WebMCP。999 次 [475,90,154,34,38] 与实机图例一致，点选 Low-High 34 区。99,999 次、阈值 .01，正向 [609,58,95,15,14]、反向 [560,72,119,38,2]，两方向各对照旧版末 91 行，三窗口项目重开后交换字段、保存 791 行。见 runs/phase195。

### 22.6　Multivariate Local Geary · 阶段 196

- 旧版 ChicagoSDOH，Multi-Variable Settings 普通点击只保留最后一项，Shift 可连续选择 ChldPvt14、EP_CROWD、EP_UNINSUR，Chi-SDOH_k6。输出步骤仅两张地图，默认聚类图。实看十按钮，右键检查置换、显著性、选择形状、颜色和导出，Save Results 三列 Geary_I、Geary_CL、Geary_P。
- 对照[第一卷 §18.4 图 18.9 与 18.11](https://lanselin.github.io/introbook_vol1/multivariate-local-geary.html)。Next 直接列出候选，按用户偏好点选增删。Map Display 可增开独立平行坐标窗口，项目按 localParallel 保存布局，原有 scatter:true 也适用。传递所选字段，沿用地图的行键及双向选区。网络和图层对照见 22.6.1。
- visit196，Electron/Metal 中文和 Chromium/Wasm 英文、MCP/WebMCP。默认 999 次 [293,492,6] 与实机一致，负相关 6 区对应独立 PCP 中的 6/791 条线。99,999 次、.01 得 [447,342,2]，显著性 [447,155,105,61,23]；最后 91 行对照旧版，三窗口重开，Bonferroni [768,23,0]，写入 791 行。见 runs/phase196。历史教学脚本改为从子窗读 PCP，未重放全套。

### 22.7　Local Join Count · Univariate / Bivariate / Co-location · 阶段 197

- 旧版 ChicagoSDOH 先选连续值，实见 Please select a binary variable…，确认后回到地图。使用 Weights Manager 以 OBJECTID 新建一阶 Queen，依次运行 Hisp、Hisp 对 Blk、Cmd 多选 CAR 和 Blk。三种均直接出现显著性图，核查十按钮、三次地图右键的置换、显著性、邻居与图、选区、颜色、导出和三次 Save Results 对话框，默认 JC、NN、PP_VAL。未执行所有图层与图网络命令。
- 对照[单变量](https://lanselin.github.io/introbook_vol1/univariate-local-join-count-statistic.html)、[双变量](https://lanselin.github.io/introbook_vol1/bivariate-local-join-count-statistic.html)、[共址](https://lanselin.github.io/introbook_vol1/co-location-local-join-count-statistic.html)截图。Next 仅提供二元字段，直接点击多选共址变量。地图库、显著性样式、双语设置、项目保存、上尾选项、MCP/WebMCP 的 neighborField 与 focalOnly 支持三种分析，统计量和 NN 在非焦点行可置空，拒绝误用 clusterField。
- visit197，Electron/Metal 中文和 Chromium/Wasm 英文。默认 999 次 Hisp [661,32,38,60] 与原版实机一致，三种各前 100 行核对旧版。99,999 次 Hisp .01 显著 103；.05 下 Hisp→Blk 12，反向 7，CAR 与 Blk 共址 90。验证无效字段与重叠拒绝、三窗重开、写入 791 行后前 100 行焦点筛选与空值。见 runs/phase197。

### 22.8　Quantile LISA · 单变量与多变量 · 阶段 198

- 对照[第一卷 §19.5](https://lanselin.github.io/introbook_vol1/quantile-lisa.html)截图。旧版 ChicagoSDOH 一阶 Queen，启动默认 5 组第 1 组、字段 QT。选 ChldPvt14 第 5 组写 ChildPvt5，下一窗口确认 Run 已写表。多变量窗口查验变量、组数、组号、字段四列、左右箭头、QT1/QT2 递增、No co-location，实跑同一字段 1/5 → 5/5。两次核对地图工具条与右键的置换、筛选、邻接、选择、颜色、状态、导出和保存。两次 Save Results 均为 JC、NN、PP_VAL。未逐条执行邻接图与导出子命令。
- Next 双语表单默认运行即写指示变量，可取消勾选预览，拒绝覆盖。右侧四列参数表见 22.8.1。保留分位配方、方向和阈值，恢复只读。MCP 和 WebMCP 在 geoda_view_open/update 使用 quantiles、noColocation，显式 geoda_lisa_save 的 indicatorFields 写表。统计仍共用 Rust lisa29。
- visit198 在 Electron/Metal 中文和 Chromium/Wasm 英文核验添加、移除、同字段不同组、无效输入、三窗 .gda 重开和 791 行二元列。两端两组各 158 条、无交集，重开后保存 ChildPvt5 与 QT2 全行相同。99,999 次置换显著数低→高 1、反向 0、最高组 78、三变量共址 8，六档计数逐项符合教材参考。见 runs/phase198。

### 22.9　Local Neighbor Match Test · 阶段 199

- 旧版 ChicagoSDOH 样本副本，Shift 连选 ChldPvt14、EP_CROWD、EP_UNINSUR。默认 6 邻居、两种欧氏距离、Standardize (Z)。Run 弹出 Cardinality/card 与 Probability/cpval，均已勾选。Close 回设置且保留选择，再次 Run → OK 出图。核对十个地图按钮，右键有 Save Local Match Weights、Connectivity、中心点、Thiessen、最小生成树、热图、选择形状、颜色、状态和保存/复制。对照[第一卷邻居匹配](https://lanselin.github.io/introbook_vol1/localneighbormatch.html)的左图例和红边。
- Next 展开变量列表和双语参数，默认不预选，增加保存确认、单列勾选、仅看地图。左侧图例、匹配线、邻居着色、隐藏地图、边线颜色和粗细、选中轮廓、选择形状、状态开关随项目恢复。比较对象默认无，可选选区、表格字段或单独的 Geary 地图。MCP/WebMCP 可指定样式和坐标，用 geoda_neighbor_match 读取、geoda_lisa_save 显式保存。十按钮、距离详情、几何叠加、中心写表与导出、生成树、热图和图像输出见 22.9.1–7。
- visit199，Electron/Metal 中文和 Chromium/Wasm 英文。从菜单运行、取消再确认、右键改线宽、按匹配数选十行、保存重开。791 行逐项比对匹配数、概率及共同邻居数。EPSG 3435 计数 680/101/10 与教材相同，同一数据改成 EPSG 4326 得到 684/99/8，与旧版直接打开 GeoJSON 相同。见 runs/phase199。

### 23.1　Time Player · 阶段 200

- 对照[第一卷 §9.3 播放器和跨期图](https://lanselin.github.io/introbook_vol1/time-player---comparative-statics.html)。旧版打开临时 Oaxaca XML，四组十二个字段，2000 年起，Loop 开、Reverse 关、速度 33。实测上一期到 2020，取消循环后下一期仍到 2000，反向播放立即从 2020 开始，停于 2000；反向状态下手动下一期到 2010。滑块右键无专用菜单。对照 TimeChooserDlg.cpp 的播放暂停、速度和边界。
- 双语紧凑窗口。与旧版相同，手动跨期和首次播放可回绕，随后才应用循环，手动操作暂停。速度 0–100 对应二次曲线 3000–200 ms。MCP/WebMCP 的 geoda_time_step 共用推进逻辑，单次 1–20 帧，等待上限八秒，返回实际时期，外部改期即中止。
- visit200，Electron/Metal 中文与 Chromium/Wasm 英文，四组按教材创建，验证按钮、播放/暂停、滑块和速度。API 反向 [2,1,0]、循环 [1,2,0,1,2]，锁定 Y = p_PJOB10 和统一尺度，X 到 p_PJOB20，保留两个选中市镇。见 runs/phase200。

### 23.2　Time Editor · 阶段 201

- 旧版对照[第一卷 §9.2](https://lanselin.github.io/introbook_vol1/time-editor.html)三栏和工程截图。临时 XML 项目实显四组 2000、2010、2020。左箭头组中的右移按钮把 ppov_10 加入首期，显示 numeric 1 of 3。检查移动按钮、导入图标、右键 Add Time / Remove Time（未选中禁用），保存时空表进入带 File、Database 和 CRS 的 Save As，取消未写盘。
- Next 双语编辑器从用户选中的旧 XML 读取单图层的变量和时间定义，展示确认后应用，不读取引用路径。时期行右键或编辑时期按钮可追加、移除。Rust 统一校验，每组每期须有数值字段，全部有效才提交。至少保留两期，删除时期不删列。MCP/WebMCP 新增 geoda_time_period，可增删时期、更新标签和解组。空占位、数据库导出尚不支持，时空表仍用 CSV 与 GAL。
- visit201，Rust release、Wasm 构建通过。Electron/Metal 中文和 Chromium/Wasm 英文。验证错误字段被拒、四组十二列导入，移除中期再补入，越界、重复标签与缺列均被拒，保留当前年份，重开 .gda 恢复四组和 2010。检查 1,710 行预览的首行，修正暗色白底并断言文字对比度 ≥4.5。见 runs/phase201。

### 24.1　Averages Chart · 阶段 202

- 对照[第一卷 §9.4](https://lanselin.github.io/introbook_vol1/treatment-effect-analysis---averages-chart.html)和旧版 Oaxaca 临时工程。静态变量锁定时期，p_PHA 组间比较从 2000 / 2000 开始，All 锁定组别并默认 2000 / 2010。无选区时原版点击提示，Next 提前禁用并显示引导。右键 Axis Options 有跨期固定、自定义范围与精度。原版 Run 打开独立回归报告，勾选保存会再询问。Next 提供独立快照、复制与保存文本，并保留内嵌选项。
- `scenarios/averages-chart.cjs` 在 Electron 中文、Chromium 英文用同一套 MCP / WebMCP 操作，按 ALTID 1807–2616 选 190 行，p_PHA 2000 / 2020。核对 n=1140、R²=0.830374、因变量总体标准差 34.3691、交互项 9.902147、SE 1.78181、t 5.55735、log L −4638.68、AIC 9285.36、Schwarz 9305.51。组的显示顺序互换不改符号，反选 380 行后变成 −9.902147。All 2000 / 2010 R²=0.525070。项目重开恢复分组与时期。
- 共享 Rust 计算报告指标。`geoda_averages_panel` 校验选区版本，分页返回虚拟变量及可选预测与残差，拒绝过时请求。首批 100 行和第二期首行通过。旧版 Save Dummy 的数据库目标、系统剪贴板读取及从报告按钮实际另存文本尚未验证，Next 面板文件为 CSV/TSV。

### 25.1　经典回归 · 阶段 203

- 对照 [GeoDa Workbook 第 24–25 章](https://geodacenter.github.io/docs/geodaworkbook.pdf)图 24.2、24.6、25.4–25.5，在旧版用临时 Oaxaca 工程实测。双击先设 Y 再加 X，箭头可替换、增删和全选。勾选权重才开放空间模型，右侧按钮进入管理器。取消权重回到 Classic。Reset 保留预测与协方差选项，取消 White。改协变量后可以另存旧报告，不能写表。报告有右键 Copy 和文本另存入口。
- 旧版加载同一份 Oaxaca Queen GAL。以 ppov_20 为 Y，ALTID 与 peduc_20 为 X，原版 OLS R²=0.490865，White=126.2638，截距方差 4.401083。滞后 ρ=0.560921，首行预测 84.28339、残差 6.76380、预测误差 9.31661。误差 λ=0.721112，首行依次 84.83662、7.26344、8.76338。
- Electron 中文和 Chromium 英文 `scenarios/classic-regression.cjs` 通过。工具栏、变量框、Weights Manager、独立报告、取消写表与重置走 UI。MCP / WebMCP 的 `geoda_view_open/update` 使用 regression，fields 首列 Y。共享 Rust 经典估计与协方差，内置 Queen 得到 ρ=0.560922、λ=0.721113，系数容差 0.000005，首行预测与残差容差 0.001。重开 .gda 后 `geoda_regression_rows/save` 验证重名拒绝及 570 行预测值加预测误差等于 Y，保留独立残差列。
- 限制为 1–16 个协变量、完整数值列，自动运行上限 5000 行。已有高级模型通过 Advanced Models 或恢复已有工程打开。系统粘贴、实际文本写盘和数据库写入未在本项复核，原版与 Next 的 ML 末位略有差别。

### 1.1　Connect to Data Source · Web · 阶段 204

- 对照 [卷一 §2.2](https://lanselin.github.io/introbook_vol1/spatial-data.html) 数据源和文件列表截图。实操旧版 File、Database、Web 三页，核对 PostgreSQL/PostGIS 参数，选择 GeoJson URL、WFS URL，空地址点 Connect 提示无效并留在原页。
- Desktop 中文与 Web 英文实测 runs/phase204。MCP 和 WebMCP 的 geoda_connect_source 仅在空工作区预填窗口，拒绝 file 地址，用户点 Connect 后联网。[PDOK](https://www.pdok.nl/ogc-webservices/-/article/bestuurlijke-gebieden) WFS 2.0.0 服务先列目录，再选 Provinciegebied、预览、打开 12 条多面，保存 .gda 重开后文本代码和名称保留。关闭后读取 GeoDa Center sids.geojson 共 100 条。
- Rust geojson_text_and_single_numeric_axes 通过。无数值列时增加避重名的行号 GDA_ROW，单数值列可共用坐标轴。修订最近项和元数据文案后两端构建通过。
- 未接入外部数据库账号，远程数据库登录待验证，浏览器直连 PostgreSQL 需要服务器适配器。另一个 WFS 示例服务返回 403，未作为通过依据。

### 1.2　Keyhole Markup Language · 阶段 205

- [卷一 §2.2 文件类型菜单](https://lanselin.github.io/introbook_vol1/pics/pics02/02_3_fileformats.png)。旧版 File 文件夹 → Keyhole Markup Language → Open 直接打开 points205 地图。Table → Edit Variable Properties 有 Name、description 和 integer count，Calculator → Special → Result 可选 count。原版另列未填的样式字段，未列未声明类型的 code。Next 保留实际提供的文本代码，不生成空样式字段。
- 同一份三点 KML，Desktop 中文与 Web 英文通过 MCP / WebMCP geoda_connect_source 的 file + format=kml 预选，用户选择文件后交给共享 Rust GeoJSON 路径。Desktop 用临时文件代选系统路径，Web 检查 .kml 过滤并交给文件输入。两端 geoda_table_read 核对实体、中文、整数 7–9、代码 001–003，保存和重开 DuckDB .gda 后键值相同，见 runs/phase205。中文深色窗口另行补拍，截图增加非空检查。
- kml-import.test.cjs 已核对多面内环、闭合、记录键、外部引用、非法坐标和拖放文件筛选。仅支持独立 UTF-8 点、面和多面，二维 WGS 84。按 Folder 分层见 1.8。暂未实现线、KMZ、样式复刻，时间为原始字符串。

### 1.3　MS Excel · 二进制 .xls · 阶段 206

- 按[卷一 §2.2 菜单](https://lanselin.github.io/introbook_vol1/pics/pics02/02_3_fileformats.png)在旧版选 MS Excel (*.xls)，使用 xlwt 1.3.0 独立生成的双表工作簿。直接显示第一张 Intro 的 2 条记录。count 表头右键 → Edit Variable Properties，code、City 为 string，count 为 integer，ratio 为 real，显示 6 位小数。另有 Rename Variable、Calculator、Selection Tool、Encode 等。
- Next 选中首张表，可预览、返回换表。Desktop 中文独立窗口和 Web 英文拖放实测，MCP/WebMCP 预选 workbook，核对第一张表后选「城市」导入，4 列 3 行，保存和重开 .gda 后 geoda_table_read 逐项匹配 001、上海、1.5、null 等，见 runs/phase206。预览显示原值，不固定补足六位。
- 下载 Calamine 超时。使用锁定的 @e965/xlsx 0.20.3 仅在导入进程解析 BIFF，复用工作表校验、类型提示和 Rust 表格载入。xls-import.test.cjs 独测日期、布尔、伪格式、无 Workbook 流及 VBA 存储拒绝。只读取已保存值，不执行宏或重算公式。未验证更早的 Excel 5 文件或密码保护工作簿。

### 1.4　SQLite/SpatiaLite · Layer names · 阶段 207

- 对照[卷一文件格式截图](https://lanselin.github.io/introbook_vol1/pics/pics02/02_3_fileformats.png)。旧版选择 towns207.sqlite → Layer names，默认 towns，列表含系统表。点 projected、OK 打开单一地图。File → Project Information 有 2 条、3 列、Mercator 米制边界，EPSG 却显示 4326。独立 GDAL 生成文件，SQLite geometry_columns 与 spatial_ref_sys 均确认 projected 是 3857。
- Next 独立选层窗口只列可识别的空间层。中文 Electron 文件选择与英文 Chromium 拖放分别验证，MCP / WebMCP 用 geoda_connect_source 预选 sqlite，首层 3 条 4326，改选 2 条 3857，保存 .gda 重开后 geoda_table_read 和 geoda_project_info 均保留字符串 001、002 和 EPSG 3857，范围 [-87.69,41.88,-87.65,41.90]，容差 1e-7 度。见 runs/phase207，生成样本用 tests/integration/spatialite.py。
- 选层交给 Rust 时保留可识别的原投影，其他投影经 DuckDB 转 WGS 84。原始数据库不写回。无几何表见 1.9，其他空间索引和多几何字段未全面验证。

### 1.5　MapInfo · MIF/MID 和 Native TAB · 阶段 208

- [卷一文件类型](https://lanselin.github.io/introbook_vol1/pics/pics02/02_3_fileformats.png)与本机按钮对照。旧版分别从 File → New → MapInfo 打开 towns208.mif 和 areas208.tab，自动读取配套文件，直接显示单一地图。Project Information 两次均为 3 行 3 列。MIF 经纬度范围 [-87.73,41.88,-87.65,41.92]，TAB 是米制 Mercator，旧版 EPSG 显示与投影不一致。
- 两端 geoda_connect_source 选 mapinfo。Desktop 从 MID 和 TAB 主文件配齐同名文件，Web 拖放 MIF + MID 或 TAB + DAT + MAP + ID。geoda_table_read 和 geoda_project_info 逐条比对文本代码、城市、整数、EPSG 4326/3857、经纬度边界误差小于 3e-7 度。TAB 保存 .gda 后重开通过。见 runs/phase208、tests/integration/mapinfo.py 和 mapinfo.test.cjs。
- Web DuckDB 的 MapInfo 驱动尝试访问根目录。保留访问限制，单独的 GDAL WASM Worker 仅挂载本次选择的文件。离线包增加约 38 MiB，Desktop 沿用本地 DuckDB，均经 Rust 读取。拒绝缺件、混搭、重复文件、外部 TAB 引用。尚未验证非 UTF-8 属性或复杂的旧版 MapInfo 投影。

### 1.6　ESRI File Geodatabase · 阶段 209

- [卷一 §2.2 文件格式](https://lanselin.github.io/introbook_vol1/pics/pics02/02_3_fileformats.png)。实操旧版 File → New → ESRI File Geodatabase，选择 .gdb 目录后 Layer names 默认 towns。单击第二项 projected 后 OK，地图和项目信息显示 2 行、3 字段及米制范围。其 EPSG 标签与实际投影不一致，按源数据和 GDAL 的 EPSG:3857 核对。
- Connect 新增目录选择和图层列表。MCP / WebMCP 的 geoda_connect_source 支持 source=file、format=gdb 和可选 layer，仅预选，仍需用户选择目录并确认。限单个目录 64 MiB，只采集顶层白名单数据文件。桌面用 DuckDB，浏览器以独立 GDAL Worker 绕开文件占用冲突，继续交给共享 Rust 导入。未实现写回 GDB。
- tests/integration/filegdb_layers.py 用 ogr2ogr 生成两层。visit209 向真实目录控件注入 FileList（未自动点击系统选择器），Desktop 中文、Web 英文均核对顺序、3/2 行、投影、经纬边界误差 < 1e-7°、001/002 文本、City、count 及 .gda 重开。证据 runs/phase209。共用 Worker 调用改动后另核 Web MapInfo；book82 历史菜单按原始摘要回放，保留新采集的完整格式检查。

### 3.1　Save As / Save Selected As · 阶段 210

- 旧版在没有选择时直接提示 Please select features first。存在选择时 File 和 Database 两页，文件页可选格式、复制或输入 proj4，Create a project file? 默认关闭，勾选未增加输入框，Cancel 返回原图。对照[卷一图 2.26](https://lanselin.github.io/introbook_vol1/queries.html#saveselected)和[§3.2.3](https://lanselin.github.io/introbook_vol1/projections.html#reprojection)。
- Next 使用双语表格工具页，空选择显示提示。MCP / WebMCP 的 geoda_save_as 仅打开和预填，禁止路径和无效 CRS 组合。勾选后共享 Rust 核心从活动图层复制行键、原始字段和几何，独立 .gda 不含外部路径、其他层、原分析结果、格式设置或权重。桌面第二次选择保存位置，Web 显式点击下载项目。源文件不覆盖，桌面仅独占创建。
- visit210 通过。Electron 中文、Chromium 英文以 Carjackings 的 Date 筛出十一月 207/1412 行，验证无选区提示、另存全部默认值、取消和无效参数，实际生成 November.gpkg 和 November.gda。原选区及版本未变。重开逐一核对 207 个键，16 列、EPSG:32616、单层、无残留选择。ogrinfo 独立读取桌面 GeoPackage 确认 207 点、同一投影。截图及结果 runs/phase210。未做远程数据库写回，其他导出格式另列。

### 3.2　GeoParquet / GeoArrow · 阶段 211

- 旧版 File → Save As → 文件夹依次选 GeoParquet 和 GeoArrow，在本轮临时目录另存 projected。两次均保留源投影，选择路径后回到对话框，OK 后显示成功。以 [卷一 §3.2.3](https://lanselin.github.io/introbook_vol1/projections.html#reprojection) 核对项目开关和 proj4 设置，教材未单列这两种编码。
- 两端对话框及 geoda_save_as 同步增加 parquet、arrow。共用 DuckDB 做投影与筛选。GeoParquet 1.0 写入有界私有目录，GeoArrow IPC 同时提供 GDAL 识别的 WKT 及字段级 PROJJSON。几何用 WKB，旧版 Arrow 样本使用结构化点。Web 按摘要打包 Parquet 扩展，不放开 SQL 外部路径。
- visit211 中文桌面与英文 Web 分别实存两个选中点，两端原选区不变。修正浏览器临时输出空文件和 Arrow 元数据歧义后，tests/integration/read_columnar.py 用 GDAL 独立读取四个文件，检查字段、行键、EPSG:3857，重新投影后坐标误差 < 1e-7°。证据 runs/phase211。此处只验证导出，读入另查。

### 3.3　KML 与 OpenDocument 电子表格 · 阶段 212

- 对照[卷一 §2.2 文件格式](https://lanselin.github.io/introbook_vol1/pics/pics02/02_3_fileformats.png)及 §2.5.3。实操旧版在同一临时投影图层另存 KML 时出现 Failed to create field Name，文件为零字节，返回原窗口后改选 ODS 成功。独立读取 ODS 有两行、三列、文本 001/002，无几何。
- 双语 Save As、Save Selected As 和 geoda_save_as 接入 kml、ods。KML 固定 WGS84，写入点、多边形、孔洞、UTF-8 键和 ExtendedData 属性。ODS 为 Data 表，多出用于标识行的 ID 列，不携带空间对象。
- visit212 两端选中两条含 Name、中文、特殊符号及前导零的记录，核对选区未变。read-documents.cjs 用 GDAL 的 LIBKML、ODS 分别确认四份导出均两行；Next 回读核对文本、类型、坐标和行键，另测多边形内环。证据 runs/phase212。

### 3.4　SQLite、MapInfo 和 File Geodatabase 导出 · 阶段 213

- 参照[卷一 §2.2 格式列表](https://lanselin.github.io/introbook_vol1/pics/pics02/02_3_fileformats.png)和 [§3.2.3 投影](https://lanselin.github.io/introbook_vol1/projections.html#reprojection)。临时图层旧版另存 SQLite 生成 WKB 数据库；MapInfo 生成 .tab/.dat/.map/.id。GDB 打开已有库或新建 .gdb 目录选择器，取消保留输入。
- 两端通过同一份 GDAL Worker 代码转换临时 GeoPackage。SQLite 格式为 OGR WKB，保留字段名大小写；另三种在 ZIP 内分别生成完整 TAB、MIF/MID、.gdb 目录。需解压打开。新库不向已有目录写入。限制 MapInfo 文本 254 字节，驱动可能调整字段名。中英文操作提示与 geoda_save_as 的 sqlite、tab、mif、gdb 选项已接入。
- visit213 两端真实另存，read_vector.py 验证 8 份文件的配套成员、CRC、行数、属性、键和投影，GDAL 反投影误差 < 1e-6°。MapInfo 的 MIF 坐标系在读要素后检查。证据 runs/phase213。独立组装 dist/GeoDa-Next-Teaching-213，签名校验通过；从仓库外加载包内 Arrow 并用包内 Worker 将 207 点转换为 20 个 GDB 文件。桌面回放使用开发构建，未替换任何已安装应用。

### 4.1　Selection Tool · 阶段 214

- [卷一 §2.5.1 图 2.24](https://lanselin.github.io/introbook_vol1/queries.html#selectiontool)。旧版在临时 projected 表实点 Table → Selection Tool，空变量、0 和 1、默认 New，选 count 后分别输入 10 和 11，切换 Append、From、Undefined、Invert、Clear。换变量不替换端点。无权重时旧版邻居按钮无可见反馈，Next 禁用并显示原因。
- 两端表格右键、工具按钮与 geoda_selection_tool 共用 Rust 按源行单次更新，核对 epoch 和 revision。From 在空集时从全表开始，Undefined 总是替换。保留额外的最近条件、实际范围提示和选中移至顶部。赋值暂在单独页签。
- runs/phase214，Electron 中文 / Chromium 英文。Ceará 184 行，acu_mic_4q 区间 [0,1] 得 93，追加 2 得 111，交集 18，缺失 65，反选 119，清空后 From 得 18。两端工具逐键比对源表，46 对应单行，加 KNN 3 后 4 行。拒绝旧版本、文本列、错序上下界、无权重扩展及 Clear 夹带字段，选区版本不变。

### 4.2　Assign Values / Save Selection · 阶段 215

- [卷一图 2.24](https://lanselin.github.io/introbook_vol1/queries.html#selectiontool)。旧版临时 projected 表选 count=11。Add Variable 默认 SELECT、integer、首列之前。实建 Mark215 后自动选中，Apply 写 1/0，取消 Unselected 并清空 Selected 后再次 Apply，均出现 Success 提示并返回面板。
- Next 在选择面板下方显示赋值区，另保留保存选区直达页。来源、目标可分别选时期。新增仅列出能用于赋值的整数、实数，名称、插入位置及实数小数位内联设置。移除内置键和几何列，避免窄窗口横向溢出。与旧版差异是新建与写值作为一次 Rust 编辑，成功后回到表格。覆盖旧值需确认，geoda_selection_save 同样需回传列名和版本号。空字符串置缺失，省略保留。
- runs/phase215 两端通过。Ceará 的 Q2 区间 [0,1] 得 161/184 行。UI 新建整型 Mark215，工具只清空选中组、保留另 23 行，再插入实数 1.25/-2。用该选区改写 Q1，逐行核实 Q2 不变。重复名、确认错误、过期版本、小数写入整型均未改变项目。

### 4.3　Calculator / Special · 阶段 216

- [卷一 §2.4.2 图 2.21](https://lanselin.github.io/introbook_vol1/table-manipulations.html#calculator)。旧版 Table → Calculator 打开 Special，NORMAL RANDOM 默认 0、1.0，UNIFORM RANDOM 仅显示单位区间提示，ENUMERATE 从 1 开始。无结果列点击 Apply 报错。Add Variable 名称留空，默认 real，首列之前。实建 Num216，旧窗口保留算子并选中新列，Apply 后仍可编辑。
- Next 保留 Expression 附加入口、预览后提交以及明确覆盖确认。空结果名禁用预览。Special 的随机数由 Rust 统一生成，可指定种子；原阶段使用 SplitMix64、Box-Muller，更新见 4.3.2。界面编号遵循当前表格顺序，geoda_calculator 支持源序、指定排序字段与方向，新建字段或分页预览。多期已有结果列批量覆盖见 4.3.1，Special 的整型目标见 4.3.2。
- runs/phase216，中文 Electron 与英文 Web，Guerry 85 行。验默认控件、标准差零、切换后旧预览无效，种子 216 正态及均匀抽样各自逐行核对 UI 与工具，前 3 个跨宿主相同。应用整列与均匀预览完全对应，按其降序写回编号 1–85。缺种子及参数混用已拦截。

### 4.4　Calculator / Univariate · 阶段 217

- [卷一 §2.4.2.2–3](https://lanselin.github.io/introbook_vol1/table-manipulations.html#shuffle) 和图 2.21。旧版切页后结果、输入都为空，默认 ASSIGN。逐项看 12 个算子顺序，SHUFFLE 位于 Z 和 MAD 之间。实选 Num216，空操作数点 Apply 提示需要字段或常数。以含缺失值的 Mark215 为输入，Z 报 Observation 1 is undefined，MAD 可执行。SHUFFLE 显示置换说明。
- Next 的 12 项运算与 geoda_calculator 统一走 Rust。缺失值按运算区分，Z 使用样本标准差，常量列的 Z 拒绝计算，MAD 与极差为零时保留原值。保留可复现的置换，固定种子兼容原 Next 序列。Next 以变量列表和常数输入替代旧版自由文本组合框。
- runs/phase217 两端通过。Ceará 验常数 42，Z 阻止写入，MAD 全 184 行核对，119 有效、65 缺失。按手算公式核对 11 个算子的首 100 行，另比对种子 217 的重排。Web 驱动将预期提示的 error 键识别为失败，改为 expectedWarning 后只复核 Web。跨期联动重排见 4.5。

### 4.5　Calculator / Bivariate · 阶段 218

- [卷一 §2.4.2.4 图 2.21](https://lanselin.github.io/introbook_vol1/table-manipulations.html#calculator)。原版切页为空结果、左右空操作数、中间 ADD。实选 Num216，分别 Apply count / 0 和 -1 ^ 0.5，回显算式且不弹错。对照 FieldNewCalcBinDlg.cpp，除零、零的负次幂、负底非整数幂标记未定义。
- Next 双变量页恢复左右输入和算式回显，保留跨页目标与额外预览，所有时期回显组名。两端及 geoda_calculator 同用 Rust，左右各指定一个字段或常数，缺失值按行传播。
- runs/phase218，两端验加减乘除幂、正负底及零边界、拒绝重复或缺少操作数。Ceará 两季度减去同一静态列，逐行校验 184 × 2 个结果。另对两季度一起 SHUFFLE，行次序改变但每对观测完全保留。

### 4.6　Calculator / Spatial Lag · 阶段 219

- [卷一 §12.3.1 截图](https://lanselin.github.io/introbook_vol1/pics/pics12/12_06_lagincalc.png)。旧版无矩阵时三项仍可见，默认标准化开、对角线关、中位数关。选中对角线后切中位数，两项被取消且禁用，退出中位数复原默认值。Open weights file 打开 Weights Manager。返回计算器，缺矩阵 Apply 提示选择权重。
- Next 从计算器直接打开独立管理器，保留变量。去掉 SERV_16 示例预选，空变量或缺权重禁用预览。geoda_spatial_lag 可分页、指定权重 ID 读取分项、新建列。Rust 共用 transform / lagdetail。桌面表格的 CSP 拒绝内嵌 style，明细迁入 table.css，实测两端 5 列不重叠。另发现 Grid、AggregateDialog、SpatialJoin 有同类写法，列入后续对应项。
- runs/phase219 两端 Guerry，打开管理器并用工具新建 K4。行 01 的 4 邻居 38、39、69、71，Litercy 均值 44.75、和 179、中位数 38.5，含自身和 216、均值 43.2。逐项核算、选择邻居 4 行和保存 85 行通过。本轮未重验连续权重或核权重数值。

### 4.7　Calculator / Rates · 阶段 220

- [卷一 §6.2.2.1 率计算图](https://lanselin.github.io/introbook_vol1/pics/pics05/05_05_ratescalculator.png)。旧版默认 Raw Rate，结果与两个输入留空，保留 Add Variable 和权重入口，六种方法中两种空间率显示权重列表。实测 Spatial Rate 无权重 Apply 触发 Weight matrix required。核对 FieldNewCalcRateDlg.cpp 和 RateSmoothing.cpp。
- Next 去掉数据集特例，空间方法须选权重，保留预览、换算倍数和写回确认。第六项 EB Rate Standardization 仅在表格，复用 Rust Moran 的未舍入率、方差截断与标准误。geoda_rate_calculate 支持 ebstandard。表格保留缺失行和零分母为 null，空间方法剔除无效邻居，无有效邻居的结果缺失。地图仍检查完整数据。
- Electron/Metal 中文、Chromium 英文实测 gdp / pop 首行 3.427400914634146。acu_mic_4q / pop 按独立公式逐行比对 MCP/WebMCP 分页、界面和命令各写一列，184 行中 65 行缺失。3 个 Rust 测试通过，rates19 与旧版 C++ 固定结果 1472 项最大绝对误差 0。见 runs/phase220。

### 4.8　Calculator / Date/Time · 阶段 221

- [卷一 §2.4 图 2.19–2.21](https://lanselin.github.io/introbook_vol1/table-manipulations.html#calculator)。旧版默认 Get Year、输入和结果为空。展开六个命令，选择 Get Hour、临时列 Num216，输入 20201211162345 并 Apply，原窗口保留。常量的切位核对 FieldNewCalcDateTimeDlg.cpp，未从旧表读取该临时列。
- Next Date/Time 支持变量和常量，默认写整数，预览分组可联动选择，格式全错禁止写回。共享变量属性中保存的自定义格式。Rust 解析本地日历时间，输入验证和类型转换共用，无时区偏移。MCP/WebMCP 的 geoda_calculator 用 op=date、part、pattern 和 x 或 constant。不同于旧版的直接数字切位，无效日历常量会报错。
- runs/phase221：桌面中文和 Web 英文都核对 Carjackings 原版 1412 行 × 6 项、时刻常量、无效输入、预览计数间距、点击午夜 75 行、正午 44 行，分别写入 Hour221 和 Month221 逐行读回，十一月 207 行。Rust 另测闰日、错误日期、数值列和 AM/PM。分组时间操作数已接入，日期组未做界面专项验证。

### 4.9　Table / Encode · 阶段 222

- 对照[卷一 §2.4 表格右键图](https://lanselin.github.io/introbook_vol1/pics/pics02/02_16_table_options.png)及旧版临时表。展开 Table → Encode 的 25 个选项，点 Unicode (UTF-8) 后直接回到表格。旧版设置整表解码，Next 导入后存 Unicode，故对单个文本列显示当前编码、目标编码、对照预览、取消和应用。Import Encoded CSV… 单独保留。
- 两端共用 encoding113 的严格解码，支持 30 个目标编码。当前解码支持可逆的单字节、UTF-8 与 UTF-16，丢失字节、替换符和任一无效值会阻止写入，不猜测原始编码。Rust 检查键、旧值、字段类型和标识列，使用表格历史撤销。geoda_table_encode 省略 confirm 只预览，写入需确认字段名和数据版本。
- runs/phase222：Electron 中文、Chromium 英文各用 ChicagoCCA 临时表，表头右键预览取消，菜单应用，SÃ£o Paulo 变为 São Paulo。77 行键和人口、其余 76 个名称保持不变。MCP/WebMCP 撤销和再次转换通过；另测简繁中文、日文及无损恢复失败。五种东亚编码逆向恢复见 4.9.1，无法唯一还原时需重新导入。

### 4.10　Table / Aggregate · 阶段 223

- 对照[卷一 §3.5.2](https://lanselin.github.io/introbook_vol1/aggregation.html#tableaggregate)和图 3.16、3.18。旧版 Count 锁定两个字段列表，改 Average 时空列表不能运行，全部移入跳过键，改 City 和 Sum 后 Aggregate 弹 Save As，取消回原窗口。Next 总是排除当前分组键，换键后也会移除同名度量。方法宽窗用单选，窄窗下拉，额外保留中位数和标准差。本阶段保存区在窗口内展开，后续见 4.10.1。预览独立保留。样式迁入两端加载的 table.css。
- geoda_table_aggregate 支持指定键、方法、最多 32 个指标，分页返回组和每组前 100 个成员键，复用汇总与导出的 DuckDB 分组计划。行标识和选择沿用 Rust。Desktop 中文、Web 英文实际写出 CSV，并核对 9 个区、全部 77 个社区、平均值分页、无效操作、列表间距和保存按钮位置。点第一区选中 12 行，与两端工具的成员键一致。
- runs/phase223：编号、计数、2000 和 2010 年人口逐区符合教材。TOT_POP 以当前源表独立求和 2,708,500，图 3.18 为 2,708,522，九区差异 4、2、2、1、3、3、2、1、4，与 book85 记录一致。

### 4.11　Table / Merge 与 Stack · 阶段 224

- 实操旧版 Table → Merge，打开 Select datasource，导入临时 towns208.mif，核对 Merge / Stack、按键 / 顺序、四个移入移出按钮和 Use existing field name，关闭未写入。参考[卷一图 2.22](https://lanselin.github.io/introbook_vol1/pics/pics02/02_22_merge_dialog.png)。
- Next 在无源时显示并禁用参数，按顺序合并会禁用键选择。Stack 默认沿用同名字段，切回 Merge 恢复按键，保留选择。另保留独立预览、DBF 短名和跳过重名选项。本地文件及项目图层选择器的后续扩展见 4.11.1–2。Stack 需要空间图层。
- 阶段 224 的 Electron/Metal 中文与 Chromium 英文走真实菜单和文件输入。ChicagoCCA 导入倒序构造的 77 个面，分别校验按键和行序的前 10 条、Stack 预览合并 77 行和追加至 154 行。MCP / WebMCP 的 geoda_table_merge 共用 DuckDB 合并逻辑和现有行键检查，拒绝重复键、重名、错配列表等 5 种请求，写入后逐行核对新列和原人口列共 77 行。Stack 实际另存见 4.11.3。

### 4.12　Table / Edit Variable Properties · 阶段 225

- 旧版表格菜单打开 Variable Properties，实测双击类型显示 real / integer / string / date / time / datetime，小数位可编辑，Escape 取消，属性网格右击未出现专用菜单。临时 projected 图层没有 DBF 的存储长度和精度列。参照[卷一图 2.17](https://lanselin.github.io/introbook_vol1/pics/pics02/02_17_variableprops.png)及[Carjackings 日期转换](https://lanselin.github.io/introbook_vol1/pics/pics02/02_19_editdate.png)。
- Next 保留一次应用一个字段和全列预览。当前行内改名、类型、显示小数位，列出分组、时期及缺失数。未加入 DBF 物理宽度修改。Rust 区分 date / time / datetime，无时区换算。geoda_table_add、geoda_table_type 和 geoda_table_properties 共用字段格式，最后一项另可读取时期、改显示格式和恢复自动精度。
- 阶段 225 Rust 单测通过，Electron/Metal 中文和 Chromium 英文通过。MCP 与 WebMCP 预览 1,412 个日期时间，转换日期再撤销，从右键、表头进入并检查错误格式拦截。UI 转为纯时间，首条 23:45:00，拒绝 25:00:00。编辑为 00:02:03，重开 .gda 后校验类型、时刻、前四条行键与经度原值，确认四位显示精度和逗号小数设置，计算器取两行小时为 0 和 20。

### 5.1　Tools / Shape / Points from Table 与 5.2　Create Grid · 阶段 226

- 先实操旧版，在 projected 用两个数字列表选坐标，OK 打开带投影和项目选项的 Save As。Creating Grid 默认四个 0.0 和 2×2，切换已有图层会禁用手填，Create 打开保存页，取消返回原网格参数。教材见[指定点坐标](https://lanselin.github.io/introbook_vol1/pics/pics02/02_10_newmap_coords.png)、[创建网格](https://lanselin.github.io/introbook_vol1/pics/pics02/02_14_creategriddialog.png)及[50 格叠加](https://lanselin.github.io/introbook_vol1/pics/pics02/02_15_gridlayer.png)。
- Next 在原对话框分开提供 Save As 和 Add Layer。保存直接调用原 Rust Shape 构造，项目图层和选区不变。独立输出支持 GeoJSON、Shapefile ZIP、可选单层 DuckDB .gda。其他格式见 5.2.1。geoda_create_grid 和 geoda_points_from_table 可用 saveAs 预填，文件写入仍由用户操作。网格范围改成四个互斥选项，新增显式网格大小分区。小窗口需滚动，底部操作固定。
- 226 Chromium 英文通过。桌面初测未识别 shape_output，补原生调度后 Electron/Metal 中文通过。逐点检查 Carjackings 的 1,412 个键与经纬度，ASCII 4×2 与现有层 10×5，核对 50 个闭合单元的左上角、行列、编号，取消保留参数，源版本和层数不变。两端独立项目重开各 50 行，另以 ogrinfo 检查 Desktop ZIP 有 50 个面，POLY_ID、ROW、COL 均为整数。本轮未重测外部边界文件和全部投影。

### 5.3　Tools / Spatial Join · 阶段 227

- 先在旧版实测单图层提示、点对面可选 ID 的 SA、面对点默认 SC、切换 Spatial Join 后 Beat 分别 Sum 和 Mean、结果 SJ_1 与 SJ_2 可单独取消。对照卷一 [图 3.24](https://lanselin.github.io/introbook_vol1/pics/pics03/03_24_spatialassigndialog.png)、[图 3.27](https://lanselin.github.io/introbook_vol1/pics/pics03/03_27_spatialjoin2.png)、[图 3.28](https://lanselin.github.io/introbook_vol1/pics/pics03/03_28_sc_intable.png)。
- 双端共用两栏与逐项保存，修复桌面 CSP 拦截样式。MCP / WebMCP geoda_spatial_join 使用同一 DuckDB Spatial 计划及按键写入，可预览或明确 apply。保留额外的快速汇总和匹配审查，结果选择内嵌在预览前。按记录序号赋值仅限项目图层，临时导入表须选显式 ID。
- 阶段 227 Electron/Metal 中文和 Chromium 英文实测通过。ChicagoCCA × Carjackings 用到 1,409 条，3 条未用，2 个空区，前十计数 19、4、10、31、11、3、9、11、20、7 和教材一致。四个运算同列预览，取消全部阻止写入，仅选均值后 77 行逐键核对且未创建 SJ_1。自连接、重复运算和覆盖保护均拒绝。

### 5.4　Tools / Dissolve · 阶段 228

- 旧版先试点图层，收到仅支持面数据的提醒。ChicagoCCA 先选 district，添加 TOT_POP，再选 Sum，Dissolve 打开带投影的 Save As，取消后设置保留。参考卷一[图 3.16](https://lanselin.github.io/introbook_vol1/pics/pics03/03_16_dissolvedialog.png)。旧版对该 GeoJSON 隐藏了浮点分组字段，Next 允许教材使用的 districtno。
- Next 首字段预选，未选方法时可移动变量，按 Dissolve… 打开保存区，取消保留选项。预览后可另加图层。本阶段文件出口为 WGS 84 Shapefile ZIP（扩展见 5.4.1），保留 DBF 名称映射。MCP / WebMCP 的 geoda_dissolve 使用同一 DuckDB Spatial 融合计划、成员映射及项目图层写入，预览最多十组。
- runs/phase228 实测两端中英文通过。ChicagoCCA 按 districtno 将 77 个面融合成 9 组，三列逐组核对，点击第一组联动选中 12 条。工具拒绝错误配置并实际添加 9 面图层。GDAL 独立读取两端 ZIP，均为 9 个面，45 个字段值与按源行计算的参考结果相同。截图后仅调整了保存按钮和投影提示间距。

### 6.1　Weights Manager / Distance Weight / Kernel · 阶段 229

- 旧版实测 ChicagoCCA 选 ID 后进入距离页，检查坐标、变量、变换、欧氏与曼哈顿、KNN 默认 4、五种核和三个带宽单选项。Kernel 默认为 Uniform、对角线 1、最大 KNN 距离，k 取记录数立方根向上取整，77 条为 5。对照卷一[图 12.3](https://lanselin.github.io/introbook_vol1/pics/pics12/12_03_kernelweights.png)、[图 12.4](https://lanselin.github.io/introbook_vol1/pics/pics12/12_04_kernel_prop.png)、[图 12.5](https://lanselin.github.io/introbook_vol1/pics/pics12/12_05_kwt_file.png)。
- 距离带、K 近邻、Kernel 可直接切换，保留 Advanced 的原快捷路径，增加 MAD、核参数属性和中英标签。geoda_weights 增加 band、kernel、坐标字段、变换及按 ID 返回的对齐权重值，双端均走共享 Rust distance22 / advanced22。旧版的未投影坐标确认在 Next 用常显提示代替。
- runs/phase229，Electron/Metal 中文和 Chromium 英文均按教材 ItalyBanks 的 XKM / YKM 创建 Epanechnikov 自适应 k=7，261 行、2,088 项。ID 1 的七项和对角线均与教材 KWT 相差小于 1e-6，含 249 的 0 及自身 0.75。另验 Uniform 默认、Gaussian 固定带宽、距离带和参数拒绝。截图中暗色直方图轴文字偏暗、部分标签仍为英文，随管理器后续项调整。

### 6.2　Weights Manager / Intersection、Union、Make Symmetric · 阶段 230

- 本机旧版 ChicagoCCA 用质心欧氏距离创建 KNN 4，分别关闭和选中 mutual 保存两个 GAL。⌘ 多选时启用交集并集、禁用对称化及 mutual，分别创建并集及交集。右键点击名称更改活动权重，未出现专用上下文菜单。参考卷一[§11.6](https://lanselin.github.io/introbook_vol1/manipulating-weights.html) 和[图 11.18](https://lanselin.github.io/introbook_vol1/pics/pics11/11_18_intersection_graph.png)。
- Next 两端使用可多选列表、联动按钮、自动命名，保留已选的活动矩阵。不同 ID 阻止组合。geoda_weights 可指定 matrices，预览或创建，includeNeighbors 最多每页 1,000 条连接，用 Rust distance22 计算。同一目录的旧版 GWT、GAL 比对后记录在 tests/reference/weights-operations.json，每行依次为区域编号、原近邻、普通对称、相互近邻。旧版并集及交集分别等于后两列。
- runs/phase230 中文 Electron/Metal 及英文 Chromium 按 77 个 ID 逐行核对 K4 和四种输出，连接数 308、370、246、370、246。另验三矩阵预览及创建和无效输入拒绝。暗色直方图标签通过亮度检查。中文「联合」改为「并集」后只补跑中文端。截图后改孤立点提示配色和中英标签，随下一项复核。

### 6.3　Weights Manager / Remove · 阶段 231

- 在旧版 ChicagoCCA 用 Classic229knn 打开 Histogram。回到管理器 Remove 提示一个依赖视图，No 保留直方图，Yes 关闭它，地图、表格和管理器仍在，活动矩阵切到 Classic230symmetric。源码 OnRemoveBtn 在没有依赖时直接移除。教材背景见[卷一 §11.6](https://lanselin.github.io/introbook_vol1/manipulating-weights.html)。
- 共享界面列出依赖窗口，取消保留，确认才提交 Rust 移除。MCP/WebMCP 用 geoda_weights 的 dependencies 读取清单，remove 须回传 closeWindows，依赖窗口或版本变化则拒绝。独立派生矩阵不连带删除。连接图在 Next 管理器内展示，单独打开的连接图作为依赖窗口追踪。
- runs/phase231，中文 Electron/Metal 与英文 Chromium/Wasm 的 visit231 均通过。对 K4 取互邻，核对一个孤立点。增加 Moran 后拒绝旧清单，取消后保留两个依赖，确认只关互邻直方图和该 Moran，K4 的 Moran 和无关地图保留。再经工具移除 K4，只关其 Moran。Web 测试等到第二个管理器就绪后再操作。未逐种复核所有分析类型的权重绑定。

### 7.1　Map → Conditional Map · 阶段 232

- 参照[卷一 §8.4.3 图 8.18](https://lanselin.github.io/introbook_vol1/conditionalplots.html#conditionalmaps)，旧版另用 ChicagoCCA，两个条件初始为空，地图主题默认首个数值。选 2000_POP、2010_POP 和 TOT_POP。默认 3×3，右键显示精度初始 3，未勾固定小数。改为固定一位，横轴 22675.0、43557.0，纵轴由下至上 21659.5、39693.5。六色图例 0、19、19、20、16、3。
- Rust 对照 CatClassifData::GetBreakVal，用相邻类极值中点，只有一侧有数据就取该侧，无数据不标。自定义断点保留原值。地图和其他条件图共用分界标签，唯一值按格居中，未改变成员。MCP/WebMCP 返回 horizontalDividers、verticalDividers 和图例计数。条件字段目前只列数值，旧版的文本分组另核。
- visit232 在中文 Electron/Metal 与英文 Chromium/Wasm 均通过。检查右键关闭放弃、固定一位、纵轴顺序、六色计数、九格 0/3/23、2/20/3、24/2/0 和 .gda 重开，再改为单轴，21999.25 和 45000.75 原样返回。截图核对后追加中文图例修正，conditional-labels.cjs 核对两类离群点、保留用户文本、唯一值、空断点及三位小数。见 runs/phase232。

### 7.2　文本分组与混合条件 · 阶段 233

- 对照[卷一 §8.4 图 8.17–18](https://lanselin.github.io/introbook_vol1/conditionalplots.html)。实跑旧版 ChicagoCCA，横轴 district，纵轴留空，主题 TOT_POP。单行九列，按首次出现顺序从 South Side 到 Far Southwest Side。右键禁用文本轴的数值分类。上一节记录的数值限制已在这里补齐。
- 条件列表允许文本，支持原列顺序和混合排序。主题和测量字段仍需数值。共享 Rust 用原行序分组，缺失不分组，保留 64 格上限。MCP/WebMCP 可通过 geoda_view_open/update 指定文本条件，自动按唯一值分组，summary 返回屏幕顺序的 horizontalLabels、verticalLabels。设置最小格宽，窄窗可滚动。
- runs/phase233，中文 Electron/Metal 和英文 Chromium/Wasm 的 visit233 均通过。九列计数 12、12、6、5、9、3、12、12、6。第六格 Central 联动 3 行。核验右键锁定、排序、标签可读和滚动至末列，重开 .gda 保留次序，拒绝文本分位数、77 类和文本主题后原窗口仍在。切换为纵向箱线图，九类倒序均有中位数。再切为 2×9 混合条件直方图，18 格共 77 行。

### 8.1　Cartogram / Select、Invert 和 Save Selection · 阶段 234

- 参照[卷一 §5.4 图 5.9–10](https://lanselin.github.io/introbook_vol1/cartogram.html)。旧版 ChicagoCCA 大小 TOT_POP，颜色 2010_POP。工具栏可用的 7 个命令，右键 6 档迭代、3 种选择、轮廓、边界、背景、状态、分类与保存。框选右上角擦过圆边也命中，反选后 72/77。Show Map Boundary 点击无变化，GeoDa.cpp 的 OnShowMapBoundary 只转发至 MapFrame，CartogramNewFrame 继承 TemplateFrame。Next 保留有效的圆轮廓开关。
- 修正原先仅检查圆心的行为，依 TemplateCanvas::UpdateSelectionCircles 判定矩形角、圆形相交与线段范围。保留分类色，选框透明，单击已选圆撤销。工具和鼠标复用同一屏幕几何，Rust 布局求解不变。geoda_analysis_rows 提供全图 canvasCircle，geoda_cartogram_select 对应 620×500 坐标和选择版本。
- runs/phase234，中文 Electron/Metal 与英文 Chromium/Wasm 的 visit234 检查六类 0/19/19/20/18/1、七个按钮标题、三种形状在偏离圆心时均选中键 6，再次点击取消、反选 76、还原 1、旧版本拒绝。用右键 Save Selection 实际写入 CART_HIT，逐键核对 77 条。局部几何检查覆盖反向矩形、相切与线段端点。未改变系统剪贴板。

### 8.2　Improve Cartogram 与恢复 · 阶段 235

- [卷一 §5.4 图 5.9](https://lanselin.github.io/introbook_vol1/cartogram.html)。旧版 ChicagoCCA 选中 72 个，右键 Improve Cartogram 追加 20,000 次，圆心变化，保留 72 个选择与六类计数。
- 修复默认 100 次加 20,000 次超过旧自动恢复上限的问题。六档追加值、默认值与自动恢复上限共用定义，MCP/WebMCP cartIterations 为总数，至多 20,100。保留 1,000 行与 5 亿对次保护。手工超出自动预算的项目重开仍需选择重新计算。进度与停止放在工具行，每批更新进度，避免打开侧栏改变地图宽度。
- visit235 的中文 Electron/Metal、英文 Chromium/Wasm 均验证六个档位及最大档运行，前后 77 个键、半径、分类不变，圆心改变。保留测试选中的 9 行，重开项目后 20,100 次的 77 个圆心逐个比较最大偏差为 0。再追加并按停止，Desktop 21,600 → 21,600，Web 20,600 → 21,100，最多多跑当前的 500 次。单独核验 77 行允许 20,100，拒绝 20,101 或 184 行自动 20,100。见 runs/phase235。

### 9.1　Animation 时期与播放速度 · 阶段 236

- [第一卷 §5.5 图 5.11–5.12](https://lanselin.github.io/introbook_vol1/mapanimation.html)。旧版实操 Oaxaca 的 p_PJOB，三个时期第 1 名分别是第 535、448、1 条，值 7.273、5.995、13.127。2020 点 Play 立即前进到第 453 条 14.815。暂停在第 50 名改选 ppov_10，Time 禁用且保留 2020，对应第 69 条 58。旧版滑块 33 约 0.47 秒一帧，89 约 0.06 秒。
- 按 DataMovieDlg 的两次整数截断在 50–1000 ms 间计时，沿用共享 Rust 排序；显示保留六位精度供阈值操作。时间组只占一个选项，保持排名、不推进全局时间。geoda_view_open/update 支持 moviePeriod（从 0 开始）、movieSpeed（0–100），与旧 speed（步/秒）互斥；联动选区照旧需 frame 或 cutoff 和 revision。
- visit236 / runs/phase236，中文 Electron/Metal + MCP 和英文 Chromium + WebMCP 均通过上述行号、数值、静态字段锁定、无效参数及保存恢复。默认 468 ms 实测含联动分别 481、500 ms，89 对应 59 ms，旧 speed=5 对应 200 ms。重开 .gda 保持 2020、第 1 条、1 个已选键和 1000 ms 暂停状态。

### 10.1　Category Editor 分组字段和自动断点 · 阶段 237

- 对照[第一卷 §4.6.1](https://lanselin.github.io/introbook_vol1/customclassification.html#category-editor)界面和本机 GeoDa。Map → Custom Breaks → Create New Custom → Variable Settings → New Categories Title。默认 Quantile、5 类、sequential、Automatic Labels。选择分组字段后出现时期选择器，自动断点随时期重新计算，手改断点即切到 User Defined 并冻结。
- Oaxaca 的 p_PJOB，旧版 2010 分位数 33.980、39.308、43.356、49.053，等距 19.383、32.771、46.159、59.548。Next 保留 Rust 原始精度，界面三位小数，过近则增加位数，聚焦可编辑原值。把首个等距断点改为 21 后切至 2020，五类 9/54/208/203/96。时间轴不动。
- visit237 / runs/phase237，桌面中文 + MCP 和 Web 英文 + WebMCP 通过。geoda_custom_breaks 接受 period 和 source/k 生成方案或明确断点配色，拒绝混用与越界。核对预览、实际创建、组名、字段和五类计数。category18 测试核对新建和服务端渲染，修正旧测试中缺少默认字段后缀的预期。

### 11.1　Histogram 柱子选择与状态栏 · 阶段 238

- [第一卷 §7.2](https://lanselin.github.io/introbook_vol1/analyzing-the-distribution-of-a-single-variable.html)，旧版 Oaxaca ppov_20 右键 View → Display Statistics，点击第六根柱子选 144，再点清零。Choose Intervals 改为 12 后频数 5/10/12/12/23/28/33/53/70/88/110/126。对照 HistogramView::UpdateSelection 和 GdaConst::qualitative_colors。
- 图与统计表遵循相同点选规则。点部分已选的组会补齐，点整组已选则取消，Shift 保留其他组。拖框、显式加减、逐行切换保持各自语义。geoda_class_select 新增单组 click/shiftClick，按当前 revision 分页获取完整选择。悬停状态随联动更新，默认十色循环，保留单色和自定义分类。
- visit238 / runs/phase238，中文桌面及英文 Web 核对 12 组频数、距均值的标准差数、状态栏及最后四色。两端画布与 MCP/WebMCP 选中数依次 126、236、110、0，覆盖跨 200 行选择截断、部分选择、拒绝多组 click。另检查桌面右键保存 PNG。

### 11.2　Histogram 文本分类 · 阶段 239

- [第一卷 §7.2](https://lanselin.github.io/introbook_vol1/analyzing-the-distribution-of-a-single-variable.html) 中 CATMAX20 展示唯一值柱形图。另在旧版 ChicagoCCA 实测 district 文本。Choose Intervals、Display Statistics 禁用，无 Histogram Classification 子菜单。按 HistogramView::InitIntervals 的符号、长度、字典序排序，负号组反向。West Side 在第 3 组，点选 9 行。
- 共享 Rust 对文本分组、保留源行索引和空值掩码。沿用当前单变量图最多 200 个不同值的限制。Next 锁定 Unique Values，长名称分行，悬停显示原文、频数和比例，不显示数值统计。geoda_view_open/update 使用真实文本字段，geoda_analysis_rows 返回原文与一基组号，geoda_class_select 与图联动。
- visit239 / runs/phase239 桌面中文与 Web 英文，MCP/WebMCP 逐一核对 77 行原文、九组 3/12/9/5/12/12/6/12/6、加选 Central 后 12 行，.gda 恢复，另开 community 得 77 组，非法参数被拒绝。Rust 独立验证负数文本、汉字、空值与字面值 No data 的区别。

### 12.1　Box Plot over Time · 阶段 240

- 在箱线图的“变量设置”中勾选“比较多个变量”，按显示顺序选择 2–32 个数值字段。各列共用纵轴，分别排除缺失值。单击任一列的离群点数可联动选择对应记录。分组变量可指定具体时期，时间播放器不会切换这些列。MCP 和 WebMCP 的 `summary.variables` 按列返回统计量，行查询和类别选择使用第一列。

- 对照[第一卷 §7.2.2](https://lanselin.github.io/introbook_vol1/analyzing-the-distribution-of-a-single-variable.html#box-plot)和[§9.3.1](https://lanselin.github.io/introbook_vol1/time-player---comparative-statics.html#box-plot-over-time)。旧版 Variable Settings 选 p_PJOB (2010)，默认 2000–2020。Number of Box Plots → 2 显示 2010–2020，1 仅 2010。另有 Scale Options、Time Variable Options、Hinge。
- 更新分组变量起始期、右键菜单与时间范围标题。选非全局时期时默认独立，可重新同步。各期居中空心点、酒红箱体、橙色中位线和绿色均值使用同一套绘制。八项统计按列对齐，下附离群点选择按钮。两端与 MCP、WebMCP 使用同一批 Rust 结果。summary.periods 为可见时期，geoda_class_select 和 geoda_analysis_rows 使用当前期。
- visit240 / runs/phase240 核对 3 × 8 项统计至四位小数。p_PJOB 三期中位数 43.1461、41.4742、46.8921。检验标题、英文与中文列宽、单期 Hinge=3、固定刻度设置和 p_P614NS 三期上侧离群数 16/13/22。保存项目再开保留 2020、三期及 22 行选区。

### 13.1　Scatter Plot 独立跨期刻度 · 阶段 241

- 旧版 GeoDa 实看 Oaxaca 的 p_PJOB 2010 × 2020，右键 Scale Options 可分别固定轴范围，取消 X 后其范围从约 [−2,88] 变为 [−1,79]，Y 保持不变。参照[卷一 §9.3.2](https://lanselin.github.io/introbook_vol1/time-player---comparative-statics.html)的时间联动与固定刻度图。
- Next 保留旧 timeScale，支持 timeScaleX/Y 和每轴同步。两轴同步时按可用配对期间取范围，时间播放器保持年份差，换轴交换年份差方向。自动刻度留白仍与旧版略有差异。
- visit241，中文 Electron 和英文 Chromium 通过。570 行 R² 0.249，截距 22.083，斜率 0.600，标准误及 t 值与旧版显示一致。验证移到 2000 × 2010、独立开关、换轴和 .gda 恢复，MCP 与 WebMCP 共用时间命令。深色点线截图 runs/phase241/lagged.png。

### 跨端打包检查 · 阶段 241b

旧桌面清单遗漏了 CategoryEditor、histogramClick、FieldCalculator 等命令依赖。组装时统一收集共享 .mjs，在包内实际导入两个工具注册表，失败则不能进入签名步骤。Teaching-241 本地构建验证 60 个工作区和 6 个地图工具加载、69 项资源校验和 macOS 深度严格签名通过。此项只检验打包与加载，逐项命令行为见各功能记录。

### 地图窗口 · Select、Invert Select · 阶段 242

- 对照[卷一图 2.28](https://lanselin.github.io/introbook_vol1/queries.html#selectionbyshape)。旧版 Oaxaca 1200×800 地图，右键 Selection Shape 从 (1010,440) 到 (1145,560) 矩形 4，圆 42，线 0。单击 1，Shift 另一块 2，重复 Shift 剩 1。空选区反选 570，再按归零。
- visit242 两端 geoda_spatial_select 按完整地图投影范围归一化，固定长边 1000，使用相同 Rust 命中函数。三形状计数一致，联动 ID 为 20066、20265、20505、20525。拒绝过期 revision 和越界坐标。Web 另经实际右键菜单及指针和反选按钮验证；Electron 通过 MCP 验证并核中文菜单模板，未对 winit 合成鼠标操作。
- Rust 单测验证重复命中、追加拖选和撤销；中文状态栏测量、字形与截图 runs/phase242/chinese.png 实看，英文/中文切换重新绘制图例。缺少中文字库时保留英文状态栏。

### 地图窗口 · Add Map Layer · 阶段 243

- [卷一 §3.6.1](https://lanselin.github.io/introbook_vol1/multilayer.html#loadmultiplelayers)图示和旧版实测：点击加号，另开 Connect to Data Source。关闭不动地图；在 Carjackings 从 Recent 选 ChicagoCCA，自动打开设置，原点层在上且为 current map，面层在下。
- Next 为地图添加单独传递 overlay 模式，复用 File / Database / Web / Recent / Sample Data 选择器，隐藏项目类型。Rust 在当前层下插入并重排关联，不切换表格，不改变派生图层自动激活行为。geoda_layer_add 省略 name 打开窗口，提供内置名称则直接添加。重建分析窗口时沿用原图层配置。
- visit243 中文 Electron 与英文 Web 均由连接窗口选 ChicagoCCA，自动出现两层列表；再用工具添加 ChicagoSDOH。保存并重开 .gda 仍是 1,412 行、11 月 207 个选中，Beat 直方图可用。Rust 另测层 ID、顺序与选择持久化。新增图层入口实测为样例数据，未逐格式回放。

### 地图窗口 · Map Layer Settings · 阶段 244

- 旧版实看单层 Oaxaca 与双层 Carjackings。单击显隐开关，设置窗口留在原处。当前、附加层均可右键 Set Highlight Association，字段起初空白，Show connect line 初始关闭。参照[卷一 §3.6.1.1](https://lanselin.github.io/introbook_vol1/multilayer.html#map-layer-setting-options)及[§3.8.1](https://lanselin.github.io/introbook_vol1/linkedmultilayer.html#specifying-an-inter-layer-linkage)。
- Next 单独显示图层列表，保留 Layers & style 入口。关联与样式按需展开，当前层的关联菜单以列表中选定的另一层为目标。Rust 加入旧版从零开始的 (Use Sequences)，项目 fields 空串标记原始行号。geoda_layer_settings 打开窗口，geoda_map_association 设置或清除关联，校验 layerId，地图状态报告匹配数。
- visit244 中文桌面和英文浏览器通过。单层右键、两层开关、样式与关联定位、连线开关、错误参数检查。Commu_Area ↔ area_num_1 为 1,412 对，改用目标行序号得 1,408 对和 4 条未匹配。双侧行序号匹配 77 对，保存重开 .gda 后仍关联所选 3 个社区，颜色 #446699，截图 runs/phase244/association.png。旧版直接使用自带列选择器显示的 id 演示，数值对照采用教材字段与本地数据独立统计。

### 地图窗口 · Zoom In、Zoom Out、Pan、Full Extent · 阶段 245

- 在旧版 Carjackings 上叠加 ChicagoCCA，对照[卷一 §4.5.2 图 4.10](https://lanselin.github.io/introbook_vol1/mapoptions.html#maptoolbar)。放大单击无变化，拖框放大后点击缩小，参照点从 (599,473) 到 (679,455)，平移到 (489,351)，全图回到 (511,259)。全图以下仍可缩小。另核 TemplateCanvas 与 GdaScaleTrans 的 Shift / Cmd 反向缩小和中心。
- 共享 Rust 手势按窗口可用宽高拟合框，缩小每次减半，保留光标锚定滚轮、空格平移。Next 限制为 1/16 至 24 倍，属于保护范围。MCP / WebMCP 先 geoda_map_view 选工具，geoda_map_navigate 用归一化端点和可选 frame 执行，拒绝过期工具、无终点平移与非法相机。Web 增补中英文提示。
- runs/phase245，Rust 定向测试、Electron/Metal 和 Chromium 均通过。两图层、3 行选择，矩形放大 4 倍，反向缩至 2 倍，平移后中心 (0.625,0.25) 连续缩至 1、0.5、0.25，选区版本不变。重开 .gda 仍是 0.25，全图恢复 (0.5,0.5,1)。Web 另用工具栏与指针事件核对反向拖框和 Shift。桌面此轮走原生会话工具，未实测物理触控板。

### 地图窗口 · Base Map 与 Refresh · 阶段 246

- 旧版 Carjackings 地图实点 Base Map、Basemap Configuration、Cancel、OpenStreetMap → Mapnik、Change Map Transparency、Refresh、No Basemap。无底图时透明度无操作。旧版初值 31 对应 0.69，改到 60 即时显示 0.40，Close 后刷新仍为 0.40。参照[卷一 §4.5.3 图 4.11–4.14](https://lanselin.github.io/introbook_vol1/mapoptions.html)，旧版点图右键另有热图透明度，和底图独立。Next 追加右键完整配置入口。
- 两端快捷菜单直接选离线源、OpenFreeMap 和关闭，另有独立配置、重置、取消和实时透明度。共享 Rust 只改当前专题图透明度，保留图层不透明度和网络许可。geoda_basemap_settings、geoda_map_transparency、geoda_map_refresh 与 geoda_map_state.mapOpacity 两端一致。刷新只重试当前主地图，独立地图不跟随。旧版自定义 URL、供应商密钥和清理持久瓦片缓存未移植，Next 使用受限的在线样式与离线数据。重置只还原当前配置草稿。
- runs/phase246，真实 Electron/Metal 中文及 Chromium 英文均通过。地球底图 0.69 → 0.40 → 0.19 → 0.40，混合不透明度 0.31 → 0.60 → 0.81 → 0.60。重开项目保持 0.60，关闭底图还原 1。截图 basemap.png。desktop-layout149 --basemap 经原生事件边界驱动 Electron 菜单，快捷选 Atlas、改透明度入口、取消、隐藏均保留工具栏尺寸和进程。两条工具清单与参数校验通过。
- 阶段 247 独立联网试验（仅公共 Carjackings）。两端 Positron 样式请求首次 1 次，修改透明度仍为 1 次，Web 工具栏和 Desktop MCP 刷新后为 2 次，重新收到 ready，保留 [0.5,0.5,1.5] 与 40%。详见 runs/phase247。

### 14.1　矩阵点色与回归线色 · 阶段 248

- 旧版 Carjackings，Beat、District、Ward，右键和 Options 各有 Point Color 与 Regression Line Color、重复的 Save Image As，没有单独复制命令。实际打开两次系统 Colors，读取默认 RGB (0,79,241)、(100,0,110)，与[卷一 §7.4 图 7.16](https://lanselin.github.io/introbook_vol1/scatter-plot-matrix.html) 对照。
- Next 浅色默认 #004ff1 和 #64006e，深色 #81baff 和 #dca1ed。未指定时随外观切换。重置清除自定义值，工具 geoda_view_update 支持 resetColors 和显式 point、line 互斥。
- runs/phase248，桌面中文深色通过。浏览器初次继承系统深色，测试改为显式浅色后只补跑 Web，通过。两端从右键调整和重置，校验非法组合，重开 Oaxaca 四字段项目保留 #4578ac、#ec4596 和 12 个拟合。用颜色输入控件事件验证，没有改动操作系统调色板。

### 15.1　气泡图图例与图片输出 · 阶段 249

- 旧版 Carjackings X Beat、Y District、尺寸 Ward、颜色 Commu_Area。图例右键提供显示精度、科学记数法、底色和 Copy Legend To Clipboard，Options 提供 Copy Image To Clipboard 和 Save Image As。对照[卷一 §8.3 图 8.10](https://lanselin.github.io/introbook_vol1/three-variables-bubble-chart-and-3-d-scatter-plot.html) 的 Region 八类。
- 修复 Desktop 图片复制权限遗漏，使用保存 PNG 的图表窗口清单，保留当前项目、主框架、焦点、字节数和图像检查。图例导出保留分类法与变量名。geoda_plot_image 按窗口 ID 读取 plot 或 legend PNG，MCP 与 WebMCP 用图像内容块，不访问剪贴板。可读矩阵、气泡、PCP、3D 与条件图，图例仅限实际存在者。
- runs/phase249，中文桌面图例 430×512、图 1700×1136，英文 Web 图例 506×512、图 718×519。两端从菜单发起，在最终 clipboard.writeImage / ClipboardItem.write 边界截取解码，与工具返回的尺寸逐项匹配。未改写用户剪贴板，未验证外部程序粘贴。矩阵 PNG 分别 2148×1140 和 942×521。已关闭图和无图例的矩阵不可读图例。工具清单校验通过。

### 16.1　三维轨迹球与选择框 · 阶段 250

- 旧版实开 Carjackings 的 Beat、District、Ward，切换 Data 的 X-Y 投影、邻居与连线，查看 Options 三种颜色。两次自动拖动没有观察到旧版视角变化，旋转依据为 [卷一 §8.3.2 图 8.12](https://lanselin.github.io/introbook_vol1/three-variables-bubble-chart-and-3-d-scatter-plot.html) 及旧版 Explore/3DPlotView.cpp、Geom3D.cpp 的 Arcball 实现。
- Desktop、Web 共用轨迹球与三轴反投影。平移选框沿当前屏幕方向移动，默认缩放按八个角适配。中英文翻滚角、geoda_view_update 的 roll、项目恢复和 geoda_plot_image 共用视角，旧项目 roll 默认为零。保留滚轮缩放与右键菜单，旧版双键平移和右拖缩放另核。
- arcball.mjs 覆盖 75 组角度的边界与反投影。visit250 两端实测相同拖动得方位 −84.494°、仰角 21.117°、翻滚 −34.504°，90° 视角右拖只改变 Y，PNG 分别为 1700×1136 和 718×519，保存重开视角一致。

### 16.2　三维图邻居、连线与切换权重 · 阶段 251

- 旧版实开 ChicagoCCA，载入旧版生成的 Classic229knn.gwt，选 TOT_POP、2000_POP、2010_POP，对照[第一册图 8.14](https://lanselin.github.io/introbook_vol1/three-variables-bubble-chart-and-3-d-scatter-plot.html)的联动选择。旧版位置滑块 10000、尺寸 2700，截图显示黄球、半透明黄色邻居、细白线。取消邻居时线消失，连线勾选仍保留。透明度按旧版 3DPlotView.cpp 的 0.4、0.9。
- 修复请求遗漏 weights=active 导致已加载权重时无法打开的问题，使用共享 Rust 权重拓扑。两端分别保存两个开关，邻居不加入选区。MCP 与 WebMCP 的窗口摘要返回 neighborCount 和 connectionCount（有向，不包括自环），仅显示投影时均为零。
- visit251 以旧版导出的邻接表为参照，两端得到选中 12、额外邻居 31、连线 48，取消邻居、项目恢复、单独关闭连线、仅投影通过。visit252 单独验证保持同一窗口与同一个选中键，社区 35 无权重 → K4 → K2 → K4 得 0、4、2、4，两端均为 WebGPU。cube-links.mjs 覆盖自环、缺值、共享邻居及着色掩码，Linked multivariate settings 边界测试通过。覆盖线按两端球半径收短，交叉处没有旧 OpenGL 的逐像素深度测试。

### 17.1　Parallel Coordinate Plot 拖轴与分位图例 · 阶段 253

- 对照[第一册 §8.5 标准化截图](https://lanselin.github.io/introbook_vol1/parallel-coordinate-plot.html)，本机旧版实开 ChicagoCCA 四轴，拖 WHITE 到 TOT_POP 与 A5_19 之间，Options 设四分位、标准化，右击图例核实精度、科学计数、背景色、复制。旧版点击轴名未看到分类变量改变，其 PCPView 的 pcp_leftdown_on_label 分支为空。Next 保留显式的轴名点击分类和 Color by。
- 按旧版 MoveControlLine、PaintControls 改为越轴后插入，拖动显示蓝线，支持取消。使用已有 GeoDa 顺序色板与 Rust 的分位组实际值域，显示、PNG、MCP/WebMCP 的 summary.legend 一致。自定义色带不改。
- visit253 中文桌面和英文 Web 指针事件核对未越轴、取消、越轴排序，结果为 TOT_POP、WHITE、A5_19、UNEMP，WHITE 样本标准差 16008.1311。四组 19、19、20、19，值域 [2006 : 18913]、[18933 : 27503]、[29936 : 45909]、[49805 : 101316] 与旧版相同。工具还原轴序未改选区和分类。复制在内存截取最终传递图像，图例 430×304，绘图区分别 1700×1136、718×519，未写系统剪贴板。

### 18.1　条件地图的独立图例与精度 · 阶段 254

- [第一册 §8.4.3](https://lanselin.github.io/introbook_vol1/conditionalplots.html#conditionalmaps)。旧版 Explore → Conditional Plot → Map 选择 ChicagoCCA 的 TOT_POP、WHITE、UNEMP。Options 逐项查看三种分类、View、Selection Shape、Color、保存和复制。View 精度与图例右键精度各自默认 3、非固定；实测调为 2、1 后，旧版图例整数仍无小数。右下分面矩形刷选 4 个，图例分隔条可拖宽。
- Next 复用地图图例的移动、停靠、双击设置、调整宽度和多语言提示。绘图区 digits / displayFixed 独立于 displayDigits / legendFixed，后者启用时明确补零。geoda_view_update 接受 legendPosition、legendWidth、dockLegend，随项目恢复。移除额外分面边框，保留地理背景与各格数量。点击 Shift 切换，框选 Shift 追加。另修复无权重时重配 3D 视角的工具预检。
- visit254 中文桌面、英文 Web：分隔值 21767.00、38908.50、1856.00、11594.50，九格 2/9/15、13/5/7、11/11/4，六类 0/19/19/20/17/2。右下矩形选中 4 条。图例 235 → 283 px、浮动位置、两组精度保存重开和停靠重置通过。内存复制图例和整图尺寸分别与 geoda_plot_image 一致。无权重 3D 开启邻居、更新翻滚角无错误。

### 18.2　条件地图三种选区与记录键 · 阶段 255

- 继续使用[第一册条件地图](https://lanselin.github.io/introbook_vol1/conditionalplots.html#conditionalmaps)和上项 ChicagoCCA 实窗。旧版 Options → Selection Shape 中 Circle 以按下位置为圆心。两个同名 Line 项实测都画线。右下分面圆选 4 条，斜线选中 3 条。按 TemplateCanvas.cpp 的中心点判定，线选同时限定端点矩形与距离 3。
- geoda_analysis_rows 返回 cell、category 和 canvasCenter，geoda_conditional_map_select 使用 summary.canvas 坐标的矩形、圆或线，按记录键提交。界面与工具共用投影中心和 containsCenter，保留分类与着色，线选容差按视图坐标单位计算，不按显示器像素计算。
- visit255 中文桌面与英文 Web 使用同一 1098×807 视图，按社区号核对鼠标与工具的结果：圆 43、49、66、71，线 49、66、71，反向小矩形 66。过期修订被拒绝，减选可清空。两个工具契约测试通过。
- 本地 dist/GeoDa-Next-Teaching-255 生成 macOS 和 Web 开发构建，包内 66 个工作区与 10 个地图工具加载、69 项资源校验与 codesign 深度严格验证通过。包含工作区并行中的回归改动，非发布包，未替换已安装应用。

### 19.1.1　PCA 得分与标准化 · 阶段 256

- 旧版 ChicagoCCA 77 行，TOT_POP、WHITE、UNEMP。对照[第二卷图 2.4–2.8](https://lanselin.github.io/introbook_vol2/principal-components.html)，切换 SVD / Eigen 和 Z / Raw，检查 Run、Components、Save 及 PC1 命名框。原版 Algorithms/pca.cpp 在 Eigen 投影前按 n 计算各列 RMS，Z 变换亦如此。SVD 用 n−1。
- Rust 更正 Eigen + Z 得分和重建比例，既有数据表列未修改，重新计算时得分乘 √(n/(n−1))，轴方向沿用 Next 确定性约定。中英文结果及文本摘要显示除数，geoda_view_open/update 的 summary 返回 divisor、offsets、scales。修正 geoda_pca_save 省略反向轴时错误传入空列表的问题。
- phase256 中文 Electron/Metal 和英文 Chrome 的 visit256 均通过。四次计算的特征值对照旧版显示值，误差 ≤ 1e−5 × max(1, |参考值|)。Z 首特征值 1.911830，验证 PC1 载荷绝对值、平方相关、77 行得分比例和保存列。ItalyBanks 的 Rust pca17 四项及 Native/Wasm pca17、loading35、factors62 通过，四组完整还原的最大绝对误差 < 2.2e−14。

### 19.1.2　PCA 报告历史和 Kaiser 边界 · 阶段 257

- 旧版 ChicagoCCA 连续运行，文本区按最新在前累积。对照[第二卷 PCA Results](https://lanselin.github.io/introbook_vol2/principal-components.html)，核对右键 Save、Undo、Redo、Cut、Copy、Paste、Delete、Select All。虽显示编辑选项，实测键入未改动文本，GeneralWxUtils.h 中 SimpleReportTextCtrl 默认 wxTE_READONLY。Next 保留只读、复制、全选和保存，省略无效编辑项。
- 每个窗口保留最近 10 份报告矩阵，不保留历史行得分，不写入项目。预览和下载按倒序拼接，geoda_pca_report 按 run 读取一份（默认 1）。所有变换显示 Kaiser 个数，Rust 按旧版包含单位特征值，允许 1e−12 舍入误差。
- visit257 在中文 Electron/Metal、英文 Chrome 通过，SVD Raw 后运行 Eigen Z，验证报告顺序、数量、只读、全选、TXT 下载文件名与 Blob 内容、无效序号拒绝、另一窗口独立。未触碰系统剪贴板或操作原生保存面板。正交四点的 Rust 双方法边界测试及 MCP / WebMCP 工具定义检查通过。

### 19.2.1　MDS 距离带 · 阶段 258

- 旧版 ChicagoCCA，按[第二卷经典度量缩放](https://lanselin.github.io/introbook_vol2/classic-metric-scaling.html)对照 TOT_POP、WHITE、UNEMP 的二维经典 MDS。保存 V1/V2 时都取消勾选后 OK 留在弹窗，勾选并另起名可进入图。右键 Create Weights → id → Distance Weight，默认 Distance band，自动阈值 1.758255。手填 2，反距离幂 1，导出 Classic258distance.gwt。旧版仍出现图层投影警告。Next 直接使用旋转前的欧氏坐标。
- 界面复用距离阈值、滑块及五种核选项，支持标识字段，按原始记录键校验，保留原有二元 KNN 与交集入口。Rust 使用已有距离树和权重引擎。新增 geoda_embedding_weights 预览/创建及 geoda_weights 检查，最多 5000 行。权重目录仅记录来源、维数与矩阵，不复制坐标。KNN 和 Kernel 选项仍需实窗逐项复核。
- visit258 中文 Electron/Metal 和英文 Chrome 两端全量读取已创建矩阵，以 area_num_1 对应旧版 id，排序后对每个端点与权重的 9 位有效数字核对旧版 GWT 摘要，3296 条全部一致，自动阈值 1.7582550477。自适应三角核含对角线 462 条，三维旋转后工具创建同带宽矩阵 3206 条。工具定义和原 embedding32 Native/Wasm KNN、交集、帧与错误输入断言通过。

### 19.2.2　MDS 的 KNN 和核权重 · 阶段 259

- 同一 ChicagoCCA MDS 实窗右键 Create Weights → Distance Weight。旧版 KNN 默认 4，反距离幂 1。Kernel 默认 Uniform、单位对角、max KNN 带宽，77 行默认 5 个邻居。切换对角线应用核、Adaptive bandwidth、Epanechnikov。分别导出 Classic259knn.gwt 和 Classic259kernel.kwt。[卷二共同邻居示例](https://lanselin.github.io/introbook_vol2/spatializemds.html)中的 6 个邻居独立用于二元 KNN 与地理交集。
- Next 按三种方法分组，保持各自的参数。增加普通距离 KNN 及反距离幂，使用已有 Rust 距离搜索，保留二元矩阵入口。geoda_embedding_weights 新增 ties 和 tieSeed。修正 Web 快速重开时前一次关闭事件清除面板的问题。
- visit259 中文 Electron/Metal 与英文 Chrome 都核对了全部 77 行的端点和数值。KNN 308 条、KWT 462 条，按旧版 9 位有效数字排序核对摘要完全一致，包括核的边界零权重和 0.75 的对角项。检查随机并列种子传递、不相容选项拒绝及双端工具定义，Web 另验证重开。

### 19.2.3　MDS 选点、状态栏和保存选择 · 阶段 260

- 旧版 MDS ChicagoCCA 刷选 22 点，原色空心圆、未选淡化、状态栏 #selected=22。Save Selection 默认 SELECTED、选中 1、未选 0、include neighbors 未勾选。核对[第二卷图 3.3](https://lanselin.github.io/introbook_vol2/classic-metric-scaling.html)。Color 菜单列出回归线颜色，但图中无拟合线，ScatterNewPlotView.cpp 的 MDSPlotCanvas 也未画拟合线，未加无效果的选项。
- 共享 MDS/t-SNE 绘图保留原色空心标记，支持 View → Status Bar、Save & Export → Save Selection。直接进入保存面板的新变量默认 SELECTED，原选择工具 Add Variable 仍为 SELECT。工具可设 status、用 geoda_selection_save 写列、geoda_plot_image 读取 PNG。直接保存时包含邻居的复选项见阶段 262。
- visit260 中文桌面和英文 Web 通过。用前 22 个键独立检查选中描边和透明度、开关状态栏、比对工具 PNG 与最后一级剪贴板适配器的 1530×1566 输出、读取全部 77 行验证 SELECTED。保护实际系统剪贴板，未跨应用粘贴。

### 19.2.4　MDS 图片尺寸 · 阶段 261

- 旧版 MDS Plot 右键 Save Image As → Image Dimension Settings，实测默认 1000×888 像素、300 dpi，宽 800 时高 710，切到英寸与毫米、设 150 dpi 和 101.6 mm 后变为 600×532。关闭回到原图。参考[第二卷默认图](https://lanselin.github.io/introbook_vol2/classic-metric-scaling.html)。
- 共享 MDS、t-SNE 图使用实际 SVG 宽高比，默认宽 1000 和 300 dpi，物理单位修改按分辨率换算。沿用 PNG 安全尺寸范围。geoda_plot_image 增加单边 width 或 height 与 dpi，可省略以保留原始复制尺寸。导出不带窗口控件。
- visit261 双端检查宽高联动、像素与英寸往返、非法 DPI 和面积、禁止同时指定两边。Next 的 510×522 视图在相同 101.6 mm、150 dpi 下为 600×614。实测中文 Electron 生成 PNG 宽 600，英文 Chrome 下载 Blob 及双端工具 PNG 的 pHYs 为 5906 像素/米。桌面文件路径由测试临时指定。

### 19.2.5　MDS 保存选择时包含邻居 · 阶段 262

- 对照[卷二 §3.4 联动图](https://lanselin.github.io/introbook_vol2/spatializemds.html)。旧版 ChicagoCCA 实际框选 22 点，Save Selection 勾选 include neighbors，写入临时 NBRS262，提示成功，返回时仍为 #selected=22。SaveSelectionDlg.cpp 的正向循环只取原始选区的一阶出邻居。未把旧版临时字段保存到源文件。
- 共享保存面板显示活动权重名，默认不勾选。Rust 预览与新建列、更新列共用一次扩展的规则，验证选区版本及活动权重，不修改联动选择。geoda_selection_save 可传 neighborWeights，included 与 selectedCount 分别表示扩展后和原始数量，written 表示赋值范围。省略的组保留原值。
- visit262 中文 Electron/Metal 和英文 Chromium 通过。Next 使用前 22 个键和 MDS 有向 K4，逐一从 geoda_weights 读出邻居，去重预期 57。界面预览 57，新列和工具改写均核对 77 行，联动仍为原 22 个键，错误权重和旧版本拒绝。原版框选与自动化样本的点集不同，57 为独立核对的 Next 测试值。

### 19.3.1　t-SNE 运行中的 Stop 与提前结束后的恢复 · 阶段 263

- 对照[卷二 §4 图 4.2–4.4](https://lanselin.github.io/introbook_vol2/implementation-2.html)。旧版 ChicagoCCA、困惑度 25，10,000 次自然结束，有 final cost。另设 40,000，运行时 Run、Close、Save 禁用。点 Stop 截在 15,070，滑块上限 15,070，误差日志最后一项 15,050。可重跑或保存，实开 Save Results 确认 V1、V2 并关闭。
- 共享 Rust 将同一个优化器用于分段和一次性计算。交互式 Run 显示进度、最近误差和最多 5,000 点的预览，Stop 保留最后完成的批次和可写入的坐标，按该步重新计算代价。播放栏另标为 Stop replay。每层最多三个活动计算，初始化和最后诊断仍需等待，批内不强制中断。项目只保留配方和停止步。Worker 重建后将窗口版本与命令一并映射到内部版本。
- MCP / WebMCP 的 geoda_tsne_control 用窗口 id 查询或停止交互式拟合。工具直接发起的同步拟合用 stopIteration 设上限，captureIteration 不能超过它。仍保留项目自动恢复及工具最多 5,000 次的限制。
- Rust tsne::tests 9 项全通过，含 CountyPanel、Chicago 参考值、17 步分段与连续计算完全一致、切换动量前第 57 步停止后复算一致。visit263 ItalyBanks 5,000 次，中文桌面按钮停在 75、工具停在 100，英文 Web 分别 50 和 75，随点击时刻而变。双端检查回放范围、越界拒绝、保存弹窗、工具复算代价和坐标、写表回读。Web 另实测 DuckDB .gda 重开恢复同一步坐标。工具注册和参数防护两项通过。

### 19.3.2　Change Seed 和小样本困惑度 · 阶段 264

- [卷二图 4.2](https://lanselin.github.io/introbook_vol2/implementation-2.html)。旧版 ChicagoCCA 为 77 行，困惑度初值 25。Change Seed 录入 771234 后 Cancel，重新打开仍为 123456789，OK 保留原值。源码 TSNEDlg 的设置写入全局偏好，实际传入优化器为 unsigned int。
- Desktop 和 Web 通过勾选 Use Specified Seed 启用按钮，独立对话框确认后更新偏好，取消或空白不改。超出 32 位无符号整数范围时保留输入提示与原值，避免静默截断。移除 t-SNE 中与区域搜索共用的无效检查项。两端 UI 和工具的默认困惑度统一取 min(30, floor((n−1)/3))。工具可传 seed 或 randomizeSeed，返回实际种子，项目恢复和工具不改本地偏好。同步补译 MDS、t-SNE 的邻居诊断。
- visit264 两端检查取消后立即重开、非法种子、复选框、默认偏好、固定与随机种子、明确输入 25.1 被拒绝。ChicagoCCA 选 TOT_POP、WHITE、UNEMP，种子 314159，265 次的 KL 散度均为 1.6580704867568863。受影响的 visit170 双端验证新对话框、翻译、完整分段运行、257 步和 250 步反序写表，配套旧的 31、52、71 脚本已改用弹窗和空心圈断言，未重跑整章。工具契约两项通过。
- 本地 dist/GeoDa-Next-Teaching-264 下的 macOS 和 Web 构建，69 份样例校验、69 个工作区与 10 个地图工具导入、codesign --deep --strict 通过。构建含本机同期回归开发快照，未发布。

### 19.4.1 / 19.5.1　K Means 与 K Medians 独立结果图 · 阶段 265

- [卷二图 6.13、6.16](https://lanselin.github.io/introbook_vol2/implementation-4.html)、[图 7.2](https://lanselin.github.io/introbook_vol2/k-medians.html)。旧版 ChicagoCCA 选 TOT_POP、WHITE、UNEMP，四簇，分别填 CL265、CL266，检查固定距离、初始化、150 次起点、1000 次迭代、下限和质心选项，运行后查看两张 Unique Values 地图及右键菜单。两者均保留原选区。
- Next 有几何时增加 Run & Show Map。Run 仍可先预览并调整图例，Save / Show Map 按当前顺序写表并新开图。MCP 和 WebMCP 的 geoda_cluster_save 增加 openMap，返回新 epoch 和 mapId。独立图可改分类、图例、底图及保存类别。旧版的完整 Rates、几何衍生工具和导出子菜单尚未全部移入独立图。
- phase265 桌面中文 Metal 与 Chromium 英文实测，两端逐行比对 77 条记录，簇大小分别为 36、22、15、4 和 30、21、14、12，与旧版相同。确认重名保护、配色、22 条选区，保存并重开 .gda 后两张独立图和分析窗口均存在。桌面截图 runs/phase265/cluster-map.png。

### 19.6.1 / 19.7.1　K Medoids 与 Spectral 结果图 · 阶段 267

- 旧版 ChicagoCCA 选 TOT_POP、WHITE、UNEMP，Z 标准化，k=4。FastPAM 使用 LAB、Manhattan，查看 [卷二图 7.14](https://lanselin.github.io/introbook_vol2/kmedoids.html)。Spectral 默认 2 邻居，切换 Gaussian 后 σ=0.577350，KMeans++、150 个起点、300 次迭代，参考[卷二图 8.8](https://lanselin.github.io/introbook_vol2/implementation-6.html)。两者的地图右键菜单与 19.4.1 相同。
- 两项支持 Run & Show Map、结果页 Save / Show Map 和 geoda_cluster_save 的 openMap。使用中英文标题、底图按钮和独立窗口，保留分析页。教材的黑色中心点可在分析页查看，当前安装版的独立图未见单独的黑色标记，Next 独立图同样使用分类色。菜单差异见 19.4.1。
- phase267 在 Electron 中文 Metal 和 Chromium 英文分别按界面发布 K Medoids、工具发布 Spectral。逐条核对 77 个类别与表格，大小 22/20/18/17 和 48/13/12/4 均匹配旧版。点第一项后工作区选中 22 条，再发布第二张地图仍有 22 条。截图 runs/phase267/medoid-map.png。

### 19.8.1　Hierarchical 保存树切割结果 · 阶段 269

- 旧版 ChicagoCCA 三变量，Ward 默认 k=2，Run 后 Save/Show Map 启用。用辅助功能将簇数设为 5 后打开 Summary 再保存，标题显示 5 clusters，图例却仍为 40、37，可能未触发原生下拉框切树事件。右键与 19.4.1 一致。[卷二图 5.14 和 5.16](https://lanselin.github.io/introbook_vol2/implementation-3.html) 使用十变量，五类应为 21/15/15/13/13。
- Next 保留树或摘要页，另开独立图。标题取实际图例类别数。保存前拒绝簇数不符、跳号的树切割结果，MCP 和 WebMCP 通过 geoda_cluster_save 的 openMap 进入同一校验。没有把切割结果参数当成地图分类边界保存。
- phase269 中文 Electron/Metal、英文 Chromium 通过。十变量原始 Ward，界面输入从 2 直接改为 5，逐条核对 77 个树叶颜色、写入值和样本 CLhc5，计数匹配教材。工具改为 k=3 后另存为 34/28/15，原五类图仍在。针对错误切割的独立回归断言通过。截图 runs/phase269/ward-map.png。

### 19.9.1 / 19.10.1　密度聚类地图与未聚类记录 · 阶段 270

- 实测旧版 ChicagoCCA，TOT_POP、WHITE、UNEMP。DBScan 自动半径时有 76 个成员，1 条未聚类。DBScan* 的 Min Cluster Size 可编辑，Run 先显示互达距离树，默认切点 1.95881，Save/Show Map 得 75 个成员、2 条未聚类。HDBScan 10/10 提示无簇，改 4/4 后 14、11、9、9，另有 34 条未聚类。三个右键菜单同 19.4.1。
- 对照第一册 [DBSCAN](https://lanselin.github.io/introbook_vol1/dbscan.html#implementation-23)、[DBSCAN*](https://lanselin.github.io/introbook_vol1/dbscanstar.html#implementation-24)、[HDBSCAN](https://lanselin.github.io/introbook_vol1/HDBSCAN.html#implementation-25)。独立图例的 0 显示为 Not Clustered，标题不计噪声，表格和工具保留 0。选择类别字段才开独立图，只存分数时只写表。geoda_cluster_save 的 openMap 不能把连续分数当作类别。无簇或超过 64 类时保留表格保存，拒绝错误地图。普通 Run 保留预览，用户显式保存才写表。
- phase270 中文 Electron/Metal 与英文 Chromium 分别实测 ItalyBanks XKM、YKM，DBSCAN 和星号模式 ε=50、MinPts=10，HDBSCAN 用教材并列边顺序。三张独立图分别为 7、2、7 簇，点击未聚类图例选中 70、149、69 条。三次逐行核对 261 行，HDBSCAN 一次写入类别、核心距离、概率、离群分数。无簇、类别上限与多列顺序另有自动断言。截图 runs/phase270/density-map.png。教材中叠加的图边与边界底图没有随结果自动添加。

### 19.11.1–19.14.1　SC K Means、SCHC、SKATER、REDCAP 独立地图 · 阶段 273

- 先在旧版 ChicagoCCA 加载 Classic230symmetric.gal（area_num_1，KNN 4 对称并集），逐项选择 TOT_POP、WHITE、UNEMP，Z 标准化、欧氏距离。对照[空间加权](https://lanselin.github.io/introbook_vol2/spatialweightedcluster.html)、[SCHC](https://lanselin.github.io/introbook_vol2/spatially-constrained-hierarchical-clustering-schc.html)、[SKATER](https://lanselin.github.io/introbook_vol2/skater.html)、[REDCAP](https://lanselin.github.io/introbook_vol2/redcap.html) 的对话框、树及区域图。旧版 SCHC 从树切割再 Save/Show Map，其余 Run 打开图。四图均有左侧唯一值图例、地图工具栏及右键分类、保存类别、连通性、选择形状、颜色、状态栏、选择保存、复制和图片项。本轮未逐一执行这些通用菜单命令。
- Desktop/Web 保留试算，Save / Show Map 及 MCP/WebMCP geoda_cluster_save(openMap:true) 新开独立地图。SCHC 保留树页，SKATER 与 REDCAP 按实际分区显示。统一旧版 60 色循环，64 类检查第 9/61 色为 #6a3d9a / #a6cee3。修复 options.weights=active 在 Rust 解析以及原生后台线程取图时遗漏的问题。
- runs/phase273 中英文 Electron/Metal 和 Chromium/Wasm 通过。SC K Means 4 区 14/47/12/4，SCHC Ward 4 区 44/21/9/3，SKATER 最少 10、5 区 24/14/14/13/12，REDCAP Ward 5 区 42/14/10/8/3，均与旧版图例逐类相符。每端 4×77 行与各自分析标签逐行相符，未逐行提取旧版标签。实点 SCHC 保存并保留树页，三种树的 GWT 完整 76 边，切割后 73/72/72 边。

### 19.15.1–19.16.1　AZP 和 max-p 分区地图 · 阶段 277

- 实操旧版 ChicagoCCA、Classic230symmetric、TOT_POP/WHITE/UNEMP。对照[教材 §11.2](https://lanselin.github.io/introbook_vol2/automatic-zoning-procedure-azp.html) Ceará p=12 局部搜索截图、[§11.3](https://lanselin.github.io/introbook_vol2/max-p-region-problem.html) 422619 人下界截图。旧版 AZP 填 4 区、max-p 最小 10 且 99 次 Greedy，均以 Run 生成独立 Unique Values 图，左图例，右键可见分类、保存类别、连通性、选择形状、颜色、状态栏、保存选择、复制与图片。
- Desktop/Web 试算与 Run & Show Map 分开，已经拟合也可 Save / Show Map。MCP/WebMCP geoda_cluster_save 的 openMap 使用同一字段。超过 64 区的结果保留写表，提示唯一值图限制。区域审计的颜色与地图一致。
- runs/phase277 中文 Electron/Metal、英文 Chromium/Wasm 均通过。实点 AZP 发布，工具保存 max-p，154 个字段值逐行对应分析、各区连通且活动权重得到保留。AZP 38/25/9/5 与旧版一致。max-p 两端均为 7 区 12/11/11/11/11/11/10，旧版 7×11。源码检查两边构造允许等于下界，移出后要求高于下界。尚未取得旧版每次构造与局部搜索的中间分区，此处为当次记录，后续独立导出与逐行复核见 19.16.2。

### 19.17.1　Cluster Match Map 保留空类别 · 阶段 279

- 实操旧版 CL277 → CL278，选第 2 类、CL_COM、OK。独立匹配图左侧 0/0/2/7/0/7/9，另有 52 条白色 unmatched，右键 Save Categories 不可用，仍有分类、连通性、图形选择、颜色、保存选择、复制与图片。对照[教材 §12.3.2.2 的匹配图](https://lanselin.github.io/introbook_vol2/external-validity.html#cluster-match-map)。
- Desktop/Web 的 Save / Show Map 与 geoda_cluster_save(openMap:true) 保存目标原始编号，空值表示未匹配。以独立地图呈现所有目标类别，禁用零计数联选和再次保存类别。项目只存目标编号顺序，重新从字段计算图例。标题用输出字段，保留试算与仅保存入口。
- runs/phase279 中英文双端通过。Ceará 十二类按教材 6/4/11/10/8/1/0/0/0/1/0/0，点击白色项联选 143 条；另用 zika_d → micro_code，22 类原始编码。两个字段各核 184 条，关闭再打开 DuckDB 项目后均一致。补测负数、零、空类别、异常编号与 60 色循环通过。之后仅加色块边框和错误翻译，双端重建通过。

### 19.18.1　Make Spatial 地图及已连通提示 · 阶段 280

- 旧版选择 CL277 后提示 Cluster indicator is already spatially constrained。改用 K Means 的 KM280，TOT_POP、WHITE、UNEMP，Z、Classic230symmetric、SC280、Run，打开独立 Make Spatial Cluster Map，14/47/12/4。核对[教材 §9.5](https://lanselin.github.io/introbook_vol2/constructingspatialcontiguous.html) 分类图。核到地图按钮，本次该图右键未捕获，沿用 19.18 对照。
- Desktop/Web 默认优先活动矩阵。Save / Show Map 保留输入窗口，移动步骤与最终分区颜色一致，仅允许发布最终地图。已连通时在拟合结果提示，不弹阻断式警告。MCP/WebMCP summary.alreadyConnected 指明原分区是否已连通，sourceClusters 查看原分区时禁止 openMap，工具仍可单独保存原始分区。
- runs/phase280：Electron/Metal 中文、Chromium 英文通过。原始预览发布被拒且项目版本不变。77 行中 27 条改变归属，输出图大小 14/47/12/4 与旧版一致，4 组皆连通，SC280 逐行匹配分析。再次将 SC280 用作输入，变动 0 行并显示对应语言的提示。

### 19.19.1　Spatial Validation Summary 与独立地图 · 阶段 281

- 旧版 ChicagoCCA 用 Classic230symmetric 分别验证 SC280、KM280，每次独立 Cluster Map，右键包含保存类别、连通性、图形选择、状态栏、保存选择、复制与图片。Spatial Validation Summary 窗口将新报告置顶，右键 Copy / Select All。参照[教材 §12.2](https://lanselin.github.io/introbook_vol2/internal-validity.html) 的 Ward 和 AZP 结果图。
- 两端提供中英文只读摘要、选择、复制、下载。按窗口与数据版本保留最多 10 份报告，连续相同文本合并，不写回项目。MCP/WebMCP geoda_validation_report(run=1) 返回最新一份。独立地图用显式 Save / Show Map 或 geoda_cluster_save(openMap:true)，保存 1 起始码。原始编号或文本见报告及 summary.ids。保留投影默认值，Rust 新增显式 EPSG 4326 旧版度数对照，标明长度为度、面积为平方度。此项用于复核旧版平面结果，不代表地表距离或面积。
- runs/phase281：Native/Wasm 构建、Rust 投影差异单测、项目参数、80 项工具（70+10）接口校验及 Electron/Metal 中文、Chromium 英文通过。两端 KM280 子簇 7/0/3/0、同类邻接 200/370，SC280 为 288/370。直径 5/17/7/2，IPQ 0.041963/0.011066/0.040078/0.094715，均与旧版相符。旧版子簇表第 2 行复用上一行的 0.4675，Next 使用实际 22/77。实点右键全选，两次报告顺序、文本与工具相同。独立图 14/47/12/4。
- runs/phase282：两端 Ceará 22 类，验证复制选区、全文及文本下载内容、两个窗口历史隔离。测试拦截剪贴板与下载，未改动系统剪贴板。摘要沿用窗口内折叠面板，旧版为单独窗口。

### 20.2　Moran 逐列保存与权重提示 · 阶段 283

- 实机 ChicagoCCA 四入口无权重都先提示 Tools → Weights Manager。加载 Classic230symmetric 后，差分无组提示 Time Editor。单变量 TOT_POP、双变量 WHITE 与 lagged TOT_POP 的 Save Results 均有标准化和滞后两项，EB 的 UNEMP / TOT_POP 多一项 EB Rates，默认全选。对照教材卷一第 13 章 [保存标准化和滞后列](https://lanselin.github.io/introbook_vol1/vizmoranscatterplot.html) 及 [差分与 EB](https://lanselin.github.io/introbook_vol1/specialized-moran-scatter-plots.html)。
- Next 在设置内提示没有载入权重，仍可显式使用内置一阶 Queen / Rook。保留这个便利入口，和经典版的阻断弹窗有差异。四种图都可取消单列，全部取消时禁止保存。geoda_moran_results 增加可选 outputs 和等长 fields，保持旧的两列、三列顺序。计算复用 Rust。
- visit283，Electron / Metal 中文和 Chromium WebMCP 英文通过。界面只写 MORAN_EB，另由工具只写 LAG283，按键逐行比较 77 行，未写默认两列。拒绝空字段映射、无映射单列、不可用派生列、重复来源和大小写重名五例。截图 runs/phase283/outputs.png。

### 20.3　Moran 分组回归与整图导出 · 阶段 284

- [教材卷一的分组框选](https://lanselin.github.io/introbook_vol1/vizmoranscatterplot.html)中左右小图为动态权重分组，另图固定滞后值是普通散点图。旧版 Space → Univariate Moran's I，ChicagoCCA，Classic230symmetric，TOT_POP，View → Regimes Regression。三图同范围 ±3.5，选中 13，全样本 0.374，左 −0.039，右 0.291。复核 LisaScatterPlotView.cpp、ScatterNewPlotView.cpp 与 GenUtils.cpp 共同标尺算法。
- Next 共享对称轴、三位默认精度、放大的中间图和两侧小图，明确区分固定滞后扩展的斜率。保留组内无邻居提示，不将无法估计的回归标成 0。复制、保存、geoda_plot_image 共用包含标题和分组的 PNG。
- visit284 Electron/Metal 中文与 Chromium/WebMCP 英文通过。以截图坐标还原时只能明确 12 条，用旧版权重和两侧斜率推断边界第 30 号，固定 13 个键验证，未宣称鼠标像素级一致。3 个孤岛剔除后左 10、中 77、右 64，三斜率和标尺均与旧版一致。拦截复制不改系统剪贴板，尺寸与工具一致，桌面 2182 × 1010。见 runs/phase284/regimes.png。

### 20.4　Moran 初始选区、双语解释与保存图片 · 阶段 285

- 复核 20.3 截图时发现分组提示和比较面板中夹有英文。补齐两端的跨组有向边、孤岛、置换推断、比较列表和辅助标签。扩展说明与教材卷一第 13 章的动态权重解释相对应。
- 补测先选后开发现 Web 命令状态遗漏 selectedSlots，桌面在首个分析窗订阅前也可能缺失选区。现在预计算附上实际选区，首次渲染只复用与当前选择一致的分组结果。
- visit285 用 ChicagoCCA 先选 7 个再打开 INCPERCAP，移除 52 条有向边、1 个组内孤岛。99 次置换 p = 0.01，界面与 MCP / WebMCP 一致。Electron 中文保存原生 PNG 宽 2182，Web 英文检查下载 PNG 的左、中、右区域均有彩色像素。截图 runs/phase285/comparison.png。

### 21.3　空间相关图和距离散点图 CSV · 阶段 286

- 旧版 ~/Applications/GeoDa.app。临时 Banks286.shp 使用 ItalyBanks 的 COORD_X/Y 建点，同一 LLP_16 先算 15 组、截断 150000，再算距离散点图。两种右键均实开。前者 View → Display Statistics 展开 Autocorr.、Min、Max、# Pairs，末尾有首次过零区间。Edit LOWESS Parameters 中 0.35 点 Reset 恢复 0.2、5、0.02。后者 Random Sample 启用样本数，All Pairs 禁用，Loess Settings 显示 .75、2、gaussian 和归一化。实看[教材 §15.3](https://lanselin.github.io/introbook_vol1/spatial-correlogram.html)与[§15.4](https://lanselin.github.io/introbook_vol1/smoothed-distance-scatter-plot.html)图。
- 两端 Save Results 输出旧版 CSV，另留全精度长表。桌面通过所属图窗弹出原生保存对话框，沿用新文件保护。geoda_pair_rows 的 format 可取 classicCsv、rowsCsv，相关图整份返回，散点图按距离分页，首段含标题。表头保持跨语言稳定，空分组、无过零值留空。LOWESS 重置仅修改草稿，Help 中英文。
- visit286 Electron 中文实际写文件，Chromium 英文拦截下载，均核对两种格式与 MCP / WebMCP。旧版 15 组报告逐字符一致，含 6579 对和 52203.7。桌面散点 CSV 另与旧版逐行按重数比对，6579 行全部一致，Next 使用按距离排序的顺序。截图 runs/phase286/lowess.png。原 visit76 调整为另存长表，未重跑整章。

### 21.4　空间相关图及距离散点图外观和 PNG · 阶段 287

- 21.3 实机中频数图每十组重复，含浅紫与深紫，纵轴 0、198、395、593。Next 改为与直方图共用 GdaConst::qualitative_colors 对应的十色，距离刻度落在组边界，宽度不足时跳过中间标签。参考旧版 GdaSpline 的绘制方式，以相邻中点二次曲线近似，保留 Rust 拟合值和联动。旧版不含图片菜单，Next 在 Save & Export 增加复制和带尺寸、单位及 DPI 的 PNG 保存。geoda_plot_image 复用同一 SVG 导出。
- visit287 桌面深色中文、Web 英文。核对循环、标尺不重叠、曲线和单位翻译。MCP 与 WebMCP 输出 720 × 390、720 × 393，距离图另存 PNG，桌面解码宽 1000，Web 1000 × 545。截图 runs/phase287/palette.png、dimensions.png。未实测这两个图的系统剪贴板写入。

### 22.1.1　从显著性图更新两张关联地图 · 阶段 288

- 对照 [第 16 章图 16.2–16.3](https://lanselin.github.io/introbook_vol1/local-moran.html)。在旧版 GeoDa 打开 Oaxaca 的 p_PHA 2010、Queen，同时勾选 Cluster 和 Significance。显著性图右键 Randomization → Other 输入 99999，两图一同刷新。聚类图右键 Significance Filter → 0.01，显著性图非显著数从 453 变为 523。
- 两端的显著性图增加 99 / 199 / 499 / 999、其他次数、指定种子及 CPU 分段和筛选子菜单。自定义参数用同一内嵌表单。通过来源窗口调用已有 Rust 计算和推断，保留窗口 ID 及局部显示状态。MCP 和 WebMCP 的 geoda_view_update 接受显著性子窗口 ID，可单独传 threshold 或传 permutations 及可选 seed、ranges。
- visit288 在 Electron / Metal 中文与 Chromium 英文通过。999 次初始 454/72/35/9，99999 次聚类 453/42/48/12/15、显著性 453/70/34/11/1/1。0.01 筛选后 523/34/11/1/1，读取第 1 组 34 条。拒绝越界次数和混用两种操作。截图 runs/phase288/significance.png。尚需对照子窗口选择、保存及地图工具。

### 22.1.2　显著性图 Select All 与保留原色的高亮 · 阶段 289

- 对照教材第 16 章图 16.2 和旧版 Oaxaca / p_PHA 2010 / Queen，999 次置换。逐项操作显著性图右键 Select All，旧版状态栏 Cores 116、Neighbors of Cores 252、Cores and Neighbors 368。邻居排除所有核心，选中要素保留分类填色，轮廓随分类色加深。
- Desktop、Web 显著性图补齐三项操作，采用来源分析已有的 Rust lisaSelect。同步屏幕和 PNG 的选中轮廓。新增 geoda_lisa_select，可传来源 ID 或显著性窗口 ID 及 revision、mode、scope。geoda_lisa_map 支持从显著性子图按 scope 分页。中英文复用原选择词条。
- visit289 在 Electron / Metal 与 Chromium 通过，核对三个集合、互斥与并集、跨窗口增减及切换、过期 revision 拒绝、子图读取非核心邻居的类别。runs/phase289/neighbors.png。MCP、WebMCP 共享 schema 与写入约束两项通过（71 个工作区工具，10 个地图工具）。

### 22.1.3　显著性窗口的 Save Results · 阶段 290

- 教材第 16 章图 16.2 的 Oaxaca 示例，旧版显著性图右键 Save Results 打开 Save Results: LISA，Lisa Indices、Clusters、Significance 依次默认勾选，字段 LISA_I、LISA_CL、LISA_P，OK 和 Close。
- 关联图内显示独立保存对话框，复用来源图的字段编辑器、命名和写入校验。仅将勾选与新列名交给来源窗口，来源从已有结果取值。geoda_lisa_save 在 MCP、WebMCP 均可用显著性子图 ID，核对来源窗口和结果版本后写入。
- visit290 在 Electron / Metal 中文与 Chromium 英文通过。关闭后未写入，重新打开更改名称、排除聚类、拒绝大小写冲突。UI 保存 I290、LISA_P，工具另存 CL290，以键逐行比对 570 行的局部统计量、伪 p 值、类别。截图 runs/phase290/save.png。

### 22.1.4　显著性图的自定义推断 · 阶段 291

- 实看旧版第 16 章图 16.2 示例，显著性图右键 Significance Filter → Custom Inference。Inference Settings (999 perm) 中 Bonferroni bound 与 False Discovery Rate 都显示 8.77193e-05，默认 Input significance 为 0.05，可 OK 或 Close。
- 两端补齐这三个单选项、校正值、阈值和置换精度提示。继续使用 Rust 的推断结果。MCP / WebMCP 支持以关联图 ID 调用 geoda_view_update，threshold 可配 correction，返回推断方法和实际阈值。即使两个校正方法数值恰好相同，切换后仍会更新窗口元数据。
- visit291 在 Electron / Metal 中文及 Chromium 英文通过。实际校正阈值均为 0.05/570，999 次置换下没有显著观测，重复设置同方法不刷新，切回 0.01 分类为 526/35/9。见 runs/phase291/inference.png。

### 22.1.5　局部统计图的窗口导航和复制 · 阶段 292

- 第 16 章图 16.2 示例，实看旧版结果图十按钮。矩形放大只改变地图，Pan 后 Refresh 保持当前位置。Zoom Out、Full Extent、Select、点选 72 条图例后 Invert Select，状态栏显示 498/570。Map Layer Settings 独立面板显示 Oaxaca (current map) (498/570 selected)，Add Map Layer 打开 Connect to Data Source。点 Base Map 后未看到设置框。
- 先补单图的选择、反选、放大、缩小、平移、全图、刷新。图例不随移动，独立视域用于 PNG。与 Cartogram 共享 SVG 坐标变换，保留其原有点按方式。geoda_lisa_navigate 在两种协议可读写单张图的 [x,y,zoom]，窗口内有效。条件图不套用单图视域。
- visit292 在 Electron / Metal 中文与 Chromium 英文通过。图例反选 498 条，放大框、平移、刷新、单击缩小、全图和聚类图视域隔离，命令读取、重置、拒绝无效倍数，改变视域后 PNG 内容变化。拦截剪贴板写入，验证原生与浏览器解码为 1600×900。两项工具校验通过，72 个工作区工具加 10 个地图工具。见 runs/phase292/pan.png。另三个图层和底图按钮待补。

### 22.1.6　独立 LISA 地图底图与离线回退 · 阶段 293

- 延续 22.1.5 的旧版十按钮检查和教材图 16.2。旧版点 Base Map 后仍停留在原窗口，未实证该版本的在线加载。Next 使用 §4.5.3 的现有配置框，底图只属于当前结果图，关闭或取消保留地图。
- 使用同一个 Web Mercator 变换投影地理路径、中心和随视域更新的瓦片。图层透明度、离线水系、地名、单色及 PNG 一致，离线数据来自共享 Rust。独立窗口和 MapLibre 共用图像标识，透明度不参与瓦片缓存匹配。固定连接状态行高度，避免断网切换消息时视口尺寸循环变化。MCP / WebMCP 的 geoda_lisa_navigate 可选 basemap 与显示参数，在线主题需显式 online=true。
- visit293 Electron / Metal、Chromium 通过。取消保留原要素，Atlas 透明度 69%，Earth 单色 27% 且关闭河流，另一窗口仍为无底图。断网选 Liberty 回退 Natural Earth，移除底图并恢复视域后 PNG 与原图相同。见 runs/phase293/atlas.png。在线实载另测。

### 22.1.7　LISA 显著性窗口在线主题与刷新 · 阶段 294

- 在前述旧版 Refresh 与 Base Map 操作基础上，用公开 Oaxaca 样本单独联网验证。结果窗口可以独立重启 MapLibre，更新透明度复用已加载的图像，在线图像导出保留署名。桌面版后台离线底图请求与分析任务分开计数，避免读相机时被误判为分析忙。
- visit294 在 Electron / Metal、Chromium 通过。由 MCP / WebMCP 显式开启 Positron，两端样式请求计数均为 1 → 修改透明度仍为 1 → 本窗口 Refresh 后为 2。新帧为 online，透明度 40%，图面和 PNG 返回信息含 OpenStreetMap 署名。见 runs/phase294/online.png。

### 22.1.8　从局部分析图添加图层及管理图层 · 阶段 295

- 实机在 Oaxaca 局部 Moran 结果窗点 + 打开 Connect to Data Source，关闭后分析地图仍在。图层按钮打开 Map Layer Settings，Oaxaca (current map) 显示 498/570。与教材 §16.3 图 16.2、§3.6.1 的点面叠加练习交叉对照。
- 两端独立 LISA 图补齐十个按钮，共用项目数据源、图层设置和 Rust 的投影快照，图层跟随本窗口视域并参与 PNG。geoda_layer_add、geoda_layer_settings 管理项目图层，geoda_lisa_map 返回图层顺序、可见性及准备状态。
- visit295 在 Electron / Metal 中文与 Chromium 英文通过。在 ChicagoCCA 显著性图选中 51/77，添加 Carjackings 后保留分析字段和选区，确认 1,412 个点。再从结果窗打开图层设置，核对当前图层选中数，隐藏点层，PNG 改变、选中数不变。见 runs/phase295/layers.png。外边界与自定义半径另核。

### 22.1.9　图层半径、外边界和透明填充 · 阶段 296

- 旧版实机在 ChicagoCCA 添加 Carjackings，附加层右键 Change Point Radius 默认 2，点上箭头为 3，Ok 返回图层列表。关闭社区层再框选，Map Layer Settings 显示 ChicagoCCA 21/77、Carjackings 0/1412。参照[教材图 3.20、3.21 与 3.23](https://lanselin.github.io/introbook_vol1/multilayer.html#map-layer-setting-options)，区分关闭可见性和透明填充。
- 两端右键打开单独半径输入框，保留样式面板的 Auto 与批量编辑。独立 LISA 结果窗和 PNG 遵守点半径、轮廓、仅外边界和当前层可见性。geoda_map_layer 增加附加层样式与重置，按 layerId 防止误改另一层。地理数据仍由 Rust 统一校验。
- visit296 中文 Electron / Metal 和英文 Chromium 通过。三层实测 2 → 关闭 → 3，禁用不适合几何类型的样式、过期标识、半径 33 和当前层覆盖。社区填充透明时仍有轮廓，隐藏时框选大范围仍选择当前层 77/77，附加面仅显示外边界，见 runs/phase296/boundary.png。主地图透明图层的交互另核。

### 22.1.10　多层主地图保留当前层的选择目标 · 阶段 297

- 复用上一项旧版 ChicagoCCA 和 Carjackings 的隐藏后选择记录与教材图 3.23。主地图的属性表、框选和空间选择始终指向当前层，即使当前层隐藏且另一地理层可见。两端地图工具按同一 Rust 判定启用，geoda_map_state 返回 mapSelectable。所有层关闭时拒绝操作。
- 主地图 Metal 和 WebGPU 多层着色器让可见面轮廓与填充透明度分开，Web 缓存键加入附加层样式。修复测试退出时延迟消息可能访问已销毁 Electron 窗口的问题。
- 新 Rust 单测及两项工具契约测试通过。visit297 在 Electron / Metal 和 Chromium / Wasm 以同一归一化矩形取到 26 个社区，当前层填充为零时全图选中 77，再隐藏时原矩形仍返回相同 26 个键。能放大两倍。再关闭点层，两端均拒绝在空地图上选择，既有选区保留。这里与旧版使用不同框选范围，未做逐像素比对。

### 22.1.11　局部统计图的 Connectivity 右键菜单 · 阶段 298

- 按教材 §16.3 图 16.2 在旧版重开 Oaxaca 的 2010 年 p_PHA。实际点 Show Selection and Neighbors、Show Graph、Light / Normal / Strong、Change Edge Color、Hide Map。未开图时边和隐藏项禁用。只开图显示全图，显示邻居时随选择和悬停聚焦，Hide Map 保留线。打开旧版边线颜色框后取消，其余颜色按菜单及启用状态比对。
- 主图和独立显著性图按各自窗口设置边色、线宽、邻居及选中符号。Rust 按本次分析的权重提取拓扑，超过一百万条有向连接会提示更换较稀疏的矩阵。连线仅为显示去重，邻居仍按出向取。geoda_lisa_navigate 增加 connectivity，geoda_lisa_map 返回连接摘要，PNG 与窗口共用显示设置。视图设置限本次窗口。
- visit298 中文 Electron / Metal 与英文 Chromium / Wasm 通过，旧版 OaxacaOaxacaQ178.gal 3,306 条有向记录对应 1,653 条去重边。ID 20001 有 6 个邻居，选中 116 个核心地区时邻居 252 个，选区不变。核对右键依赖、仅连线、颜色、PNG 和双窗隔离，见 runs/phase298/graph.png。

### 22.1.12　地图外边界、颜色、选区形状与 Save Selection · 阶段 299

- 接着教材图 16.2 的旧版显著性图，取消 Outlines Visible 后 Show Map Boundary 才能启用。实际打开 Selectable Fill Color 和 Background Color 后取消，关闭与恢复状态栏，拖动圆、线，再从 Options 切回矩形。Save Selection 默认 SELECTED、1、0，未勾选邻居。取消不写入。
- 两端在独立地图窗口加入 Color 子菜单。要素填色打开当前专题图各类别的颜色编辑器，保留各类区别。内部轮廓和外边界互斥。geoda_lisa_navigate 增加 appearance，含 background、outlines、boundary、shape 和 status。显著性图可直接进入 Save Selection。形状和颜色按窗口区分。
- visit299 中文 Electron / Metal 和英文 Chromium / Wasm 通过，核对外边界、背景、状态栏、实际圆/线框选、矩形复位、取消填色、保存选区默认值，及拒绝冲突参数。在 p = 0.001 类别选择 9 个地区，通过 geoda_selection_save 写入 570 行，抽查选中的 9 行值均为 1。见 runs/phase299/perimeter.png。

### 22.1.13　Save Image As 与地图布局预览 · 阶段 300

- 在教材图 16.2 的旧版显著性图选择 Save Image As。Map Layout Preview 两个复选框起初都选中，关闭 Show Legend 后禁用透明背景。Save 进入 Image Dimension Settings，实见 1592 × 1130、300 dpi、pixels / inches / mm，系统保存面板列 BMP、PNG、SVG，取消回到布局预览。
- 两端单幅 LISA 地图按此流程提供可拖动和键盘移动的图例、缩放、透明背景与单位换算，格式下拉放在预览页。geoda_lisa_map 支持 layout 及三种图像输出。快照冻结当前视域、分类、选区及连接图，SVG 保留矢量几何。默认工具 PNG 和剪贴板仍带标题和状态栏。条件图和双图导出另核。
- visit300 中文 Electron / Metal 与英文 Chromium / Wasm 通过，两个界面保存 1592 像素宽，Web 解码为 1592 × 1130。工具验证 796 × 565、150 dpi 的 PNG / BMP 文件头，检查 SVG 路径、图例开关和分辨率，拒绝超大图像和无效布局。见 runs/phase300/layout.png。
- 本地阶段构建 dist/GeoDa-Next-Teaching-300，桌面深度签名检查、69 项样例校验、72 项工作区工具和 10 项地图工具装载、75 个 Web 文件摘要均通过。本机工作树也包含并行进行中的回归改动，未纳入本提交或本轮数值验证。

### 22.1.14　Show As Conditional Map 独立窗口 · 阶段 301

- 旧版 Oaxaca，组变量 p_PHA (2010)，999 置换。在显著性图右键 Show As Conditional Map，Conditional LISA Map Variables 有水平与垂直双列表、空选项、OK 和 Cancel。选 p_PIND10，保留纵轴空，弹出独立聚类图，关闭后源图与显著性图仍在。对照[教材 §16.6 图 16.15](https://lanselin.github.io/introbook_vol1/pics/pics15/15_15_condcluster_hor.png)。
- Desktop 中文和 Web 英文从显著性图右键验证取消、重开、确认、关闭和源图 570 行不变。新子窗使用同一批 Rust 局部检验结果，默认分位点 7.448166299500005 / 63.41219545，各 190 行。MCP / WebMCP 的 geoda_view_open 与 update 识别 conditionalWindow，沿用 horizontalField、hm、hk 等字段。geoda_lisa_map 用子窗 ID 和 cell 取行，显著性单图旁两组自然断点为 47.18112755，340 / 230。旧配方保留内嵌模式。见 tests/integration/scenarios/conditional-lisa.cjs 和 runs/phase301/conditional.png。
- 本项只验数值变量和横轴，时间组与字符串列表、仅纵轴、右键分组、精度和项目文件往返分别复核。

### 22.1.15　Conditional LISA 分组和显示精度 · 阶段 302

- 旧版条件地图右键 Vertical Bins Breaks 在空纵轴禁用。Horizontal Bins Breaks → Natural Breaks → 2，随后 View → Set Display Precision 从 3 降到 2。按教材 §16.6 图 16.15 去除单元格边框和冗长区间，保留左侧总图例、灰色背景要素和组间刻度。右上角人数可点选整组。
- Desktop 中文、Web 英文实测右键、两组重分、选择 230 行，刻度由 47.181 变为 47.18，底层断点仍为 47.18112755。用子窗 ID 调 geoda_view_update 原位切换百分位、两种箱线、标准差、无主题和 10 等距组，拒绝无效纵轴、阈值、11 组及未知方法。共享 Rust 分类，限 121 格，避免高基数交叉表冻结窗口。两项 conditional Local Moran 单测通过，含编辑项目中的字段改名、精度、10 组和缺失值。见 tests/integration/scenarios/conditional-lisa-bins.cjs 和 runs/phase302/bins.png。自定义断点和唯一值继续核验。

### 22.1.16　仅纵轴、唯一值与 .gda 恢复 · 阶段 303

- 旧版聚类图 Options → Show As Conditional Map，横向空、纵向 Region。默认 Quantile 显示 3.500 和 7.500，唯一值从上到下 8…1，与[教材 §8.4](https://lanselin.github.io/introbook_vol1/conditionalplots.html)的条件轴方向一致。核对旧版 CatClassifData::GetBreakVal，分位轴位置取相邻类别的观测极值中点。共享 Rust 仍返回原断点 4 和 7，显示用 ranks 的 min/max，不改变归类。
- Desktop、Web 从聚类图打开，双空禁用确认，仅纵轴禁用横向断点，唯一值刻度居中，8 格按 121/70/68/20/155/41/50/45 排列。修复小格 SVG 原有 150px 最小高度截断地图。两端保存 DuckDB .gda，关闭项目并打开，验证新窗口 ID、仅纵轴、类别顺序和第 0 格 121 行。MCP / WebMCP 允许仅 verticalField，分开返回 breaks、ticks 或 labels。见 tests/integration/scenarios/vertical-lisa.cjs、runs/phase303/region.png 和项目字段单测。

### 22.1.17　条件地图 Custom Breaks → Create New Custom · 阶段 304

- 旧版在纵轴 Region、唯一值 8 类下打开新分类，标题 Custom Breaks (Region)，随后 Category Editor 的 7 个断点为 1.5 到 7.5，关闭后名称出现在菜单。参照[教材 §4.6](https://lanselin.github.io/introbook_vol1/customclassification.html)和 §8.4，复用现有命名、编辑、滑块、直方图预览和保存的项目分类。这里只存储分类，保留底图主题与 LISA 聚类色。
- Desktop 中文首轮通过。Web 首轮发现写入与父窗口读取有先后问题，修复仅在 store 时同步发布新分类，单独重验 Web 通过。首断点改 2.25 后保留空组，8 格 121/70/68/20/155/41/0/95，源聚类数不变。MCP / WebMCP 用子窗 geoda_view_update 切回分位数，再用 vm=custom:Custom Breaks (Region) 还原 8 组，菜单选中该项。见 tests/integration/scenarios/custom-lisa.cjs 和 runs/phase304/editor.png。

### 22.1.18　文本条件与大矩阵分页 · 阶段 305

- 旧版选 mun_name × Region，横轴强制 Unique Values，横向断点菜单不可用，纵轴分位数仍可改。旧版把 570 个名称挤到同一行。[教材 §8.4 唯一值图](https://lanselin.github.io/introbook_vol1/pics/pics08/08_22_condscat2.png)的类别名称在格子中央。Next 沿用这个位置，超过 11 列或行分别按 4 列或 6 行分页。单个文本轴限 1000 个值，矩阵至多 4096 格，画布与 PNG 显示当前页，查询按全局格号。
- 复用 Rust multivariate20 的原记录顺序和空值处理，分别构建原生和 WASM。Desktop、Web 由变量对话框选文本字段，确认锁定唯一值、570×3 格、总计 570 行、切页、定位末页、选择 Zimatlán de Álvarez、导出 PNG，并拒绝文本等距分类。MCP / WebMCP geoda_lisa_map 返回第 143 页在全图的偏移量及 cell 569 的唯一选中记录。见 tests/integration/scenarios/text-lisa.cjs、runs/phase305/last.png。

### 22.1.19　Univariate Local Moran 和条件轴的时间控制 · 阶段 306

- 旧版分组 p_PHA (2000–2020) × Region，从 2010 用 Time Player 的 >> 切到 2020，图例和横轴变化，源结果图与条件图的 Options 均有 Time Variable Options。旧版条件图标题后半仍写 2010，取消同步后回退一期也未能可靠固定横轴。Next 标注实际计算年份，允许逐轴固定。参考[教材 §9.3](https://lanselin.github.io/introbook_vol1/time-player---comparative-statics.html)及 §16.6。
- Desktop 中文和 Web 英文实测分组选择、Time Variable Options、固定横轴、重连、同一条件窗口 ID。旧版与 Next 2010 分位刻度为 46.725 / 64.698、五类 454/40/48/12/16，2020 刻度 72.610 / 81.704、五类 416/52/71/15/16。固定横轴后退至 2010，只更新源分布，重连恢复 2010 横轴。MCP / WebMCP geoda_time_seek、geoda_view_update 用 sync 和 syncX/syncY。见 tests/integration/scenarios/timed-lisa.cjs 和 runs/phase306/pinned.png。源计算跟随限单变量 Local Moran，配对分析不自动重算。

### 22.2.1　差分局部 Moran 的两期选择与独立结果图 · 阶段 307

- 实机旧版 Time200.gda，加载 Oaxaca Queen。Space → Differential Local Moran’s I 只列出四个时间组，首组第 2 期减第 1 期。同年 OK 提醒，改正后可继续。输出按显著性图、聚类图、散点图排列，默认仅聚类。三选全开得到三个窗口，地图工具栏十项与 22.1 一致，右键可做置换、显著性筛选、条件图、连通性、选择、颜色及输出，无时间同步。点开显著性图 Save Results，四项全选。教材[第一卷 §17.2 图 17.8](https://lanselin.github.io/introbook_vol1/extensions-of-the-local-moran.html) 使用 99,999 次，见 192。
- visit307 双端实测 Electron/Metal 中文与 Chromium/Wasm 英文。时间播放器设到 2020 后新建仍默认 2010 减 2000，同年时提示且禁止继续。选择 p_PHA 2020 减 2010，999 次，MCP/WebMCP 读取五类 [414,59,75,10,12] 和四档 [414,90,57,9] 与旧版相同。两个窗口显示年份、权重及置换数。右键核对 LISA_I、LISA_CL、LISA_P、DIFF_VAL2。首次截图发现下拉框重叠，修复后加入控件宽度断言。见 runs/phase307/settings.png、save.png。散点图单列下一项。

### 22.2.2　差分 Moran 散点图独立窗口 · 阶段 308

- 继续对照图 17.8 同一数据及旧版实际第三窗。Options 的 View → Set Display Precision on Axes 默认 2，五段坐标从 −4.70 至 4.30，Moran’s I 显示 0.279。Randomization → 99 Permutations 显示 0.2789 和伪 p 0.010000。Save Results 三项默认全选。旧版弹出置换窗口，Next 使用当前窗口内的置换面板。
- 双端 visit308，Electron/Metal 中文和 Chromium/Wasm 英文同时打开聚类图、显著性图及散点图。联动子窗复用全局 Moran 的绘制、筛选、右键及 Rust 计算。MCP/WebMCP 子窗 plotKind=moranDiff，geoda_plot_image 导出 PNG，geoda_moran_results 读取标准化值、滞后和原始差值，写出 570 行。I=0.27889133，伪 p=0.01，地图独立保留 999 次。Save Results 为 MORAN_STD、MORAN_LAG、DIFF_VAL。切换临时 6 近邻后按 sourceId 重找新子窗，I=0.28566845，两个权重各比对前 100 行局部统计量。见 runs/phase308/plot.png、results.png。仅勾选散点图的路径及子窗外观恢复另核。

### 22.2.3　仅打开差分 Moran 散点图 · 阶段 309

- 延续教材第一卷图 17.8，旧版重新点击 Space → Differential Local Moran’s I，默认恢复首组 p_P614NS 的 2010 减 2000，取消 Cluster Map，仅勾选 Moran Scatter Plot。窗口只有完整全局散点图，I=0.198，坐标 −7 至 5、步长 2，Set Display Precision on Axes 仍显示 2。Next 同样省略局部置换和地图。无任何勾选时禁用 OK。
- 双端 visit309。Electron/Metal 中文与 Chromium/Wasm 英文从菜单单开，I=0.1984926069230924，检查两轴、范围及窗口数。MCP/WebMCP 通过 diffLocal + scatter=true、cluster=false、significance=false 返回可独立操作的 moranDiff，再设 6 近邻、线色和 99 次置换。保存并重开 .gda 后，两张独立散点图保留 Queen 与临时近邻、统计量、颜色及伪 p=0.01。见 runs/phase309/solo.png。联动子窗的个性化设置另核。

### 22.2.4　Local Moran’s I with EB Rate · 阶段 310

- 对照[第一卷图 17.10](https://lanselin.github.io/introbook_vol1/extensions-of-the-local-moran.html)和旧版 Oaxaca 的 Rates Variable Settings。事件和基数并列单选列表，左右独立选择时间，键盘键入 DIS20 和 PTOT20，Weights、OK、Cancel。第二步默认仅 Cluster Map。三项全开，查看两幅图的十个工具、显著性图右键、散点图 Options、两个 Save Results 和 Close。标题分开显示 EB Rate、分子、分母、权重和置换次数，省略旧版拼接的冗余 I_DIS20。列表遵循 Next 提供的字段顺序。
- visit310，桌面中文及 Web 英文，MCP/WebMCP。分组后左右各 402 项。选同组的 2010 和 2000 允许继续，同一期禁用，改选静态字段后保留两个年份。默认 999 次五类 [426,47,69,12,16]，显著性 [426,91,37,16]，I=0.26802139，与旧版一致。地图 LISA_I、LISA_CL、LISA_P、LISA_EB。散点图保存 MORAN_STD、MORAN_LAG、MORAN_EB 到表后核对前 100 行。见 runs/phase310/rates.png、plot.png，教材 99,999 次结果见 192。

### 22.3.1　Local Geary 时间控制与连接图 · 阶段 311

- 核对[第一卷 §17.3 双图](https://lanselin.github.io/introbook_vol1/local-geary.html)。旧版首次设置为单列可滚动 First Variable (X)、Time、Weights、OK / Cancel。选择 p_PHA (2010) → 两图全开，默认 999 次。显著性图右键有 Time Variable Options、Connectivity。在显著性图单独打开 Show Graph，切换到聚类图没有边。旧版 LocalGearyMapCanvas::TimeSyncVariableToggle 通知同一分析各视图。Next 共用时间选择，各图保留自己的邻接显示。
- visit311 Electron/Metal 中文、Chromium/Wasm 英文及 MCP/WebMCP。聚类 [443,53,50,5,19]，显著性 [443,83,34,10] 与旧版一致。核对十按钮，既有工具交互见 292–298。显著性图右键 Show Graph 为 1,653 条 Queen 边，聚类图不开启。右键取消同步，播放器切至 2020 后两窗仍为 2010。geoda_view_update 在显著性图启用 sync 后两窗更新，边保留，回到 2010 计数还原。见 runs/phase311/graph.png。

### 22.4.1　Gi 与 Gi* 时间联动和权重 · 阶段 312

- 按[第一卷 §17.4](https://lanselin.github.io/introbook_vol1/getis-ord-statistics.html)在旧版让 p_PHA (2010) 同时打开 Gi* 双图，关闭显著性图后聚类图保留。再从 Space → Local G 取消行标准化。两者均为单变量列表、Time、Weights、OK / Cancel，输出页默认聚类和行标准化。检查十按钮、右键时间同步和两个 Save Results。Gi 二元权重默认 G、C_ID、PP_VAL。Gi* 行标准化默认 G_STR、C_ID、PP_VAL。
- 双端 visit312，桌面中文、Web 英文及 MCP/WebMCP。999 次均为 [454,52,64] 和 [454,72,35,9]，与实机一致。两窗保存标题注明方法、次数和权重。时间切换到 2020 后逐一对照新开同参数分析，统计量、伪 p、分类各 100 行完全一致。Abejones 的 Gi 二元值与行标准化之比为 6，与其 Queen 邻居数相符。见 runs/phase312/star.png。

### 22.5.1　双变量局部 Moran 跨期双列表和散点图 · 阶段 313

- 旧版 Space → Bivariate Local Moran’s I，左右各 12 行 X、Y 与独立 Time，Weights、OK、Cancel。下一步仅默认 Cluster，可加 Significance 和 Moran Scatter Plot。复看[卷一图 18.5](https://lanselin.github.io/introbook_vol1/bivlocalmoran.html)的正反顺序。旧版 Oaxaca 一阶 Queen，p_PHA (2010) w/ p_CAR (2000) 的聚类为 397/51/53/23/46，另一窗口 I = 0.086，纵轴为滞后 Y。
- Next 两列支持连年份交换，复用 Rust 结果和 Moran 独立子窗口。两端 visit313 通过，手动指定与旧版相同的 Queen（Next 没有活动权重时仍默认 6-NN），999 次置换五类计数一致，I = 0.085754，轴界 ±4.30，十个图标，Show Graph 1653 条边。核对 geoda_lisa_map、geoda_moran_results 前 100 行乘积，点击低–高联选 95 条。证据 runs/phase313。

### 22.5.2　双变量局部 Moran 时间控制 · 阶段 314

- 同上[卷一 §18.3](https://lanselin.github.io/introbook_vol1/bivlocalmoran.html)的 X、滞后 Y。旧版在地图右键 Time Variable Options 分别勾选 p_PHA 和 p_CAR。参照 VarTools.cpp 的 ref_time_offset，首个跟随变量为基准，按年份间隔限制首尾。Next 主图和显著性图同步控制，MCP/WebMCP 的 sync、syncSecond 对应两个变量。分面仍用独立的 syncX、syncY。
- visit314 两端通过。Oaxaca 两组从 2010/2000 到 2020/2010 再回拨到下限。右键固定 Y，前进到 2020/2000，窗口标识不变。保存并重开 DuckDB .gda 后保持固定和 [395,16,20,57,82]，改为仅 Y 跟随，回到 2020/2010 命中原计数。见 runs/phase314。

### 22.6.1　多变量局部 Geary 分期选择与同步 · 阶段 315

- [卷一图 18.9、18.11](https://lanselin.github.io/introbook_vol1/multivariate-local-geary.html)和旧版 Oaxaca。Multi-Variable Settings 列出所有实际年份，Shift 连选 p_PHA 三期，Queen 默认聚类图 [383,180,7]。确认十个图标，右键 Connectivity → Show Graph 绘制网络，Map Layer Settings 另开当前图层开关与 0/570 计数，Time Variable Options 有三个同名同步项。
- Next 为每个开关附年份，列表可按字段和显示名筛选。地图、显著性子窗和 PCP 标出年份，传给 Rust 的仍是实际字段。MCP/WebMCP syncFields 按字段顺序接收等长布尔数组。修复桌面读邻接表时误拒绝导航查询。visit315 双端通过，999 次计数与实机一致，1653 边，分期推进至 2020/2010/2010 再仅第三项回拨至 2000，拒绝长度不符的参数。另验跨期边界、重复字段保护和项目配置序列化。见 runs/phase315。

### 22.7.1　局部连接计数二元列表和重叠检查 · 阶段 316

- 重看卷一[单变量](https://lanselin.github.io/introbook_vol1/univariate-local-join-count-statistic.html)、[双变量](https://lanselin.github.io/introbook_vol1/bivariate-local-join-count-statistic.html)和[共址](https://lanselin.github.io/introbook_vol1/co-location-local-join-count-statistic.html)图。旧版 ChicagoSDOH 打开 Chi-SDOH_k6，单列和并排双列各 12 行，OK/Cancel，共址为多选、OK/Close。三份地图各十按钮，实查右键随机化、阈值、保存结果、邻接、选择与导出。教材 Queen 的计数已在 197 核验。
- Next 仅列可用二元变量，支持双列交换、点选增删共址字段、分期标签，双变量有重叠时禁用运行并提示。两端 visit316 通过。EPSG 3435 六近邻、999 次置换，Hisp [651,30,42,68]，Hisp 对 Blk [790,0,1,0]，CAR 与 Blk 共址 [716,31,20,24]，与实机一致。CAR 与 Blk 重叠 167。MCP/WebMCP 读取三个窗口，切换 Show Graph 或 Show Selection and Neighbors，网络去重 2784 边与 GAL 一致。见 runs/phase316。

### 22.8.1　分位数 LISA 参数表和权重管理入口 · 阶段 317

- 重看[卷一 §19.5 三组截图](https://lanselin.github.io/introbook_vol1/quantile-lisa.html)。实机单变量对话框选择 ChldPvt14 最高五分组，写入 PVT5K6，Save Results 三项 JC、NN、PP_VAL。多变量窗口先后添加同一字段的第 1、5 组，默认 QT1、QT2，勾选 No co-location。核查左右箭头、四列、W 入口、运行和关闭、两图工具栏及右键菜单。
- Next 四列支持点选、方向键和移除回填，按需交换顺序，W 打开独立管理器。visit317 在中文桌面和英文 Web 通过。验证返回后保留草稿、选择六近邻后按钮仍可见、写入 791 行两字段均 158 个 1 且不相交。MCP/WebMCP 读低→高 [790,1,0,0]、单独打开最高组 [715,23,36,17]，与旧版 Chi-SDOH_k6 的 999 次置换相同。见 runs/phase317。旧脚本同步改为读取表格行数，未重跑教材 Queen 用例。

### 22.9.1　邻居匹配地图工具栏和独立视图 · 阶段 318

- [卷一邻居匹配](https://lanselin.github.io/introbook_vol1/localneighbormatch.html)的匹配数和显著连线图。旧版 ChicagoSDOH 六近邻，ChldPvt14、EP_CROWD、EP_UNINSUR，card/cpval → OK，地理坐标图例 684/99/8。逐项检查右键，并操作放大、平移、全图、底图菜单、刷新和当前图层设置。
- Next 为匹配、地理邻居、属性邻居和参考图接上十个地图工具。每窗独立视口和底图，沿用投影和叠加图层。geoda_lisa_navigate 的 map=matches 操作视口和底图，网络样式仍走 geoda_view_update。visit318 双端验证 8 → 783 → 8 条选区、框选放大、平移、刷新保持范围、缩小、全图、取消底图及 Atlas。两个邻居子窗分别用 Earth 和无底图，缩放 2.1 和 1，geoda_neighbor_match 返回八个选中键。见 runs/phase318。视口为窗口临时状态。

### 22.9.2　邻居着色与距离详情 · 阶段 319

- 卷一同节交集图和原版 ChicagoSDOH。Connectivity → Show Selection and Neighbors 控制邻居颜色入口，Change Fill Color of Selected 打开系统 Colors，初始 Opacity 0%。Next 默认保留分类色，允许独立设定选中填色、不透明度和轮廓，按钮恢复分类色。沿用 geoda_view_open/update 和项目选项 selectedFill、selectedOpacity，默认 0，限制为整数 0–100。距离详情为 Next 扩展，排序、并列提示、比较与说明已接中英文字典。
- visit319 桌面中文、浏览器英文通过。8 条选中记录保持不变，另有 12 个邻居着色。恢复分类色后检查 17031061901 的 10 个邻居（地理和属性各 6，交集 2），按属性排名点选首行 17031350100，联动选中 2 条。两端与 geoda_neighbor_match 返回的地理距离 0.10614443908527707 度、属性距离平方 0.0005552019500634566 一致。见 runs/phase319/detail.png。

### 22.9.3　形状中心、泰森多边形和最小生成树叠加 · 阶段 320

- 卷一邻居匹配数截图。原版多边形右键 Shape Centers 的两种中心可同时显示，Thiessen 三项禁用。两种中心写表都默认勾选 COORD_X / COORD_Y。Minimum Spanning Tree 显示操作后未能分辨独立树线，保存也未见对话框，不作旧版树边数或格式一致声明。
- Next 共享 Rust geometry，EPSG 4326 下计算并投影到匹配图视口，透明交互层不拦截框选。geoda_view_open/update 及项目配置增加 meanCenters、centroids、spanningTree、treeColor、treeWidth、thiessen。visit320 桌面中文 ChicagoSDOH 791 对不同中心、790 条树边，无泰森入口可用，图例联动 684 行；浏览器英文 SevenPoints 转点后 7 对重合中心、7 个多边形、6 条树边，图例联动 4 行。见 runs/phase320。最初 Web 使用 Carjackings 触发自动打开 1000 行限制，单列为后续项。写表与文件导出另核。

### 22.9.4　形状中心和泰森多边形写表与另存为 · 阶段 321

- 旧版 ChicagoSDOH 逐项打开两种中心的写表和另存为。初始勾选 X、Y，取消 Y 后仍可编辑该名称。Save As 显示 WGS84、加载 CRS 和未勾选的创建项目。Next 复用另存为，提供 Shapefile、GeoJSON 和配套 .gda；共享 Rust 生成独立几何层，不激活它。MCP / WebMCP 新增 geoda_geometry，可分页读取、显式写坐标或重复点来源行号、打开导出对话框。匹配图自动打开和恢复放宽到 4096 行且最多 100 万条有向邻接，Geary 置换仍限 1000 行。
- visit321 桌面中文 ChicagoSDOH 791 个质心、Web 英文 Carjackings 1412 个泰森多边形。双端实际读回 GeoJSON 核对行数、前 25 个键和点坐标或环起点与长度，平均中心 Shapefile ZIP 与配套项目签名通过，原工程版本不变。并未重开这份配套项目。均取消 Y 写入 COORD_X 并核对前 25 行。工具分别写 CentroidY、DUPS。两个接口清单校验通过（73 工作区 + 10 地图）。见 runs/phase321。

### 22.9.5　最小生成树权重与独立派生项目重开 · 阶段 322

- 卷一邻居连线和显著匹配截图。旧版普通地图能从 Save Minimum Spanning Tree 打开 Select ID Variable Dialog，初始为空，Add ID Variable… 进入 Add New ID Variable，默认 POLY_ID，显示已有变量。匹配图未观察到同一对话框，Next 直接提供此流程。生成树与匹配交集为两个独立网络。只列出 Rust 检查过的完整唯一 ID，最多 16 个。geoda_geometry 的 tree 可按页读取边，指定 idField 同时返回 GWT 分段。
- visit322 双端 ChicagoCCA，检查默认未选、添加 ID 名称并取消，选择 area_num_1，捕获下载内容与两页工具返回逐字一致。77 条记录、76 条边，152 条正反向记录，反向距离相同。导出 Centers322.zip 和配套 .gda，关闭原项目重开后只有一层，77 个键和坐标逐行比对通过（误差不超过 1e-9 度）。见 runs/phase322。未在本次测试提交新增 ID。

### 22.9.6　点图层热图 · 阶段 323

- 对照[卷一默认和 73 km 热图](https://lanselin.github.io/introbook_vol1/heat-map.html)及 [HDBSCAN 核心距离图](https://lanselin.github.io/introbook_vol1/HDBSCAN.html)。旧版多边形普通地图禁用，匹配窗口虽有菜单但操作无效果。旧版 Carjackings 点层打开时提示坐标未投影，滑块初始 500、0.0788205，调至 0.0104043，核心距离弹出变量列表。核对填充、边线、透明度和置顶。源码默认 alpha 为 20/255，透明度弹窗读数 0.69 与之不符，Next 显示实际不透明度对应的透明度。
- Next 匹配图仅点层启用，默认用共享 Rust 最大最近邻距离，带宽或逐点核心距离可注明度、米、千米。米制在各点纬度按 Web Mercator 局部比例近似，非测地缓冲区。按类别或单色显示，开关轮廓、置顶、透明度和带宽均可设定。geoda_view_open/update、项目恢复与中英文界面共用设置。
- visit323 中文桌面 1412 点默认 0.07882045645118141°，拒绝负核心距离。英文浏览器 261 点 ItalyBanks 设置 73 km 后切到 distnn，按原始行号核对全部半径（绘制顺序按类别）。双端另核层序、透明度、混合参数拒绝、.gda 重开。见 runs/phase323。

### 22.9.7　匹配地图颜色、保存选区和图像输出 · 阶段 324

- 参考卷一热图和邻居匹配图布局。旧版 Carjackings 右键保存图像进入 Map Layout Preview，图例和透明背景初始都开启，隐藏图例禁用透明选项，保存进入 1592 × 1130、300 dpi 的 Image Dimension Settings。Save Selection 初始 SELECTED，选中和未选中分别勾选 1 和 0。Next 接入已有选区保存窗口、轮廓开关与背景色，主窗和邻居子窗共享图像预览。geoda_lisa_map 以 matches 请求 PNG、BMP 或 SVG，读取行仍用 geoda_neighbor_match。
- visit324 中文桌面及英文 Web，主图选中 24 条，1.3 倍镜头，关闭轮廓，SVG 检查背景、选区、76 条树边和隐藏图例，工具返回 PNG/BMP 796 × 565、150 dpi。截获两端剪贴板写入 1600 × 900，未改用户剪贴板。预览可移动图例、切换英寸和毫米，保存 PNG 通过。见 runs/phase324/layout.png。子窗文件和保存选区未在本次测试写出。

### 23.3　Time Editor 固定年份与分组草稿 · 阶段 325

- 旧版对照[第一卷 §9.2](https://lanselin.github.io/introbook_vol1/time-editor.html)和三栏截图。多选 ppov_10、ppov_20 后显示 2 / 3。右键 Add Time 新增 time 0，双击改成 2030。Move Down 将 ppov_20 移至 2020，保留 2010 空位。原版未补齐时向右成组箭头禁用。
- Next 支持向空行移动、原位移除、指定起点补空、双击全选时期名、放弃草稿和解组回填。已有组的时间增删保留草稿，未分组也可从右键增删草稿时期。现有 MCP/WebMCP geoda_time_group replace 提交完整顺序，继续由 Rust 校验。草稿空位与可存入工程的缺测时期分开处理。
- visit325，Electron/Metal 中文、Chromium/Wasm 英文均通过。Oaxaca 下移、补入 ppovch、原位退回、解组 p_CAR、增删第四期、反向交换与工具恢复均通过，年份保持 2000/2010/2020。见 runs/phase325/group.png。阶段 324 本地包签名检查、69 项样本校验和 73+10 个工具加载通过。

### 23.4　缺测时期与占位符 · 阶段 326

- 旧版参照[第一卷 §9.2](https://lanselin.github.io/introbook_vol1/time-editor.html)与工程截图。添加 2030 后解组 p_CAR，最后一行显示 `<placeholder>`，计数 4 / 4，点击右箭头可以直接重新成组。旧 XML 保存为 `<placeholder/>`。
- 两端及 MCP/WebMCP geoda_time_group、geoda_time_period 用空字符串表示明确占位，UI 支持逐组选择和一键补齐。草稿未选仍不可提交。Rust 拒绝全空组，支持重复占位且不添加源字段。表格缺测单元只读，时空表留空。当前主地图或 Y 轴依赖缺测列时拒绝切换并提示补齐，独立同步视图尚需分别检查。
- 新 Rust 定向测试、release/Wasm 构建和 visit326 通过。Electron/Metal 中文及 Chromium/Wasm 英文分别加载含中间占位的 XML、追加 2030、解组重组、切到 2010、验证表格未泄露 2000 值和编辑入口，重开 .gda 后仍为 2010，工具补入 p_CAR10 并追加缺测 2040。见 runs/phase326。

### 23.5　Save Space-Time Table/Weights · 阶段 327

- [第一卷 §9.2](https://lanselin.github.io/introbook_vol1/time-editor.html)分组表与旧版 Time Editor 按钮。实跑 File 七项（Parquet、Arrow、GDB、SQLite、DBF、CSV、ODS），Database 有 PostGIS、Oracle、MySQL，取消返回编辑器。旧对话框显示通用 CRS，时空属性表本身无几何。
- 新增双语另存面板，桌面由当前时间编辑器发起原生文件选择，Web 下载。两端由 Rust 按页读取已提交分组、选区和权重，检查时间定义和版本。MCP/WebMCP geoda_time_table 可读取类型化行、CSV 与同一批 GAL，页偏移从 0 开始，STID 从 1 开始。
- visit327、两个工具契约测试和 check_time_page.py 通过。桌面中文和 Web 英文的 Oaxaca CSV、GAL 字节相同。逐行检查 1,710 个 STID、三期选择标记、570 个缺测、时间哑变量和三个相同且不跨期的 Queen 图。见 runs/phase327。未验证远程写库，没有可用测试连接。

### 23.6　时空表本地文件格式 · 阶段 328

- 按上一项旧版 File 菜单补齐另外六种格式。无几何的 Arrow IPC、Parquet、SQLite、DBF、ODS 和压缩 File Geodatabase 均用相同 Rust 类型化页，保留文本标识和缺失值。MCP/WebMCP geoda_time_table 可传 format 请求完整小文件（base64，文件上限 3 MiB），较大数据按页读取。没有启用未验证的远程写库。
- visit328 在桌面、网页实存六种文件，工具返回的 Arrow 文件与同端 UI 一致。独立 GDAL 读取发现 SQLite 的 INTEGER PRIMARY KEY 被识别为内部行号，改成显式唯一列后只重测 SQLite，UI 及工具均通过。read_binary_time.py 逐行验证两端六种格式各 1,710 个 STID、ID、TIME、三列哑变量、p_CAR00/20 和 570 个空值。原结果见 runs/phase328，最终 SQLite 见 runs/phase328-sqlite。

### 24.2　Averages Chart 独立报告 · 阶段 329

- 对照[第一卷 §9.4](https://lanselin.github.io/introbook_vol1/treatment-effect-analysis---averages-chart.html)设置和报告截图。旧版含 2030 占位的 Oaxaca 中，p_PHA、All、2000 对 2020，报告 1,140 行，R² 0.825679，T2000_2020 系数 62.4603、标准误 0.850749。右键有 Copy，工具栏 Save Regression Results 打开 txt 文件选择器。
- 两端显示并明确标注缺测期，估计和工具的序号只使用实际字段。右键复制选中文字，工具栏复制全文，桌面原生另存、网页下载，geoda_averages_panel 同步返回本地化 reportText。中文导出按全角字符对齐。
- visit329 两端通过，R² 0.82567941357、系数 62.4603157、标准误 0.8507494064。UTF-8 文件与 UI 及工具文本相同。复制测试截获 clipboard.writeText 入参，未改动、读取用户系统剪贴板。修正全角列宽后仅重测桌面中文，见 runs/phase329/report.png。

### 24.3　Save Dummy 和 Save Test Results · 阶段 330

- 旧版 [§9.4](https://lanselin.github.io/introbook_vol1/treatment-effect-analysis---averages-chart.html) 对照：Save Dummy 打开与时空表相同的七种文件格式。Next 保留 TSV，增加 Arrow、Parquet、SQLite、ODS、DBF、压缩 File Geodatabase。Rust 按设计矩阵的单元顺序提供拟合值。MCP/WebMCP geoda_averages_panel 加 format 后返回完整小文件，继续校验选择版本。
- 桌面中文、Web 英文 visit330 实测 SQLite 虚拟变量及勾选 Save Test Results 后确认保存 Parquet，两种文件各自与工具输出字节一致。read_averages.py 通过 GDAL 回读每份 1,140 行，按 ALTID 1807–2616 重算 4 个单元均值，核验 KEY、PERIOD、TIME、SPACE、INTERACT、预测和残差，误差低于 1e-9。两项反序和子组测试通过。其余共用写入器已在时空表测过，未在该窗口逐一实存。见 runs/phase330。

### 25.2　回归报告与另存 · 阶段 331

- 参考 [GeoDa Workbook](https://geodacenter.github.io/docs/geodaworkbook.pdf) 图 24.2–24.4，在旧版 Oaxaca 用 ppov_20、ALTID、peduc_20 连跑两次，第二次取消 White。新报告置顶，较早报告保留 White=126.2638。右键 Copy，回归框 Save to File 和报告工具栏 Save Regression Results 都弹出 Untitled.txt，取消后保留窗口。旧版 RegressionDlg.cpp 从报告框取全文。
- 两端按窗口和数据版本保留最近 10 次、附 UTC 时间，估计量双栏对齐，表格只写当前拟合。共用 TextReport，默认文件名 Regression.txt。MCP / WebMCP 的 geoda_regression_rows 可选 report=true 或 run=1..10 读取完整历史或单份报告，行数据始终对应当前估计。历史不写入项目。
- visit331 中文 Electron / Metal 与英文 Chromium 通过，检查报告顺序、第三份越界、右键复制 peduc_20 和整份复制的调用参数、独立报告保存与两份工具文本逐字一致。桌面选择路径由测试替代，真实写入新文件，浏览器检查下载 Blob。未改系统剪贴板，未覆盖旧文件。

### 1.7　Database 与 PostgreSQL/PostGIS · 阶段 332

- 对照[卷一 §2.2](https://lanselin.github.io/introbook_vol1/spatial-data.html)图 2.2。实开旧版三种数据库选项，核对端口、主机、实例、用户和密码。PostgreSQL 与 MySQL 空表单先提示端口，再提示主机。临时 PostGIS 实测 Layer names、默认选中、OK 和 Cancel。旧版列出未获 SELECT 的 hidden，取消后主工具栏未恢复 New。Next 只列可读图层，取消回到参数页。
- Desktop 在独立窗口直连。Web 另提供本地启动器，源码构建后运行 `node dist/web-database.cjs 127.0.0.1 5432`，打开显示的网址。阶段 332 预览包在目录内运行 `node web-database.cjs 127.0.0.1 5432`。主机和端口限定在启动时给定的目标，普通静态 Web 不接受登录。数据库服务在远端时要求有效 TLS。建议使用只读账号。MCP / WebMCP 的 geoda_connect_source 只接受 source=database、driver=postgis 打开表单，拒收密码。按只读事务取快照，重投影后使用已有 GeoJSON 与 Rust 数据通道。
- 本机 PostgreSQL 14.11 缺 ICU 74，改用隔离的 14.25 + PostGIS 3.6 临时库，运行后关闭。postgis-reader.cjs 验证授权筛选、未列图层、空表、错误密码、坐标精度、Web 来源和指定目标。visit332 中英文两端检查输入、取消、双击、5 条中文记录属性、EPSG:3857 → WGS 84 范围和 .gda 重开。初次桌面调用失败已修正为独立窗口预加载。单独验证打包 Web 启动器返回 5 个要素，macOS 签名、69 个样例摘要、74+10 个工具和 75 个 Web 文件均通过。
- 只读已知 SRID 的 geometry，需 public.geometry_columns，最多 10 万要素、32 MiB。不自动保存凭据、建表或回写。远端 TLS 实机、Oracle、MySQL 另测。

### 3.5　Save Selected As 到 PostGIS · 阶段 333

- 安装版取消数据库图层后主菜单保持禁用，改用旧仓库 build/bin/GeoDa.app。Carjackings 中实开 File → Save As，反选后再开 Save Selected As，两者 Database 页都有主机、端口、实例、用户名、密码、表名、CRS、加载 CRS、创建项目及 OK、Cancel。对照[卷一 §2.5.3 图 2.26](https://lanselin.github.io/introbook_vol1/queries.html#saveselected)。
- 两端导出页增加数据库目标。geoda_save_as 的 format=postgis 只预填参数。用户在窗口执行 Create table。Web 启动器默认只读，明确启用方式为 `node dist/web-database.cjs 127.0.0.1 5432 4174 --create-tables`。沿用 DuckDB 的筛选、字段与投影，事务新建 public 表，保留原始键为主键。限制为 10 万行、512 列、400 万单元格、32 MiB 及 63 字节列名，暂不追加或替换已有表。
- postgis.sh 临时库中 postgis-writer.cjs 验第二批重复键回滚、中文带引号标识符、空值和同名保护。visit333 首次桌面在选区尚未同步时点了禁用按钮，改为等启用。中文桌面与英文 Web 各建一张表，verify-postgis-save.cjs 独立查询两张表，分别核对 207 个键、11 月日期、EPSG:32616 和反投影位置。工作区版本及选择未变。MySQL 8.3 同样缺 ICU 74，Oracle 无可用测试实例，暂未纳入本次验证。

### 4.11.1　Merge 的 Database 和 Web 数据源 · 阶段 334

- [第一卷图 2.22–2.23](https://lanselin.github.io/introbook_vol1/table-manipulations.html)与本地经典版 Carjackings 实测。Merge → Select datasource 打开 File / Database / Web，未显示最近文件和示例，关闭后参数仍禁用。Next 保留已有文件按钮，连接按钮复用精简数据库和 Web 选项。导入只创建临时表，核对后才合并。
- geoda_table_merge 仅传 epoch 和 source（postgis、geojson、wfs）可打开选择框，拒绝同时提交合并。visit334 中英文两端在临时 PostgreSQL 下检查切换 WFS、取消、重开、选层、目录及预览，ChicagoCCA 的 77 行按 area_num_1 对应 id 匹配 5 行，其余 72 行空值，应用后逐项核实。未引入登录缓存。
- 阶段 335 补验 Web 数据源。桌面表格使用独立预加载，已修复对应的读取器路径及表格导航样式挤压。visit335 从公开 SIDS GeoJSON 实读 100 个要素，按记录顺序仅做结构预览，匹配 77、剩余 23，不将两个无关联数据集写回。两端页签宽度与字段换行断言通过。WFS 在此只测切换和空输入，真实目录读取见阶段 204。

### 4.12.1　DBF 字段长度与精度 · 阶段 336

- 旧版实际打开 Banks 的 Variable Properties，对照[第一卷图 2.17](https://lanselin.github.io/introbook_vol1/pics/pics02/02_17_variableprops.png)。LLP_16 实数长度 24、存储小数位 15、显示 6，双击将长度改成 4 后回车，自动修正到 17。三个单元格分别可编辑。
- 两端中英文属性表及 MCP / WebMCP `geoda_table_properties` 支持 dbfWidth、dbfDecimals 和 resetDbf。Rust 分类型校验，实数长度至少为小数位加 2，存储设置独立于显示，写入项目。导出超长值报错，保留源数据。
- `visit336` Electron 中文与 Chromium 英文通过。Carjackings 经度设为 13/5、显示 2，Date 文本 34，检查非法参数不改变版本、恢复项目和重置。独立读取 DBF 和 Shapefile ZIP 内的字段描述及 1,412 行，记录长均为 341 字节，逐行验证小数舍入和文本，内部值保留。受表头改变影响的 visit225 两端也通过。截图 runs/phase336/table.png。导入字段描述另核。

### 4.12.2　读取 DBF 字段定义与可存储范围 · 阶段 337

- 在旧版 Banks286 属性表双击未修改的 LLP_15，长度仍为 24，Esc 退出。向右拖滚动条可见 minimum possible、maximum possible。对照[第一卷图 2.17](https://lanselin.github.io/introbook_vol1/pics/pics02/02_17_variableprops.png)。旧版 15 位小数边界显示有浮点误差，Next 按字段字节数、符号和小数点给出精确十进制字符串。
- 两端通过共享 Rust 读取 Shapefile 及独立 DBF 的文本、整数、实数定义，实数初始显示至多 6 位。预览中更改类型时丢弃不兼容的宽度。中英文属性和 MCP / WebMCP 的 geoda_table_properties 可查 dbfRange。超出旧版支持范围的字段继续自动定宽。日期、逻辑型没有新增可编辑长度。
- `visit337` 两端导入带映射 ZIP 及 DBF，逐项检查长度、实数显示与存储、整数和边界。初测发现 Arrow 全空列误报零缺失，修为逻辑缺失计数，同时修复条件图的全空文本掩码。现 3 行全空实数列缺失 3，重新导出 DBF 验证四个字段头，含 N(9,2) 全空列。独立 DBF 删除记录、UTF-8、布尔用例通过。中文截图另核 runs/phase337/table.png。

### 5.2.1　Tools → Shape 独立导出与数据库 · 阶段 338

- 对照[卷一图 2.14](https://lanselin.github.io/introbook_vol1/pics/pics02/02_14_creategriddialog.png)。旧版在无项目状态可手填 0,0 到 8,5 创建 2×2 网格，已有层选项禁用。Create 后为 File 和 Database 页，文件夹按钮列出 GeoParquet、Shapefile、GeoArrow、FileGDB、GeoJSON、GeoPackage、SQLite、GML、KML、MapInfo、DBF、CSV、ODS。Cancel 保留输入。空项目入口另核。
- 项目内网格、坐标点和派生几何共用另存为，两端中英文提供 14 个文件选项（MapInfo 分 TAB/MIF）和 PostGIS。Rust 生成投影坐标与属性，隔离的 SQL 服务内构建临时 Arrow 数据复用写出器，避免重复投影。MCP/WebMCP geoda_create_grid、geoda_points_from_table、geoda_geometry 的 saveAs 使用共享格式集合。用户保留文件和数据库确认权。
- visit338 两端通过，源图层、版本与选区修订不变。gdal_generated_files.py 用独立 GDAL 读取两端 24 份新增格式文件，每份逐个校验 6 格编号与行列，空间格式另核闭环及顶点。另验 1,412 个坐标点 CSV。verify-generated-files.cjs 在临时 PostGIS 逐格验证 EPSG:3857、面积和位置。修正成功提示重复行数后重建，提示文字待下次写库核对。工具契约通过，已本地打包 dist/GeoDa-Next-Teaching-338，macOS 签名、69 项样本、74+10 工具、75 份 Web 文件校验通过。

### 5.2.2　空工作区的 Create Grid · 阶段 339

- 再次核对旧版无项目状态与[卷一图 2.14](https://lanselin.github.io/introbook_vol1/pics/pics02/02_14_creategriddialog.png)。Tools → Shape 仅开放 Create Grid，已有图层不能选。ASCII 禁用行列与坐标，外部来源可编辑行列，切回手填恢复 0,0 到 8,5。Close 返回空工具栏。
- 两端独立创建窗，保留手填草稿。Create 进入 Save As，取消返回参数。原生独立进程和 WebAssembly 调用相同 Rust standalone_grid，无需加载样本，文件写出不更换工作区。MCP/WebMCP 在空项目从 geoda_workspace_state 获取 epoch "empty"，geoda_create_grid 必须携带范围、EPSG 和 saveAs，可预填附带项目。
- `visit339` 中文 Electron 和英文 Chromium 均通过菜单、无效范围和版本拒绝、ASCII 4×3、恢复手填 2×2、关闭、工具预填 10×5、GeoPackage 和 DuckDB 项目导出。两端打开 .gda 后逐行核对 50 个编号、行列。GDAL 独立读取桌面文件为 50 个面，范围 (0,0)–(8,5)。独立窗口边距调整后截图 runs/phase339/table.png。受影响的项目内点和网格 visit226 也通过双端验证。

### 5.3.1　Spatial Join 批量添加运算 · 阶段 340

- 本机旧版 Chicago Community Areas 加载 Carjackings，对照[卷一图 3.27](https://lanselin.github.io/introbook_vol1/pics/pics03/03_27_spatialjoin2.png)。Spatial Count 默认选中，改为 Spatial Join，双击 Beat 选中但未添加，Shift 再选 District，按 > 连续写入两行 Sum。右键选中结果行，无独立菜单，< 删除该行。再次添加相同批次时旧版弹出 Beat 已存在的错误，确认后却多出一行 District。
- Next 用原生多选列表、Shift 与 Ctrl / ⌘，按候选列表顺序整批添加，避免已有字段名与自定义输出名冲突。重复组合或超过 32 个操作整批阻止，保留原计划。右侧可逐行删除。工具继续接收平行 fields、operations 列表。
- 更新 visit227 中英文桌面与 Web 均通过。两列 Sum、部分重复拒绝、两列 Mean、移除和清空，核对 MCP 与 WebMCP 的 4 种混合操作、1,409 条已用点记录和 77 行指定字段写表。记录在 runs/phase340。

### 5.4.1　Dissolve / Save As · 阶段 341

- 旧版 Chicago Community Areas 选择 districtno，通过 > 和双击加入三个人口字段，切换 Sum，Dissolve 打开 Save As。文件菜单含 13 种格式，数据库默认为 PostgreSQL/PostGIS，可编辑 PROJ.4。取消后保留变量和方法。对照[卷一图 3.16](https://lanselin.github.io/introbook_vol1/pics/pics03/03_16_dissolvedialog.png)。
- Next 的融合界面沿用共享另存为窗口，默认 Shapefile ZIP，另提供 GeoPackage，复用 DuckDB Spatial 的分组和几何并集。首列用作标识的格式单独生成 ID，保留原分组键。仅对 File Geodatabase 统一面和多面为多面。geoda_dissolve 在 MCP 和 WebMCP 可用 saveAs、epsg 预填，须用户确认，不能同时 apply。未开放其他数据库或伴随项目。
- runs/phase341，中文桌面和英文网页用同一 ChicagoCCA 样本，独立 GDAL 读回两端各 13 种新文件，每种 9 行，逐区核对 districtno、AGG_COUNT 和三个年份人口，含几何的核对环及坐标范围。两端写入临时 PostGIS 并读回 EPSG:3857、面积、计数和人口。DBF、GDB、GML 和 MapInfo 会按格式规则更改数字开头的字段名。visit228 验证默认 ZIP、取消返回、预览、选区和添加图层。

### 4.10.1　Aggregate / Save As · 阶段 342

- 旧版 Chicago Community Areas 打开 Table → Aggregate 默认 Count、字段按钮禁用。按 districtno 分组或改 Sum 双击人口字段，Aggregate 都进入 Save As。文件菜单七项，数据库默认 PostgreSQL/PostGIS。取消保留分组方式和变量。对照[卷一图 3.18](https://lanselin.github.io/introbook_vol1/pics/pics03/03_18_chicagodistricttable.png)。
- Next 复用 5.4.1 的保存界面，隐藏没有意义的投影、几何和伴随项目选项。共用 DuckDB 分组计划和时空表的纯表序列化，保留分组键的空值，不要求其唯一非空。MCP 和 WebMCP 的 geoda_table_aggregate 可指定 saveAs 和 filename，预填全表保存，与分页互斥，不传递数据库凭据。
- 中文 Electron 和英文 Chromium 的 visit223 验证七项菜单、取消、CSV 各区数据及回选第一区 12 条。runs/phase342，独立 GDAL 读回两端 Arrow、Parquet、DBF、ODS、SQLite、GDB，以及 PostgreSQL 回读各 9 行、计数与三个人口总数，无几何列。SQLite 额外核对空值、布尔分组和 SpaceTime 的 STID 唯一约束。macOS 预览包通过签名检查，74 个工作区工具及 10 个地图工具注册，Web 包 75 份文件校验通过。

### 6.4　Connectivity Histogram / Choose Intervals、Display Statistics · 阶段 343

- 旧版对 SQLite Chicago Community Areas 加载不含当前键的 GAL 会指出缺少 id。改用 area_num_1 建一阶 Rook，得到 ChicagoRook343.gal。Histogram 为独立窗口，右键查看区间、统计、坐标轴、背景、状态栏、选区、复制及保存等，打开写表 NUM_NBRS 和选区 SELECTED (1/0) 后取消。对照[卷一图 10.20](https://lanselin.github.io/introbook_vol1/pics/pics10/10_20_connhist_rook.png)。
- 共享 Rust connectivity::histogram 以 [最小度数, 最大度数+1) 等宽分箱，返回真实上下界、频数、百分比及到均值最近边界的有符号标准差数，区间含均值时为 0。界面保留小数断点，避免旧版整数舍入造成的误读。默认按柱分类着色，原色显示选中部分，保留自选统一色。MCP / WebMCP geoda_connectivity 返回同一份统计，允许单区间，自动模式及可选区间最多 120。独立窗口和图像菜单另跟踪。
- runs/phase343 的 Rust 单测、中文 Electron/Metal 和英文 Chromium/Wasm 均通过。两端复现旧版 77 条、358 个邻接，先选中 4 个邻居的 20 个社区，取消一次再改成 4 组，频数 16、39、20、2，第二柱仍选中 20/39，样本标准差 1.46688，各组百分比和标准差距离与旧版显示一致。测试也检查单区间及超限输入。

### 6.5　Weights Manager / 三个独立连接视图 · 阶段 344

- 旧版 ChicagoRook343 在管理器依次打开 Histogram、Connectivity Map、Connectivity Graph，Window 菜单四窗同时存在，标题标注矩阵。两个地图有各自十按钮、图例、Connectivity 子菜单，图可单独调粗边。Remove 提示关闭相关视图，No 返回。对照[卷一图 10.23](https://lanselin.github.io/introbook_vol1/pics/pics10/10_23_connmap.png)、[图 10.24](https://lanselin.github.io/introbook_vol1/pics/pics10/10_24_conngraph.png)。
- 两端在权重列表下增加三个独立窗口入口，原切换栏标注为预览。独立窗口去掉管理器和创建、移除等操作，使用当前矩阵名称并在窗口设置中记录。MCP / WebMCP geoda_connectivity 的 weightsName 预设对应矩阵，省略时更新现有窗口会保留原绑定。图形外观和专属地图工具栏继续分项对照。
- runs/phase344 中文桌面、英文 Web 打开三个窗口，确认 77 个图节点，切换到 Queen 后 Rook 仍有三个依赖，Queen 为零。工具对原直方图调成四组仍为 16/39/20/2。拒绝缺失矩阵，确认移除 Rook 只关三个关联窗口且保留 Queen 和管理器。项目重开见 6.14。

### 6.6　Connectivity / Show Graph、Show Selection and Neighbors、Hide Map · 阶段 345

- 旧版 ChicagoRook343 选择 Strong，再 Hide Map 仅保留连线。关闭 Show Graph，Hide Map 和边色禁用。开启 Show Selection and Neighbors 后可单独编辑选区轮廓、选区和邻居填色。实开系统颜色选择器，取消。对照[卷一图 10.25](https://lanselin.github.io/introbook_vol1/pics/pics10/10_25_conngraphwomap.png)。
- 两端独立连接地图与图的配色移入右键 Connectivity 子菜单，复用 LISA 的控件和边宽设置。geoda_connectivity 增加 display，MCP 与 WebMCP 共享选项和验证，关闭图时自动恢复面图层，拒绝矛盾的显式设置。窗口的矩阵名、开启项和颜色保存到 .gda。
- runs/phase345，中文桌面、英文 Web 的 77 个社区共 179 条无向边。验证右键各开关及禁用组合，选中 35 时四个邻居匹配，另存并重新打开 DuckDB 项目。两个窗口各自保留 Rook、粗蓝线纯图和浅黄色邻居样式，活动矩阵仍为 Queen。

### 6.7　连接地图和连接图的地图工具栏 · 阶段 346

- 旧版 GeoDa 两个独立窗口都按选择、反选、添加图层、图层设置、放大、缩小、平移、全图、底图、刷新的顺序排列。在连接地图上反选后计数 77，添加层可取消，图层设置显示 Chicago Community Areas 和 Carjackings。框选放大和平移时左侧图例固定。参照[卷一图 10.23](https://lanselin.github.io/introbook_vol1/pics/pics10/10_23_connmap.png)。
- 两端共用 MapViewport，沿用地图窗口的底图和叠加层，左侧图例可调宽、浮动或归位。geoda_connectivity 支持单独指定 camera、basemap、transparency、legendWidth、legendPosition 和 dockLegend。联网底图需显式 online，许可不写入项目。旧版清空底图缓存没有在此窗口复刻。
- runs/phase346 中文 Electron/Metal、英文 Chromium 通过。核对十个按钮次序，反选 77 再清空，缩放和平移、刷新保留视野、全图复位、底图取消、图层设置。两端重开 .gda 后地图为 atlas、1.7 倍、图例 174 像素，连接图为 earth、1.25 倍、浮动图例。核对 179 条连线和添加层后实际绘出的 1,412 个 Carjackings 点。拒绝越界相机、直方图使用相机、未授权联网。

### 6.8　Connectivity Histogram / 背景、状态栏、复制与保存图片 · 阶段 347

- 对照[卷一图 10.20](https://lanselin.github.io/introbook_vol1/pics/pics10/10_20_connhist_rook.png)。旧版 ChicagoRook343 使用四组，Options 的 Color / Background Color、Show Status Bar、Copy Image To Clipboard、Save Image As。原生尺寸面板为 1200 × 880 像素、300 dpi，确认后选择 BMP、PNG、SVG，取消返回图表。
- 独立直方图在指针经过或键盘聚焦时报告组号、实际区间、频数、占比、选中数和偏离均值的标准差数。背景和状态栏写入视图，geoda_connectivity 支持 background 和 status。格式与尺寸放在一个对话框，按实际内容等比缩放，统计表每八列分块输出。geoda_plot_image 支持三种格式和物理分辨率。
- runs/phase347 中文 Electron/Metal、英文 Chromium 通过。第三组 [5.5, 7.75) 的 20 个社区占 26.0%，标准差数 0.580。深色背景下图表、统计表和状态均在窗口内。复制截获与保存 PNG 为 1200 × 917，两端工具读出 1128 × 862 PNG、BMP、SVG，核对 SVG 的 20/20、统计值、背景和 150 dpi。

### 6.9　Save Connectivity to Table / Save Selection · 阶段 348

- 旧版 ChicagoRook343 直方图点选一组后，Save Connectivity to Table 使用独立对话框，默认 NUM_NBRS，OK 或 Close。Save Selection 默认 SELECTED，已选和未选两组都打勾，分别写 1 和 0，include neighbors 默认关闭，Cancel 或 Apply。参照[卷一图 10.22](https://lanselin.github.io/introbook_vol1/pics/pics10/10_22_mapandcontighist.png)的地图联动。
- 三个独立连接窗口在本窗显示这两个对话框。共享 Rust Matrix::degrees 按原始行顺序提供邻居数，SelectionWeights 区分表格命令的活动矩阵与窗口固定矩阵。保留选区修订检查。geoda_weights 新增 saveCounts，geoda_selection_save 可用 connectivityId 指明窗口，和 neighborWeights 互斥。
- runs/phase348 原生与 Wasm 构建通过，中文 Electron/Metal 和英文 Chromium 均检查取消重开、写字段、拒绝重名。活动 Queen348，窗口 Rook348，社区 38 的一阶扩展含自身共 7 行，当前选区保持 1 行。逐行核对 77 行的 NUM_NBRS、ROOK_N、SELECTED、MASK348，邻居数之和 358。将 Rook 冒充活动矩阵和同时提供两种来源均被拒绝。

### 7.3　独立地图 / 分类描边及 Copy Legend To Clipboard · 阶段 349

- 对照[卷一图 4.8a](https://lanselin.github.io/introbook_vol1/pics/pics04/04_08a_legendoptions.png)，实际右击旧版 Chicago Community Areas → Natural Breaks → 3 → tot_pop 的第二个色块。六项依次为本类填色、描边、精度、科学计数、背景和复制。选蓝色并关闭系统调色器，只有第二类色块和对应的边界变蓝。
- 独立地图与 Cartogram 的 Legend Options 区分本类与默认描边，可恢复继承。按原类别索引保存，重分类时清理，图例、画布和 Cartogram PNG 共用。geoda_view_open/update 支持 categoryOutlines（空串继承），geoda_plot_image 的 part=legend 返回当前图例。修正桌面独立图例的剪贴板通路和中文配色控件。
- runs/phase349 两端通过，选中该类的所有 26 个图形改描边，PNG 430 × 252。截获 Electron 原生写入及浏览器 ClipboardItem，解码并在 Web 核对边界像素 RGB(22,79,197)，没有覆盖系统剪贴板。三窗重开分别保留三套描边，非法颜色被拒绝。旧版按默认种子给 38/28/11，新版精确 Jenks 为 40/26/11，不能据此将自然断点标成逐值一致。

### 7.4　独立地图的自然断点与图例精度 · 阶段 350

- 旧版 Chicago Community Areas 右键 Change Current Map Type → Natural Breaks Map（2–10），TOT_POP 三类 38/28/11，改五类保留字段、取消单类描边，14/26/18/11/8。对照[卷一图 4.7](https://lanselin.github.io/introbook_vol1/pics/pics04/04_07_nat_breaks.png) Ceará housing 13/41/69/55/6，更正中英文练习。色带取当前经典版 Sequential。
- 共享 Rust 统计库复用相关图 MT19937，按旧版 123456789 种子抽不重复分割位置，同值不拆分。独立地图新建默认经典版，右键开关、地图设置与 MCP/WebMCP geoda_view_open/update 的 mapView + geojenks + naturalBreaks（classic / exact）一致。旧文件无算法标记继续精确计算。图例自动精度保留整数。主地图及其他分析的求解器未变。
- 两套 Chicago 人口数据逐项相等。独立穷举 2850 组切点，最小 SSE 5633374138.15 对应 40/26/11，经典随机搜索 10000 次覆盖 2762 组，SSE 5639351140.45。独立 NumPy 复算两张五类图一致。Rust 3 项通过，visit350 中文 Electron、英文 Chromium 验证两算法、3→5、31009 标签、.gda 重开和 Ceará 精确结果 9/36/66/67/6。证据 runs/phase350。

### 7.5　主地图图例分类描边 · 阶段 351

- 旧版 Chicago TOT_POP 五类图，右键第三档选 Outline Color for Category，颜色盘默认 RGB 190/114/30，改蓝后仅该档的轮廓与色块边框改变。对照[教材图 4.7](https://lanselin.github.io/introbook_vol1/pics/pics04/04_07_nat_breaks.png)。主地图沿用独立地图中英文 Category Outline 和 Use default outline，并保留整体默认色、隐藏轮廓、仅绘制外界线。
- Rust 验证原始类别索引，Native Metal 和 WebGPU 在指定描边时附加逐条颜色，选区刷新不重传。图例、图片预览与导出按分类匹配。geoda_map_legend 接受 categoryOutlines 列表，空字符串跟随默认，空列表重置，geoda_map_state 回读。
- Rust 同填色和反向图例测试，32 条 zika_d 记录准确匹配，非法颜色和长度不修改已有状态。visit351 桌面和浏览器通过，Chicago 2000_ASIAN 五类的第三档 15 条，保存重开后检查两端图片预览 SVG，正好 15 条路径和 1 个图例色块为蓝色描边，Web 另测右键编辑与继承。实测范围为面图层，点符号未做像素比对。证据 runs/phase351。

### 7.6　Rates-Calculated Map 的原始率和自然断点 · 阶段 352

- 对照旧版 Map → Rates-Calculated Map → Raw Rate 及[卷一图 6.3](https://lanselin.github.io/introbook_vol1/pics/pics05/05_03_ratemap.png)的两列变量、前七项分类顺序与四类默认值，保留附加的唯一值与旧分位数。Chicago UND5 / TOT_POP 选四类自然断点，旧版显示 0.046、0.066、0.130，8/28/40/1。画布右键 Save Rates 默认 R_RAW_RT，Close 取消。
- Rust 复用 7.4 的算法。率图设置、右键、保存框补中文。新建 geoda_view_open 的 rate、eb、spatialrate、spatialeb 默认倍数从 1000 改为 1、类别从 5 改为 4，与手动操作一致。依赖原接口默认值的脚本可传 rateScale=1000、classes=5。classification=geojenks 支持 naturalBreaks，未记录算法的历史窗口保留精确算法。risk 固定分级不变。
- Rust Chicago 对照及 visit352 通过，桌面中文与 Web 英文实测改变分类、右键打开保存框、关闭、API 重算、同项目两种算法保存重开。经典 8/28/40/1，精确 11/33/32/1，77 个原始率均不变。桌面重开后等待项目加载完成再读取。证据 runs/phase352。

### 7.7　右键 Rates → 当前方法 · 阶段 353

- 旧版从 Chicago 的 Natural Breaks: Raw Rate und5 over tot_pop 右键选择 Rates → Raw Rate，原字段保留，主题重置为 Quantile Map、4 类。Escape 返回原图，重开后 OK，原窗更新为 19/19/20/19。另一个菜单 Change Current Map Type → Box Map 进入单变量框，不能把它当成率图重设。[教材图 6.4](https://lanselin.github.io/introbook_vol1/pics/pics05/05_04_gdpcapita.png)对应双变量率的箱线分级。
- 同一率图重设复用双字段列表和参数校验，保留倍率、空间权重，提交成功前不替换旧图。visit353 中文桌面、英文浏览器实测重复变量拦截、取消时 8/28/40/1 不变、确认后四类与旧版一致，MCP 和 WebMCP geoda_view_update 同一 ID 改 box15 仍为两字段，六档 2/17/19/20/18/1。证据 runs/phase353。

### 7.8　率图 → Change Current Map Type · 阶段 354

- 旧版 Chicago 率图右键 Change Current Map Type → Box Map (Hinge=1.5)，First Variable (X) 预选 und5。取消保留原图。确认后弹出提示，旧版 MapNewView.cpp 的切换逻辑直接返回 false，原图仍是 Raw Rate。参照[第一卷图 4.8](https://lanselin.github.io/introbook_vol1/pics/pics04/04_08_map_options.png)。
- Next 合并提示与选择框，保留率图，可选另开独立的单变量地图。菜单和独立地图共享分类列表，宿主校验来源、字段、菜单 ID 和窗口数量。自动化用 geoda_view_open 的 mapView，修改原率图用 geoda_view_update。自定义断点见 7.9。Co-location 见 7.10。
- visit354 中文桌面和英文 Web 均验证取消不增加窗口、UND5 单变量箱形图频数 0/19/19/20/17/2 与 MCP、WebMCP 一致，原始率 UND5 / TOT_POP 保留 19/19/20/19。见 runs/phase354。

### 8.3　Cartogram 自然断点和重新分类 · 阶段 355

对照[卷一图 5.9](https://lanselin.github.io/introbook_vol1/pics/pics04/04_28_cartogram.png)的大小与颜色同字段。在旧版 ChicagoCCA 的两列选择 UND5，Hinge=1.5 得 0/19/19/20/17/2；右键 Classification Themes → Natural Breaks 允许 2–10 类，五类断点 1107、1792、3025、4867，计数 17/21/17/15/7。

新建自然断点用地图共享的 Rust 分类器和经典黄橙棕色带，设置和右键可改用精确 Jenks。已保存的旧配方缺算法时保持精确模式。MCP 与 WebMCP 的 geoda_view_open / geoda_view_update 支持 naturalBreaks=classic 或 exact，摘要给出断点和经典种子。Rust cartogram_classic_und5、visit355 桌面中文 Metal 与浏览器英文均通过。逐行核验 77 个圆心、半径、行键，核对五色，保存并重开 .gda 后复核，再切精确模式得到 17/23/15/15/7。截图 runs/phase355/classified.png。

### 8.4　独立联动地图的导航和图例选区 · 阶段 356

[卷一图 5.10](https://lanselin.github.io/introbook_vol1/pics/pics04/04_29_linkedcartogram.png)是两个窗口。旧版 ChicagoCCA 实操从独立率图点一个地区，Cartogram 状态栏显示 #selected=1，对应圆保留其分类色，其余变淡。

Next 右键 Show linked map 或 linkedMap=true，地理窗口有独立的选择、反选、放大、缩小、平移、全图、刷新和可移动调整的图例。右键可选三种选区形状。换分类后刷新色带。子窗本地缩放和图例设置的项目恢复见 8.8。MCP / WebMCP geoda_class_select 对两个窗口都按可见图例顺序（从 1 起）选择；geoda_analysis_rows 的 category 是显示顺序，value 是写表原码。

visit356 中文 Electron/Metal 与英文 Chromium 通过。Ceará housing 反序图例首类 1 条，核验选中颜色和 183 个淡化区，地理图放大与全图、右键圆形模式，单选键 2301802 在父图读到显示 2、原码 5，子图选第二类 43 条。截图 runs/phase356/linked.png。

### 9.2　Animation 从头重播与工具控制 · 阶段 357

[卷一图 5.11](https://lanselin.github.io/introbook_vol1/pics/pics04/04_30_mapmovie_control.png)与旧版 Map → Map Movie。ChicagoCCA 选 und5，空帧后退到 77（第 20 条，6723），关闭 Loop 点播放先清空再从头走。暂停后勾 Reverse 不动位置，从第 1 名（第 43 条，35）反向点播放同样先清空。旧版 DataMovieDlg 的点击与定时器有不同的边界处理。Next 模仿点击时的空帧，连续播放保留全部有效记录，不复制定时器跳过最后一条的行为。

geoda_view_update 对已打开的单变量动画提供 movieAction，play、stepBack、stepForward、reset 需当前 revision，pause 单独调用。动作不保存进项目，恢复时停在保存的排名。visit357 通过桌面中文 Metal、浏览器英文、MCP 与 WebMCP，验证正反向重播、暂停、复位、手动前后步、播放中保存后重开暂停。命令约束与两端协议测试 3 项通过。证据 runs/phase357/reverse.png。

### 10.2　Category Editor 自动自然断点 · 阶段 358

[卷一图 4.17](https://lanselin.github.io/introbook_vol1/pics/pics04/04_24_catedit.png)。旧版从 ChicagoCCA 变形图选择 Map → Custom Breaks → Create New Custom，直接按 und5 命名，User Defined 继承 1107/1792/3025/4867。改 Natural Breaks 三类为 2062/4343，换 tot_pop 后再次点 Natural Breaks 为 29936/63170。

Next 从 Cartogram 继承断点和实际填色。生成新断点时编辑器与 geoda_custom_breaks(source=geojenks) 同用 Rust，naturalBreaks 默认 classic，可选 exact。自动模式换字段直接重算，手改后锁定。单类方案后续见 10.4。Rust classic_editor_chicago 与双端 visit358 通过，旧版人口计数 38/28/11、精确 40/26/11，手改 30000 并换回 UND5 得 77/0/0，工具创建固定方案并用于独立人口地图。runs/phase358/frozen.png 另发现嵌入对话框重复显示滑块。

### 10.3　共用一个垂直滑块 · 阶段 359

[卷一图 4.17](https://lanselin.github.io/introbook_vol1/pics/pics04/04_24_catedit.png)与旧版 Category Editor。tot_pop 选第二断点 63170，滑块到中点得 51661，越过 29936 后为 21868，单选自动移到第一个，分类改为 User Defined。Next 只创建一个滑块，避免嵌入地图时外层 CSS 显示隐藏滑块。按数据值连续调整，跨位时保留同一输入节点，手工输入仍校验严格递增。自动识别传入的经典顺序色带。

visit359 在桌面中文和 Web 英文核验滑块数量、范围、高度、方向、换位、应用到变形图，MCP/WebMCP 读取断点 21868/29936 和计数 26/13/38。截图 runs/phase359/slider.png。

### 10.4　一个类别和零个断点 · 阶段 360

旧版 ChicagoCCA 的 tot_pop 设 1 类，一根橙柱覆盖 77 条记录，范围 (-inf, inf)，无可编辑的断点，滑块禁用。Save Categories to Table 默认 Categories of tot_pop 和 CATEGORIES。参照[卷一图 4.17](https://lanselin.github.io/introbook_vol1/pics/pics04/04_24_catedit.png)的相同控件。

Next 只对自定义方案放开单类，MCP/WebMCP geoda_custom_breaks 用空 breaks 和一个颜色，标准多类分级仍需至少两类。Rust custom_single_class_ignores_missing_cells 验证有效值为 1、缺失留空和直方图标签。visit360 双端通过 UI 创建、应用主图、写表、同方案直方图与 DuckDB .gda 重开，77 个值都是 1。证据 runs/phase360/one.png。旧 XML 读单色方案的分支未单独回放。

### 11.3　直方图坐标轴、精度与单色高亮 · 阶段 361

参照[卷一图 7.5](https://lanselin.github.io/introbook_vol1/pics/pics07/07_05_histogramstats.png)、旧版 ChicagoCCA und5 的右键 View、Color、Histogram Classification 和导出项。开启 Display Statistics，七组 14/27/14/13/2/5/2，频数轴 0 到 25 每 5 一格。两处 Set Display Precision 分别默认 3 和 1 位、均不强制补零，单选第五组保留粉色，另六组淡化。

按 GenUtils::AxisScale 的量级取整频数，稀疏整数频数至少间隔 1，保留轴标题，移除柱顶数字和横穿柱子的网格线。单色和多色选择都保留原色。MCP/WebMCP 从 summary.axes 读 maximum、ticks、labels。visit361 双端验证默认刻度、选中 2 条、两个右键对话框独立控制 35.0 和 35.000、关闭轴和单色。另用教材峰值 212、126 核算刻度和小样本 4 条。见 runs/phase361/axes.png、singleColor.png。

### 12.2　围栏和纵轴刻度 · 阶段 362

参照[卷一图 7.8](https://lanselin.github.io/introbook_vol1/pics/pics07/07_08_boxplot.png)。旧版选 ChicagoCCA und5，右键 Hinge 1.5 / 3.0，View 下统计精度 4、轴 2，默认均不补零。核对纵轴、统计、颜色、状态栏、保存选择和图像项。按 BoxNewPlotView 和 AxisScale 以数据与围栏共同确定范围，调整中位线、端线和纵轴标题，跨期复用刻度逻辑，统计与分类沿用 Rust。

visit362 中文桌面与英文 Web 实点 Hinge，MCP/WebMCP summary.axes 回读。两端从 −1800 每 1700 到 6700，切换后 −5000 每 2000 到 7000，八个统计值不变，开启轴补零及隐藏轴通过。见 runs/phase362/axes.png 和 wide.png。跨期绘制代码也有变化，visit240 的 Oaxaca 三期、22 个上侧离群点、项目重开双端通过。

### 13.2　散点图刻度和原点 · 阶段 363

对照[卷一图 7.10](https://lanselin.github.io/introbook_vol1/pics/pics07/07_10_defaultscatter.png)和旧版 ChicagoCCA 的 und5 × a5_19。实开双列选择、右键两种精度与标准化。原值 X 从 −700 起每 1600 一格，Y 从 −2000 起每 4000 一格，标准化后两轴标签为 −2、−0.90、0.20、1.30、2.40、3.50。

沿用 ScatterNewPlotView 的 10% 留白和 AxisScale 取整，DblToStr 在非定点模式只省略整数小数位。保留原点虚线，移除额外网格，纵轴标题改为竖排。MCP / WebMCP summary.axes.x、y 返回范围、刻度与标签。visit363 桌面和 Web 原值回归斜率 2.266、标准化 0.878，切换 LOWESS、自由纵横比及强制三位精度通过。见 runs/phase363/{original,standard}.png。空分组继续显示缺失值，避免把不可估计的系数当作零。

### 15.2　气泡图坐标和原点虚线 · 阶段 364

旧版 ChicagoCCA 实选 und5、a5_19、a65_74、a75_84。参照[卷一图 8.7](https://lanselin.github.io/introbook_vol1/pics/pics08/08_07_bubbledefault.png)，实开分类、View 精度对话框、气泡大小滑块（Reset 回 0），再切换标准化。与第 13.2 项相同的两轴，原点虚线覆盖重叠气泡。

共用散点图刻度，按正方形居中，底层 Rust 继续按总体标准差计算半径、样本标准差计算两轴。桌面及 Web 的 visit364 实点标准化，校验 MCP/WebMCP summary.axes、分类 0/8/37/21/8/3，调整半径及轴精度，关闭原点虚线后 PNG 变化，见 runs/phase364。复看截图发现同色重叠失去轮廓，下一项复核。

### 15.3　气泡相交、轮廓和联动选择 · 阶段 365

对照[卷一图 8.8](https://lanselin.github.io/introbook_vol1/pics/pics08/08_08_bubblesize.png)和旧版 ChicagoCCA。点重叠区可见多个彩色气泡，画小矩形仅触及大红气泡边缘就会选中，再点重叠区红色淡出。旧版状态栏显示 #selected=1 与画面不符，按 TemplateCanvas::UpdateSelectionCircles 的逐圆相交和反选逻辑。Next 保留原色和半径，轮廓加深，保留已有 Shift 加、Alt 减、Ctrl/⌘ 切换。

复用 cartogram 圆形命中逻辑。最多 1000 行时 geoda_analysis_rows 返回当前 CSS 像素 canvasCircle，MCP 与 WebMCP 新增 geoda_bubble_select。resize 后应重读坐标。visit365 WebGPU 中文桌面 850×568、英文 Web 718×519，分别按画布计算预期键。点、圆、线、矩形分别命中 13/26/17/24 和 14/29/22/28，逐键通过。验证再次点击清空、过期版本拒绝、PNG 轮廓开关、无主题和半径减半。首次测试修正坐标参数解析和等待 GPU 初始化。两项工具注册测试通过，工作区 75 项，地图 10 项。multivariate20 对 570 个旧版半径最大绝对误差 8e−15。见 runs/phase365/overlap.png。

### 12.3　箱线图 WebGPU 与 PNG 端线 · 阶段 366

阶段 362 对照旧版两种 Hinge 和图 7.8 后，交叉检查发现 GPU 上传路径仍用半箱宽的端线。现在与 Canvas 导出共用 boxSegments，端线长度是中位线的 2/3。distribution.mjs 补齐绘图模拟器的旋转方法，并对两套实际 GPU 缓冲区逐段量长。Oaxaca 原生与 Wasm 570 行、六种分布和八组双向选择通过。见 runs/phase366/distribution19.json。

### 16.3　三维视图平移、右键缩放 · 阶段 367

旧版实开 ChicagoCCA 的 und5、a5_19、a65_74，Data 和 OpenGL 选项卡、右键及 Options 三种颜色。参照[卷一图 8.12](https://lanselin.github.io/introbook_vol1/pics/pics08/08_12_3drotate.png)。旧版自动操作接口无法拖动右键或同时按两键，按 3DPlotView::OnMouse 和 Geom3D::Arcball::mouse_drag，实现左右键同按平移，右键下拖放大、上拖缩小。沿用 Next 缩放范围和透视投影，增设中键平移，保留滚轮和静止右击菜单。

visit367 中文桌面和英文 Web 在真实窗口分派指针事件，右拖 32 px 缩放到 1.292，再平移 (+63,−39) px，确认不唤起菜单、无旋转、不改选区、原地右击仍有菜单，PNG、.gda 恢复及复位通过。MCP/WebMCP geoda_view_update 的 pan 为 [向右,向下] 占窗口宽高比例，各在 [−1,1]，越界拒绝。两项工具与窗口边界检查通过。见 runs/phase367/camera.png。

### 17.2　平行坐标图全部移入和长轴序列 · 阶段 368

实开旧版 ChicagoCCA，Exclude → >> → OK 后出现密集重叠，右键 View → Statistics。参考[卷一标准化图](https://lanselin.github.io/introbook_vol1/pics/pics08/08_16_pcp_standard.png)保留每轴的范围、均值及样本标准差位置。Next 支持 2–512 个不同变量，每段至多 32 轴，相邻段保留一根共同轴。完整记录筛选、标准化尺度和 Rust 统计都用全轴。MCP 和 WebMCP 用 axisPage 指定段号（1 起），summary.axisRange 返回从 0 起的起止下标（不含 end）和总段数。PNG 只导出当前段。

visit368 实点全部移入，中文桌面与英文 Web 都从 209 列、77 行得到 7 段。切第 2 段、键盘移动 CARPOOL、验证 56 px 间隔、拒绝第 8 段、末段 187–209 轴标准化、导出高度 2594 / 1297、重开和缩回 4 轴通过。Web 首次驱动提前查询窗口，修为等待选择器。parallel-coordinates-pages.mjs 穷举所有支持的轴数，确认每对相邻轴只出现一次，矩阵仍保持原上限。见 runs/phase368/second.png。

### 18.3　十分位条件图 · 阶段 369

- 旧版 ChicagoCCA 条件散点图按 UND5 和 A5_19 分组，横纵轴右键 Bins Breaks → Quantile 均可选 10，X 为 A65_74，Y 为 A75_84。参考[教材图 8.15](https://lanselin.github.io/introbook_vol1/pics/pics08/08_21_condscat1.png)保留空格，高值在上。
- 共享 Rust 将组合上限由 64 提至 100，单轴仍最多 64 类。Desktop/Web 及 MCP/WebMCP 沿用相同分组和显示顺序。窗口可滚动，导出保留整个网格。
- runs/phase369 中英文双端通过。77 行分布在 38 个非空格，九个横向切点与旧版一致。第 10、9、91 格的斜率分别为 0.512、0.724、0.496。旧版小窗第 92 格首位难以辨认，按 O’Hare、Edison Park 两行独立计算为 169/9。第 93 格禁选，工具合选 91–93 得 8 行，PNG 及 .gda 重开逐格计数通过。

### 19.16.2　max-p 候选与搜索前后分区 · 阶段 370

- 回看[第二卷 §11.3](https://lanselin.github.io/introbook_vol2/max-p-region-problem.html) 422619 人下界地图。旧版 ChicagoCCA 载入四近邻对称并集，GAL 仅将首行键名 id 改为 area_num_1。再次核对 TOT_POP、WHITE、UNEMP，Min Region Size 10、Greedy、99、Z、Euclidean、指定种子 123456789。Run 后另存 CSV，按社区 ID 抽取 MX370 并与原输入逐行对齐。
- 旧版这次为 12/11/11/11/11/11/10。独立调用 tests/reference/maxp_constraints.py 的 4052f761 C++ 实现，按 maxp_growth.py 采集构造和搜索（Boost 1.90，单线程，见 runs/phase370/cpp.log）。旧版导出和 C++ 的 77 行图例编号完全相同。未确定阶段 277 当时 7×11 的原因，未为此修改 Rust 算法。
- MCP/WebMCP geoda_cluster_rows 接受开启 inspectGrowth 后的一基 finalist，返回两阶段种子、代价、beforeSearch、afterSearch 与 reassigned。按构造编号比较变动，cluster 和 category 仍按获胜地图编号。保留原零基 winningIndex，新增与界面一致的 winningFinalist。切换较少候选的结果时避免越界，记录分页使用语言包。
- runs/phase370 中文 Electron/Metal、英文 Chromium/Wasm 均通过。99 次构造中 5/6/7 区分别 10/55/34 次。34 个候选的最终区内平方和与 C++ 差均小于 1e−8。第 20 个候选从 155.310651 降到 119.702376，15 行变动，搜索前后各 77 行及最终地图编码均吻合。筛选分页、无效候选和界面 60+17 翻页通过。

### 22.1.20　单变量 Local Moran 的独立散点图 · 阶段 371

- 旧版 Chicago370 对称权重与 TOT_POP，对照[第一卷图 16.2](https://lanselin.github.io/introbook_vol1/local-moran.html)的两张地图，在 What windows to open? 额外勾选 Moran Scatter Plot。Window 列出三个窗口，散点图右键有选区、精度、分组回归、线性及 LOWESS、随机化、颜色、状态栏和导出。Save Results 默认勾选 MORAN_STD、MORAN_LAG。
- 单变量子图接入同一个 Rust Moran 计算和双语独立散点图组件。仅选散点图时打开普通 moran，和地图一起打开时保留来源。MCP/WebMCP 可通过子窗 geoda_moran_results 分页、解析推断和写表，geoda_plot_image 读取 PNG。
- visit371 Desktop 和 Web 都得到 0.374064609，轴界 ±3.50，与旧版一致。77 行标准值乘滞后值与局部统计量逐行相符，解析推断一致。右键保存默认项、象限联选、三窗重开、仅开散点图和实际写两列通过。独立子窗显示选项的项目恢复见 22.1.22。

### 23.7　Save Space-Time Table 到 PostgreSQL · 阶段 372

- 对照[第一卷 §9.2](https://lanselin.github.io/introbook_vol1/time-editor.html)。在旧版 ChicagoCCA 勾选 2000_pop、2010_pop，两次右箭头建立 pop 组，Save Space-Time Table/Weights 从灰色转为可用。另存窗口的 Database 有类型、主机、端口、实例、用户、密码、表名。Cancel 保留分组。只导出属性表，无须 CRS。
- Desktop/Web 增加 File / Database，复用原有 PostgreSQL 连接面板和事务建表，STID 为主键。已建立活动权重时可继续保存 GAL。geoda_time_table 的 format=postgis 打开预选窗口，不收凭据、不直接写库。Web 需本地启动器显式开启 --create-tables。补齐导出时数据变化提示的缺失引用。
- visit372 / verify372 在一次性本地实例逐行读回两端各 1710 行，验证连续编号、选区、时间、三列哑变量、570 个缺测及首行两期值。未分组及带分页的数据库请求均被拒绝。未连接远程服务器，Oracle 和 MySQL 仍未验证。

### 24.4　Averages Chart 的数据库输出 · 阶段 373

- 对照[第一卷 §9.4](https://lanselin.github.io/introbook_vol1/treatment-effect-analysis---averages-chart.html)双重差分设置图。旧版 pop 组的 Save Dummy 进入 File / Database。两期不同且勾选 Save Test Results 时运行回归，确认 Yes 同样可选 PostgreSQL。Cancel 返回原图。
- Desktop/Web 的两种另存均保留预览。geoda_averages_panel 传 format=postgis 可打开对应窗口，results=true 包含拟合与残差。凭据与创建按钮留在本机界面，建表成功后移除凭据，已打开的另存窗口拒绝其他工具请求替换。Web 需本地启动器显式启用建表。
- visit373、verify373 在临时 PostgreSQL 检查两端各两张新表，每张 1140 行。按 ALTID 1807–2616 对 Oaxaca 分组，独立重算 2000 与 2020 年的四组均值，逐行核验观测键、时期、哑变量、交互项，预测及残差误差小于 1e−9。未在远端或 Oracle、MySQL 上验证。

### 1.8　KML 文件夹分层 · 阶段 374

- 参考[卷一 §2.2 文件类型截图](https://lanselin.github.io/introbook_vol1/pics/pics02/02_3_fileformats.png)。在旧版 File → New → Keyhole Markup Language 中打开测试用 Folders374.kml，Districts 一个面，Schools 三个点。旧版直接打开首层，地图显示一条记录。
- Next 单层沿用直接打开，多层预选首个有记录的层，并列出可选图层、数量、几何及 CRS。按最近的容器归属处理直接记录、嵌套、同名与空文件夹，不混合不同层的字段。两端的 geoda_connect_source 可预选 layer，文件仍由用户指定。最多 512 层，整份文档仍拒绝外部链接和线。
- runs/phase374 的 visit374 在中文桌面和英文 Web 核对首层 West 及预选 Schools。第二层保留 A & B、市中心、Lake 与整数 7、8、9。新嵌套和重名测试、原 kml-import.test.cjs 均通过。暂未扩展至 KMZ、线和制图样式，未专项验证多层文件作为叠加层。

### 1.9　SQLite 普通表与混合库 · 阶段 375

- 参照[卷一 §2.2 文件格式](https://lanselin.github.io/introbook_vol1/pics/pics02/02_3_fileformats.png)。旧版 File → New → SQLite/SpatiaLite 打开 Mixed375.sqlite，Layer names 的前 3 项是 towns、projected、Annual totals。选最后一个并点 OK，单独出现 Table，3 行 4 列。前导零、第二行空值、末行中文保持。
- Connect 两端共用只读内存 SQLite 副本，跳过空间元数据、视图、虚表和空表。空间图层仍交给 GDAL，普通表交给现有 Rust 类型化表导入。MCP/WebMCP geoda_connect_source 的 format=sqlite 可用 layer 提示预选，仍由用户选本地文件并确认。二进制字段不支持，沿用 CSV 空串视作缺失值的规则。单库 64 MiB，选中表最多 512 列、800 万单元格，不写回原库。
- visit375 中文 Electron、英文 Web 均通过。核对混合库三个选项和预选、纯属性库唯一选项、geoda_table_read 逐值比较、保存 .gda 再开，007、008、009、中文、负小数和 null 一致。见 runs/phase375。

### 1.10　GeoParquet 和 Parquet 表读入 · 阶段 376

- [第一卷 §2.2 文件菜单](https://lanselin.github.io/introbook_vol1/pics/pics02/02_3_fileformats.png)尚未列出 GeoParquet。旧版 File → New → Input file 实有该项。打开阶段 211 的 old211parquet.parquet，直接出地图，Project Information 有 2 行 3 字段、Mercator 米制边界，但 EPSG 标签为 4326。文件 PROJJSON 与原图层均为 3857。
- Desktop、Web 和 geoda_connect_source 新增 format=parquet。私有目录内由 DuckDB 读取，保留 Rust 支持的源坐标系，其他 EPSG 转 4326。去除元数据声明的 bbox 辅助结构列。标量表复用 Rust 表导入。限 64 MiB 文件、128 MiB 解压数据、10 万行及 800 万单元格。暂限单 WKB 几何列，未覆盖嵌套属性。
- visit376 中文桌面与英文 Web 通过。Classic 为旧版从阶段 207 的 projected 另存的文件，Next 和 Time 分别来自阶段 211 和 328 桌面输出。两端核对原版文本键 001/002、三列、EPSG:3857 和 WGS84 反投影误差 < 1e-7°，Next 两条记录的键与 ID 数值类型，以及 1,710 行非空间表的首条 STID、ID、TIME 与 Cars。样本和结果在 runs/phase376。

### 1.11　GeoArrow IPC 和 LZ4 · 阶段 377

- [卷一文件格式截图](https://lanselin.github.io/introbook_vol1/pics/pics02/02_3_fileformats.png)未列出 GeoArrow，旧版 File → New 的菜单实有此项。选择 old211arrow.arrow 直接打开地图。File → Project Information 为 Arrow、2 行、3 列和与 Parquet 一致的 Mercator 范围。
- geoda_connect_source 可设 format=arrow。共享 Rust dataset::geoarrow::read 给原生与 Wasm 同一入口，先核对文件块、缓冲区长度及解压预算，支持普通标量表、结构化点、面、多面和 WKB，走共享投影与行键校验。限制为 IPC 文件、LZ4 或未压缩、已知投影，不支持字典、流、Zstd 或线。Cargo 主站下载超时，从镜像取得两项依赖后逐项核对锁文件校验值并离线构建。
- runs/phase377 的 rings_and_bounds 核对多边形、截短 WKB 与错误投影。visit377 Chromium 一次通过，桌面驱动取不到外层 format，移出窗口取值闭包后单独通过。旧版 LZ4 点层为 3857，001/002 保留，反投影误差 < 1e-7°。Next 导出的 WKB 两点行键及数值 ID 一致。阶段 328 的非空间表 1,710 行，首条 STID、ID、TIME、Cars 与 Parquet 相同。

### 1.12　Project Information 文件来源与坐标范围 · 阶段 378

- 实开旧版 File → Project Information，12 行信息、OK 返回原图。对照[卷一图 3.3](https://lanselin.github.io/introbook_vol1/pics/pics03/03_3_newcrs.png)中的 PROJ.4。保留数据源坐标边界和 WGS 84 边界两组读数，原坐标范围由 Rust 逐顶点反算，避免只转换外接框两个角。源坐标系以文件定义为准。
- 桌面独立窗口显示经本地文件选择取得的路径，Web 和 geoda_project_info 只返回文件名。文件来源按会话和图层记录，保存项目后保留当前数据源，重新打开内嵌项目时来源为该项目。未提供来源名称时显示不适用，浏览器保存只记录请求的下载名。文件路径不写入 .gda。
- 中文 Electron 和英文 Chromium visit378 核对 Parquet 两个点、EPSG 3857、PROJ.4、4 个源坐标极值（误差 < 0.0001 米）、双语标题、工具未泄漏路径，以及 .gda 保存前后和重开后的来源。截图发现长路径使确认按钮被截断，改为仅滚动字段区，加按钮可见性断言，中文按钮改为单行。证据 runs/phase378/information.png。

### 3.6　Save Project 和工具预填 · 阶段 379

- 旧版临时 Arrow 层实开 File → Save，未编辑时无提示。Save Project 先询问 Create Project File Now?，Yes → Untitled.gda，取消后留在原地图。Save As 的 Database 页仅看到表名、连接、CRS 和项目复选框，没有追加模式。对照[卷一图 2.26](https://lanselin.github.io/introbook_vol1/queries.html#saveselected)单独另存选区的工作流和 GeoDa.cpp 的 OnSaveProject / OnSaveAsProject。
- File → Save Project… 合并说明与文件名，Desktop 独立窗口后接系统选择器，Web 确认后下载。两端 File → Save 与工具栏均保留快速保存完整 .gda 的行为，避免用项目内容覆盖外部数据源。MCP / WebMCP 新增 geoda_save_project，禁止路径，只打开预填面板，不触发写入。
- 中文桌面和英文 Web 的 visit379 验证菜单、取消、路径拒绝、工具预填 Guerry379.gda、实际保存 DuckDB 和重开 85 条。截图发现桌面继承工具栏的窄按钮尺寸，改为自适应并加入两端按钮可见性检查。两项工具合同测试通过，76 个工作区工具、10 个地图工具。见 runs/phase379。

### 3.7　普通表 Save As 与 Save Selected As · 阶段 380

- 旧版先前实开 Annual totals 普通表及 Save As 的文件与数据库页。对照教材第一卷图 2.26 和 `DialogTools/ExportDataDlg.cpp` 的 is_table_only 分支，普通表去掉要求几何的格式。阶段 381 解锁后补测发现，该 SQLite 表实开 Save As 却仍列出全部 13 种格式和 CRS。Database 默认 PostgreSQL/PostGIS。无选区点 Save Selected As 提示 Please select features first。Next 按实际几何能力筛选格式，保留这项差别。
- 两端的普通表现在可保存 CSV、DBF、ODS、Arrow、Parquet、SQLite、FileGDB，也可向 PostgreSQL 新建表。Desktop 中文和 Web 英文测试由 MCP / WebMCP 的 `geoda_save_as` 预填，拒绝 Shapefile 和指定投影，需用户确认写入。
- `scenarios/table-formats.cjs` 从 SQLite 三行中只选后两行，`read_table_formats.py` 用 GDAL 独立回读两端新增四种文件，psql 查临时库的两张表。均无几何，行键、前导零、中文、空值和负小数一致。截图 `runs/phase380/table.png`。

### 3.8　快速保存与文件冲突 · 阶段 381

- 旧版实开 SQLite 普通表的 Save Project，Yes 后是 Untitled.gda，Cancel 留在 Annual totals。与[卷一图 2.26](https://lanselin.github.io/introbook_vol1/queries.html#saveselected)的选区另存分开。Next 仍将原始数据嵌入项目，不改写外部数据文件。
- 桌面打开或保存 .gda 后，工具栏快速保存会在系统选择器中定位原路径，保留覆盖确认。检查打开时和选择后文件版本，在 DuckDB 写入和读取校验后再核对一次。新文件用同目录硬链接排他发布，目标卷须支持硬链接。对已有文件的检查不能代替跨进程锁。Web 仍下载副本，MCP / WebMCP 不接收和返回绝对路径。
- project-target.test.cjs 验证符号链接、旧 XML、.wal、外部变更与晚到同名文件保护，覆盖双语冲突消息。visit381 英文 Electron/Metal 实测 Guerry 保存、重开、再次确认替换、模拟外部更改、拒绝覆盖后 85 行仍可读取，MCP 仅见文件名。系统选择器由测试驱动代选临时路径。Web 下载逻辑未变，沿用阶段 379。

### 4.3.1　Special 的单期与跨期目标 · 阶段 382

- 旧版打开临时 Oaxaca 时间项目。参照[卷一图 2.21](https://lanselin.github.io/introbook_vol1/pics/pics02/02_18_calculator.png)，图中为双变量页，Special 页以实机为准。Result 的 p_CAR 默认 all times，切换 2010 和 ENUMERATE 后回显 p_CAR (2010)。未对旧版项目应用覆盖。FieldNewCalcSpecialDlg.cpp 在每期复用编号，按时期连续取随机数。
- Next 将时间组和普通列分开，复用预览、确认和按键匹配。组写入跳过空位，最多 100 个有效期、100 万个单元格。Rust 复核时期、目标顺序、旧值、行键与受保护列，整组以一次 Arrow 表更换提交并可用 Table Undo 撤销。geoda_calculator 加 resultGroup 预览，重复组名为 confirm 才写入，禁止同时使用分页或 field。geoda_table_preview 同时返回各期新旧值。
- visit382 中文 Electron 和英文 Chromium 核对单期预览、切换失效、组名确认、3×570 个编号、固定种子 382 均匀随机预览与写入、两次整组撤销。首行旧值 2.962962963、11.71875、7.87037037，编号均为 1。截图 runs/phase382/table.png。此处覆盖 Special，单列整数转换另核。

### 4.3.2　Special 的随机数与整数目标 · 阶段 383

- 在旧版 Special 的 Add Variable 实选 integer 后关闭，重开计算器仍是 ENUMERATE，切回 NORMAL RANDOM 默认参数 0 和 1.0。对照[卷一变量属性图](https://lanselin.github.io/introbook_vol1/pics/pics02/02_17_variableprops.png)和 FieldNewCalcSpecialDlg.cpp 的整数分支。旧版按系统时间初始化静态引擎，本轮数值参照同一 Boost 分布的定种子 C++ 程序。
- 新的随机数默认使用共享 Rust MT19937 和 Ziggurat 正态抽样。固定种子时可选旧预览版 SplitMix64。MCP / WebMCP 的 geoda_calculator 增加 stream 和 integer，单列整型向零截断，已有目标按列类型处理。均匀随机转整数的结果全为 0。保留其余运算的整数精度保护。
- tests/reference/calculator_random.py 对比 0、383、4294967295 三个种子，各 15 万次，均匀逐值一致，正态最大绝对差 1.85×10⁻¹⁴。visit383 中文桌面和英文 Web 分别核对 Oaxaca 570 行两种抽样与 Boost、新建整型、覆盖、工具输出与旧流首值。日志和截图见 runs/phase383。

### 4.5.1　Univariate 与 Bivariate 的时间组写入 · 阶段 384

- 参照[卷一图 2.21](https://lanselin.github.io/introbook_vol1/pics/pics02/02_18_calculator.png)。旧版 Oaxaca 在 Univariate 选择 p_CAR (2010) = p_PHA (all times) 并点 Apply，提示结果也必须选择所有时期。Bivariate 输入 p_PHA (all times) 与常数 2，实看 p_CAR (all times) = p_PHA (all times) + 2。旧版保留组合框，Next 分开选择字段与常数。
- Next 把时期冲突提示前移，禁用预览。按期计算时支持双组对齐、固定列和常数。MCP / WebMCP 使用 geoda_calculator 的 resultGroup，x、y 传组名逐期取值，物理列名固定该期。Rust 以同一快照计算，提交时校验完整时间组定义和目标旧值，已有组不会追加新列。空白目标跳过，所需输入缺期则拒绝整笔写入。
- visit384 中文 Electron、英文 Chromium 均验证单期冲突、ASSIGN、双组差、固定 2010、界面加 2 后写 1,710 个值、工具原位取负、撤销和缺期保护。首行结果 3.103896104、4.675276753、96.29250892。截图 runs/phase384/table.png。

### 4.8.1　Spatial Lag、Rates、Date/Time 的跨期目标 · 阶段 385

- 旧版 Oaxaca 选 p_CAR 和 p_PHA 的所有时期，Spatial Lag 无权重 Apply 提示 Please specify a Weights matrix。Rates 选 Raw Rate、p_PHA 全期和固定 PTOT00，分母时间不可选。Date/Time 选择 p_CAR 全期写入目标，填 20201211162345，未向原表提交。参照教材的[空间滞后](https://lanselin.github.io/introbook_vol1/pics/pics12/12_06_lagincalc.png)、[率计算](https://lanselin.github.io/introbook_vol1/pics/pics05/05_05_ratescalculator.png)与[日期类型](https://lanselin.github.io/introbook_vol1/pics/pics02/02_19_editdate.png)。
- geoda_spatial_lag、geoda_rate_calculate 和 geoda_calculator 的 date 接入 resultGroup 预览和 confirm 确认。Rust 复用单期算法，对照键序。原生后台线程起初因缺少权重快照报错，改为仅在跨期计算需要时携带管理器。全期日期常量可写，某期完全不识别日期则不允许整组覆盖。当前时间组仍仅接收数值字段。
- visit385 两端通过，三期年份均为 2020。首行 4 个近邻为 20196、20260、20296、20359，三个滞后值 21.383189467、50.44420514025、81.9737987525 与独立均值一致。核对 2020 明细、含本身的空间率、界面应用滞后和工具写入 1,710 个原始率。Web 已通过后仅重测原生。见 runs/phase385。

### 4.9.1　Encode 还原东亚多字节文本 · 阶段 386

- 实测旧版 Table → Encode 展开 25 项，在 Oaxaca 选择 UTF-8 后回到地图。对照第一卷图 2.16 的表格菜单。Next 两端共用 Encode 的 29 种来源和 30 种目标选项。GBK、Big5、Shift JIS、EUC-JP、EUC-KR 按宿主解码表反查。歧义或无法恢复的字符阻止整列写入，GB18030 四字节仅作目标。
- runs/phase386 的单测、Electron 中文和 Chromium 英文通过。ChicagoCCA 表头右键预览并修复“上海”，geoda_table_encode 修复“日本”，拒绝有多个编码的 ∠。核对 77 个行键、人口和其余名称均未改变。

### 4.9.2　Setup Number Formatting 的系统默认值 · 阶段 387

- 对照第一卷图 2.16。旧版 Oaxaca 的 Table → Setup Number Formatting 对话框有 Decimal、Thousands、Reset to default、OK、Cancel。交换点逗号后点重置，旧版提示成功并关闭。Next 同步立即应用系统设置并关闭，不另弹确认。点号、逗号、空格和无分组按系统推断，其他分隔符回退为配对的点或逗号。保留首次原始显示、单列自定义样式与原始值。
- geoda_table_show 可带 separators 空对象打开，或同时传 decimal、thousands 预填并返回预览，用户点确定才保存自定义值。runs/phase387 在英文 Web 和中文桌面拒绝缺项与重复字符，核对取消、应用、表头右键重开、立即恢复、重新读取系统设置，21325 显示为 21,325，版本不变。首次桌面截图误选分析窗口，改取表格窗口后通过。

### 4.11.2　Merge 的 SQLite 属性表和图层选择 · 阶段 388

- 对照第一卷图 2.22。旧版在 Oaxaca 从 Table → Merge 打开 Records375.sqlite，单表仍显示 Layer names。再打开 Mixed375.sqlite，选 Annual totals 后回到 code、title、n、average 四列。经典版还列出部分内部表。Next 过滤系统表、视图和空间索引，Merge 列空间图层与属性表，空间连接仍只列几何。保留没有几何时禁用空间 Stack 的限制。
- geoda_table_merge 的 source=sqlite 可指定 layer，文件由用户选择。runs/phase388 中文 Electron 和英文 Chromium 实测单表取消、混合文件预选、确认及 Enter，3 项同时可见。修复初次截图中列表只高 27px 的问题并增加尺寸断言。临时 ChicagoCCA 的 007、008、009 三个文本键匹配，核对 77 行中的中文、数值、缺失值及其余 74 行空列。阶段 387 包签名、86 个工具加载及 75 份 Web 文件摘要通过。

### 4.11.3　Stack → Save As · 阶段 389

- 对照卷一图 2.22–23。经典版 Oaxaca 实开同一图层，Stack 默认切换为记录顺序且勾选复用同名字段，选 ID 点 > 和 Merge 直接到 Save As。查看格式和投影，取消后回到地图。Next 预览后可另存或添加图层，手动另存取消后保留预览，不自动改写当前项目。沿用 14 种文件格式与 PostGIS 目标。空间 Stack 仍要求两个同类几何图层。
- geoda_table_merge 可用 stackName、saveAs 和可选 epsg，拒绝同时 apply。两端首次工具另存时 SQL 编辑器被重建导致临时源表释放，改为保留本次会话。runs/phase389 中文桌面和英文 Web 实际读取两份 GeoJSON。ChicagoCCA 77 条加 2 条，按序得 79 条，按键匹配 1 条后得 78 条。逐行核对同键更新后几何不变、新面坐标、唯一编号和原人口保持不变。其他格式共用已有写出器，本轮未逐格式验证 Stack。

### 5.2.3　Create Grid 的数据库参考范围 · 阶段 390

- 对照第一卷图 2.14。旧版 Oaxaca 选择 shape datasource，再用连接页从 Mixed375.sqlite 选 projected，手填范围禁用，Create 打开米制 Mercator 的 Save As，取消后保留图层。Next 的参考文件增加 SQLite / SpatiaLite 和 GeoPackage，下拉只列空间图层，在隔离的 DuckDB 中对选定几何扫描原坐标范围，不载入项目。底层建格和投影仍由 Rust 执行。
- geoda_create_grid 传 referenceLayer 可预填图层名、行列数和另存格式，需用户选择本地文件，不接受路径或手填范围混用。runs/phase390 中文 Electron、英文 Chromium 均核对空项目 projected 的 3857 范围（与独立 Mercator 公式差 < 0.00001 米），实际导出 10×5 个 GeoJSON 单元，反投影边界差 < 1e-7 度。返回后切到 towns 为 4326。已开 ChicagoCCA 时另选 GeoPackage 的 cities，三个点范围正确，原项目版本不变。

### 6.10　Weights File Creation 的 Add ID Variable · 阶段 391

- 旧版实机 Oaxaca 与[教材图 10.10](https://lanselin.github.io/introbook_vol1/pics/pics10/10_10_rookcontiguity.png)。Add ID Variable… 弹出已有变量列表，默认 POLY_ID。重复 ID 提示后可改名，成功后自动选择新字段，再次进入可取消。按钮打开模态框，无独立右键操作。
- Next 用同一对话框，冲突时提前禁用提交。Rust 按源记录顺序从 1 编整数 ID，首列插入。只恢复发起窗口的创建参数。修正初始化收起表单和显示设置覆盖数字格式函数导致的矩阵窗口崩溃。
- visit391 在中文 Electron/Metal 与英文 Chromium 通过。ChicagoCCA 77 个整数逐行检查。新增 POLY_ID 后保留 Rook、阶数 2、名称 Rook391，取消再次添加，建成 658 条连接并显示直方图。MCP/WebMCP geoda_weights 的 addId 拒绝重复或冲突参数，生成 ID391 后原记录键不变，Queen 预览 394 条连接。

### 6.11　Block weights 与多字段分组 · 阶段 392

- 旧版 Oaxaca 和[教材图 10.10](https://lanselin.github.io/introbook_vol1/pics/pics10/10_10_rookcontiguity.png)。同一邻接页列出 Queen、Rook 和 Block。单击 Region 替换 District，⌘ 点选可同时选两项。Create 弹出 GAL 保存窗口，取消会回管理器。保存 OaxacaDR392.gal 后旧版提示成功并加载。
- Next 在邻接页和原距离入口共用可搜索的点击切换列表，空列表禁用创建。复用 Rust distance22 复合键矩阵及原项目格式。Next 可在写入项目前预览，导出文件仍由保存权重操作完成。MCP/WebMCP geoda_weights 支持 kind=block 与 fields，拒绝重复列、空列表、非整数数值和混用的距离或阶数参数。
- visit392 中文 Electron/Metal、英文 Chromium 均通过。保存旧版 GAL 的每个完全子图最小编号作为对照。两个平台分别从界面 District + Region 与工具反向字段顺序建矩阵，逐行核对全部 570 个邻居集合，30 组、11,984 条有向连接、无孤岛。

### 6.12　Precision threshold 与高阶邻接 · 阶段 393

- 旧版 Oaxaca 创建窗口与[教材图 10.10](https://lanselin.github.io/introbook_vol1/pics/pics10/10_10_rookcontiguity.png)。初始 0 不可输入。首次打开 About Precision Threshold 提醒注意单位和孤岛，确定后可编辑。取消勾选恢复 0，再次勾选不重复提示。Queen 与 Rook 互换保留阈值、阶数和 Include lower orders。输入框右击未见额外分析操作。
- Next 同步上述行为，保留 Suggest and Preview 与 Exact Match。空值与负数禁用预览和创建。geoda_weights 的 precision 动作只读，返回 Rust 建议值和 EPSG。Queen/Rook 创建和预览可指定 precision，阶数范围和 Rust 一致为 1–100。
- visit393 中文 Electron/Metal 与英文 Chromium 均通过，核对对话框样式、首开、重置、切换、预览、非法参数。Ceará EPSG 4326 建议 1e-8，工具创建 Queen 184 行 1000 条连接。手动输入 1e-7，二阶 Rook 含低阶 3040 条连接，工具预览与窗口创建的前 100 行邻居数一致。

### 7.9　率图 → Change Current Map Type → Custom Breaks · 阶段 394

- 旧版实机 Oaxaca 和[教材图 4.8](https://lanselin.github.io/introbook_vol1/pics/pics04/04_08_map_options.png)。Raw Rate pepov_10 / ppov_10 分位图为 142/143/143/142。右键 Create New Custom → New Categories Title → Category Editor，关联变量为分子 pepov_10，断点 26.5/43.4/61.2 应用到率后 570/0/0/0，仍是原率图。
- Next 默认在编辑器中以实际倍率下的计算结果为关联变量，另可手选原字段或已有方案。用 Rust 预览同一组行键、无临时列。方案快照随视图保存。原始率、EB、空间率、空间 EB 共用入口，Excess Risk 继续使用固定六档。MCP/WebMCP 通过 geoda_view_open、geoda_view_update 的 classification="custom:标题" 指定已有方案，不同时传 classes。
- visit394 中文 Electron/Metal、英文 Chromium/Wasm 实测原始率。默认四档与旧版相同，0.25/0.5/0.75 编辑器与结果均 65/213/235/57，改用旧版断点复现 570/0/0/0。倍率 100 全进末档。两图重开 .gda 频数一致，前 100 个率值不受分类改变影响。Rust 单测覆盖临界值、长度、错配和风险图拒绝。修正日期测试缺失的 manager 参数，两项通过。其他三种平滑率沿用同一分类函数，未在本阶段另跑。
- 阶段 393 本地候选包通过 69 个样例校验、签名检查、76 个工作区工具和 10 个地图工具加载，Web 校验 75 个文件。该包不含本阶段的率图修改。

### 7.10　从率图打开 Co-location Map · 阶段 395

- 旧版 Oaxaca 率图右键 Change Current Map Type → Co-location Map，参照[第一卷 §5.3.2 设置图](https://lanselin.github.io/introbook_vol1/pics/pics04/04_21_colocation_dialog.png)。Co-location Settings 列整数变量、18 套颜色、匹配值开关与色块。District 和 Region 无重叠时 OK 提示并保留选择。PM18U00 和 PF18U00 有 153、477 两项，确认后 Window 菜单仍列出原率图。新图右键含 Save Results、Connectivity 等。
- Next 率图右键新开设置框，与共址图侧栏共用字段和配色，未重叠提前提示，OK 禁用。固定底部操作区，列表可滚动，关闭不创建窗口。共享 Rust 计算共址值。主 Map 菜单仍从独立图侧栏开始，共址图的通用 Connectivity 菜单待补。
- visit395 通过中文 Electron/Metal 与英文 Chromium。两项各 1 行，取消 153 后保留 477，其他 569。18 套配色、改色、阻止取消最后一项、底部按钮边界、原率图 142/143/143/142 均已检查。MCP/WebMCP geoda_view_open(kind=colocation) 图例一致，geoda_colocation_save 逐行核对 570 条。

### 7.11　率图比较与教学说明 · 阶段 396

- 旧版 Oaxaca 右键 Rates → Empirical Bayes，确认事件和基数沿用原图，默认分位数，Save Rates 勾选 Rate 并预填 R_EBS。[教材第 6 章](https://lanselin.github.io/introbook_vol1/pics/pics05/05_09_smoothedmaps.png)的原始率与平滑率各用一个窗口。
- 保持两窗独立。原始率、风险、空间平滑比较和贝叶斯推导补充中英文。修正自定义方案标题误报分位数和独立断点，保留用户方案名。
- 阶段 396 真实 Electron 中文和 Chromium 英文通过。Ceará 的最小与最大基数为 3,720 和 2,591,188，原始率权重为 0.781612 和 0.999599。核对 18 行明细、后验均值和 MCP/WebMCP 的 geoda_analysis_rows、右键保存默认名。用 geoda_custom_breaks 和 geoda_view_open 另开空间率及原始率，按相同断点逐条验证两图各前 100 个值，184 行中 64 行改变分类。桌面测试按窗口内容定位源图，避免误读较晚创建的对照图。

### 7.12　主菜单共址图与保存编码 · 阶段 397

- 旧版 Map → Co-location Map 先弹设置，关闭返回已有的 Oaxaca 率图。结果窗右键 Save Results 弹出勾选 Coloc Indices 的对话框，默认 CO_I。对照[第一卷 §5.3.2 的变量与方案选择](https://lanselin.github.io/introbook_vol1/pics/pics04/04_21_colocation_dialog.png)。
- 两端主菜单在新窗口中先显示共址设置，确认后原位显示一张图，默认收起侧栏。右键保存支持取消、取消勾选、改名。恢复 .gda 和已配置的工具调用跳过对话框。MCP/WebMCP 的 geoda_colocation_save 默认 CO_I，重名仍拒绝。共址图打开、恢复、分页和保存上限对齐 Rust 的 50,000 行，单页仍至多 100 条，其他图限制不变。
- 阶段 397 真实 Electron 中文和 Chromium 英文通过。Ceará 的 zika_d、mic_d 产生 52/115/17 三组，关闭和取消不写入，界面保存后逐行核对 184 条。另用 Carjackings 的 District 与 Ward 在两端通过工具打开，保存并重开项目，末页 12 条，默认写表后逐行核对 1,412 条，其中 38 条匹配。未在本轮对 50,000 行做性能测量。

### 7.13　单变量和共址地图的 Connectivity · 阶段 398

- 实测旧版共址图右键 Connectivity。开启 Show Selection and Neighbors 后邻居填色可用，Show Graph 单独控制连线、颜色和三档线宽。旧版率图中选中时仅画出发边，清空后恢复全部边。核对 [图 10.24](https://lanselin.github.io/introbook_vol1/pics/pics10/10_24_conngraph.png) 和 MapCanvas::DrawConnectivityGraph。
- mapView、colocation 共享 Rust lisaGraph 的有向邻接表，重合往返边绘制一次。开启时固定权重名称，可切换或重置。MCP/WebMCP 通过 geoda_view_open/update 的 mapGraph 设置独立显示，依赖计入权重移除检查。悬停预览邻居不写入共享选区。选择和邻居保留分类填色，允许用户自行替换。
- 阶段 398 真实中文 Electron 和英文 Chromium 通过。Ceará 共址图 Queen 共 500 条边，选首行后 3 条边、3 个邻居，清空后恢复 500。独立地图 Rook 共 468 条边。验证禁用项、粗线、非法矩阵与线宽、Hide Map 联锁、.gda 双窗恢复及重置解除依赖。

### 7.14　率图的计算矩阵与连接矩阵 · 阶段 399

- 旧版 Oaxaca 经验贝叶斯率图右键 Connectivity → Show Graph，26 条选中记录时仅显示对应连线。单击空白后恢复完整图。对照[第一卷图 10.24](https://lanselin.github.io/introbook_vol1/pics/pics10/10_24_conngraph.png)。
- 五种率图的主结果窗口共用邻接菜单。仅在需要时由 Rust lisaGraph 返回质心，点、面和连线使用同一投影，缺失几何保留行号。MCP/WebMCP 的 mapGraph.matrix 独立于计算用的 weightsName，分析请求排除显示设置。深色外观调整菜单、选中行和默认线色，保留用户颜色。独立的原始率对照子窗口尚无此菜单。
- 阶段 399 在 Electron 中文和 Chromium 英文用 Ceará 测试。Queen 平滑配 Rook 显示，468 条连线全部在视域内。更新为 Queen 后 500 条，保存、重开 .gda 后 184 行键、值和分类与初始结果一致。桌面首次重绘触发静止指针下的悬停，仅返回 13 条边，改为移动指针才预览邻居后通过。

### 7.15　独立对照率图保存 · 阶段 400

- 旧版 Oaxaca 从 Map → Rates-Calculated Map → Raw Rate 新开分位数图，平滑图仍保留。原始率图默认不带连接线。右键 Save Rates 和 Save Categories 分别预填 R_RAW_RT 和 CATEGORIES，默认勾选。对照[卷一图 6.9](https://lanselin.github.io/introbook_vol1/pics/pics05/05_09_smoothedmaps.png)。
- 两端对照窗增加上述入口。通过窗口角色和版本取出对应结果，拒绝过期、未就绪、错误角色的保存请求。复用共享的逐键保存逻辑。MCP/WebMCP 用 geoda_rate_save 指向 referenceRate 窗口。
- 阶段 400 真实 Electron 中文和 Chromium 英文均核对两个对话框、初始值、取消勾选和关闭。取消保留源图和对照图，数据版本不变。桌面写率值，Web 写类别，分别与 geoda_analysis_rows 返回的 184 行键和结果核对。map-commands.test.mjs 新增窗口版本和写入来源断言通过。阶段 399 候选包已通过签名、69 个夹具、76 + 10 个工具及 75 个 Web 文件校验，未含本阶段修改。

### 7.16　对照率图独立连接图 · 阶段 401

- 旧版 Oaxaca 同时打开 EB 和 Raw Rate，后者右键 Connectivity → Show Graph 后 Hide Map 才可用，隐藏地域后保留分类图例和边。参照[卷一图 6.9](https://lanselin.github.io/introbook_vol1/pics/pics05/05_09_smoothedmaps.png)和图 10.24。
- 独立窗口复用共享 Rust lisaGraph，初始不继承父图的叠加。两端右键可换权重、显示邻居、调整样式。MCP 和 WebMCP 用 geoda_view_update 指向 referenceRate，仅接受 mapGraph，空对象复位。项目只保存窗口位置和经校验的设置。
- visit401 中文 Electron 与英文 Chromium 通过。Ceará 父图 Queen 500 边，对照窗切 Rook 468 边并隐藏底图，检查所有端点、无效权重、拒绝修改类别数、线条设置、.gda 重开、复位和 184 条原始率不变。单测确认夹带行键或状态矛盾的图设置被丢弃。截图 runs/phase401/reference.png。

### 8.5　变形图和联动地图直接保存选择 · 阶段 402

- 依[卷一图 5.9](https://lanselin.github.io/introbook_vol1/pics/pics04/04_28_cartogram.png)在旧版 Oaxaca 用 pepov_10 同时设置大小、颜色。右键 Save Selection，变量 SELECTED，选中和未选中默认 1 和 0，可独立取消赋值，默认不含邻居。取消再打开恢复默认。
- 两个窗口共用紧凑对话框，空选区也可打开，无需切到属性表。邻居按项目当前权重预览。直接保存只新增列，修改已有列仍需通过表格确认。支持小数和留空，复用 geoda_selection_save 的编辑逻辑和 Rust 选区版本检查。
- visit402 中文 Electron/Metal 和英文 Chromium/Wasm 均通过。ChicagoCCA 空选取消不改数据，联动地图预览 1+4，赋值 2.5，其余缺失，保留选中 1 条。逐键对照 MCP 和 WebMCP 写出的 77 行。更新 visit234 对应入口，在父窗直接保存 CART_HIT 也通过。截图 runs/phase402/save.png。

### 9.3　Animation 占位符与大于千行的单变量动画 · 阶段 403

- 参照[卷一图 5.11](https://lanselin.github.io/introbook_vol1/pics/pics04/04_30_mapmovie_control.png)。旧版 Oaxaca p_PJOB 从 2000 切 2020 后保持第一名，改静态字段 ppov_10 仍显示锁定的 2020、观测 190、20.200。旧版此例没有时间缺口。
- Next 时间组第一期为空时仍列出，并标出首个可用时期。空时期显示占位符并禁选。MCP / WebMCP summary.availablePeriods 列出可选下标，无效 moviePeriod 不改变窗口。单变量动画按现有 Rust 排序上限支持 50,000 行，旧双图仍限 1,000。
- visit403 中文 Electron 与英文 Chromium 均通过。Carjackings 1,412 行用 District 和 Ward 构造测试时间组，只有下标 1、3 可用。第 1,300 名切期、拒绝空时期、最后一帧选满、DuckDB 项目重开保留暂停位置、记录键和全选。未做五万行性能测量。截图 runs/phase403/movie.png。

### 10.5　跨期等距断点和时间缺口 · 阶段 404

- 旧版 Oaxaca 变形图 → Custom Breaks → Create New Custom，默认标题带 pepov_10。Assoc. Var. 选择 p_PJOB，2020 年 6 类等距前四个断点为 23.195、33.262、43.330、53.398。参照[卷一图 4.17](https://lanselin.github.io/introbook_vol1/pics/pics04/04_24_catedit.png)。
- 变量框和编辑器都显示起始时期为空的组并禁选缺失时期。跨期范围只向 Rust 传递实际字段。MCP / WebMCP geoda_custom_breaks 的 allPeriods=true 配合 source=geoequal，在所有有效时期取范围，按指定时期计数。返回 periodRange 和 availablePeriods。
- visit404 中文 Electron 与英文 Chromium 均通过。Oaxaca 人工设置 1990 和 2010 缺口，2020 单期与旧版四处读数一致。合并 2000、2020 范围为 7.272727273 至 83.62720403，核验全部 5 个断点，2020 计数 6、57、197、191、117、2。工具创建同一分类且拒绝缺失时期及不适用参数。截图 runs/phase404/ranges.png。

### 11.4 / 12.4　直方图和箱线图时间缺口 · 阶段 405

- 对照[卷一第 8 章直方图](https://lanselin.github.io/introbook_vol1/pics/pics07/07_02_histpov.png)和[箱线图](https://lanselin.github.io/introbook_vol1/pics/pics07/07_08_boxplot.png)。旧版 Oaxaca 选择 p_PJOB 和 2020 后直方图标题带时期，右键 Time Variable Options 控制同步。箱线图显示 2000–2020，具有标度和图数选项。
- Next 分组变量在第一期缺测时仍可选，空时期禁选，直方图右键增加独立时间子菜单。同步遇到缺口，提示缺测期及实际显示期。箱线图按有效时期取数据、计算坐标范围，保留原始时期下标。MCP / WebMCP 可读 summary.period、availablePeriods 和缺测时的 missingPeriod。
- visit405 在中文 Electron 与英文 Chromium 均通过。Oaxaca 测试组 1990、2010 缺测，2000、2020 中位数与旧版一致（43.1461 和 46.8921）。同步到 2010 仍提示保留 2020，重开 .gda 后同样，回 2000 恢复同步。570 条频数和单期浮动标度通过。截图 runs/phase405/held.png。

### 13.3　散点图保留时间差与有效数据对 · 阶段 406

- 实操旧版 Oaxaca，Independent Var X 和 Dependent Var Y 各选自己的时期，右键可独立同步和固定轴。Time Player 从 2000 前进一步，标题由 p_PJOB (2020) × p_PHA (2010) 变为 2010 × 2000。对照[卷一默认散点图](https://lanselin.github.io/introbook_vol1/pics/pics07/07_10_defaultscatter.png)。
- Next 选择框和右键菜单禁用占位符，两个轴同步时保留原始时间差。缺测期保留整对并提示，固定尺度只统计可配对的时期。MCP / WebMCP geoda_time_seek 与窗口使用相同规则，summary.missingPeriods 给出轴及零起点时期。
- visit406 中文 Electron/Metal 和英文 Chromium/Wasm 各验证 570 条观测的合成时间轴。D/C → B/A，在 C/B 因 Y 缺失保留 B/A 的斜率与尺度，.gda 恢复保留提示，随后回 D/C 时斜率与初始值相同。截图 runs/phase406/gap.png。阶段 405 候选版签名、69 个夹具、76 + 10 个 MCP 工具和 75 个 Web 文件通过，未含本次修改。

### 14.2　散点图矩阵的分期变量与保存选择 · 阶段 407

- 旧版 Oaxaca → Explore → Scatter Plot Matrix，按 > 加入 p_PJOB (2000)、(2020)，横纵轴分别标年。对照[教材图 7.16](https://lanselin.github.io/introbook_vol1/pics/pics07/07_16_scatplotmatrix.png)。重新聚焦矩阵后 Options 有轴精度、两项颜色、保存图片，没有时间联动。矩阵内保存选择是 Next 的便利扩展。
- 两端选择器按组列出所有有效期，已选列表、绘图区、估计表及悬停显示组名和年份。底层仍按原字段取数，MCP/WebMCP 的 geoda_matrix_cells 同时返回 fields 和 axisLabels。右键 Save Selection 复用 SELECTED 对话框和 geoda_selection_save 对应的表编辑。
- visit407 通过 macOS Electron 中文深色和 Chromium 英文。570 行的两个方向斜率分别为 0.299026 和 0.357425，均 p < 0.01。切至 2010 和重开 .gda 后结果不变。选择一个键后，分页逐行验证 1 个 1 和 569 个 0。截图在 runs/phase407。

### 15.4　气泡图四个时间选择与跨期刻度 · 阶段 408

- 对照[卷一图 8.7](https://lanselin.github.io/introbook_vol1/pics/pics08/08_07_bubbledefault.png)。在旧版 Oaxaca 将 X 设为 p_PJOB (2020)，Y 为 p_PHA (2010)，大小选 p_CAR (2010) 后颜色也变为该变量和年份。Options → Time Variable Options 有四项同步开关，名字相同时也分开，Scale Options 有两轴固定刻度。
- Next 为每个角色标注用途，按首个联动变量平移，遇空期整组保留并标注。原始单位可独立固定两轴，标准化时使用当期刻度。图例、轴、图下注释显示各自的年份。Save Selection 直接打开赋值对话框。MCP/WebMCP geoda_view_open / update 使用 syncFields（X、Y、大小、颜色四个布尔值，常量大小也占一位）、timeScaleX/Y，summary 返回 axisLabels、timeLimits 和 missingPeriods。
- visit408 桌面中文和 Web 英文均通过。固定颜色为 2010、解除 Y 固定刻度、移动至 2010/2000/2000，570 行分组计数和 X 刻度不变。重开 .gda 验证四路标签与开关，打开并取消保存选择，经工具恢复联动和固定刻度。见 runs/phase408/lag.png。

### 16.4　三维图沿用变量和时间联动 · 阶段 409

- [卷一图 8.12](https://lanselin.github.io/introbook_vol1/pics/pics08/08_12_3drotate.png) 和本机旧版实开。气泡图后从 Explore 新建 3D Plot，三个列表预选 p_PJOB (2020)、p_PHA (2010)、p_CAR (2010)，Data 标年。Options 中三色和三个同步项，关掉 Z 同步。旧版 Time Player 调到 Time Editor，未观察到这次手动单步，联动边界另按 C3DPlotCanvas::TimeChange 核对。
- 两端新建气泡图或 3D 时，从当前工作区最近打开且仍在的三字段气泡图或 3D 取草稿，仍显示对话框，恢复和显式工具配置优先。Next 右键也可保存选择。geoda_view_open / update 支持三项 syncFields，geoda_time_seek 依首个同步轴对齐并保持间隔，空期不提交错误字段。
- visit409 中文桌面、英文 Web 均通过。验证沿用三变量，右键取消 Z 同步，Y 空期保留整组，下一有效期保持 X/Y 间距、Z 固定和 X-Y 投影，.gda 重开，MCP/WebMCP 重联三轴并限制起始期。570 行。见 runs/phase409/held.png。

### 17.3　平行坐标图逐轴时间选项 · 阶段 410

- 参照[卷一标准化图](https://lanselin.github.io/introbook_vol1/pics/pics08/08_16_pcp_standard.png)。旧版 Oaxaca 实际 Exclude 列出各个物理时期。逐次加入 p_PJOB (2000/2010/2020)，一轴不能确认，二轴可确认。Options 有三个同名同步项。Save Selection 默认 SELECTED、1、0 和不包含邻居。
- 两端变量列表、画布、图例、离群按钮和操作柄显示组名与时期，时间菜单分轴标明年份，保存选择使用图内对话框。geoda_view_open/update 的 syncFields 与轴一一对应，重排或删减保留开关，geoda_time_seek 按联动轴的间隔移动并跟随分类字段。和固定轴相撞时整组保留，summary.conflicts 列出冲突字段，避免创建无效的重复轴。
- visit410 中文桌面和英文 Web 通过。固定第二、三期，再用键盘上移第二期。时间移至 2010 触发冲突，工具缩至两轴后移至 2020，确认颜色对应 2020，另一轴仍为 2010。重开 .gda 后核对年份和开关，570 行。截图 runs/phase410/periods.png。

### 18.4　四类条件图的时间角色 · 阶段 411

- 旧版逐一实开 Conditional Scatter Plot、Map、Histogram、Box Plot。参考[卷一条件散点图](https://lanselin.github.io/introbook_vol1/pics/pics08/08_21_condscat1.png)。变量框与 Time Variable Options 顺序为横向分组、纵向分组、X 和 Y，后三种只有一个分析变量。箱线图实开 Save Selection，默认 SELECTED、1、0，未含邻居。
- 两端支持逐项选期、同步和窗口内保存选择，条件地图标题、图例、导出、条件图坐标与菜单标年。MCP/WebMCP geoda_view_open / update 按 fields 同序传 syncFields，仅列出有效分组。切图种、移除或恢复分组，按用途保留开关。
- visit411 中文 Electron 和英文 Chromium 通过。Oaxaca 四组联动中固定 p_CAR，9 格共 570 行，转单条件箱线图、9 组直方图，再转双条件地图，验证分面计数、年份、三个时间开关、取消保存选择、项目恢复和重新联动。桌面测试使用原生菜单，浏览器走工具栏。见 runs/phase411/map.png。

### 19.1.3　PCA 同组跨期连选、报告与重建 · 阶段 412

- 实开旧版 Oaxaca PCA Settings，点选 p_PJOB (2000) 后两次 Shift + ↓，三期一起运行。SVD、Standardize (Z)、Components = 2，Save 勾选 PC1 和 PC2。对照[卷二 PCA 结果图](https://lanselin.github.io/introbook_vol2/pics/pics20/20_03_pca_results.png)核对载荷与相关系数平方中的年份。
- 共享候选列表在保留点击切换的同时支持 Shift 单击和 Shift + ↑/↓ 追加可见区间，超上限整段拒绝。分析列表按时间组展开，可按原始列或组名和年份搜索。PCA 报告、得分、载荷、重建工作表及贡献图显示年标，实际计算与写表用原始字段。MCP/WebMCP 的 summary.inputLabels 和 geoda_pca_report 可读当次显示名。重建说明和载荷按钮补中英文，修正深色表头、得分条背景。
- visit412 在 macOS Electron 中文和 Chromium 英文均通过。570 行，特征值 1.768132、0.730595、0.501272，Kaiser 1、旧版建议 2、首次累计达到 95% 为 3。核对第一成分三个相关系数平方、得分逐项求和、报告、保存默认勾选与表头对比度至少 4.5。截图 runs/phase412/components.png。
- 本地候选 dist/GeoDa-Next-Teaching-412，深度签名校验、打包 MCP 76+10、69 份样本和 75 个 Web 文件校验通过。按工作区现有构建打包，未安装，未对并行修改中的回归代码作验收。

### 19.2.6　MDS 分期、坐标轴和拟合诊断 · 阶段 413

- 运行旧版，参照[卷二图 3.3](https://lanselin.github.io/introbook_vol2/pics/pics21/21_02_mds_plot.png)。Oaxaca 选 p_PJOB 三期，经典度量、幂迭代、Z、二维，保存 AX413 和 AY413。View → Set Display Precision 默认 3、固定小数关闭，改 5 并勾选后 0.185、0.925 显示为 0.18487、0.92513，轴标签不变。
- MDS 和 t-SNE 共用经典刻度、命中坐标和独立精度对话框。图下注明年期，分组和比较列仍用原字段计算。中英拟合诊断支持从工具打开。MCP 与 WebMCP 的 geoda_view_open / update 支持 axisFixed、displayFixed 和 MDS inspectFit，summary.plotAxes 返回刻度和标签。
- visit413 中文 Electron/Metal 与英文 Chromium/Wasm 通过。570 行三期，取消轴精度、统计值改 5 位、保持 3 条选择、工具修改轴为 3 位并检查前三行坐标未变，保存重开 .gda 后还原。两端压力值 0.18486990847、秩相关 0.92513599944，和旧版五位显示的差均小于 0.00001。X 轴同为 −5.60 至 3.90，Y 轴镜像（旧 −4.10 至 2.90，新 −2.90 至 4.10）。保留 Rust 求解方向，秩相关末位差异待核。

### 19.2.7　MDS 显示单位和悬停读数 · 阶段 414

- [卷二 MDS 与 PCA 窗口](https://lanselin.github.io/introbook_vol2/pics/pics21/21_03_mdspcascat.png)。在上一项旧版结果上实测 Options → Data → View Standardized Data / View Original Data，坐标轴范围改变，压力、秩相关与保存的列名保持不变。画布右键仅有 Create Weights、Selection Shape、View、Color 和保存项，顶部多出 Data、Smoother 等。旧版状态栏列出鼠标附近的行号和坐标。
- 两端共用窗口菜单 Data 和已有 standardAxes 样本标准差显示变换。MCP 与 WebMCP 设置 standard，geoda_analysis_rows 另给 displayCoordinates，原始坐标、空间权重与写表仍使用 Rust 结果。悬停最多列出四个附近点。此处沿用 Next 的共用菜单，Data 也可从右键访问。
- visit414 中文 Electron/Metal 与英文 Chromium/Wasm 通过。逐点独立校验 570 行的两个标准分数，切回原单位验证指标和悬停清除，切回标准化显示后写表核对前五行。X 刻度 −4.2 至 2.8，Y 还原旧版方向后 −4.8 至 3.2。首次检查误将末刻度作为域端点，依据旧 GenUtils::AxisScale 修正测试后通过。

### 19.2.8　MDS 写表后的窗口与轴名 · 阶段 415

- 对照[卷二的幂迭代比较](https://lanselin.github.io/introbook_vol2/pics/pics21/21_05_mdsandpower.png)，旧版在 AX413、AY413 之外以相同三期变量关闭幂迭代，保存 MX415、MY415。Window 菜单切回第一张，标题仍为原列名。
- Desktop 和 Web 通过原窗口标识匹配已记录的分析设置，写入后恢复可恢复的窗口，来源图标题和坐标轴使用写入的列名。显示名作为当次保存的标签，旋转后隐藏，换输入重算时清除。工具 geoda_embedding_save 反序和取反均按轴号保存，负号表示原坐标和写入列的符号相反。刷新 epoch 与窗口 ID 后从 summary.axisLabels 读取。不改变 16 窗、自动重算规模及诊断设置的恢复限制。
- visit415 通过中文 Electron/Metal 与英文 Chromium/Wasm。ChicagoCCA 两张相同拟合，首张界面保存 AX415、AY415，次张工具倒序保存 MY415、MX415 并翻转第二轴，逐行核对 77 对，重开 .gda 后两套轴名独立，更新输入不保留旧名。首次读状态遇到写入中，检查已等待工作区切换。

### 19.3.3　t-SNE 回放帧保存和统计 · 阶段 416

- 对照[卷二图 4.4](https://lanselin.github.io/introbook_vol2/pics/pics22/22_03_tsne_coordinates.png)。旧版在 Oaxaca 用 ALTID、ppov_10、ppov_20 跑 320 次，拖回 257 保存 TX416、TY416。图窗沿用这两个名字，显示第 257 次、秩相关 0.750 和全程最终代价 0.481，另核右键权重、选择、精度、颜色、保存。
- Next 写表后恢复可重建窗口，名称只属于对应帧。切换时顶部迭代、秩相关和按第一坐标正负进行的联动选择均跟随帧，最终代价和最终邻居重合率单独标注。未求秩相关的回放采样帧显示空值，仍可用 Exact iteration 请求。MCP/WebMCP 用 captureIteration、geoda_embedding_save，summary 区分 rank、finalRank、finalOverlap 和 axisLabels。补齐中英文回放与分期选项。
- visit416 通过中文 Electron/Metal 与英文 Chromium/Wasm。相同变量和步数，Next 指定种子 123456789，两端 KL 0.45424567、257 步秩相关 0.78188592，与旧版数值不同，未证明初始化和邻居搜索一致。核对界面写表前八行、分组数与选中数、回放至终点再返回、工具单列反向保存保留另一轴。检查等待写表切换完成。

### 19.4.2 / 19.5.2　按年份选择聚类输入和约束总量 · 阶段 417

- 参照[卷二图 6.13](https://lanselin.github.io/introbook_vol2/pics/pics24/24_13_kmeans_varsetting.png)和[图 7.2](https://lanselin.github.io/introbook_vol2/pics/pics25/25_02_kmedians_summary.png)。旧版 Oaxaca 打开两个设置框，K Means 锁定 Euclidean、K Medians 锁定 Manhattan。Minimum Bound 勾选后等待选择，p_PJOB (2010) 和 (2020) 分别给出 2352.44 与 2670.29。旧版还提供几何中心权重，Next 暂由空间聚类入口承担。
- 界面按期显示候选、选中项、约束、中心表与报告，保留物理字段用于 Rust。普通数据启用约束后须选字段，保留 ChicagoSDOH 教材样本的 Pop2014 快捷默认。MCP / WebMCP 使用 boundField 和 bound，清空字段会解除下限。摘要提供 inputLabels 和 boundLabel。修正空 merges 数组误判成层次聚类，恢复约束总和、最佳起点、收敛与距离信息。
- visit417 实测中文 Electron/Metal 和英文 Chromium/Wasm。两种方法对三期 570 行用 k=2、12 个起点，组大小 338/232 和 302/268。10% 下限与旧版显示一致，选择与清除、结果标签和约束和数通过。另用独立数组检查两条摘要路径均保留 k，只有层次聚类返回合并树。

### 19.6.2 / 19.7.2　K Medoids 与 Spectral 的质心加权 · 阶段 418

- 旧版 Oaxaca 两个设置窗均从未勾选的 Use geometric centroids 启用 Auto Weighting、0–1 滑块、1.00 数值框和 OaxacaDR392 权重选择。K Medoids 滑到 45 时显示 0.45。对照卷二 [图 7.14](https://lanselin.github.io/introbook_vol2/pics/pics25/25_14_medoidsummary.png) 和 [图 8.4](https://lanselin.github.io/introbook_vol2/pics/pics25/25_18_spectral_k3.png) 的普通聚类结果。
- Next 从参数窗另开空间聚类设置，保留原结果，带入变量、变换、k、种子和适用的近邻、重启、迭代数。默认手动 1，点 Run 才计算。共享 Rust spatial21 使用 FastPAM/LAB/曼哈顿或 K-NN/欧氏/K-Means++，窗内说明限定，不能沿用任意普通聚类算法。分期变量显示组和期名。
- 阶段 418，中文 Electron/Metal、英文 Chromium/Wasm，ChicagoCCA 77 行，三个变量、k=4。两种方法均点开独立窗口，滑至 0.45，核对原结果仍在、实际权重和组数，再经 MCP / WebMCP geoda_view_open（scmeans、clusterMethod、spatialMode=manual、weight）重建。人数依次 25/24/16/12 和 30/22/15/10。证据 runs/phase418/{desktop.json,web.json,weighted.png}。仅比较跨端人数，未主张与旧版分区逐行一致。

### 19.8.2 / 19.4.3 / 19.5.3　层次聚类连接方式与 K Means、K Medians 质心设置 · 阶段 419

- 对照卷二 [图 5.14](https://lanselin.github.io/introbook_vol2/pics/pics23/23_14_variable_settings.png) 和[图 6.13](https://lanselin.github.io/introbook_vol2/pics/pics24/24_13_kmeans_varsetting.png)。旧版 Oaxaca 启用几何质心时显示 1.00、Auto Weighting 与 OaxacaDR392。Ward 锁定欧氏距离，切换 Average 后距离可选，质心保持启用。四种连接分别为 Single、Ward、Complete、Average。关闭后原图保留。
- 三个入口均保留原窗口，独立设置可重新选变量，带入聚类数、变换、连接与距离或搜索参数。加权 K Means 和 K Medians 说明固定初始化、距离及未继承的 PCA 和下限。共享 Rust spatial21 调用现有层次聚类，L1 按权重缩放各列，L2 按权重平方根缩放。MCP / WebMCP scmeans 的 clusterMethod=ward 接受 linkage 和 distance，Ward 拒绝曼哈顿。加权结果展示分区，尚无加权树拖拽切分。
- 阶段 419 中文 Electron/Metal 和英文 Chromium/Wasm，ChicagoCCA 77 行。0.35 时两端组数逐项一致，均值 29/19/18/11，中位数 23/22/18/14，平均连接 49/20/4/4，单连接 71/4/1/1，全连接 37/18/18/4，Ward 30/22/18/7。权重 0 的平均连接曼哈顿与普通结果逐对同簇关系完全一致。验证切换 Ward 还原欧氏及非法更新拒绝。证据 runs/phase419/{desktop.json,web.json,average.png}。

### 19.9.2 / 19.10.2　DBSCAN、DBSCAN* 与 HDBSCAN 年度变量和自动阈值 · 阶段 420

- 旧版 GeoDa 两个设置窗列出 p_PHA (2000)、(2010)、(2020)。Oaxaca Shift 连选三期，切换 DBScan* 后最小簇大小可改，标准化 Z、欧氏、4/4，Run 后显示 2.48284 并启用 Save/Show Map。旧版 DBScanDlg::OnSelectVars 用 GetMinThreshold 计算最近邻距离的最大值，树切割还允许回写。HDBScan 默认 10/10，三个标签页。对照卷一 [DBSCAN 设置](https://lanselin.github.io/introbook_vol1/pics/pics19/19_07_dbscan_settings.png) 和 [HDBSCAN 凝聚树](https://lanselin.github.io/introbook_vol1/pics/pics19/19_21_condense_tree.png)。
- Next 普通数据默认空选，保留 ItalyBanks 示例预设。选项与摘要显示组名和年份，summary.inputLabels 与原始字段一一对应。Rust thresholdOnly 在正式计算前只返回 max-min，界面显示建议值，手动值不随距离变更被覆盖，允许恢复自动。MCP / WebMCP geoda_view_update 的 autoRadius=true 与 radius 互斥。
- 只跑新增 Rust 距离预览测试，欧氏和曼哈顿均匹配实际计算。阶段 420 中文 Electron/Metal 和英文 Chromium/Wasm 均为 570 行，欧氏 2.482836771528813（与旧版显示精度一致），曼哈顿 3.2973468808746165。DBSCAN* 自动、普通 0.5、普通曼哈顿自动、HDBSCAN 10/10 的噪声数分别为 3、61、0、395。未核对旧版逐行标签。证据 runs/phase420/{preview.log,star.png,desktop.json,web.json}。

### 19.11.2–19.14.2　SC K Means、SCHC、SKATER、REDCAP 年度下限与权重入口 · 阶段 421

- 旧版 Oaxaca，SC K Means 与 REDCAP 勾选下限后等待选字段，p_PJOB (2010) 10% 为 2352.44，SKATER 的 (2020) 为 2670.29。SCHC 三期在同一列表，Ward 锁定欧氏。教材卷二 [K Means 权重](https://lanselin.github.io/introbook_vol2/pics/pics26/26_08_kmeans_wcont_chars.png)、[SCHC 变量](https://lanselin.github.io/introbook_vol2/pics/pics27/27_09_schc_dialog.png)、[SKATER 人口](https://lanselin.github.io/introbook_vol2/pics/pics27/27_20_skater_minpop.png)、[REDCAP 摘要](https://lanselin.github.io/introbook_vol2/pics/pics27/27_27_redcap_fit.png)。
- 两端从权重选择旁的 W 打开独立管理器。勾选下限不默认使用 ID，必须选一列且与最小区域人数互斥。候选列、报告及 MCP/WebMCP inputLabels 和 boundLabel 采用组名与年份，运算仍用真实字段名。修正区域表中连通分量误译为主成分。
- 阶段 421 中文 Electron/Metal 和英文 Chromium/Wasm，SCHC 打开再关闭管理器原结果仍在，468/56/46。三种约束算法的 10% 对应值均与旧版显示一致，按区求和还原两年的总数。SC K Means 连通修复后两区低于约束（1979.70、1206.18），保留原有警示。只运行新增路径，历史驱动更新了选择字段顺序。见 runs/phase421/{bound.png,desktop.json,web.json}。
- 上一阶段本地候选包 dist/GeoDa-Next-Teaching-420 包含截至 420 的源码工作树，含其他进行中的回归修改，未安装。codesign、69 个样本校验、打包 MCP 76+10 及 75 个 Web 文件校验通过。

### 19.15.2 / 19.16.3　AZP 与 max-p 的分期约束和小数下限 · 阶段 422

- 旧版 Oaxaca 选下限 p_PJOB (2010)，10% 为 2352.44，AZP 拖到 5% 为 1176.22。max-p 的 (2020) 对应 2670.29 与 1335.15，默认 Greedy、99 次。对照卷二 [AZP 初始分区](https://lanselin.github.io/introbook_vol2/pics/pics28/28_14_azp_initial.png)、[max-p 人口下限](https://lanselin.github.io/introbook_vol2/pics/pics28/28_28_maxp_12.png)。
- 用户选择的下限和百分比滑块保留小数，只有教材 Ceará 人口快捷预设保留书中整数。普通数据不预选分析列。下限、上限、初始分区与报告都标明年份，可从参数打开权重管理器。MCP/WebMCP 的 geoda_view_open/update 接受 boundPercent 加 boundField，拒绝同时传入绝对值或最小人数。逐页读取全部原始值，解析为实际 bound，项目保存实际下限。原有 Rust 分区算法不变。
- 阶段 422 中文 Electron/Metal 与英文 Chromium/Wasm 均验证 Oaxaca 570 行，AZP 两区 320/250，max-p 三次构造后 14 区。5% 分别为 1176.2192886896507、1335.145080753501，核对界面与命令逐区总数。截图审阅后补译成员数，将约束标题改为六位有效数字，悬停显示原值，zoning-limit422 独立渲染断言验证 1176.219 仍未达标。证据 runs/phase422/{desktop.json,web.json,limits.log}。

### 19.17.2–19.19.2　匹配、空间修复和验证中的分期指标 · 阶段 423

复开旧版 Oaxaca。Co-location 设置仍开着时，在主地图或 t-SNE 窗口点 Cluster Match Map 都会唤回原对话框，GeoDa.cpp 的 OnOpenClusterMatchMap 实际检查 ColocationSelectDlg。Next 保持窗口独立，匹配沿用 184 的单图。Make Spatial 可见 p_PHA 三期，Validation 列表有整数和文本字段，另有权重和确认、关闭。对照卷二 [12.10](https://lanselin.github.io/introbook_vol2/pics/pics29/29_10_clustermatch.png)、[9.13](https://lanselin.github.io/introbook_vol2/pics/pics26/26_13_makespatial_chars.png)、[12.4](https://lanselin.github.io/introbook_vol2/pics/pics29/29_04_validation_hierarchical.png)。

Next 在选择器、结果及 MCP / WebMCP 摘要中显示组名和期次，计算仍用实际字段名。数值指标提前按 Rust 的完整整数和 2–64 类限制筛选，比旧版 Make Spatial 更严格。验证保留文本候选，具体有效性由 Rust 判断。验证可直接打开权重管理器。

visit423 中文 Electron / Metal 和英文 Chromium / Wasm 通过。Oaxaca CATMAX10、20 共 570 条，两期共位图保持打开，匹配第 1 类 23 条，未匹配 547 条，单图。空间修复后 12 组各一连通分量，验证报告标注 2020，含 9 类，关闭权重管理器后验证及共位图均保留。证据 runs/phase423。

### 20.5　Moran 跨期同步、缺期与时空相关 · 阶段 424

旧版 OaxacaDR392 重开四个入口。单变量 p_PHA 2010 显示一条时间同步菜单。双变量 p_PHA 2010 与滞后 p_PJOB 2020、EB 同分子分母各有两条。差分默认 p_P614NS 2010 减 2000，无时间菜单。参考卷一 [图 13.13](https://lanselin.github.io/introbook_vol1/pics/pics13/13_13_morscat_brush1.png) 的刷选和坐标。旧版用完整时间组，缺期行为为 Next 扩展。

Next 单列和双列选择器禁用占位符。右键时间变量选项分别控制两期，MCP / WebMCP 通过 sync、syncSecond 和 geoda_time_seek 操作。跟随的两列保持相对期差，遇缺期或与固定列重合时保留原组合并提示。差分固定，局部结果的关联图继续由源窗口控制。时空相关、回归表和四列保存对话框补齐中英文和实际时期。

visit424 中文 Electron / Metal 和英文 Chromium / Wasm 均通过，Oaxaca 570 行四窗并存。B 缺期保留 A/B，C 联动到 p_PHA10 与 p_PJOB20，固定第二变量回 A 并重开 .gda 后仍为 p_PHA00 与 p_PJOB20。D 单变量 I=0.28606363535，99 次置换 p=0.01，与独立同种子计算的均值及 p 一致，EB 0.26802138820，差分 0.27889133288。见 runs/phase424。

### 21.5　相关图时期与距离散点图跨期多选 · 阶段 425

旧版 Oaxaca 实开 Space 两入口。相关图单选 p_PHA，Time 由 2000 改 2010，Apply 后关闭参数，标题仍为 2010，Options 有 Change Parameters、LOWESS、View、Save Results。距离散点图末尾三期分别列出，Shift+↓ 同选 2010、2020，默认欧氏距离，最大距离 2.22995，标题 148,104 个点。教材卷一 [参数](https://lanselin.github.io/introbook_vol1/pics/pics14/14_13_correlogram_parms.png) 与 [平滑图](https://lanselin.github.io/introbook_vol1/pics/pics14/14_17_smoothed_dist_scatplot.png)。

Next 相关图按组选择并禁止空期，散点和坐标列按期展开。MCP / WebMCP 摘要提供 inputLabels、coordinateLabels，字段名保持物理列。新开窗口默认欧氏距离，地理坐标单位提示为度，可切换弧距。已保存的项目沿用其原距离单位。

visit425 中文 Electron / Metal 与英文 Chromium / Wasm 通过。Oaxaca 570 个质心，2010 相关图 10 组、162,165 对。跨期散点图切换全局时间保持两期，Rust 截断值 2.22994916865386，最后一对距离 2.22989754001977，实际 148,104 对。另用 Shapely 独立计算全部质心的两两欧氏距离，中点 2.22994916865382，同计数。见 runs/phase425。

### 22.5.3 / 22.6.2　局部分析联动缺期、固定列重合与条件轴 · 阶段 426

旧版 Oaxaca 双变量局部 Moran 选 p_PHA 2010 与 p_PJOB 2020，可选显著性、聚类、散点；多变量 Geary 用 Shift+↓ 选 p_PHA 2020 与 p_CAR 2000，可选显著性、聚类。两图标题均保留两期，Options 下分别有两条时间同步。对照卷一 [双变量局部 Moran](https://lanselin.github.io/introbook_vol1/pics/pics17/17_05_bilocalmoran.png) 和 [多变量 Geary](https://lanselin.github.io/introbook_vol1/pics/pics17/17_09_MultiLG_01.png)。

Next 使用共享的相对期差规则。时间轴缺期或移动列与固定列重合时整组保留，不将空列提交给 Rust。条件轴独立跟随。主图、显著性及条件图提供双语提示和 MCP / WebMCP 摘要 missingPeriods、conflicts。旧版实测使用完整时间组，空期提示为 Next 扩展。

visit426 中英文 Electron / Metal 及 Chromium / Wasm 通过。Oaxaca 570 行，99 次置换。Housing 在 B 缺期，双变量保持 A/B，随后恢复 C/D。多变量 Geary 固定 p_PHA20，验证移动至重复字段以及 Jobs 在 A 缺期。局部 Moran 条件图同时报告分析列和 X 缺期，D 两轴恢复。见 runs/phase426。

### 22.7.2 / 22.8.2　局部连接计数与分位数的分期选择 · 阶段 427

旧版 Oaxaca 实开五个入口。一元 Binary Variable Settings 用独立时间框，选连续 p_PHA 后提示应为二元字段并退出。二元有两个时期框。共位和分位数按期展开。单变量分位数默认 5、1、QT，多变量 5、1、QT1，有增删箭头和 No co-location。参考卷一 [一元](https://lanselin.github.io/introbook_vol1/pics/pics18/18_02_localjc_blkhisp.png)、[共位](https://lanselin.github.io/introbook_vol1/pics/pics18/18_05_coloc_localjc.png)、[分位数](https://lanselin.github.io/introbook_vol1/pics/pics18/18_06_quantlisa_ch5.png)。

Next 二元列表保留预先过滤，增加每列独立的时间选择器，区分占位符和非二元时期，交换时携带期次。其他三种列表按时间组展开。标题、导出及 MCP / WebMCP 摘要 inputLabels 使用显示期次，指标地图和邻居检查提供中英文。

visit427 中文 Electron / Metal、英文 Chromium / Wasm，用 ChicagoSDOH 原字段人工构造含缺期和连续值的测试组。双变量切换时期检测出 167 条重叠并阻止运行，改选、交换再还原为 Hisp、Blk，六近邻四档计数 790/0/1/0。一元 651/30/42/68，共位 716/31/20/24，多变量分位数 790/1/0/0。见 runs/phase427。

### 22.9.8　邻居匹配分期、连接图保存选区与导出 · 阶段 428

旧版临时 Oaxaca 实选 p_PHA 2010、2020，默认六邻居、欧氏距离、Z 标准化。Run → Save Results 默认 card / cpval，Close 回设置，填新列 CARD428、CPV428 继续后出图。Options 有保存局部匹配权重、选区邻居、边色及形状工具。对照卷一 [邻居匹配基数图](https://lanselin.github.io/introbook_vol1/pics/pics17/17_15_localneighbormatch_card.png)。

Next 主图、地理及属性连接图标题、布局图例和 geoda_neighbor_match 的 inputLabels 显示实际期次。主图和子图右键 Save Selection 共用所属窗口的保存对话框，桌面验证子窗类型和版本。保留可选的免写表预览。

visit428 中文 Electron / Metal、英文 Chromium / Wasm 通过。两个版本基数 0/1/2/3 均为 494/70/5/1，与旧版一致。工具选择基数 2 的 5 条，两个子图分别由 geoda_lisa_map 导出 SVG 并检查分期图例与选中标记。从连接图保存 SELECTED，逐行检查 570 条、概率范围及选中标记。未操作系统文件选择器。见 runs/phase428。

### 23.8 / 21.6　相关图跟随播放器 · 阶段 429

旧版 Oaxaca 从 2010 前进 2020，再拖回 2000，逐窗核对 Window 菜单。Spatial Correlogram 没有同步开关，但标题和结果随播放器改变。Distance Scatter Plot 固定 2010 / 2020 的 148,104 对。双变量 Moran、EB 与双变量 LISA 保留一期偏移。参照卷一[播放器](https://lanselin.github.io/introbook_vol1/pics/pics09/09_05_timeplayer.png)和[相关图参数](https://lanselin.github.io/introbook_vol1/pics/pics14/14_13_correlogram_parms.png)。

Next 在播放器移动后用原抽样种子、距离及平滑配置重新调用 Rust。缺期保留上期图，双语提示，MCP / WebMCP 的 geoda_time_seek 等待新摘要或 missingPeriod，拟合失败标记 failedPeriod。scenarios/correlation-clock.cjs 两端通过，Oaxaca 4,000 抽样、种子 77、15 组，首组均值依次 0.404486、−0.024535、0.417278。2020 与单独拟合逐箱相等，第三箱 284 个端点，.gda 重开后回到 2000 恢复原值。

### 24.5　均值图纵轴和时间组 · 阶段 430

旧版 Explore → Averages Chart 选 Oaxaca p_PHA，三期合为一个候选。参照[卷一图 9.15](https://lanselin.github.io/introbook_vol1/pics/pics09/09_15_treatment.png)。图内右键 Axis Option 启用自定义范围后弹出 Min / Max，默认 0 / 84，改为 −5 / 100 后 Adjust 可用。精度 2、定点未勾。LineChartView.cpp 的 UpdateStatsWinContent 也使用该精度。

Next 保留独立统计核心，按均值加 10% 边距和经典四段刻度绘图。空样本组只给轴提供基线，不虚构观测。调整与精度用独立对话框，取消保留原值，深色外观用浅色图例。geoda_view_open / update 支持 axisFixed，摘要含 yAxis、periodLabels、omittedPeriods。

scenarios/average-scale.cjs 在 Electron 中文和 Chromium 英文通过。空期 2005 省略，轴为 0、21、42、63、84，范围交叉不可确认，调整后取消保留 −5 / 100，定点一位和 .gda 重开一致，MCP / WebMCP 复位。图例对比度至少 4.5。首轮自定义时触发旧变量引用，已修复，截图见 runs/phase430/range.png。

### 25.3　跨期经典回归 · 阶段 431

对照 [Workbook 图 24.2](https://geodacenter.github.io/docs/geodaworkbook.pdf) 与旧版 Regression。Oaxaca 底部每个时间组逐年展开，双击 p_PHA (2020) 给 Y，p_PHA (2010) 给 X，Run 后独立报告右键可 Copy。570 行，旧版 R² 0.024698、截距 70.9664、斜率 0.0899919、F 14.3836。

Next 的候选、移除再添加、因变量框、协变量框、独立报告及协方差表均用时期标签，跳过空期。MCP / WebMCP 保留 fields、names 的计算列，另有 inputLabels 和 coefficientLabels。geoda_regression_rows 读取当次报告，不随播放器改写。scenarios/regression-periods.cjs 两端修正列表参数同名遮蔽后通过，R² 0.02469781、截距 70.96638945、斜率 0.08999193，核对 F、重开、Queen Lag 的 W_p_PHA (2020)。此项只改经典对话框和工具说明，未改估计器。

### 1.13　File Geodatabase 普通表 · 阶段 432

参照[卷一文件选择器](https://lanselin.github.io/introbook_vol1/pics/pics02/02_3_fileformats.png)。旧版 File → New → ESRI File Geodatabase 选临时库，Layer names 同时列出 towns 和 Annual。旧版重复询问一次，选 Annual 后直接进入 Table，2 行 5 列。数据来自阶段 380 导出的普通表。

Desktop DuckDB ST_Read_Meta 和 Web GDAL Worker 都保留零几何列的表。两端复用 Parquet 的类型化表格转换与 Rust 表格导入，普通表无 CRS。MCP / WebMCP 的 geoda_connect_source 预选 gdb 和 layer，仍由用户指定目录。只读，标量，至多 512 列、100,000 行、八百万个单元格，64 MiB 输入与表格转换上限。

scenarios/gdb-table.cjs 用 GDAL 生成相同属性的混合库，向目录控件注入 FileList。Electron 中文、Chromium 英文各自通过。空间层可选，属性表显示无几何。核对 008 / 009、中文、负小数、空值和 geoda_id 列，保存 .gda 后重开键值保持。

### 1.14　GeoPackage 空间层和普通表 · 阶段 433

参照[卷一文件选择器](https://lanselin.github.io/introbook_vol1/pics/pics02/02_3_fileformats.png)，旧版从 File → New 选 Mixed433.gpkg，默认 towns，双击 Annual 打开 Table。Project Information 显示 GPKG、Annual、2 行 5 列，不把内部 fid 当成属性。

Desktop 与 Web 在各自的 DuckDB Spatial 中用 ST_Read_Meta 列出要素层和普通表，只有一个图层且没有预选名时直接读取。geoda_connect_source 支持 format=gpkg 和可选 layer，用户确认文件与图层。GeoPackage 格式保持原样，两端读取无需新 SQLite 会话。

scenarios/package-tables.cjs 双端通过。用 GDAL 建库，经文件选择器验证默认空间层 Point / EPSG:4326，再由 MCP / WebMCP 预选 Annual，双击确认，核对数据源文件名、列数、无边界、前导零、空值、中文与项目重开。

### 3.9　普通表、选择集与汇总另存 GeoPackage · 阶段 434

参照[卷一格式列表](https://lanselin.github.io/introbook_vol1/pics/pics02/02_3_fileformats.png)。旧版 Annual 属性表用 File → Save As → GeoPackage 输出到临时目录。GDAL 确认 Geometry None、2 条、5 个属性和独立 fid，原表仍打开。

Next 的表格与汇总另存菜单增加 GeoPackage。geoda_save_as 可选 selectedOnly，geoda_table_aggregate 可传 saveAs=gpkg，无几何时不提供坐标系。复用现有 GeoPackage 写入器和 SQLite 兼容层。Next 表名为 features，普通表另含 geoda_id。更新 223、342、380 菜单数量断言。

scenarios/attribute-package.cjs 两端导出全部 3 行、选择 2 行、汇总 1 行。read_attributes.py 分别检查六份文件的 SQLite 完整性、外键、attributes 元数据、空空间参考和空几何目录，用 GDAL 检查值和类型。汇总首列为 All，调整独立检查后用原文件验证计数 3、合计 65，未重新运行导出。

### 4.11.4　普通表 Stack · 阶段 435

- 参考卷一图 2.22。经典版 Annual 两行经 Table → Merge 选 SQLite 的 Annual totals 三行，点 Stack 自动按顺序并复用同名字段，点 >> 后 Merge 直接进入另存。经典版导出的五行中，原表缺失的 average 变为 0，追加的 n 留空。Next 保留缺失和数值，按表格另存，预览不能添加为空间图层。项目 Arrow 中预留的全空几何列不再使普通表被当作地图。
- runs/phase435 桌面中文及 Web 英文均通过。两端逐行核验 CSV 的 5 行顺序追加和按 code 匹配 2 行加 1 新行，保留 007 前导零、中文、20/15/30 和空值。MCP / WebMCP geoda_table_merge 的普通表 Stack 禁止 apply、空间格式及指定投影，预览新行不联动原表，原表仍为 2 行。本次另存实测 CSV。

### 4.11.5　Merge 的 GeoPackage 普通表 · 阶段 436

- 对照卷一图 2.22。在旧版 Annual 的 Merge 中经 Connect → GeoPackage 打开 Mixed433.gpkg，Layer names 同时列出 towns 和 Annual。选后者看到五个字段，切回 Merge 自动按键匹配，两个键均为 geoda_id，选 average 点 > 后 Merge 可用。关闭返回原表。Next 在 Merge 和数据管理器列出普通表，网格参考与空间连接继续只列空间图层。DuckDB 通过 ST_Read 直接建临时导入表，保留字符串和空值。
- geoda_table_merge 的 source=gpkg 可预选 layer，仍由用户选择本地文件。runs/phase436 桌面中文和 Web 英文验证取消无导入、再次操作回车选择 Annual、预览、MCP / WebMCP 按键应用。逐行比对 ChicagoCCA 的 77 条记录，008、009 两行匹配，75 行留空，中文和空值正确。数据管理器共用同一列表，未单独操作。

### 5.2.4　Create Grid 的 KML 文件夹范围 · 阶段 437

- 对照卷一图 2.14。旧版 Tools → Shape → Create Grid 选 shape datasource 后手填禁用，打开 Folders374.kml 直接显示文件名，没有独立选层。Create 打开 WGS84 的 Save As，取消后文件名保留。Next 默认首层，增加显式选层。通过现有受限 KML 解析器选择文件夹，和 GeoJSON 共用边界扫描，建格沿用共享 Rust。
- runs/phase437 的 Web 英文及桌面中文均通过。空工作区 geoda_create_grid 的 referenceLayer=Schools 预选 3 点，另存 GeoJSON 50 个格子，检查整幅边界误差小于 1e-7 度。返回后切换 Districts 一个面，边界变为 [-87.8,41.8,-87.6,42]，项目仍为空。初次桌面测试查找常规表格窗口失败，改为定位空项目工具窗口后只重跑桌面。

### 5.3.2　Spatial Join 选择 KML 图层 · 阶段 438

- 教材卷一图 3.27。旧版地图 Add Map Layer 再次打开 Folders374.kml，Tools → Spatial Join 显示文件名，默认 Spatial Count，选择 Spatial Join 后变量是 tessellate 等四个属性，不含 Schools 文件夹的 count，运算有 Sum、Mean、Median、Standard Deviation。Next 在合并、数据管理和空间连接使用同一个 KML 选层与单文件解析器，明确显示选中层名称。
- geoda_spatial_join 可用 source 和可选 layer 打开本地 KML、GeoPackage 或 SQLite 选层，禁止与执行参数混用。已有 table 调用不变，geoda_table_merge 也可预选 KML。runs/phase438 桌面中文和 Web 英文通过，实际选 Schools，界面包含判定和 MCP / WebMCP 均匹配 3 个点，核对 77 行输出，两个非空分区合计分别为 7、17。合并入口和其他两种格式的连接预选未单独实测。

### 6.13　Distance Weight 的时期和多变量选择 · 阶段 439

- 参考第一卷图 12.3。旧版 Oaxaca 选 ID → Distance Weight，坐标各有变量和独立时期。Variables 页为展开时期的多选列表，默认 Standardize (Z)。Next 两端 X、Y 独立选期，跳过占位符，属性距离使用点击切换多选器，清空禁用创建和预览，避免回退到几何中心。权重属性和 geoda_weights 的 preview / inspect 返回固定时期标签，计算仍按物理字段调用 Rust。
- runs/phase439 英文 Web 和中文桌面实测 p_PHA / p_PJOB 同为 2000 的自动带宽 10.6112163270，分别选 2010 / 2020 为 10.7510627296，与旧版 10.611216、10.751063 一致。570 行、37,038 条连接，核对预览与实际前页邻居数、空时期、点击取消和属性。桌面测试初次误要求导出图片，修正测试配置后只重跑桌面。未重跑整套权重运算。

### 7.17　Rate 的事件和基数选期 · 阶段 440

- 教材卷一图 6.3。旧版 Oaxaca → Raw Rate 的两列各有 Time，分组变量各占一行，选期更新括号内的年份。p_PHA 2010 对 p_PJOB 2020，地图标题同时列出两期，四类计数 142、143、143、142。右键 Time Variable Options 中两个变量可分别切换。
- Next 五种率图的初始设置和同窗重设复用 Moran 变量列，支持空时期禁用，标题、保存和汇总使用时期标签。MCP / WebMCP 仍接收物理列名，summary.inputLabels 给出对应标签。runs/phase440 中文桌面和英文 Web 实测原始率右键重设后计数完全一致，逐行核对 570 个行键和原始比值误差小于 1e-10，.gda 重开后同一组字段和计数恢复。

### 7.18　Rate → Time Variable Options · 阶段 441

- 第一卷图 9.5。旧版率图右键取消 p_PHA 同步，Time Player 菜单打开了覆盖在播放器上的 Time Editor，关编辑器后实际用 >> 步进，窗口标题从 2010/2010 变为 2010/2020。Next 右键提供事件和基数独立开关，同时跟随时保留期差，遇缺期或字段重合保留上一组值并提示。始终在新计算成功后整幅更新。geoda_view_open/update 的 syncFields 顺序为事件、基数，时间工具等待有效结果或明确的缺期、冲突、计算失败状态。
- runs/phase441 中文桌面与英文 Web 核对固定事件、反向固定基数、缺期、EB 同列冲突、拒绝三个开关、重开 .gda。步进到 2010/2010 的前 100 条与单独新建率图相同。查看暗色截图发现勾选框过大，改为 15px，补尺寸与溢出断言，仅桌面 --menu-only 重验布局，Web 重新构建。独立对照率图同步和计算失败路径未专项验证。

### 8.6　Cartogram 的跨期变量和同步 · 阶段 442

- 参照[卷一图 5.9](https://lanselin.github.io/introbook_vol1/pics/pics04/04_28_cartogram.png)。旧版实操 Oaxaca → Cartogram Variables，两列变量各选时间。圆大小 p_PJOB (2010)、颜色 p_PJOB (2020)，Hinge 1.5 六类为 2、140、143、143、142、0。右键 Time Variable Options 的两项只显示同一组名。Next 加注角色和年份。
- 独立的时间框共用 VariableColumn。颜色跟随时只请求 Rust 重分色，大小跟随时重新计算布局。MCP / WebMCP geoda_view_open 和 geoda_view_update 的 syncFields 顺序为大小、颜色，允许两个输入指向同一字段。看到占位符时保持原图并在 summary.missingPeriods 标出缺口，计算失败保留原图并返回 failedPeriod。
- visit442 中文 Electron / Metal 与英文 Chromium 均通过。验证时间选择与禁用空期、六类计数、仅改颜色 570 行圆心和半径逐个不变且类别变化、仅改大小半径变化、拒绝三个开关、.gda 重开恢复 2020 / 2010 与 true / false。调整菜单后单独检查桌面复选框与文字位置，截图 runs/phase442/sync.png。

### 9.4　Animation 的排序、观测编号与并列阈值 · 阶段 443

- 旧版 Oaxaca，Map → Map Movie，ppov_10，滑块第 50 帧，升序观测 69、值 58，切降序仍第 50 帧、观测 294、值 96.600。取消累计，逐步前进至 129、213，均为 96.500。右键读数未弹菜单。参照[卷一图 5.11](https://lanselin.github.io/introbook_vol1/pics/pics04/04_30_mapmovie_control.png)。
- Next 显示值保留整数，非整数按三位显示，必要时保留到六位以区分阈值。排名范围和按阈值跳转使用同一个二分边界。MCP / WebMCP summary.rankRange 为含两端的一起始范围，valueLabel 对应面板。旧版 std::sort 并列内部顺序不能保证稳定，例如第 53 帧旧版为观测 405，Next 共享 Rust 按源顺序为 157，不影响包含所有并列值的阈值选择。
- visit443 中文桌面和英文 Web 核对升降序、逐条记录和非累计选择，96.50000001 与 96.500001 分别累计 52、50 条，升序 58 包含第 50–51 名，低于最小值的空帧无残留。截图 runs/phase443/ties.png。

### 10.6　Category Editor 频数轴与按区间宽度绘制的柱形图 · 阶段 444

- 旧版普通 Oaxaca 地图 → Map → Custom Breaks → Create New Custom，选择 ppov_10，默认 Quantile、sequential、5 类。20.200 到 99，断点 71.250、83.450、90.050、94.650，5 柱等高，频数坐标 0 到 120，间距 20。此前从变形图调用时焦点回到无项目的旧版工具栏，未确定原因。教材参照[卷一图 4.17](https://lanselin.github.io/introbook_vol1/pics/pics04/04_24_catedit.png)。
- 共用 Histogram 的频数轴规则，柱高为实际频数除以轴最大值。MCP 和 WebMCP geoda_custom_breaks 增加 histogram，包含区间端点、相对宽度、频数、刻度和上限。无数据计入图例，不挤占数值区间。深色主题对旧版项目导入区和高柱文字作了处理。
- visit444 中文 Electron 和英文 Chromium 均通过。Oaxaca 实测 5 柱高度均为 95%，点第二柱选 114 条。Ceará sanitation 的 0、75、95、12、2 对应刻度 0、19、38、57、76、95。acu_mic_4q 单类有 119 条和 65 条缺失。调整高柱标签后单独复查桌面布局，见 runs/phase444/frequency.png。

### 10.7　分类预览的右键菜单和保存选择 · 阶段 445

- [卷一图 4.17](https://lanselin.github.io/introbook_vol1/pics/pics04/04_24_catedit.png)。旧版在右侧柱形上右击，Color → Background Color 打开系统色板，Show Status Bar 切换状态，Save Selection 默认 SELECTED、1、0。菜单还列出复制、另存图片，见后续图像项。
- Next 支持直方图右键、选项按钮和 Shift+F10，背景仅作用于预览。悬停或键盘聚焦显示区间内已选和总条数。Save Selection 与 Save Categories to Table 分开。MCP / WebMCP geoda_custom_breaks action=select 以从 1 开始的类别、当前 revision 和 mode 操作选区，不保存方案。继续用 geoda_selection_save 写表。
- visit445 桌面中文、Web 英文通过。Oaxaca 点第二柱 114 条，拒绝重复类别和第 6 类，追加 1、3 后共 342 条，减去第 1 类后 228 条。通过预览保存到 SELECTED，逐行核验 570 个值与 ppov_10 位于 71.25 至 90.05 的判断相符。截图 runs/phase445/brush.png。

### 10.8　分类预览图的复制和导出 · 阶段 446

- 旧版 Category Editor 在柱形图右键显示 Copy Image To Clipboard 和 Save Image As。后者进入 Image Dimension Settings，本机 600 × 1268 像素、300 dpi。参考[卷一图 4.17](https://lanselin.github.io/introbook_vol1/pics/pics04/04_24_catedit.png)。Next 导出采用固定 6∶5 图幅，不受编辑器边栏和滚动条挤压。
- 复制 PNG、按尺寸和分辨率另存 PNG、MCP / WebMCP geoda_custom_breaks 的 action=preview 加 image=svg 共用柱宽、频数、背景、选区和文字转义。工具可传 background，返回 SVG、revision 和完整分组已选数。超过 200 条选区时分页读取，期间选择变化则拒绝混合版本。
- visit446 双端通过。Oaxaca 342 条选中，分组 114、0、114、0、114，SVG 三处橙色叠加。拦截两端剪贴板输出验证 1200 × 1000，桌面临时文件和 Web 下载均为 PNG，宽 900，Web 解码高 750。截图 runs/phase446/dimensions.png。

### 11.5 / 12.5 / 13.4　直方图、箱线图和散点图的图片尺寸与统计表 · 阶段 447

- 对照卷一[图 7.5](https://lanselin.github.io/introbook_vol1/pics/pics07/07_05_histogramstats.png)、[图 7.8](https://lanselin.github.io/introbook_vol1/pics/pics07/07_08_boxplot.png)、[图 7.10](https://lanselin.github.io/introbook_vol1/pics/pics07/07_10_defaultscatter.png)。旧版 Oaxaca ppov_20 及 ppov_10，三个右键 Save Image As 都先打开 Image Dimension Settings。此机窗口分别为 1200×880、380×880 和 1000×880，300 dpi。直方图切换 inches 为 4.00 × 2.93，另有 mm。
- Next 按当前绘图区和显示中的统计表决定图幅，初始尺寸为逻辑尺寸两倍。按目标密度重绘图形、选择和拟合线，表格包含超出滚动区的单元格。MCP 和 WebMCP geoda_plot_image 支持 HISTOGRAM、box、SCATTER 的 PNG，给一条边和 dpi，最多 25 MP。保留单独的剪贴板操作。
- visit447 中文桌面、英文 Web 验证三个窗口的统计输出和单位转换。150 dpi 为 5906 像素/米。初次断言误读 PNG 块名已更正。桌面首次保存被重复校验拦截，修正后只复测桌面散点图并补测 Web 下载。3 英寸即 76.2 mm，300 dpi 桌面临时文件宽 900，Web 为 900×535 且底部有统计像素。截图 runs/phase447/physical.png。

### 14.3　散点图矩阵的 BMP 和 PNG 另存 · 阶段 448

- 对照[卷一图 7.16](https://lanselin.github.io/introbook_vol1/pics/pics07/07_16_scatplotmatrix.png)。旧版 Oaxaca 双击加入 ppov_10、ppov_20、ALTID，关闭变量框。单元格右键 Save Image As 直接进入文件对话框，默认 Oaxaca.bmp，另可选 PNG。切至 PNG 后文件名框仍显示 .bmp。旧版 Options 出现多个同名菜单，Next 只保留一个，并按格式生成扩展名。
- Next 在保存与导出中选择格式，默认保留 PNG。MCP 和 WebMCP geoda_plot_image 可传 format=bmp，按窗口实际尺寸导出。两种格式保留相同选区、单元格和回归叠加，沿用 16 MiB 工具返回上限。
- visit448 中文桌面和英文 Web 均用教材中的四个变量。BMP 与 PNG 尺寸相同，桌面临时文件 2148×1140 共 7346214 字节，Web 下载解码 942×521 共 1473442 字节。检查 24 位 BMP 文件头和行填充并拒绝 SVG。截图 runs/phase448/format.png。

### 15.5　气泡图与平行坐标图的导出版面（兼 16.5、17.4） · 阶段 449

- 旧版 Oaxaca 实开气泡图、3D Plot 和平行坐标图。对照[卷一 §8.3](https://lanselin.github.io/introbook_vol1/three-variables-bubble-chart-and-3-d-scatter-plot.html)、[图 8.11](https://lanselin.github.io/introbook_vol1/pics/pics08/08_11_3d.png)和[标准化 PCP](https://lanselin.github.io/introbook_vol1/pics/pics08/08_16_pcp_standard.png)。气泡图右键及 PCP Options → Save Image As 先开 Canvas Layout Preview，显示图例和透明背景均默认勾选。隐藏后透明选项禁用，Save 进入尺寸设置，默认宽 1592、300 dpi。3D Options 仅显示三项颜色，Next 保留原 PNG 扩展。
- Next 在两种图中复用布局预览，拖动或方向键移动图例，以滑杆代替八个缩放柄，保留真实分类标题。按当前画布比例重新绘制当前页。MCP 和 WebMCP 的 geoda_plot_image 新增 layout（show、transparent、x、y、scale），可传宽或高及 dpi，支持 PNG、BMP。不带新选项沿用原图，part=legend 仍单独复制图例。
- visit449 中文 Electron/Metal、英文 Chromium 均通过。分别在 800 px、150 dpi 的 BMP 上核对右上角图例开关，左半幅像素完全一致，右半幅有变化。校验越界、尺寸冲突、取消返回、图例开关、键盘位移、两种格式和 PNG 尺寸。桌面临时文件宽 1592，Web 下载解码 1592 × 1150。

### 18.5　条件地图布局与另外三种条件图的直接保存 · 阶段 450

- 先在旧版 Oaxaca 打开四个变量框，依次核对 Options → Copy Image / Save Image As。对照[卷一条件图](https://lanselin.github.io/introbook_vol1/conditionalplots.html)和[条件箱式地图截图](https://lanselin.github.io/introbook_vol1/pics/pics08/08_24_condmap.png)。地图先显示布局与两个图例开关，Save 进入 1592 × 1332、300 dpi 尺寸框。直方图、散点图和箱线图直接选 BMP 或 PNG。
- Next 条件地图按分面比例渲染，预览可调图例，常规复制保留侧栏。三种非地图直接选格式，默认 PNG（旧版 BMP）。geoda_plot_image 在四种图均支持 BMP，layout 和自定义尺寸仅适用于地图。
- visit450 中英文双端核对四个图和 MCP / WebMCP 图像。Oaxaca 横向 peduc_20、纵向 pheal_20、ppov_20 箱式图四格 151/136/130/153，六类 17/124/144/143/142/0，地图 BMP 820 × 607，桌面 PNG 解码宽 1592。Web 第一次测试通过 fetch 读取下载链接失败，改在创建链接时截取 Blob，仅复测 Web，三种下载均解码到原始画布尺寸。

### 19.1.4　PCA 文本报告的原生保存与完整历史 · 阶段 451

- 参照[卷二 PCA Results](https://lanselin.github.io/introbook_vol2/pics/pics20/20_03_pca_results.png)，在旧版 Oaxaca 选 ALTID、ppov_10、ppov_20，Run 后在文本区右键 Save，出现 Untitled.txt 系统保存框，实点 Cancel 后前台为原来的条件箱线图。主 Save 用于得分，另存报告不写表。
- Next 右键保存与 Save Summary 复用报告保存流程，桌面由当前窗口打开系统另存，Web 下载同名 PCA-results.txt。工具 geoda_pca_report 新增 all=true 返回和文件一致的全文，禁止同时指定单次 run。每窗仍只保留最近十次。
- 更新 visit257 后运行中文 Electron 和英文 Chromium。ChicagoCCA 两次拟合，实测全选、Esc 收起、再右击保存，测试替代系统选路后读取实际临时文件，Web 截取下载。两端分别与报告全文、按次拼接及工具 all 结果逐字符一致。新窗口只有独立的一次结果。

### 19.2.9　三维 MDS 保存后打开三维散点图 · 阶段 452

- 旧版 Oaxaca 的 ALTID、ppov_10、ppov_20，经典度量、Z、三维，实开三列保存框，填入 MX452、MY452、MZ452 后进入 MDS 3D Plot。实点 Project to X-Y 和 Select，核对六个滑杆、两个连接开关和 Options 三种颜色。参考[卷二 MDS 输入与坐标](https://lanselin.github.io/introbook_vol2/classic-metric-scaling.html)，三维窗口依据来自运行中的旧版。
- Next 默认勾选保存后开独立 3D 图，少选任何一列即禁用，允许只写表。保留原分析与投影窗口。geoda_embedding_save 加 open3d=true，返回 plotFields，按原始 V1/V2/V3 重新排列保存的字段，反号仅在写列时执行。两端共用写入前检查和项目窗口恢复逻辑，不重复计算坐标。
- visit452 两端先验证缺轴请求被拒绝、epoch 不变，Oaxaca 界面保存后打开立方体。第一次在刷选预览未结束时写表被保护机制拒绝，改等编辑结束。中文 Electron/Metal 与英文 Chromium 通过，投影开关和刷选生效，命令以 3、1、2 顺序另存并反转第一轴。抽查前 100 行坐标误差和不超过 1e−7，.gda 重开后两张 3D 图、对应字段和第一张的投影仍在。

### 19.3.4　t-SNE 迭代日志、最终代价与另存文本 · 阶段 453

- [卷二 §4.2 实现](https://lanselin.github.io/introbook_vol2/implementation-2.html)。实开旧版 Oaxaca，ALTID、ppov_10、ppov_20，350 次，日志最新在前，共七个误差样本。第 350 次更新前误差 0.452905，最终代价 0.452403。右键有 Save、Select All，无选区时 Copy 禁用，另存默认 Untitled.txt。
- Next 分开保留可跳转的迭代表和倒序纯文本，读共享 Rust trace 和最终 KL。支持全选、复制选中部分（未选则复制全文）、保存 t-SNE.txt。MCP / WebMCP 的 geoda_tsne_control 新增 action=report，返回当前拟合的原精度采样和本地化全文。
- visit453 中文 Electron、英文 Chromium 都通过。将回放停在 257，仍可读取 350 次优化的完整七个样本，右键全选、文本、临时文件或下载及工具结果一致。两端第 350 次误差 0.4292688765，最终代价 0.4290115967。与上列旧版数值不同，本项验证日志与拟合的一致性，未判定优化轨迹等价。

### 19.3.5　t-SNE 旧版应用与固定 C++ 核心分开验证 · 阶段 454

- 重新查看 19.3.4 的旧版同一次运行，确认 seed 123456789，变量和次序 ALTID、ppov_10、ppov_20，Z、Euclidean、30、0.5、350、200、动量 0.5 / 0.8、第 250 次切换。参考[卷二迭代示例](https://lanselin.github.io/introbook_vol2/implementation-2.html)。旧项目使用的 GeoJSON 与 Next 示例文件逐字节一致，旧版 UI 在第 50 次已显示不同误差 56.615。
- tests/reference/oaxaca_tsne.py 沿用 tsne.py 锁定的 4052f761 C++ 单线程实现，关闭浮点乘加收缩。生成器输出与冻结文件一致。node tests/integration/oaxaca-tsne.cjs 通过，Native 和 Wasm 默认搜索的 570 行首帧和末帧双精度坐标摘要、七次采样的六位有效数、最终代价 0.4290115966765609 均与该参考一致。没有修改计算逻辑。
- 单独以本机调试编译选项构建 C++ 驱动得到 0.42990042008004903，仍未复现应用界面的 0.452403。差异原因未确定，不以独立核心对照代替应用数值验收。

### 19.4.3　K Means 与 K Medians 聚类摘要（兼 19.5.3） · 阶段 455

- 对照[卷二 K Means 摘要](https://lanselin.github.io/introbook_vol2/pics/pics24/24_14_kmeans_summary.png)和[K Medians 摘要](https://lanselin.github.io/introbook_vol2/pics/pics25/25_02_kmedians_summary.png)。旧版 Oaxaca 实开两种设置，前者空簇数提示，填 4，ALTID、ppov_10、ppov_20，Z、150 次、上限 1000。切回 Summary，实点右键 Save 进入 TXT 另存。K Medians 还列出各簇与中位数的曼哈顿距离及平均值。
- Next 两种窗口的聚类摘要使用 Rust 结果，保留原始单位中心、变换后平方和、初始方式、距离、下限、主成分占比。保存入口、右键全选、复制、桌面另存和 Web 下载共用同一全文。geoda_cluster_rows 的 report=true 读取当前图例顺序的本地化报告，拒绝混用行筛选。
- visit455 中文桌面与英文 Web 的 24 个中心数值和 5 个诊断值按旧版 6 位有效数字逐项比对通过。两种方法 WSS 为 466.479、505.636，BSS/TSS 为 0.726726、0.703787，距离占比 0.524623。验证报告文件和工具全文、Alt + ↓ 换序、第一簇成员计数。按语义比较两端输出 JSON 完全一致。

### 19.6.3 / 19.7.3　K Medoids 和 Spectral 的文本摘要 · 阶段 456

- 参考 [卷二 §7.3](https://lanselin.github.io/introbook_vol2/kmedoids.html) 和 [卷二 §8](https://lanselin.github.io/introbook_vol2/implementation-6.html) 的 Summary 图。旧版 Oaxaca 以 ALTID、ppov_10、ppov_20 分四簇。两份 Summary 右键都有 Save、Copy、Select All，未选择时 Copy 灰色。实开系统 Untitled.txt 后取消。
- Next 在原数值表前提供可展开的中英文报告，支持右键全选、复制和 TXT 保存。未选文字时允许复制全文。MCP / WebMCP 用 geoda_cluster_rows 的 report=true，不能附带行过滤。Rust 按图例顺序给出各组平方和及谱聚类原单位中心，保留变换后中心。
- visit456 中文 Electron / Metal 与英文 Chromium / Wasm，各 570 行成员计数、UI 全选、导出文件和工具正文一致。FastPAM LAB Manhattan 行号 193、202、74、492，组内平方和 525.105，距离比 0.526917。谱聚类 K-NN=3、150 次、上限 300，组内平方和 597.186，组间占比 0.650155。两端 24 个中心值和 8 个分簇平方和匹配旧版六位有效数字。

### 19.8.3　Hierarchical 切树后的 Summary · 阶段 457

- 实开旧版 Oaxaca，参照[卷二第五章图 5.17](https://lanselin.github.io/introbook_vol2/pics/pics23/23_17_summary_5_ward.png)。选 ALTID、ppov_10、ppov_20，标准化后按 Ward 从四簇拖到七簇。旧版在 Save/Show Map 写入 HR457 后填充 Summary，右键 Save 弹出 Untitled.txt，取消保留地图。
- Next 切树即时预览当前切点的报告，显示原单位中心和变换后的平方和。结果写表保持独立。Summary 的保存按钮、右键菜单、可展开文本和 geoda_cluster_rows(report=true) 共享当前切点的 Rust 结果。
- visit457 中文桌面、英文 Web 实测，开启原版 Ward 顺序并按组大小排列。键盘由四切到七，组内平方和从 521.468 变为 298.368，组间占比 0.825209。七组 154/139/82/55/48/47/45 行，21 个中心值、七个组内平方和与旧版六位有效数字一致。TXT、界面全选和 MCP / WebMCP 正文一致。

### 19.9.3 / 19.10.3　密度聚类报告、噪声与等距边 · 阶段 458

- 对照第一册 [DBSCAN 设置](https://lanselin.github.io/introbook_vol1/dbscan.html)、[DBSCAN* 树](https://lanselin.github.io/introbook_vol1/dbscanstar.html)、[HDBSCAN](https://lanselin.github.io/introbook_vol1/HDBSCAN.html)。实开旧版 Oaxaca 三变量，普通模式自动阈值 1.736568，再改 0.5 和最少 4 点，切换星号模式后 Save/Show Map。Summary 由新到旧累积，两个设置窗口均实开过右键 Save、取消 Untitled.txt。
- Rust 保留变换空间数值并返回原单位中心。表和文本展示原单位，噪声排除于两套中心和平方和计算之外。HDBSCAN 记录边排序与并列数。仅在当前窗口保留最近十份文本，右键和报告栏支持复制、全选、保存。geoda_cluster_rows(report=true) 返回当前摘要，all=true 包括同窗口历史。重开项目按参数重算，不保存历史。
- visit458 中文桌面与英文 Web，ALTID、ppov_10、ppov_20，Z / Euclidean。普通与星号模式噪声 17 / 32，总平方和 1559.58 / 1417.83。HDBSCAN 10 / 10 当前排序与本机 GeoDa 同为 359、30、30，噪声 151，组内平方和 356.175，组间占比 0.493143。35 条等距边，旧 macOS 排序为 359、30、29 和噪声 152，保留两种。原单位中心、噪声成员数、两次运行的历史顺序、TXT、MCP / WebMCP 核对通过。

### 19.11.3　SC K Means 连通性修复前后的报告 · 阶段 459

- 参考[卷二连通检查图](https://lanselin.github.io/introbook_vol2/pics/pics26/26_06_contiguity_check.png)。旧版实开 SC K Means，经 Weights Manager 载入临时 OaxacaOaxacaQ178.gal，返回保留三个变量和 k=4。KMeans++、150、1000、Z、Euclidean，Run，返回 Summary 右键 Save 并取消。旧版概要对应修复后结果。
- Next 在 repair 模式用 Rust 分别计算修复前后原单位中心，保留变换空间统计和输入类别 ID。切换原始簇后，报告、表和 geoda_cluster_rows 的成员与 report=true 正文一并切换。报告列出权重类别、下限（若有）、各簇连通分量和组内平方和。
- visit459 中文桌面与英文 Web，Oaxaca ALTID、ppov_10、ppov_20，Queen，修复前分量数 13/18/10/12，组内平方和 466.479。修复后每簇连通，426/76/38/30，1255.28，组间占比 0.264628。12 个中心值和四个组内平方和匹配旧版六位有效数字，右键全选、TXT 和 MCP / WebMCP 正文一致。

### 19.12.3 / 19.13.3 / 19.14.3　SCHC、SKATER 与 REDCAP 四区特征 · 阶段 460

- 参考卷二 [SCHC 特征表](https://lanselin.github.io/introbook_vol2/pics/pics27/27_11_schc_summary.png)、[SKATER 最小簇地图](https://lanselin.github.io/introbook_vol2/pics/pics27/27_22_skater_min10.png) 和 [REDCAP 特征表](https://lanselin.github.io/introbook_vol2/pics/pics27/27_27_redcap_fit.png)。旧版设 Oaxaca ALTID、ppov_10、ppov_20，Q178，Z，Euclidean，四区。SCHC 用 Ward，Save/Show Map 后查 Summary。SKATER、REDCAP（FullOrder-WardLinkage）未设最小规模，Run 即开图。三者均用右键 Save 确认系统 TXT 对话框并取消。
- Next 在 Summary 增加可选取的中英文文本、复制、TXT 和 geoda_cluster_rows(report=true)，显示请求与实际区域数。输出列由独立保存动作指定，报告不会将候选列写作已保存。共享 Rust 保留变换后的中心与平方和，为每次 SCHC 切割及两种树划分增加原单位中心。
- visit460 中文桌面与英文 Web 通过。SCHC 从三区键盘切至四区，380/113/49/28。SKATER 462/46/32/30。REDCAP 380/114/48/28。组内平方和依次 796.879、992.445、796.193。36 个中心值、12 个分区平方和与旧版一致（六位有效数字）。每区连通，UI、TXT 与 MCP / WebMCP 一致。

### 19.15.3 / 19.16.4　AZP 与 max-p 目标函数和原始单位中心 · 阶段 461

- 核看卷二 [AZP](https://lanselin.github.io/introbook_vol2/automatic-zoning-procedure-azp.html) 和 [max-p](https://lanselin.github.io/introbook_vol2/max-p-region-problem.html)。在旧版 Oaxaca Q178 上运行固定种子的默认 AZP（四区，未勾 ARiSeL）和 Greedy max-p（每区最少 100，99 次构造）。两者均从结果地图回到 Summary，检查 Save、Copy、Select All，另存窗口中取消。
- Rust 在最终区域编号下计算原单位均值。Next 同时列出构造次数、局部搜索、上下限和区域约束合计（启用时）。max-p 也列出最优候选的局部搜索初值，区别于最终目标。geoda_cluster_rows(report=true) 与窗口和导出使用同一正文。
- visit461 中文桌面和英文 Web。AZP 初值 1179.43、终值 842.343，287/165/84/34。max-p 终值 766.361，207/144/118/101。各区均连通，24 个中心值和八个组内平方和匹配旧版六位有效数字，MCP / WebMCP 成员和摘要、全选及 TXT 一致。

### 19.17.3 / 19.18.3 / 19.19.3　匹配、修复指标和空间验证报告 · 阶段 462

旧版实开 Cluster Match Map，源、目标、匹配组和 CL_COM，确认只有分类图，无单独摘要，沿用第 423 阶段。见卷二[匹配](https://lanselin.github.io/introbook_vol2/pics/pics29/29_10_clustermatch.png)。Make Spatial 使用 Oaxaca 的 KM455、Queen、ALTID、ppov_10、ppov_20 和 Z 标准化，输入 MS462 运行。旧版摘要 Cluster Indicator 显示写出的 MS462，右键有保存、复制及全选。Next 延迟写表，报告分别列输入和拟用输出字段。参见[修复](https://lanselin.github.io/introbook_vol2/pics/pics26/26_13_makespatial_chars.png)。

旧版验证 Region 时同时打开 Cluster Map 和 Spatial Validation Summary。窗口菜单在本机无障碍接口中未响应，右键沿用阶段 281 实测和 GeneralWxUtils.cpp 的 SimpleReportTextCtrl 核对。参考[卷二验证表](https://lanselin.github.io/introbook_vol2/pics/pics29/29_04_validation_hierarchical.png)。Next 保留折叠摘要，工具栏按需另开独立报告。两处使用同一只读文本、全选、复制和另存。MCP / WebMCP geoda_validation_report 增加 all:true，和 run 互斥，限当前数据版本当前窗最近十次，最新在前。计算和精度仍来自共享核心及同一格式函数。

visit462 中文 Electron / Metal 和英文 Chromium / Wasm 通过。570 行，修复后组大小 426 / 76 / 38 / 30，组内平方和 1255.28，比值 0.264628。修复前后同类邻接 1964 → 2984。两篇报告正文与工具、TXT 完全相同。visit282 在改用原生另存后验证 Ceara 22 组原编码、局部复制、全文复制、独立历史和落盘，两端通过。见 runs/phase462/validation.png。

### 20.6　Moran 置换参考分布及右键 Run · 阶段 463

旧版 OaxacaOaxacaQ178，单变量 peduc_20，Options 和主图右键提供 99 / 199 / 499 / 999、自定义及种子。Other 的初值 999。99 次置换另开直方图，右键仅有 Run，重算后 I 仍为 0.5166，伪 p 值 0.010000，均值从 −0.0024 变为 −0.0040。参考卷一[图 13.7](https://lanselin.github.io/introbook_vol1/pics/pics13/13_07_refdistMorani_pcap.png)及[图 13.8](https://lanselin.github.io/introbook_vol1/pics/pics13/13_08_refdistMorani_Rpcap.png)。

Next 在原有 Randomization 面板中增加直方图右键 Run。固定范围 −1 到 1，最小尾部蓝、主体酒红、观测柱绿、零点单独标线，暗色下提亮，p 保留六位。Rust 按 RandomizationDlg.cpp 分箱，超界只在绘图时放入边缘，观测柱与模拟次数分开。MCP / WebMCP 的 summary.random.histogram 公开 counts、observedBin（从 0 起）、min、max 和 tail。保留按种子重现及显著性解释，尚未将面板改为旧版的独立系统窗口。

reference_histogram_edges 覆盖两端超界及五档分箱。visit463 中文 Electron / Metal 与英文 Chromium / Wasm 通过，peduc_20 的 I=0.5166048306114221，99 次 p=0.01，右键切 499 次重算 125 箱。双变量 p_PHA20、p_PHA10 的 999 次左尾 p=0.363，250 箱。逐箱核对工具与界面及颜色区域。见 runs/phase463/distribution.png、left.png。

### 21.7　距离滑块与整层外接矩形 · 阶段 464

旧版 Oaxaca 实开两个参数窗，参考卷一[图 14.13](https://lanselin.github.io/introbook_vol1/pics/pics14/14_13_correlogram_parms.png)及[图 14.18](https://lanselin.github.io/introbook_vol1/pics/pics14/14_18_smoothdist150.png)。相关图默认不限，勾选后为 500 / 1000，估算 81,367。调到 250 显示 1.11759，估算 40,968，Apply 后打开 Display Statistics，实际 77,711 对。距离图 ppov_20 改为半对角线仍在 250，估算不变，阈值 0.700136，实际 37,151 对。右键有 LOESS、显示点、状态、三种颜色、纵轴范围和精度。

首测发现 Next 半对角线按质心范围算成 0.643106，只有 32,232 对。追至 DistancePlotDlg::GetThreshMax 和 Project::GetMapExtent，Rust 改用所有几何顶点的范围，仍按质心测距。显式 XY 保持字段范围。弧距使用经纬角点间的大圆距离，未照搬旧版将原坐标差直接当弧度的换算。两端共用滑块换算和说明。geoda_view_open/update 增加 distancePosition（0–1000，和 cutoff、half 互斥），summary.distanceSlider 返回位置、范围和 estimatedPairs，实际配对数见 count。

visit464 中文 Electron / Metal 及英文 Chromium / Wasm 通过。两种上限、矛盾参数拒绝、滑块切换、.gda 恢复均已验证。独立 Shapely 取 570 个质心并枚举 162,165 对，阈值 1.117588672149、0.700135679181，计数与旧版和 Next 完全相同。相关图首组 1,422、第九组 11,199，过零 0.549。见 runs/phase464/bins.png 和 scatter.png。

### 22.1.21　显著性地图的自定义阈值、颜色和可达精度 · 阶段 465

旧版 Oaxaca 的 peduc_20 与 OaxacaOaxacaQ178，默认只勾聚类图，另勾显著性图。两图分别开窗。参照卷一[默认图例](https://lanselin.github.io/introbook_vol1/pics/pics15/15_02_sigclustermap_999.png)和 AbstractClusterMap.cpp。999 次置换下，0.05 预设分三级，Custom Inference 输入 0.025 仅显示一档绿色，输入 0.01 又恢复两档。FDR 0.0000877193 保留零计数档，但低于分辨率的标准 0.0001 可点且只显示不显著。

Next 统一主窗、显著性子窗、对照视图和图例编辑器的色带索引。标准阈值保留各档原色，非标准阈值合为一档，原始 p 值与 Rust 推断不变。仍用 p ≤ 表达上界。低于分辨率时由禁用改为中英文提示，并在 MCP / WebMCP 摘要返回 permutationFloor。geoda_lisa_map 的各档返回精确 threshold 和 paletteIndex。

visit465 中文 Electron / Metal、英文 Chromium / Wasm 均通过。0.05 → 0.025 → 0.01 → 0.0001 的计数依次为 382/92/57/39、431/139、474/57/39、570，与实开旧版一致。检查全部 570 条自定义分类、首 100 条跨步骤 p 值、图例色号和父子窗口同步。visit291 更新精度提示断言后复核 Bonferroni 和 FDR，同样通过。见 runs/phase465/custom.png 和 floor.png。

### 22.2.5 / 22.3.2 / 22.4.2　共享显著性推断对话框与 TSX · 阶段 466

- 在旧版 GeoDa 依次打开差分、EB、单变量 Local Geary、Gi 和 Gi*。默认输出聚类图，可勾选显著性图，差分与 EB 另可勾散点图，G 系列默认行标准化。对照教材 [差分](https://lanselin.github.io/introbook_vol1/pics/pics16/16_04_differential_local.png)、[EB](https://lanselin.github.io/introbook_vol1/pics/pics16/16_05_eblocal_sig.png)、[Geary](https://lanselin.github.io/introbook_vol1/pics/pics17/17_06_unins_LG.png)、[Gi*](https://lanselin.github.io/introbook_vol1/pics/pics16/16_16_gistar.png)。右键 Significance Filter → Custom Inference 三选一，点 OK 生效。
- 主窗口和显著性图共用 InferenceSettings.tsx。Bonferroni 与 FDR 使用上次应用的 α，切回手动保留草稿，0 禁止提交。保留主窗口检验排序。中英文提示和键盘取消。统计仍由 Rust 计算。首个严格 TSX 组件及 npm run typecheck 已接入 pretest，范围见 [TS 说明](typescript.md)。
- 阶段 466 通过类型检查、Electron/Metal 中文深色及 Chromium 英文，含 MCP/WebMCP 开窗、阈值和父子摘要。Oaxaca Queen，999 次置换，seed 123456789，6 段，α = 0.025 均为一档绿色。显著数与旧版逐项一致，p_P614NS 2010 减 2000 为 50，EB peduc_20 / ppov_20 为 153（只复核界面及数值，百分数不是有效事件和人口示例），peduc_20 的 Geary 为 153，Gi 和 Gi* 都为 139。截图 runs/phase466/{diffLocal,ebLocal}.png。

### 22.5.4 / 22.6.3　BiLISA 与多变量 Local Geary 结果字段 · 阶段 467

实开旧版 Oaxaca，双变量左右两列选 peduc_20、ppov_20，另可勾选散点图。多变量选 ppov_10、ppov_20，只提供显著性图和聚类图。二者默认只勾聚类图。对照教材卷一 [BiLISA](https://lanselin.github.io/introbook_vol1/pics/pics17/17_05_bilocalmoran.png)、[多变量 Geary](https://lanselin.github.io/introbook_vol1/pics/pics17/17_09_MultiLG_01.png)。右键 Custom Inference 设置 0.025 后分别为 437/133 和 416/154。Save Results 默认全勾，列名 LISA_I、LISA_CL、LISA_P 和 Geary_I、Geary_CL、Geary_P。

共享 LisaSaveFields.tsx 在提交前检查空值、大小写重名、现有列冲突和全不选，标出出错的字段并允许取消勾选。主窗口与关联图统一 Variable Name 和中英文提示，写入时保留校验。阶段 467 通过严格类型检查、Electron 中文 / Chromium 英文，分别用主窗口和关联窗口核对三列，MCP / WebMCP 验证冲突拒绝与写表，按 key 对比两组各 570 行统计量、当前聚类和 p 值。显著数与旧版 999 次置换、6 段、seed 123456789 一致。截图 runs/phase467/{localBi,gearyMulti}.png。

阶段 466 的本地教学包已验签，69 个样例文件、76 + 10 个 MCP 工具和 75 个 Web 文件校验通过。该包早于 467，包含当时工作树内另行开发的回归改动，未安装或发布。

### 22.7.3 / 22.8.3　从分位数指标到连接计数的推断和写表 · 阶段 468

- 实开旧版 Quantile LISA Dialog，Oaxaca 的 peduc_20 分 5 组取第 1 组，Run 写入 QT，再在 Binary Variable Settings 选择 QT。对照卷一 [分位数](https://lanselin.github.io/introbook_vol1/pics/pics18/18_06_quantlisa_ch5.png) 和 [局部连接计数](https://lanselin.github.io/introbook_vol1/pics/pics18/18_02_localjc_blkhisp.png)。两图右键 Custom Inference 输入 0.025，均为深绿一档 42，非显著 528，重开推断框显示 Bonferroni 0.000217391、FDR 0.0113043。Save Results 默认勾选 JC、NN、PP_VAL。
- 按旧版 MLJCMapFrame::OnSigFilterSetup 和 MLJCCoordinator::CalcPseudoP_range，在 Rust 中区分第一列指标为 1 的校正样本数和有伪 p 值的检验数。只在校正时为无连接的位置补零，地图和写表不把零连接判为显著。两端及 MCP/WebMCP 更新 α 时沿用同一分母。排序、保存排名、校正提示中英文同步。自定义阈值用原版深绿。生成 QT 时提前提示同名列，允许关闭自动写表。
- 阶段 468 通过类型检查、3 项 Rust 单测、原生和 Wasm 构建、Electron 中文与 Chrome 英文。999 次置换，默认分档 522/12/20/16，QT 共 115 个 1，100 个有效检验，首个有效排名 16。α = 0.025 两个界限与旧版相同，42 条显著，切换 FDR 后 37。两图 570 行逐行对齐，工具写回的 JC、NN、PP_VAL 与地图一致，零连接 PP_VAL 为空。截图 runs/phase468/join-bounds.png。多列共址和缺失值组合的校正尚需单独复核。

### 22.7.4 / 22.8.4　共址校正与零连接 · 阶段 469

实开旧版 Oaxaca，多变量分位数对 peduc_20 和 ppov_20 依次设 1/5，运行并将 QT1、QT2 交给 Co-location Join Count。参考 [共址地图](https://lanselin.github.io/introbook_vol1/pics/pics18/18_05_coloc_localjc.png) 与 [分位数组合](https://lanselin.github.io/introbook_vol1/pics/pics18/18_09_quantMLG.png)。默认 531/9/11/19，两个推断框均为 0.000434783、0.04，FDR → Select All → Cores 选中 38。重叠的二元输入提示改用共址。另在 Shape_Area 取第 1/100，旧版仍可保存 JC、NN、PP_VAL，推断为 0.00833333 和 0.05。

原生与 Wasm 的 Rust 推断支持有目标但零连接的情形。无校正样本的空输入仍拒绝。中英文显示原因并禁用无数据的排名按钮。阶段 469 类型检查、针对性 Rust 测试、Electron 中文和 Chromium 英文通过。工具开窗、更新、读图、选择和写表对应检查，QT1 / QT2 各 115 / 114，交集 69，有伪 p 值 61，FDR 核心 38。面积前 1% 的 6 个 ID 逐项对照样例及旧版 GAL，互不相邻，地图 570/0/0/0，重筛仍无显著，570 行 JC 为 0、NN 为正、PP_VAL 为空。见 runs/phase469/{fdr,sparse}.png。缺失值组合的旧版校正未另作断言。

### 22.9.9　邻居匹配非默认距离与结果字段 · 阶段 470

在旧版 Oaxaca 选择 ppov_20 和 ppovch，6 近邻，变量距离 Manhattan，地理 Euclidean Distance，变换 Standardize (MAD)。实查距离和变换列表、Save Results 的 card、cpval，另存 CARD470、CPV470。右键有 Save Local Match Weights、Connectivity、边和选中配色、保存选区及图像。对照卷一 [基数和匹配边](https://lanselin.github.io/introbook_vol1/pics/pics17/17_16_lnm_sig.png)。

邻居匹配复用 TSX 结果字段和中英文错误提示。空名、重名、与已存在字段冲突或全不选时禁止确认，保留只显示地图选项。阶段 470 严格类型检查、Desktop 中文和 Web 英文通过，实选参数并写入新列。基数 0/1/2 的 492/73/5 与旧版完全一致。MCP / WebMCP 用 geoda_neighbor_match 和 geoda_table_read 对比 570 行 key、共同邻居数、基数及概率，零匹配概率留空。截图 runs/phase470/{outputs,cardinality}.png。

### 23.9　时间播放器和分组编辑器一起打开并复用 · 阶段 471

对照[第一卷播放器](https://lanselin.github.io/introbook_vol1/pics/pics09/09_05_timeplayer.png)。实开旧版 Oaxaca 的 Time → Time Player，同步显示 Time Editor。在编辑器填临时组名 Preview471，再开播放器保留内容。实查手动前后、取消循环和反向回绕。旧版 TimeChooserDlg::OnKeyEvent 有 Command 方向键分支，本机模拟按键未观察到换期，未将其记作实测一致。

Desktop 和 Web 点击时复用当前项目的时钟及普通编辑器，初次打开紧凑播放器在上方，避免重复计时。保留当前编辑内容、播放方向与用户布局，数据库导出独立。播放器内支持 Command 或 Ctrl 加左右键手动步进。MCP 和 WebMCP 可在 geoda_time_seek 指定 showPlayer=true，未指定时只切换时期。

阶段 471 实测 Electron 中文 / Chrome 英文，快捷键 2000 → 2020 → 2000、调用工具到 2010、保留反向开关、重复打开后两个窗口 ID 不变、单关播放器再打开并保留 Preview471。Web 另测最小化恢复与尺寸，首次驱动在分组后过早点击禁用按钮，改用可用状态后只补验 Web。见 runs/phase471/player.png。

### 24.6　均值图跨期标记和期间约束 · 阶段 472

对照[第一卷 §9.4](https://lanselin.github.io/introbook_vol1/treatment-effect-analysis---averages-chart.html)及旧版 Oaxaca。选择 All 后两个分组锁定，p_PHA 默认 2000 和 2010，时间带到相邻点的中线为止，右侧标出两期均值。Next 的 AverageChart.tsx 在明暗主题下将时间带、均值栏和右侧符号配对，跨期时点击图面保留两期。旧版在选择同一期时弹窗，Next 直接禁选，多期同组 MCP / WebMCP 拒绝相同及逆序时期。均值差标明第一期减第二期，回归 TIME 方向相反。

严格类型检查、scenarios/average-periods.cjs 的 Electron 中文和 Chromium 英文通过。两端刻度 7/26/45/64/83，均值 13.31 / 53.38，F(1,1138)=1258.1423。geoda_averages_panel 核对 1,140 条、T2000_2010 系数 40.072874、SE 1.12976、t 35.4703、SSR、log L、AIC 及 Schwarz。另阶段 471 构建的本地包签名、69 项样本、76+10 项 MCP 与 75 个 Web 文件校验通过，含当时工作区回归改动，未安装。

### 25.4　经典回归的候选顺序和权重草稿 · 阶段 473

按 [Workbook 图 24.2](https://geodacenter.github.io/docs/geodaworkbook.pdf) 与本机旧版 Regression 操作。Y 为 ppov_20，加入 ALTID，勾选权重、Spatial Lag，移除全部 X，再加入 ppov_10。旧版保留权重和模型，暂时禁用 Run、权重和模型控件，White 不可用。候选列表右键未出现额外命令，独立报告可右键 Copy。

RegressionVariables.tsx 保留原列表位置，移除的变量排入候选末尾，Reset 恢复初始顺序。报告保留运行时的实际权重名称。严格类型检查、scenarios/regression-lists.cjs 在 Electron 中文和 Chromium 英文通过，用 geoda_weights 创建 OaxacaQueen473，按当前表顺序检查后继变量（原版临时工程与 Next 样本列序不同），geoda_regression_rows 核对报告。570 行，截距 −16.1654，斜率 0.921326，ρ 0.233896，R² 0.819309，log L −1975.76，AIC 3957.53，Schwarz 3970.56，方差 59.4344 与原版显示一致。

### 1.15　切层后按版本读取窗口、选区和表格 · 阶段 474

对照[卷一初始地图](https://lanselin.github.io/introbook_vol1/pics/pics02/02_4_initial_commpop.png)，旧版 Quantile → Map Layer Settings 显示 Oaxaca (current map) (38/570 selected)，右键有全图、缩放至选区、设置和清除高亮关联、连线颜色。Next 工作区的多层切换属于扩展。geoda_workspace_state 增加可选 epoch、各层 visible 和本层 selectedCount，geoda_layer_activate 的 snapshot 也限定目标版本。

scenarios/layer-version.cjs 中文 Desktop MCP 和英文 WebMCP 各做一次受控交错。将实际 Guerry 读取结果在共享命令处暂存，切回 Oaxaca，再交付暂存结果，两个端都明确拒绝版本 3 → 4 的过期结果和旧版本新请求。新直方图、570 行、表格版本 4 和选中行键 20001、20002、20174 一致。该实验不能确定历史第 45 轮错误的原因，已为后续长程检查增加预期版本和操作名，脚本通过语法检查。

### 1.16　KML 子图层预选、叠加和项目恢复 · 阶段 475

对照[第一卷图 2.3](https://lanselin.github.io/introbook_vol1/pics/pics02/02_3_fileformats.png)。旧版 Add Map Layer 的过滤器为 *.kml。选择 Folders374.kml 后直接采用首层 1 个区，原图保留 Oaxaca 38/570。附加层右键有范围、缩放选区、关联、颜色、轮廓、边界和移除。Next 仍提供分层选择，默认首层。

geoda_layer_add 可预选文件格式，KML、GDB、SQLite 和 GeoPackage 另可给 layer，用户选择本地文件并确认，禁止项目或样本与文件混用。scenarios/overlay-folder.cjs 在英文 WebMCP 和中文 Desktop MCP 验证 ChicagoCCA 主层保留 2/77，新增 Schools 0/3。Web 首次通过，Desktop 修复原生文件选择器漏传图层名后单独通过。两端 DuckDB .gda 重开、激活和读回 A & B、 市中心、Lake 与数值 7、8、9 均通过。本次仅实测 KML，未新增 KMZ。

### 1.17　旧版多部件面 GeoArrow 与定点数 · 阶段 476

旧版从 Oaxaca 选 38 行，File → Save Selected As → GeoArrow，保留 WGS84（[卷一图 3.3](https://lanselin.github.io/introbook_vol1/pics/pics03/03_3_newcrs.png)），接受重名 id → id_1。实测输出 437 个属性，其中 213 个 Decimal128。共享 Rust 按十进制比例一次转为分析用 f64，保留空值，绝对值达到 2^53 时拒绝。现有数值模型不保留定点精度信息。decimal_attributes 通过，原生与 Wasm 发布构建成功。

scenarios/arrow-polygons.cjs 中文 Desktop 与英文 Web 从实际导出文件读回 38 行、437 字段。用 geoda_project_info、geoda_table_read、geoda_geometry 和 geoda_view_open 复核范围、ID 与 id_1 的数字/文本类型、Ánimas Trujano、面积和 ppov_20 分位计数 8/7/8/7/8。三处多部件质心对照 PyArrow + Shapely 差异均小于 1e-9 度。tests/reference/arrow_polygons.py 可在给定新路径重建 LZ4 小样，五个所测字段和几何逐行与旧版文件相等。

### 3.10　Update Field Name 与仅属性导出 · 阶段 477

对照旧版 Oaxaca 的 File → Save Selected As。GeoArrow 重名 id 建议 id_1，另存 DBF 先询问是否去除几何，再分别验证 DBF 和 Shapefile 可保存。对照[卷一 §3.2.3](https://lanselin.github.io/introbook_vol1/projections.html#reprojection)。Next 在常规另存和选区另存的 DBF / Shapefile 中按需打开可搜索的改名对话框，显示截短结果、保留待改项、标出冲突并禁用确认。仅属性导出使用行内说明。派生表继续沿用自动命名。

Desktop MCP 与 WebMCP 的 geoda_save_as.dbfAliases 预填源名、输出名，工具、TSX 和实际写入共用校验。严格类型检查与 scenarios/export-names.cjs 通过。中文 Electron、英文 Chromium 均选 ChicagoCCA 两行，在 233 列中调整 2000_POP → POP2000 和 community → City，检查大小写冲突、生成的行键、源字段、格式限制，读取两份实际 DBF 的列名、记录数及数值，并核对 ZIP 内 fields.json 与原表。

### 1.18　Preferences 语言与菜单 · 阶段 478

在旧版 Quantile: ppov_10 打开 GeoDa → Preferences… → System，Language 列出系统默认、中英法葡俄西。展开后 Escape 收起，Close 回到地图。对照卷一第 2 章打开数据菜单与格式图（02_2、02_3）。Next 当前提供 English / 简体中文，在 Preferences 选择后 Apply 或 OK 才改变个人设置。桌面原生菜单、工具栏弹出菜单和 Web 菜单共享词典，用命令 ID 路由。操作系统提供的菜单项仍由系统决定语言。未承诺其他四种语言已翻译。

`scenarios/menu-language.cjs` 在 Desktop Electron/Metal 与 Chromium 各用 Oaxaca 切到中文再切回英文，核对 25 项工具提示和辅助标签、File → New、Explore → Matrix、Edit → Category、无时间组时禁用 Time Player。MCP 和 WebMCP 切换前后以同一 epoch 读取 ppov_10 前两行一致。语言是本机显示偏好，不改变工具参数。另用 `menu-labels.cjs` 检查 125 项静态文字、New 菜单与新值语境及恰好名为 Map 的自定义标题。

### 4.12.3　Preferences → Data 的表格显示精度 · 阶段 479

旧版 GeoDa Preference Setup → Data 的默认显示位数为 6，Edit Variable Properties 的 Oaxaca 实数字段 ppov_10 等显示 6，ID 整数列留空。参考卷一第 2 章 02_8 的 Integer、Real、String 类型，以及 PreferenceDlg::OnDisplayDecimal 刷新已打开表格的逻辑。Next 用 System / Data 分页，支持键盘切换。自动实数列默认六位，也可选 0–15 或完整精度。按 Apply 确认，草稿可取消。列覆盖优先，存储精度和字段原值独立。Data 其他设置分项跟进。

`scenarios/table-defaults.cjs` 在 Electron/Metal 和 Chromium 用 Carjackings 实测，已打开表格中 Longitude 从 −87.648175 切到 −87.65，双击编辑仍为 −87.648174955，Latitude 独立 0 位显示 42。恢复默认后取消仍为 2。MCP 与 WebMCP 的 geoda_table_properties 返回 effectiveDigits 2 / 0，geoda_table_read 前两行不变。修复分页组件变量作用域后两端通过。严格 TS 检查通过，另用 TypeScript 检查 210 个 JSX 文件的未定义标识符，并通过内存移除 digits 声明的反例。

### 3.11　Save As 和 Save Selected As 的 CSVT 文件 · 阶段 480

旧版 File → Save Selected As → 文件夹 → Comma Separated Value，保存框只选 CSV 名，取消返回设置再取消回地图。GeoDa Preference Setup → Data 的 Create CSVT when saving CSV file 默认关闭。对照卷一第 2 章 02_8 CSV 输入图、OGRDatasourceProxy 的 CREATE_CSVT 和本机 GDAL 导出示例。Next 在本机偏好之外允许本次另存覆盖。两端均使用一个 ZIP 保存同名 features.csv、features.csvt，有坐标时附 features.prj。这样在用户选择目标后只写一个文件。单独时间表与分析报告导出不走 File → Save As。

`scenarios/csv-types.cjs` 的 Electron 与 Chromium 用 Carjackings 选两行，MCP / WebMCP geoda_save_as 继承偏好，csvt:false 保留单文件，拒绝其他格式配 csvt。两端 ZIP 字节相同，19 列一一对应，末两列 CoordX / CoordY，主键 String、经纬度 Real。解压后 CSV 与单文件一致。本机 ogrinfo 独立打开 ZIP，识别 2 个 Point 和 WGS 84。类型取自实际 DuckDB 输出列，不猜测文本日期。

### 1.19　教学项目与练习册入口 · 阶段 481

旧版 Quantile: ppov_10 的 File 菜单禁用 New、Recent、Open Project，保留保存和关闭。Help 为更新、报告问题和捐赠，Next 另有离线练习册。与卷一 02_2 文件页对照。修正课堂测试服务器误把 ?lang=zh 当作路径的问题。以 70f98d3 为隔离构建基线，Chromium 对照离线页和 M12，33 章、698 节、161 个练习、22 个练习文件、39 项对照通过。

标准打包流程新增 8 项。chapter-projects.cjs 由原始数据生成六个 DuckDB 项目，逐个重开检查窗口与选中行键。Oaxaca-Linked 恢复 99 行，Oaxaca-Averages 恢复 121 行。另由 co-project 和 movie-project 生成共址与动画，1,426 个对照值误差为零，动画第 21 帧、21 条选中。这里只核验生成与重开，整包启动和视图检查另记。

### 1.20　双语试用说明与项目清单 · 阶段 482

沿用 1.19 旧版菜单和卷一截图核对结果，改正空项目启动、Classic HD 默认图标、按需开表、变量选择、图例和关闭项目的操作路径。新增英文说明。两种语言各列出 18 个基础项目。打包时复制两份说明并互链，比较引用文件集合与实际项目，记录语言入口。以已有课堂包的 18 个根目录文件名验证互链和集合相等，再把临时目录中的 Chicago.gda 替换为错误文件名确认拒绝。此处不把旧包作为新构建验收证据。

### 1.21　独立图层窗口与调色板验收 · 阶段 483

对照旧版 Oaxaca Quantile ppov_10 的 Options 和卷一图 2.4，工具栏保留项目命令，地图字段在图层窗口。修正课堂验收误读隐藏控件的错误。Desktop 从 Map Layer Settings 进入独立 Layers & style 窗口，实测字段宽 138 px，Web 从地图工具栏打开。按卷一图 4.7 显式指定概览变量 housing、sanitation，避免默认字段的缺失值改变直方图合计。

阶段 481 隔离构建通过两端 visit106 和 book106_gate，Ceará 自然断点分组 9/36/66/67/6，四次应用或取消后联动键 6、9 与原始文件一致。visit141 的 MCP 和 WebMCP、24 个色带、键盘搜索、反转、手改色和断网回退通过。气泡图按宿主实际可用空间绘制，分别检查有效像素尺寸，剔除该尺寸后严格比较全部返回内容。未启用联网瓦片。

### 18.6　从工具栏到条件地图的课堂验收 · 阶段 484

旧版 Map → Conditional Map 显示 Horizontal Cells、Vertical Cells、Map Theme，当前 Oaxaca 会话带入 AREA100、QT、ppov_20。对照[卷一 §8.4 的 2×2 条件地图](https://lanselin.github.io/introbook_vol1/conditionalplots.html#conditionalmaps)。Next 在新项目中两个条件为空，需指定至少一个。visit31 显式选择 ChicagoCCA 2000_POP、2010_POP、TOT_POP，按 OK 后检查 77 个不重复地区。

Electron 与 Chromium 的 book31_gate 通过，逐一核验 25 枚经典图标及标题、7 个下拉入口、键盘循环、21 条窗口路由和 Douglas 的选中键 35。含标题、原图摘要、路由和菜单状态反例。

### 15.6　跨宿主教学项目的气泡大小与联动恢复 · 阶段 485

对照原版 Oaxaca Bubble Chart Variables 和[教材调整气泡大小的图](https://lanselin.github.io/introbook_vol1/three-variables-bubble-chart-and-3-d-scatter-plot.html#bubble-chart-options)。Web 从已恢复的气泡图右键打开 Adjust Bubble Size，核对滑条 1.2 与读数 120%，关闭后查图例与 3D、PCP、矩阵和条件地图。属性表按需打开。

复用阶段 481 的 Desktop 项目，Web visit138、两项 book138_gate、project-db 和回传 Desktop 均通过。覆盖 85+125 行、选中键与排序、九个分析窗口、单元格修改和撤销重做，以及 Chicago.gda 的 207 个联动记录。

### 1.22　连接窗口补全示例库和断网恢复 · 阶段 486

旧版打开项目后 File → New、New From Recent 和 Open Project 禁用，Close 仍可用。参考[第一册图 2.2](https://lanselin.github.io/introbook_vol1/pics/pics02/02_2_openfiledialog.png)。实际课堂步骤暴露出连接窗口只列出 7 个教材样例，无法按两种语言的说明找到 Guerry。

共享 SampleBrowser.tsx 默认列出样例清单的全部 17 项。保留教材筛选与数据原名，支持字段检索，中文补齐样例说明。额外 10 项从随包 GeoJSON 生成行数、字段与缩略图，npm run typecheck 校验索引和 TSX。visit486 中文 Electron 与英文 Web 比较 geoda_workspace_state 的样例清单，分别筛出卷一 7 项、卷二 5 项，搜索 Litercy 后打开 Guerry，geoda_table_read 读回原列。

隔离构建的 offline.cjs --teaching 依次执行升级失败、断网、重试和再次断网。两次从空项目经连接窗口载入 Guerry、显示表格并选择，先关闭再打开 Chicago.gda，207/1412 及第二卷第 12 章自评进度恢复，应用请求漏出数 0。

### 1.23　本地课堂试用包及十万点跨窗启动检查 · 阶段 487

阶段 481 的干净快照（70f98d3，合入 481–487 本轮发布所需文件，不含并行回归开发）在 Apple M2 Max 完成本地打包。首次失败的 React 序号 2–4 都是选择版本 0 的重复通知。改为按对应帧选区版本和刷选调用次数推进，重复通知仍校验计数。反例覆盖真空刷和过期计数，安装包的直方图选 16444、反选 83556、清零、地图 14383、散点 36846，再开散点、地图均通过。拒绝定位、MCP 枚举、双语 README、ZIP 完整性和移动后 codesign --verify --deep --strict 通过。

本地 dist/teaching-lW0Aq7NS.zip，SHA-256 为 `ea6c2178004b044dac61e85e12019fdcdabee23df5783149c637a19a99fb37a5`。18 个 DuckDB 项目、74 个 Web 离线资源、33 章 161 项流程、86 个工具、61 种视图。使用 occluded 模式，macOS arm64 本机临时签名，未公证、未对外发布。此包不包含后续开发。未做其他平台实机、联网瓦片或 24 窗压力测试。

### 1.24　WFS 和 GeoJSON 请求超时 · 阶段 488

旧版 GeoDa Preference Setup → Data 显示 5 秒，PreferenceDlg::OnTimeoutInput 接受非负整秒。参考[第一册图 2.5](https://lanselin.github.io/introbook_vol1/pics/pics02/02_5_geojson.png)。Next 将原有 30 秒定时器改为本机首选项（默认 5，0 不限时），Web 数据源页可单次覆盖，作用于读取目录和要素，不改动项目。浏览器计时器上限为 2147483 整秒。MCP / WebMCP geoda_connect_source 可预填 timeoutSeconds，仅适用于 wfs 和 geojson，用户仍需点 Connect。

visit488 中文桌面和英文浏览器验证应用 1 秒、重置草稿后取消、WFS 临时 0、主动停止、重试超时和新 GeoJSON 继承 1 秒。模拟 Worker 挂起与迟到回调，无外部请求，验证终止和拒绝旧响应，拒绝负数、小数、溢出、空值和文件连接误用。npm run typecheck 通过。

### 1.25　SQLite 元数据可见性 · 阶段 489

参考[卷一图 2.3](https://lanselin.github.io/introbook_vol1/pics/pics02/02_3_fileformats.png)，实开旧版 Table → Merge → SQLite/SpatiaLite 的 Mixed375.sqlite。旧版默认不隐藏，列表在三个数据层后还包含 geometry_columns、spatial_ref_sys、SpatialIndex、日志、视图等。Next 沿用原有默认隐藏，可在 Preferences → Data 改默认，或在连接与合并的 Layer names 窗口临时显示。只提供已识别且非空的普通空间元数据表，跳过虚表、视图、内部索引及日志。预选元数据时显示该表，并保留用户确认步骤。改为隐藏时选择普通层。另修正中文示例卡片的点要素标签。

visit489 在中文 Electron 与英文 Chromium 通过，MCP / WebMCP geoda_connect_source 指定 geometry_columns 后列出 3 个业务层和 6 个描述表，geoda_table_read 读回 towns / 4326 与 projected / 3857。设置应用后重开，普通表 Annual totals 预选保留，重置后取消不生效。共享列表改变后定向验证 visit388，单表取消、多表选择、Enter 和键匹配通过。npm run typecheck 通过。

### 4.12.4　日期和时间格式的识别顺序 · 阶段 490

实开经典版 Preference Setup → Data，Table: Date/Time formats 用逗号分隔 11 项。Table → Calculator → Date/Time 只需选结果、运算符和列或常量。参考卷一第 2 章 02_8 CSV 类型配置及 GenUtils.cpp 的格式尝试顺序。Next 采用原顺序，允许在本机保存 1–32 项，自动识别时逐行使用首个匹配，仍可手选格式。历史建议与识别顺序分开。MCP 和 WebMCP 的 geoda_calculator 显式传 pattern 或有序 patterns，便于跨机器复现。

共享 Rust 验证日期与时钟混合、闰日、顺序和无效列表。visit490 中文 Electron 与英文 Chromium 验证草稿重置再取消、错误格式、04/03/2024 日优先为 3 月、手选月优先及工具反序为 4 月。Carjackings 全部 1412 条解析成功，首行 23 点，零点 75 条。另验 DuckDB 表达式转换，纯时间月份为 0，非法闰日为空。npm run typecheck 通过。构建与执行使用阶段 481 隔离源码同步本阶段文件。

### 4.12.5　变量属性中的混合日期转换 · 阶段 491

实开 Oaxaca 的 Variable Properties，右击 mun_name 的类型未弹出菜单，双击显示六种类型，退出后仍为 string。对照卷一[图 2.17](https://lanselin.github.io/introbook_vol1/pics/pics02/02_17_variableprops.png)与[图 2.19](https://lanselin.github.io/introbook_vol1/pics/pics02/02_19_editdate.png)。Next 文本列转日期、时间或日期时间默认按偏好匹配。手填格式覆盖，清空恢复自动，保留成功格式历史。已是日期类型的字段仍用存储格式。打开对话框时固定格式顺序，Rust 同一转换器用于全列预览及写入，任一值无效则禁止应用。MCP / WebMCP geoda_table_type 支持显式 patterns，省略仍用存储格式。

Rust mixed_temporal_conversion 和 visit491 通过。中文 Electron 和英文 Chromium 使用 Carjackings，第一条临时改为 2023-02-29，预览准确标记该行，工具拒绝覆盖。改为 2024-02-29 后预览全部 1412 条有效，核对工具写入、撤销、单格式失败、恢复自动并从 UI 写入，首两行分别为 2024-02-29 00:00:00 和 2020-08-09 20:30:00。npm run typecheck 通过。

### 19.4.4　聚类自动加权的停止条件 · 阶段 492

实开 Preference Setup → Data，Stop criterion for auto-weighting 默认 0.000100。对照[卷二图 6.13](https://lanselin.github.io/introbook_vol2/pics/pics24/24_13_kmeans_varsetting.png)和 AbstractClusterDlg.cpp。旧版 SC K Means 设置直接选邻接矩阵，普通 K Means 勾选几何质心后可点 Auto Weighting。Oaxaca 选 ALTID、ppov_10、ppov_20 和 OaxacaOaxacaQ178，出现未投影提示，继续后权重 0.940002、滑块 94。Next 按投影后的质心计算，这里只对照控件行为。

Next 新运行读取本机偏好，既有窗口记录运行参数。geoda_view_open / geoda_view_update 的 scmeans、spatialMode=auto 可显式给 autoWeightStop，未指定默认 0.0001，改为手动时清除。值须大于 0 且小于 1。Rust 按区间全宽停止，另防止浮点中点不再变化。中英双语评估说明显示实际阈值。修正暗色表格和连通分量表头。

Rust 断言默认 14 步及边界。visit492 中文 Electron 和英文 Chromium 使用 Ceará，偏好 0.0625 试算 4 次，权重 0.9375、滑块 0.93，MCP / WebMCP 更新 0.015625 后试算 6 次、0.890625。手动改为 0.53、非法范围拦截、保存视图选项校验及 npm run typecheck 通过。截图 runs/phase481/src/runs/phase492/criterion.png。

### 1.26　PostGIS 元数据可见性与合并 · 阶段 493

实开旧版 Preference Setup → Data，Hide system table in Postgresql connection 未选。Table → Merge → Select datasource → Database 默认 PostgreSQL/PostGIS，依次为主机、端口、库名、用户名与密码。对照[卷一图 2.2](https://lanselin.github.io/introbook_vol1/pics/pics02/02_2_openfiledialog.png)和 GeoDa.cpp 的 PG_LIST_ALL_TABLES。

Next 保留默认只列空间图层，可在偏好设置和当前连接中显示两张元数据表。geometry_columns 只列本账号可读且可加载的几何列，spatial_ref_sys 只读 public 下有权限的普通表，限 10 万行与 32 MiB。两者均可单独打开或合并，不作为地图覆盖层。未开放所有数据库表、视图和系统目录。MCP / WebMCP geoda_connect_source 的 postgis 驱动只能预选这两个元数据名，仍需用户输入连接参数并确认。

临时 PostgreSQL / PostGIS 的 visit493 中文 Electron 与英文 Chromium 通过。仅显示两层和两张元数据表，排除未授权 hidden。geometry_columns 读取 POINT 3857 与 POLYGON 4326，合并预览按 srid 匹配 spatial_ref_sys 的 8500 行中两条，未写回。database332 定向回归检查默认目录、坐标变换、权限和 Web 来源，npm run typecheck 通过。临时服务均已关闭。

### 4.11.6　合并 CSV 字段配置 · 阶段 494

- 旧版 Preferences → System 默认勾选 Merge CSV 配置。Table → Merge 选 StackClassic435.csv，连接前显示 [卷一 CSV 配置图](https://lanselin.github.io/introbook_vol1/pics/pics02/02_8_csv_input_dialog.png) 中的首行字段名、类型、坐标和 10 行预览。双击 code 可在七种类型中选，008、009 识别为 String。旧版 Cancel 后仍出现新来源键，Next 取消时保留原来源，避免意外导入。
- Desktop/Web 共用 MergeCsv.tsx 和表格样式。支持 CSV/TSV、四种分隔符、1–100 行预览、逐列类型和可选 WGS 84 经度纬度。DuckDB 读取全文件判断候选类型，确认时拒绝将小数取整或坐标越界。System 可关闭自动弹出，MCP/WebMCP 的 geoda_table_merge 传 source=csv 可明确要求文件复核，后续沿用键匹配及 apply。
- 隔离构建 typecheck、visit494 中文 Electron/Metal 和英文 Chrome 均通过。无表头 TSV 保留 007，取消未导入。带引号逗号和中文的 CSV 调整 10 → 12 行，末行 2.5 选整数被拒，改 Real 后导入含点表。ChicagoCCA 12 匹配、65 未匹配，核对全部 77 行。另检验网格间距、水平溢出和确认按钮命中，桌面暗色截图 runs/phase481/src/runs/phase494/table.png。Web visit105 和单独调用 driveMerge17 倒序按键合并、联动选择通过。

### 1.27　最近打开和示例数据侧栏 · 阶段 495

- 实开旧版 GeoDa Preference Setup → System，Show Recent/Sample data panel in Connect Datasource Dialog 勾选，下一项是 Merge CSV。参照[第一册连接窗口](https://lanselin.github.io/introbook_vol1/pics/pics02/02_2_openfiledialog.png)保留独立文件、数据库和 Web 入口。
- 两端的系统选项和连接窗口“隐藏最近打开和示例数据”读写同一份用户偏好，沿用已有设置。New From Recent 始终打开最近列表。MCP/WebMCP geoda_connect_source 的可选 showSamples 只指定本次窗口初态，不改个人偏好，也不向工具公开最近路径。
- typecheck、visit495 中文 Electron 和英文 Chrome 通过。默认展开，Apply 收起，恢复默认后取消仍收起。核对 Recent、两种工具覆盖、连接窗口重新展开后再次打开，侧栏样例和 geoda_workspace_state 都是 17 个。

### 7.19　主地图选区透明度 · 阶段 496

- 旧版 Oaxaca Quantile ppov_10，570 行选中 38，图例右键调整图例，Options → Color 调整外观。Preferences → System 的地图透明度滑块为 255 和 80，对应 0.00 和 0.69，经典黄色交叉线默认关闭。对照[卷一框选](https://lanselin.github.io/introbook_vol1/pics/pics02/02_30_rectangle_selection.png)和[点击 11 月图例](https://lanselin.github.io/introbook_vol1/pics/pics02/02_31_map_select_nov.png)，选中点保留分类色。
- 主地图 Legend Options → Selection transparency 折叠区可调选中和未选中值，随各图的样式存入项目。Rust 校验两个字节，MCP/WebMCP geoda_map_legend 接受 selectionAlpha，geoda_map_state.legend 返回当前值。无选区时不衰减，邻居专色不变，Web 半透明选中点不复用会重复绘制的暗点背景。此处是每图设置，未覆盖系统级默认值、黄色交叉线、独立结果图。
- Rust map_selection_alpha_roundtrip_and_invalid_edits、typecheck、visit496 中文 Electron/Metal 和英文 Chrome 通过。Carjackings 的 37 点透明度 0.20，其余 1,375 点 1.00，核对 SVG 填充和描边、.gda 重开 [204,0]。桌面保存检查改读保存完成状态，避免中文界面等待英文 Saved。Web --map-pixels 按实际居中投影和深色背景定位 85 个 Guerry 面，点中巴黎 75。16 组 WebGPU 合成读回通过，含选中点面 RGB [230,88,95]。桌面本阶段检查实际窗口及导出，未在 Metal 逐像素读回。

### 7.20　独立地图和 Cartogram 分别设置选区透明度 · 阶段 497

- 旧版 Oaxaca 的 Unique Values KM455 分类数为 281、127、101、61。与 Cartogram → AREA100 / AREA100 共用 38 条选区。右键核对 Selection Shape、Color、Save Selection。对照[卷一分类选择](https://lanselin.github.io/introbook_vol1/pics/pics02/02_31_map_select_nov.png)和[图 5.10](https://lanselin.github.io/introbook_vol1/pics/pics04/04_29_linkedcartogram.png)。圆图未选项比地图更淡。CartogramNewCanvas 使用 TemplateCanvas.cpp 的 plot_transparency_unhighlighted=50，MapNewView.cpp 使用 80。
- 双端图例设置用同一控件。Cartogram 圆形默认 [255,50]，独立地图及圆图的地理对照窗默认 [255,80]，分别保留分类色。地图和圆图支持 geoda_view_open / geoda_view_update 的 selectionAlpha，持久化至 options.appearance。权重邻居叠加仍采用其自己的样式。
- visit497 中文 Electron 与英文 Chrome 在 Ceará 联动 6/184，核验每个图形透明度。独立地图从 [204,51] 调至 [153,0]，圆图在界面调至 [255,102]，主地图仍为默认。双端 DuckDB 重开恢复各自设置。更新地理对照窗口预期后 visit356 两端通过，点选 2301802，图例选中 43。桌面截图 runs/phase481/src/runs/phase497/circles.png。

### 8.7　Cartogram 布局预览与导出 · 阶段 498

- 实际旧版 Oaxaca，AREA100 同时指定大小与颜色，保留 38/570 选区。对照 [卷一图 5.10](https://lanselin.github.io/introbook_vol1/pics/pics04/04_29_linkedcartogram.png)。右键 Copy Image to Clipboard / Save Image As → Canvas Layout Preview，Show Legend 与 Use Transparent Legend Background 默认勾选，隐藏图例时背景选项禁用。Save 进入 1592 × 1106 pixels / 300 dpi，取消回到预览。
- Desktop 与 Web 复用同一张 SVG 快照，保留圆心、半径、相机、选中颜色与轮廓，移除临时框选线，按当前顺序生成图例。可拖动、方向键微调、调整大小，另存 PNG 或 BMP。MCP / WebMCP 的 geoda_plot_image 默认完整图，part=legend 仍单独返回图例，支持 layout、单边尺寸与 DPI。沿用 Rust 圆图计算。
- 隔离构建 visit498 双端通过，Ceará 184 个圆，中文深色桌面 / 英文浏览器，核对 1592 × 1106 PNG、796 × 553 BMP、图例移动与隐藏时图形不偏移、取消尺寸对话框。visit158 双端实际保存 PNG 宽 1592；桌面截图 runs/phase481/src/runs/phase498/cart-layout.png。未覆盖系统剪贴板的外部粘贴。

### 7.21　独立地图预览与矢量导出 · 阶段 499

- 旧版 Oaxaca 的 Unique Values: KM455（选中 38/570），对照[卷一按图例选择](https://lanselin.github.io/introbook_vol1/pics/pics02/02_31_map_select_nov.png)。右键 Copy Image To Clipboard / Save Image As → Map Layout Preview，保留原选区与 4 类图例。Save 进入 1592 × 1106 像素、300 dpi，Close 两次依次回到预览与地图。Explore/MapLayoutView.cpp 的格式为 BMP、PNG、SVG。
- 独立 mapView 共享导出窗口，保留底图、网络和分类几何，在线底图截图附署名。透明图例跨暗色背景和浅色底图时给文字加白色描边。圆图和地图的 PNG、BMP、SVG 同步开放给 geoda_plot_image（MCP / WebMCP），仅图例仍用 PNG，地图与图表预览标题分开翻译。
- 隔离构建 visit499，中文 Electron/Metal 与英文 Chromium/Wasm 通过。Ceará 导出 SVG 含离线底图、0.73 填充不透明度、184 个记录与 6 个选中标记。核对 796 × 553 / 150 dpi、超限和冲突参数拒绝、PNG 和 BMP 尺寸、地图预览关闭后选区不变及圆图 184 个 SVG 圆。截图 runs/phase481/src/runs/phase499/map-layout.png。本轮未请求在线瓦片。

### 7.22　独立地图十按钮、范围和叠加图层 · 阶段 500

- 对照[卷一新地图](https://lanselin.github.io/introbook_vol1/pics/pics02/02_28_carjacknov.png)和旧版 Oaxaca KM455。逐项核对 Select、Invert Select、Add Map Layer、Map Layer Settings、Zoom In / Out、Pan、Full Extent、Base Map、Refresh 的顺序。实看框选放大和平移时左侧图例保持原位、选中仍为 38/570。旧版缩小以后本次自动化点 Full Extent 未见复位，故不以该次结果作为复位依据。
- mapView 复用导航、图层管理和底图组件，视图范围随窗口宽高和图例宽度变化，等比绘制数据，底图延伸到整个窗口。拖动过程中不写入中间视野，释放后将各窗 camera 记入项目，geoda_view_open / update 支持中心与 1–24 倍缩放。图层投影兼容原 584 × 370 和独立地图 620 × 500 坐标。载入时先量绘图区再报告底图就绪，旧底图保持在原位置直到新帧可用。
- visit500 双端通过。ChicagoCCA 77 区反选、框选放大、拖动、刷新保留视野、缩小、全图回到 Select、底图取消、图层设置及添加 Carjackings 的 1,412 点。工具设置 [0.45,0.4,1.7] 和离线底图，SVG 视野和 .gda 重开一致，越界拒绝。中文桌面截图 runs/phase481/src/runs/phase500/camera.png。未验证实体触控板。

### 7.23　独立地图选择形状、保存选择和邻居 · 阶段 501

- 旧版 KM455，右键 Selection Shape → Rectangle / Circle / Line，实拖圆形与线形分别命中 298 和 194 个观测。对照[卷一地图框选](https://lanselin.github.io/introbook_vol1/pics/pics02/02_30_rectangle_selection.png)与 TemplateCanvas::UpdateSelectionPoints，按记录中心选取，线选同时限制外接矩形及到直线的距离。右键 Save Selection 默认 SELECTED，选中 1、未选 0、未勾选 include neighbors，取消不写表。
- 两端 mapView 支持右键改选区形状、独立存储 shape、保存选择。MCP 与 WebMCP 可通过 geoda_view_open / update 指定 shape，geoda_spatial_select 可带该窗 id，以完整画布归一化坐标指定非零拖动。界面和工具共用 containsCenter，选择提交及邻接、表格赋值仍使用共享 Rust 工作区。
- visit501 两端 ChicagoCCA 在 1.5 倍视野下实拖，圆形 13、线形 2、逆向矩形 10 条，与工具逐键一致。拒绝旧版本号和无长度的独立地图拖动。取消未写入，选择 1 条、加一阶 Rook 邻居写入 5 条，保留原选区。77 行含空值与 geoda_selection_save 逐条相等。中文截图 runs/phase481/src/runs/phase501/save.png。

### 7.24　独立地图状态栏及邻接提示 · 阶段 502

- 旧版 ppov_10 分位数图右键 Show Status Bar：底栏显示 570 条观测、194 条选中，取消勾选后画布和图例向下扩展，再勾选恢复。对照[教材的无主题地图](https://lanselin.github.io/introbook_vol1/pics/pics02/02_25_selected_in_map.png)与 MapCanvas::UpdateStatusBar 的单选和悬停邻居提示。
- 新增 MapStatus.tsx。总数和非空选区计数位于各地图底部。普通图悬停显示行号、记录键和数值，连接图悬停优先，移开后回到唯一选中记录。邻居列表取自 Rust 已载入的矩阵，最多显示前 20 个键。geoda_view_open / update 可设置 status，geoda_weights inspect 可取完整邻居，开关随 .gda 恢复。
- typecheck 和 visit502 双端通过。ChicagoCCA 首行 #1 对应键 35、总人口 21,325，Rook 邻接 36/38/33/34，移至键 36 后改为 35/38/39，逐项与工具接口一致。检查隐藏后绘图区增高、重开保留关闭和 1 条选区、工具重新打开。桌面重开后等表格入口可用再读取状态。中文截图 runs/phase481/src/runs/phase502/neighbors.png。多重重叠点当前只显示最上方一条。

### 7.25　重叠点悬停和单击 · 阶段 503

- 对照[卷一按月份分类的 Carjackings](https://lanselin.github.io/introbook_vol1/pics/pics02/02_29_uniquevalues_month.png)。旧版 ppov_10 缩小后底栏实见多条 obs 与省略号，点击计数本轮未稳定复现。按 TemplateCanvas::DetermineMouseHoverObjects、GdaPoint::pointWithin 和 UpdateSelectionPoints，点层悬停距离平方不超过 16.5，点击横纵各 1 个逻辑像素，按数据行顺序显示前三条。单击切换命中项，Shift 单击保留其他选中行。
- 独立地图用 pointPicker.ts 在横坐标有序索引上查询。重叠多边形点击按 SVG 填充区域判断。geoda_spatial_select 的 mapView id 现接受相同起止点，复用该窗口投影和点击逻辑，修订号过期时拒绝。界面和工具均经共享工作区发布选择，替代 7.23 的零长度限制与 7.24 的单条提示。
- typecheck、visit503 中文 Electron/Metal 和英文 Chromium/Wasm 均通过。1,412 点真实数据，悬停显示 #10、#11、#155…，实际点击命中 2 条，工具和界面交替取消、重选，Shift 保留另一条。截图 runs/phase481/src/runs/phase503/overlap.png。

### 7.26　形状中心、泰森多边形和最小生成树 · 阶段 504

- 对照卷一[中心点显示](https://lanselin.github.io/introbook_vol1/pics/pics03/03_5_mean_centers.png)、[坐标写表](https://lanselin.github.io/introbook_vol1/pics/pics03/03_6_centers_table.png)、[独立点层](https://lanselin.github.io/introbook_vol1/pics/pics03/03_7_mean_centers_shp.png)、[泰森多边形](https://lanselin.github.io/introbook_vol1/pics/pics03/03_8_thiessenpoly.png)。旧版 ppov_10 实开 Shape Centers 六项，平均中心和质心可同时显示，两个写表框默认 COORD_X / COORD_Y，全选，可取消单轴。两类 Save 都进入 Save As。面图的 Thiessen 三项禁用，生成树可设三档粗细、颜色，保存时选 ID 或新增 POLY_ID。
- mapView 复用 Rust geometry、ShapeLayers 和原保存流程。图形与独立地图使用同一投影和视野，SVG 保留附加几何。MCP 与 WebMCP 的 meanCenters、centroids、thiessen、spanningTree、treeWidth、treeColor 随窗口记录，summary.shapesReady 表示已绘制。geoda_geometry 支持按键取坐标、写表与导出。保留原有 EPSG 4326 计算约定，教材截图用本地投影，数值单位不能直接比较。
- visit504 中文桌面 ChicagoCCA 77 组中心均有偏移，树 76 边、拒绝面图 Thiessen。英文 Web Carjackings 1,412 组中心重合、1,411 边、1,412 格。分别实际导出 77 个点和 1,412 个面为 GeoJSON，核实前 25 项及单列平均中心写入。修改共享绘制后 visit320 两端原匹配地图通过。截图 runs/phase481/src/runs/phase504/coordinates.png。

### 7.27　独立点图的热图和核心距离 · 阶段 505

- 旧版 Oaxaca 面图右键禁用 Heat Map，主菜单点 Display Heat Map 未生成热图。点图实操见阶段 323。对照卷一[默认热图](https://lanselin.github.io/introbook_vol1/pics/pics19/19_02_default_heat_map.png)、[73 km](https://lanselin.github.io/introbook_vol1/pics/pics19/19_03_heat_map73.png)、[核心距离分组](https://lanselin.github.io/introbook_vol1/pics/pics19/19_23_core_heatmap.png)。
- 独立 mapView 与 Neighbor Match 共用双语菜单、Rust 最小生成树阈值、带宽、核心距离、单色或分类色、轮廓、透明度及上下顺序。MCP / WebMCP 的 geoda_view_open、geoda_view_update 共享 heatMap 选项及非负距离校验，最多一万点。投影坐标用当地纬度近似地面尺度，经纬度平面纵向按纬度余弦修正，不等同于逐点测地缓冲区。
- visit505 中文 Desktop Carjackings 共 1,412 点默认 0.07882045645118141°，改为 0.0104043°，拒绝负数 Longitude。英文 Web ItalyBanks 共 261 点改为 73 km，再逐项比对 distnn。两端核对各点位置、分类色、层序、81% 透明度、.gda 恢复与 SVG 数量。共享控件改动后 visit323 两端也通过。截图 runs/phase481/src/runs/phase505/heat.png。

### 7.28　独立地图的 Color 右键菜单 · 阶段 506

- 实开旧版 Oaxaca ppov_10，Color 依次为 Outlines Visible、Show Map Boundary、Background Color。关闭内部轮廓后可单独绘制外边界，背景打开系统 Colors。另参照卷一[点图框选效果](https://lanselin.github.io/introbook_vol1/pics/pics02/02_30_rectangle_selection.png)。
- mapView 复用 LISA 菜单与合并轮廓绘制，右键、图例配置和 .gda 使用同一窗口外观。MCP / WebMCP geoda_view_open、geoda_view_update 支持 outlines、boundary、background 和已有的 legendBackground。点图禁用外边界，同时传入互斥参数会报错。
- visit506 桌面中文 Ceara 184 个面、Web 英文 Carjackings 点图，核实轮廓互斥、两种背景分别恢复、SVG 外边界与原图同步，再由工具恢复全轮廓。共用组件的 visit299 Oaxaca LISA 两端通过。截图 runs/phase481/src/runs/phase506/perimeter.png。

### 1.28　System 中的地图选区透明度 · 阶段 507

- 旧版 GeoDa Preference Setup → System 选中 255（0.00），未选中 80（0.69），经典黄色交叉线默认关，图表未选中 50（0.80）。参照卷一[点击图例后的点图](https://lanselin.github.io/introbook_vol1/pics/pics02/02_31_map_select_nov.png)。
- System 的地图选区滑块采用同一 8 位参数。Apply / OK 更新当前用户，Reset 后取消仍保留先前设置。主地图 Rust/Metal 和 WebGPU、独立地图与图像导出使用默认值，单图覆盖优先，继承值不写入 .gda。MCP / WebMCP geoda_map_state 返回生效值，geoda_map_legend 和 mapView 的 geoda_view_update 支持 useProfileAlpha=true 清除单图覆盖，不允许远程改个人偏好。
- Rust 单测、原生和 Wasm 构建及 TS 检查通过。visit507 桌面中文和 Web 英文对 Ceara 7/184 选区检查 Apply、取消重置、主图状态和独立地图 SVG 的 204/51 → 153/102 → 204/51。Web 菜单驱动首次遗漏图片内容，补齐后仅复跑该端。截图 runs/phase481/src/runs/phase507/profile.png。原生 GPU 的新设置核对了实际进程回报和 uniform 代码，未独立取屏幕像素。

### 13.5　散点图选区与图表透明度 · 阶段 508

- 实开旧版 Oaxaca AREA100 × CARD470，选中 194、其余 376，共 570。右键 Color 包含回归线、点、背景三个选项，没有透明度滑块。System 图表滑块 50，读数 0.80。对照[卷一图 7.11](https://lanselin.github.io/introbook_vol1/pics/pics07/07_11_regimereg.png)。
- System 增加图表默认透明度，作用于共用 Explore 绘制的二维图和变形地图的圆。三维、专用分析窗口及原生简版诊断图不使用该偏好。SCATTER 选中点保留自定义颜色、空心和半径，超过五万点沿用密集点方块。Color 增加单窗覆盖。MCP / WebMCP 支持 unselectedAlpha、summary.unselectedAlpha 和 useProfileAlpha，变形地图也可清除单窗覆盖。Canvas 导出与 GPU 分开核实。
- visit508 中文桌面和英文 Web 使用教材 ppov_20 × pfood_20，15/570，透明度两端极值变更不改变斜率。PNG 中只显示选区与全部显示的绿色像素分别为桌面 364 / 9653、Web 466 / 12441，两组橙色均为零。Web 专项 visit509 真实 GPU 读回两个半径 14 的圆环，376 → 188 → 360 → 376 个有色像素，只上传一次几何。TS 检查通过。截图 runs/phase481/src/runs/phase508/rings.png。

### 1.29　切层重建与同一图层选区版本 · 阶段 510

- 旧版 Map Layer Settings 实看 Oaxaca 当前 194/570、Folders374 叠加 0/1，后者右键含图层范围、选区缩放、关联设置与清除、连线和填色、轮廓、外边界、移除。对照卷一[图层设置](https://lanselin.github.io/introbook_vol1/pics/pics03/03_19_maplayersettings.png)及[叠加菜单](https://lanselin.github.io/introbook_vol1/pics/pics03/03_20_maplayer_options.png)。工作区切换仍是 Next 的扩展。
- 历史脚本 aa4c13e 起始 8 条，每轮 28 条，第 1244 条是第 45 轮切回 Oaxaca 的首次工作区读取。visit510 只重建 44、45 两组参数，发现普通追加和覆盖层添加的顺序差异，改用样本名查找实时 index、layerId。未复现历史 Workspace changed，不能认定顺序差异是当时原因。
- 中文 Electron / 英文 Chromium 各完成 64 条课堂命令，恢复窗口 4 次，17 个选中行，6 次跨期检查，2 次编辑撤销，6 次过期操作拒绝。2020 的固定断点分类均为 3/18/49/105/395。MCP 和 WebMCP 的 geoda_workspace_state 可同时指定 epoch、revision。测试另在 Guerry 版本 11 暂存一次实际查询，选取 01/02/03 后返回旧查询，两端拒绝选区版本 0 → 1 和已过期的定版读取。结果见 runs/phase481/src/runs/phase510。

### 6.14　同一图层的两种权重与四个连通性窗口重开 · 阶段 511

- 再次运行旧版 Tools → Weights Manager → Histogram，标题为 Connectivity Histogram - OaxacaOaxacaQ178。Options 有 Choose Intervals、Display Statistics、Background Color、Show Status Bar 等。参考[卷一图 10.21](https://lanselin.github.io/introbook_vol1/pics/pics10/10_21_rookvsqueen.png)并置 Rook 与 Queen。补齐 6.5 的重开验证。
- visit511 中文 Electron 和英文 Chromium 用 MCP / WebMCP 打开 ChicagoCCA 的 Rook 直方图、地图、连接图及 Queen 直方图。DuckDB .gda 重开后四窗配置逐项一致，活动矩阵为 Queen。选中 Rook 四邻居的 20 区后，两张 SVG 分别显示 0/20/0/0 和 0/0/19/1/0/0，底色与组数各自保留。移除 Rook 仅关闭三个相关窗口。证据在 runs/phase481/src/runs/phase511。

### 22.1.22　联动 Moran 散点图的显示设置与项目重开 · 阶段 512

- 旧版 Oaxaca 用 Univariate Local Moran’s I 选 AREA100，输出默认仅 Cluster Map，加选 Moran Scatter Plot。独立窗口 Options 有颜色、原点、分组回归、两种精度及线性和 LOWESS 平滑。Edit LOWESS Parameters 默认 0.20、5、0.02。参考[卷一图 13.12](https://lanselin.github.io/introbook_vol1/pics/pics13/13_12_morscat_lowess.png)。
- 修复子窗不独立选期时访问缺期列表导致渲染失败。Desktop 和 Web 将散点图样式随父图 outlets.localScatter 存储，表格数据和计算结果不写入子窗设置。MCP / WebMCP geoda_view_update 可按子窗 ID 调整显示，变量、时期、权重仍跟随局部统计。项目仅恢复显示选项，模拟推断须另行运行。
- visit512 中文 Electron/Metal 和英文 Chromium 通过。ChicagoCCA 77 行的 Rook I=0.35084724645，两端右键关闭过原点轴线，重开保留颜色、精度、圆形笔刷和 LOWESS 0.31/3/0.04，父图仍 99 次、种子 512。单测丢弃非法子窗选项。受影响的差分 visit308 双端通过，含 570 行与更换权重。证据 runs/phase481/src/runs/phase512、phase308。

### 8.8　Cartogram 联动地理图的独立显示与项目重开 · 阶段 513

- 旧版 Oaxaca 依次激活 AREA100 Cartogram 和 ppov_10 Quantile，分别有 Zoom In、Zoom Out 和 Pan，普通地图独立进入放大工具。对照[卷一图 5.10](https://lanselin.github.io/introbook_vol1/pics/pics04/04_29_linkedcartogram.png)。
- 联动地理图保留自己的镜头、选区形状、图例位置宽度、颜色、透明度和显示精度。MCP / WebMCP 可用 geoda_view_update 和 outline 子窗 ID 读写显示配置。修复 Web 在父图重算期间清空子窗布局的情况。与其他地图复用镜头、图例和外观校验，项目不在子窗内重复存储几何或计算结果。
- visit513 中文 Electron/Metal、英文 Chromium 通过。Ceará housing 子窗从 1.5 倍用工具栏放大至 3 倍，重开核对 SVG viewBox、187 px 浮动图例、六个颜色、线形选择、四位精度，父图仍为全图。第一类选中 6 行，恢复停靠与默认颜色保留镜头。三项相关单测通过。见 runs/phase481/src/runs/phase513。

### 4.11.7　时间组同名列合并与未匹配行复核 · 阶段 514

- 对照[卷一图 2.22](https://lanselin.github.io/introbook_vol1/pics/pics02/02_22_merge_dialog.png)。旧版 Oaxaca 用 Table → Merge，选 CSV，默认按 ID 键。用 > 加入 p_PHA20 和 p_PHA10，未核对每行值，旧版提示成功。Calculator 同时列出 p_PHA (all times) 和两列原名称。仅在临时会话操作，未保存源文件。
- Next 保留时间组物理列，为冲突名称追加可编辑的 _1、_2 等后缀。MCP / WebMCP geoda_table_merge 可选 autoRename=true 复用界面规则，默认仍拒绝重名，显式 targets 和自动更名互斥。DuckDB 返回每行匹配标记，预览和 geoda_table_preview 支持 matched、unmatched、matchedMissing，逐行返回 matched。缺失值筛选仍包括所有含空值的记录。
- visit514 中文 Electron 与英文 Chromium，4 条乱序导入记录中匹配 3 条，另有 1 条未用。20002 匹配但仅有 2010 年值，567 条未匹配，最后一页 67 条。实测两列自动更名、原组 2010/2020 不变、重开后逐行核验 570 行，新列空值 567 和 568。9 项界面与合并单测通过。见 runs/phase481/src/runs/phase514。

### 23.10　时空表多组缺期预览与导出 · 阶段 515

- 旧版 Oaxaca Time Editor 依次显示四组，选 p_PHA 后点 Save Space-Time Table/Weights 打开 Save As。对应[第一册 §9.2.1.2](https://lanselin.github.io/introbook_vol1/time-editor.html#savingspacetimedata)。输出包含已定义的时间组，未限定为所点的一组。
- Next 保存面板用双语折叠列表标出每组整体留空的年份。单个观测值缺失不算整期缺失。MCP / WebMCP geoda_time_table 在分页、文件及数据库配置入口返回 missingPeriods。数值、ID 和时间哑变量沿用 Rust time_page。
- TSX 严格检查和 visit515 两端通过。Oaxaca 四期 570 行，Cars 缺 1990/2010，Housing 缺 1990/2000。分别对照 UI 和工具导出的 CSV，每行核对 9 列，按 ID 对应源值和空值，在三处跨年和 2,048 行分批边界核验类型化输出。桌面截图 runs/phase481/src/runs/phase515/gaps.png。

### 19.9.4　DBSCAN 重复坐标与零阈值 · 阶段 516

- 对照[第一卷 DBSCAN 设置](https://lanselin.github.io/introbook_vol1/pics/pics19/19_07_dbscan_settings.png)。旧版 Clusters → DBScan 选 Oaxaca 的 District、Region 人为构造重复坐标，Raw、Euclidean、MinPts 4，自动阈值 0.000000，Run 打开 30 簇地图。编码只用作测试输入。
- 设置与摘要显示距离单位和零半径含义。MCP 与 WebMCP 在密度聚类摘要中给出 distanceUnits。沿用 Rust 自动最大最近邻距离及包含自身的计数规则。
- typecheck 和 visit516 在独立快照 Electron 中文、Chromium 英文通过。从表格独立按两字段分组，逐键核查 570 行的角色、簇归属与核心距离是否为零。自动值 0 时 30 簇全为核心，手动 0 和 MinPts 10 时 27 簇、551 核心、19 噪声、无边界点。重开 DuckDB .gda 后再次逐行一致。后两项为 Next 边界验证。

### 19.9.5　DBSCAN 米与公里 · 阶段 517

- 旧版 Sample Data → Italy Community Banks → Clusters → DBScan。Raw / Euclidean 下 coord_x、coord_y 和 xkm、ykm 的默认阈值分别为 124659.981205 与 124.659981。以 50 公里和 MinPts 10 运行，独立地图与[教材图例](https://lanselin.github.io/introbook_vol1/pics/pics19/19_09_dbscan_50_10.png)均为 70 个未聚类点和 110、19、16、14、11、11、10 七组。
- 删除银行样例的固定默认半径 124.66，初始值与自动预设均由 Rust 求最大最近邻距离。MCP 与 WebMCP 修改输入字段时和 UI 一样清除旧半径，可在同次请求显式给新值。
- visit517 在隔离快照 Desktop 和 Web 通过。实测默认公里值符合旧版，切换到米后自动值为 124659.9812053089。设 50000 米，261 行逐键比较，簇编号（包括两个各有 11 个点的组）与角色全部一致，核心距离换算最大误差小于 8×10⁻¹⁰ 米。换回标准化字段并显式传 0.3，摘要保留新阈值和变换单位。

### 3.12　独立窗口与子图的多屏布局恢复 · 阶段 518

- 旧版 Italy Community Banks 中核对 Window → Move & Resize 的左右、上下与四分区选项，DBScan Cluster Map 和原图为两项。参考[第一卷聚类地图对照](https://lanselin.github.io/introbook_vol1/pics/pics16/16_02_median_cluster.png)，保持独立窗口。多屏项目恢复为 Next 扩展。
- Desktop 在 .gda 记录以工具栏显示器为基准的逻辑偏移 screenOffset，主分析、联动子窗分别定位，不保存屏幕标识。屏幕不存在时与 Web 用同一套逻辑合并到可见工作区，空间足够时平铺，否则错开标题。修正 Web 在重算时清空窗口矩形导致 Cartogram 由 800 回到 960 像素的问题。MCP / WebMCP 的 geoda_workspace_state 传 layout=true 可选读 rect。
- screen-rect.test.cjs 三项模拟通过，覆盖负偏移副屏、联动窗口、拔屏后两排四窗、小屏和无效偏移。visit518 在 Electron 与 Chromium 实际重开 Ceará .gda，直方图、散点图、Cartogram 和轮廓图的 x、y、宽、高 32 个值与保存时最大差 0.25 像素，子窗关联保留。实体双屏热插拔尚缺硬件验收。

### 11.6　Window 菜单、最小化与按变量找回窗口 · 阶段 519

- 旧版 Italy Community Banks → Explore → Histogram 选 xkm，最小化后由 Window → Histogram: xkm 回到同一窗口。对照[第一卷直方图](https://lanselin.github.io/introbook_vol1/pics/pics07/07_02_histpov.png)，标题包含变量名。
- Web 增加中英文 Window 菜单，按窗口和变量列出独立分析及结果子窗，标注最小化项。Desktop 继续用系统 Window，修改语言时同步已开分析标题。补齐 Web 窗口控制、计数和两端重新打开联动地图的翻译。MCP 和 WebMCP 以 geoda_workspace_state(layout=true) 读标题和最小化状态，geoda_view_update 的 windowAction 只接受单独的 minimize 或 restore。
- typecheck、visit519 两端通过。Oaxaca 同时打开 ppov_20（12 箱）和 pfood_20（7 箱），中文再切英文，核对标题，按 ID 最小化、恢复，在 Web 通过中文菜单找回。两图的版本、分箱、摘要与选区版本均不变。混合分箱编辑的请求在最小化前被拒绝。

### 6.15　距离带警告、孤立点与权重 ID · 阶段 520

- 旧版 Italy Community Banks → Weights Manager → Create → Distance Weight。idd、Euclidean、50,000 米触发阈值低于 124659.981205 的确认框，继续生成临时 ItalyBands520.gwt。检查 Connectivity Map 的右键菜单与 Histogram 的 Options → Select Neighborless Observations。直方图标出 6 条无邻居观测，零邻居柱高亮。参考[教材连接地图](https://lanselin.github.io/introbook_vol1/pics/pics10/10_23_connmap.png)。
- 共享 Rust Matrix::isolates 判断有无其他邻居，自连接保留在存储度数中。权重管理器、右键选择和 geoda_weights 的 isolates 筛选共用此结果。独立直方图与 SVG 增加警告。阈值确认和连通分量支持中英文。MCP 与 WebMCP 查询返回权重 key 和供表格选择的 sourceKey。
- Rust 单测、原生与 Wasm 发布构建、visit520 两端通过。独立按两列米制坐标计算的 3290 条有向边逐条与旧版 GWT 及 Next 两端一致。孤立 ID 为 214、250、269、287、302、413，右键选择后对应 6 个行键，导出 SVG 保留选中数和提示。加对角线的核权重仍为 6 个孤立点，每个存有 1 条自身连接。

### 20.7　Moran 散点图的孤立点确认 · 阶段 521

- 旧版继续用 ItalyBands520 和 xkm。Space → Univariate Moran’s I 提示是否移除孤立点，Yes 后标题注明已排除，I 显示 0.989。检查随机化、回归、LOWESS、保存结果右键入口。再次启动选 No 回到原图。参考[第十一章孤立点](https://lanselin.github.io/introbook_vol1/distancewtimplementation.html#weightsisolates)与[第十三章散点图](https://lanselin.github.io/introbook_vol1/pics/pics13/13_12_morscat_lowess.png)。
- 共享 Rust 返回权重拓扑中的孤立行。交互运行时先确认再显示结果，取消编辑保留原图，已保存的图和联动图自动恢复。MCP / WebMCP 全局 Moran 的 isolatePolicy 默认为 exclude，reject 可在替换窗口前拒绝计算结果。摘要给出 isolates，geoda_moran_results 逐行标识 isolate。
- typecheck、原生与 Wasm 构建、visit521 两端通过。261 行独立计算，255 行有效，6 行标准化值及空间滞后为空，I 为 0.9894768958119468，独立值 0.9894768958119469。99 次置换、种子 123456789 两端 p 为 0.01。验证取消改用 YKM 与拒绝请求均保留 XKM。交互入口改动另验 visit187 无孤立点分支，两端恢复 4 种 Moran、写出 570 行。

### 22.1.23　局部 Moran 三个窗口中的无邻居记录 · 阶段 522

- 旧版 Italy Community Banks，Space → Univariate Local Moran’s I，xkm 与 ItalyBands520。默认仅聚类图，勾选显著性图与散点图后分别打开，无全局 Moran 单独启动时的确认框。核对 Options → Randomization → Specify Seed 与右键 Save Results 的三项。参照[第一卷图 16.2](https://lanselin.github.io/introbook_vol1/pics/pics15/15_02_sigclustermap_999.png)。
- 旧版两图图例只列出 255 条。Next 保留另外 6 条为无邻居类，状态栏及两个窗口的 summary.neighborless 明示数量。geoda_lisa_map 用 category=-1 可单独读取，区别于输入缺失 -2。散点图按全局规则排除 6 条。
- visit522 在 Desktop 中文与 Web 英文通过。999 次、6 段、种子 123456789 的聚类频数 100/50/105/0/0、显著性频数 100/20/29/106 与旧版逐档相同，I=0.9894768958。双端命令核对无邻居的 6 个 idd，按键比对 geoda_lisa_save 保存的 261 行 LISA_I、LISA_CL、LISA_P，无邻居三列全空。

### 19.12.4 / 19.13.4 / 19.14.4　树聚类的连通性与更换权重 · 阶段 523

- 对照第二卷 [SCHC 设置](https://lanselin.github.io/introbook_vol2/spatially-constrained-hierarchical-clustering-schc.html)、[SKATER](https://lanselin.github.io/introbook_vol2/skater.html)、[REDCAP](https://lanselin.github.io/introbook_vol2/redcap.html) 教材图。旧版 ItalyBanks 选 xkm 和 ykm，Standardize (Z)、Euclidean、ItalyBands520，三个对话框均提示连通性不完整。SCHC 留在设置页，SKATER 仍生成五类地图，220 条未分组，仅 15/11/5/5/5 条入组，右键有 Save Categories、Save Selection 和图片导出。REDCAP 默认 FullOrder-WardLinkage 确认后进程退出，macOS 诊断为 FullOrderWardRedCap::Clustering 中 EXC_BAD_ACCESS。
- Next 统一在 Rust 构建树之前要求连通，不复制部分输出或崩溃行为。界面与 MCP / WebMCP 默认采用当前矩阵，未激活时回退到 Queen。提示连通分量与孤立点数，可用原有权重管理器切换后重试。
- Rust 单测覆盖两块均有边且无孤立点、加桥连通、另加孤立点。visit523 桌面中文与 Web 英文均通过。旧版 GWT 独立遍历 14 个分量（6 个孤立点），三种命令均拒绝且无新窗口。SKATER 保留两列与 k=5、禁用保存，换成 155 km 后直接重试。两端 SCHC 194/67，SKATER 98/56/50/38/19，REDCAP 128/48/37/29/19，均覆盖 261 条。

### 25.5　带孤立点的经典 OLS 与数值权重 · 阶段 524

- 对照 [Workbook 图 24.2](https://geodacenter.github.io/docs/geodaworkbook.pdf) 和旧版 Recent → Italy Community Banks，加载阶段 520 的 GWT。双击 xkm、ykm，勾选 Weights File，Classic → Run。独立报告支持右键 Copy，保留 261 行，R² 0.531645，截距 3127.37、斜率 −0.483525。
- Rust 仅为经典 OLS 允许矩阵空行，保留观测和残差，空间滞后按零处理，拒绝整图无边。按旧版 smile2.cpp 的 Compute_MoranI 采用实际行标准化数值，Compute_MoranZ 用二值邻接的行标准化矩阵求零假设矩。报告补出 I 与 z 及孤立点数，geoda_regression_rows 的报告与视图摘要均可读取。高级模型沿用原规则。
- 首次对照 Web I=0.934417、Desktop 0.938268，定位原生线程只传递拓扑。原生线程与 Wasm 现在共用 Spec::run_with_entry。visit524 Desktop 中文与 Web 英文 I=0.9344174678061、z=28.6517849148，旧版 0.9344 和 28.6518。LM lag 222.4248、稳健 lag 2.3000、LM error 712.4215、稳健 error 492.2967、SARMA 714.7215。两端重开项目后核对 261 行预测和残差。Rust 二值空行、空图拒绝、Chicago、无效权重与高级模型边界通过。相关 visit203 双端与 visit515 原生权重 ID 导出通过。

### 1.30　双语讲义与随包项目的实际开窗 · 阶段 525

旧版 Space → Univariate Local Moran’s I，ItalyBands520 / xkm。What windows to open? 初始只选 Cluster Map，勾选 Significance Map 后 Window 分列两个窗口。对照[第一卷图 16.2](https://lanselin.github.io/introbook_vol1/pics/pics15/15_02_sigclustermap_999.png)，Oaxaca 教学示例原来继承了普通工具的单图默认值。现由示例显式请求两张独立地图，普通用户新建分析的默认值保持不变。

- 隔离构建从 57ea3d9 的 2,623 个文件开始。类型检查、31 / 106 / 138、57、141、课堂指南、Web 到 Desktop 往返与离线失败恢复通过。项目数据库检查更新为精确比对规范化的相机、热图和选区默认值，再次序列化稳定且不保存联网许可。修正示例后重建 Web、重验离线更新和第二次启动，再生成内含新示例的应用和项目。已通过且无关的教材批次复用同次构建记录。
- [preview-projects.cjs](../../tests/integration/preview-projects.cjs) 由本地 Electron 载入包内 Desktop 资源和原生程序，Chrome 从本地服务运行包内 Web，文件选择器和 WebMCP 注册容器使用测试替身。两端从空项目逐个 File → Open Project，按 MCP / WebMCP 状态等齐窗口后关闭。18 个项目每端各 32 扇分析与联动窗口，行数、选中数、窗口类型和数量完全一致。含 Ceará 两张率图、Chicago 两层 77 / 1,412 行及 207 个选中事件。Oaxaca 570 行、聚类图 454 / 40 / 48 / 12 / 16，显著性图 454 / 72 / 35 / 9。原生应用另经独立启动与联动检查。
- 本地 dist/teaching-wdvZnphZ.zip，SHA-256 `affbd7618e8d26a8123b00a2ff88a158d0f375f92df6ae667f6ce1c162f88c05`，18 个项目摘要与清单一致。33 章、161 个练习、74 个离线资源和中英讲义。记录在 runs/phase525/final。Apple Silicon Mac 临时签名，未公证，允许窗口被遮挡。未覆盖 M15 的 24 窗压力、在线实时瓦片或逐节重做教材。

### 1.31　连续课堂切层与表格撤销 · 阶段 526

阶段 510 的双端驱动增加可选的完整连续运行模式。设置 GEODA_LESSON_CYCLES=45，Electron 使用 scenarios/project-controls.desktop.cjs 和 --phase510，Chrome 使用 GEODA_HEADLESS=1、chrome.mts 和 --book510。不设置轮数时仍只重建第 44、45 轮。按旧版切层与选择行为、教材时间和多变量练习复核，前序见 1.15、1.29。

- 本次从第 1 轮开始，保留同一个工作区，每次复查绘制前等待 1 秒。两端各 1,268 条固定命令，90 次窗口恢复，135 次切期，累计选中 225 行次，45 次编辑撤销，135 次拒绝旧请求。第 1,244 条切回 Oaxaca 后的首次读取成功。最后在同层读取时更换选区，两端均拒绝版本 0 → 1 的混合结果，随后行键为 01 / 02 / 03。
- runs/phase481/src/runs/phase526 下 desktop.json 与 web.json 完整对象深比较通过，含 90 次版本转换与各年分类数。历史错误没有复现，旧日志不足以归因。此项只验连续课堂操作，未测 24 窗并发或整天无人值守。

### 19.3.6　t-SNE 数值轨迹与浮点乘加合并 · 阶段 527

[卷二图 4.2](https://lanselin.github.io/introbook_vol2/pics/pics22/22_01_tsnesettings.png) 给出 5,000 次的默认设置。本次在旧版 GeoDa 的 Italy Community Banks 选 xkm、ykm、distnn，使用 Z、Euclidean、perplexity 30、theta 0.5、学习率 200、动量 0.5 / 0.8、第 250 次切换、种子 123456789，改为 350 次以对照 19.3.5。

- 旧版窗口七次误差为 50.8627、50.5969、50.6648、50.6545、50.6683、0.236663、0.204811，最终 KL 0.204652。GDAL 读取同名字段，用旧版算法对象文件直接链接的独立驱动复现全部七次误差和最终值 0.20465223661430804。
- 在相同编译器和同一份驱动中仅更改 `-ffp-contract=on` / `off`，前者复现旧版窗口，后者 KL 0.20117954736035568。新冻结参考由 `python3 tests/reference/oaxaca_tsne.py ItalyBanks` 生成。执行 `node tests/integration/oaxaca-tsne.cjs ItalyBanks`，原生与 Wasm 共享 Rust 均匹配关闭合并的 C++ 参考，核对 261 行首末帧全部坐标摘要、七次误差和最终 KL。实验文件在 runs/phase527。未更改算法或放宽误差。
- 此实验只解释 ItalyBanks。Oaxaca 使用原构建的目标文件和 GDAL 仍得 0.42990042008004903，未复现 19.3.4 的 0.452403。已重新打开同一份 GeoJSON 核对种子与默认参数，操作系统自动化未能在该窗口选中三行，未取得第二次界面输出。保留该差异。

## 复核依据

- `tests/integration/scenarios/classic-toolbar.cjs`、`scenarios/classic-toolbar.desktop.cjs`、`scenarios/classic-toolbar.web.ts` 与 `tools/book31_gate.py` 记录按钮顺序、经典位图、路由、文件选择和表格行为。参考位图版本见 `tests/reference/toolbar31-legacy.json`。
- `tests/integration/scenarios/empty-quantiles.cjs` 与两端驱动记录类别、颜色及选中键。桌面像素检查需要启用 pixel-probe。自动化联动测试会主动打开表格作为观察窗口。
- `tests/integration/scenarios/project-controls.cjs` 走空项目、Oaxaca、右键、改列、关闭和 Ceará 重开。均拒绝使用旧版本读取下一项目。桌面使用本机 MCP 套接字，Web 在 Chromium 内用测试注册器接收 WebMCP 回调。
- `tests/integration/scenarios/project-round-trip.cjs` 验证 Guerry 的时间组、表格显示、保存和重开。两端 API 见 [AI 操作](map-tools.md)。执行 `bash tests/integration/project-controls.sh` 使用已有构建，结果写入独立目录。
- 普通启动与显式演示入口分开。桌面 `--demo`、Web `?demo` 和已有示例链接可保留预载工作区。测试中使用普通空项目入口检查禁用条件。
