# GeoDa Next 教材开发记录

## 时间与边界

用户在 2026-12-18 22:10 MST 要求连续推进 10 小时，到 2026-12-19 08:10:44 MST（15:10:44 UTC）结束。到点停止开发、关闭当前任务心跳并用中文集中总结。当前线程心跳 ID 为 b2f52b99-e921-4482-80b9-e0cc1fc8465d。期间尽量安静，常规事项自行决定。用户明确要求 1+3 个 agents 并行。不要启动 24 个窗口、压测或全里程碑。保留 GEODA_ALLOW_24_WINDOWS=0，优先使用无窗口验证，禁止把旧性能结果当作新验收。不要向外推送代码。

开发目录是 /Users/xun/github/geoda-next，初始基线 2f3081b，原 /Users/xun/github/geoda 仅作对照。不要修改 .GeoDa Next.command.swp。临时结果根目录记在 runs/book17.path。持久证据归档到 docs/next/results。用户请求按 https://lanselin.github.io/introbook_vol1/ 和 https://lanselin.github.io/introbook_vol2/ 逐章逐节补全，保留原操作习惯，改进设计。验收通过后继续，不能把单项演示当作整章完成。

## 首批任务

* 主线程负责 7 个教材样例、Connect to Data Source、第一卷第 3 章的区域聚合、逐节索引、自动验收与集成。
* grid17 负责第一卷第 2 章的排序、置顶和列管理。tables17 负责 Calculator。pca17 负责第二卷第 2 章 ItalyBanks 多变量 PCA 和保存。
* 基础检查用 npm test 与 npm run test:replay。必须保留 24 窗口禁用设置。所有证据注明版本和方法。

## 22:25 MST · 第一批练习已交叉验证

* 逐节索引共 698 个编号（第一卷 489，第二卷 209，含理论章节）。筛选器覆盖两卷样例，7 套去重数据通过 Desktop 与 Web 逐列校验。真实桌面和无头浏览器已运行 selection16 与 visit17，tools/book17_gate.py finish 已通过，尚待归档。原始文件位于 runs/book17.path 指向的目录。
* 第一卷第 2 章验证了 Carjackings 11 月 207 个原始键的联动、排序和置顶，坐标转点、10 × 5 格网、计算器和 77 区数据合并。第 3 章 ChicagoCCA 77 区按 districtno 合为 9 区，2000、2010、2020 总人数 2895668、2695598、2708500。第二卷 PCA 7 个分量累计约 91.63%，第 8 个才超过 95%。经典、欧氏和曼哈顿 MDS 双端计算已对齐。第 3 章邻居比较的教材勘误见后续报告。以上仅表示所列练习通过。
* 当前 grid17 处理字段编辑，tables17 处理导出，pca17 完成贡献图与邻居匹配。下一步归档、命令行重现、完整无窗口单测，继续几何和进阶章节。不要执行 verify、test:m*、benchmark 或压力测试。

## 22:29 MST · 本地构建与归档

* 新鲜无窗口计算 npm run test:book 已通过，目录 runs/textbook-BpEyWy0U。加入贡献图和有向 6 近邻匹配后，第一批归档包含 14 份 JSON 和 5 张界面截图。工具逐一验证结果和 6 种破坏性变体。npm run test:replay、npm test（40 个 JS 测试）和后加入的 2 个字段测试通过。完整重新采集 UI 是显式命令 npm run test:book -- --ui，仅针对普通窗口。原版区间选择编译自相邻 geoda 的 RangeSelectionDlg.cpp。
* dist/GeoDa Next Textbook.app 本地构建完成，已通过签名验证，未启动安装包。该阶段的字段编辑和导出还需单独验证。原版邻居交集差异见 docs/next/results/book17/neighbors17.json。下一批主线程负责第一卷几何、唯一值地图和 UI 集成，grid17 负责三种刷选形状，tables17 负责多图层联动，pca17 负责第二卷第 4 章。

## 22:39 MST · 第二批

* 第一批提交 588e1d2。仓库本地 SSH 提交签名需要口令，沿用本仓库历史的未签名本地提交（git commit --no-gpg-sign），未改 Git 配置，不推送。
* 第一卷第 2 章新增 Unique Values 地图，支持数值型字段 64 类、图例选择、缺失值和项目恢复，已验 12 个月中的 11 月 207 条。三种形状运行 tests/integration/brush17-wasm.mjs、brush17.test.mjs、Rust brush17 和原生刷选单元测试。tests/sql/export17.cjs 以 GDAL 与 SQLite 核查 207 条 5 格式和 77 区 2 格式。tests/sql/assign18.cjs 验证空间分配和计数，1409 + 3 个未命中，原始社区字段不符另计 30 个。
* 第一卷第 3 章 Geometry18 已接入 Map 菜单、地图右键和联动窗口。tests/integration/geometry18.mjs 在 Native/Wasm 及独立 PROJ、Shapely/GEOS 和 SciPy 中验证了 77 个均值中心、77 个面质心、77 个泰森多边形、76 条最小生成树边与 152 条 GWT 链接。UTM 16N 树长约 189111.599 米属于样例独立推算值。形状预览上限 5 万，树 1 万，泰森 4096。新 Web/桌面自动化 tests/integration/{web-visit18.js,desktop-visit18.cjs,visit18.cjs} 涵盖字段、形状、选择和导出、意大利银行 MDS 保存。Web 已通过，Desktop 会话 2093 待收结果。
* 第二卷第 4 章 t-SNE tests/integration/sne18.cjs 已有四套 5000 步的双端一致结果、独立 KL 与近邻核算。原版 C++ 两对重复数据的近邻包含自身，完整 261 行有差异；259 行去重诊断对照相同。未以删行作为正式结果。后续 pca17 负责第 5 章层级聚类，grid17 负责第 4 章专题分类和编辑器，tables17 负责 §3.8 跨层联动。
* 正在进行第二批数值与 UI 归档，扩展 tools/book18_gate.py 和 npm 命令。运行 export17、assign18、sne18、geometry18、brush17-wasm 命令均传入 runs/book17.path 指向的目录，需先构建 npm run build:web、Rust study example；桌面用 GEODA_SQL13=1 GEODA_BOOK18=1 npm run test:link，浏览器 GEODA_HEADLESS=1 node tests/integration/chrome.cjs "$d/web-visit18.json" --book18（均设 GEODA_RESULTS="$d"，普通功能测试，永不启用压力测试）。要区分存档与新运行、原版精确对照与教材可见数值。

## 22:43 MST · 第二批已归档

* 普通桌面与无头浏览器均完成 visit18，两端 JSON 全字段一致。实际导出通过模拟原生保存路径/浏览器最终下载手势核查单条面 ID 38。桌面截图、数值报告、5 个变异保护均归档 docs/next/results/book18。npm run test:replay 与 npm test（194 个 Rust 项通过、2 项忽略，48 个 JS 通过）成功。新增 test:book 脚本在无界面模式下也重新运行全部第二批数值，--ui 仅显式启用，永不启动压测。
* 当前 grid17 完成分类数值，继续第 4 章编辑器和 §5.2。tables17 继续 §3.8 与图层设置。pca17 已核验第 5 章 7 棵树，继续第 6 章。主线程补 §5.3.2–5.5 的 Co-location、Cartogram 和 Map Movie。Ceará 两类同时为 1 有 17 个，同时为 0 有 115 个，不匹配 52 个。sanitation 升序第 21 个阈值 0.53600001，键 2301208。独立原版对照优先，测试通过后继续。

### 22:55 MST · Third batch
- Recorded docs/next/results/book19 with five rejection checks and real Desktop / browser interactions. Vol I custom breaks, categories, seven thematic choices, co-location and map movie. Ceará 184 municipalities, 17 positive for both, 115 neither, 52 discordant. At sanitation .53600001 cumulative playback reaches 21. Original GeoDa Dorling code vs Rust checked at 1, 100 and 200 iterations across 184 circles using 513 rook links. All improved positions changed. Native and Web selections and legend counts agree.
- Vol II hierarchical and partition workflows exercised on Chicago data. 7 trees, 532 merges, 133 cuts and four C++ K-means++ comparisons, lower bound and elbow. Next work on Vol I rates and Oaxaca exploration and Vol II medoids. No 24-window runs.

### 23:07 MST · 第四批数字与界面

* Vol I §6 原版 C++ 1472 个 rate 数值相同，Native 和 Wasm 30 组。Web 实际操作保存 3 列、复查 300 个值。§7.2–7.3 双端真实窗口和 headless 结果逐项一致，histogram 7/12 档，CATMAX20 前两档 26+73=99，箱线图 15 和 5 个上离群点。§7.3 图 7.11 从公开截图估计横轴选择范围，用 35–77.3% 复原，206+364=570（正文 384 有误），Chow F=3.2539444，p=.0393453，移动选框至 272 个区，标准化相关系数 .301412。四种 LOWESS 带宽与原版误差不超 2.7e-12。全部键双端相同。下一步加 Averages Chart 后再归档 book20。
* Vol II 两种 FastPAM 初始化和 K-Medians 791 行均匹配原版。谱聚类 9/9 双端相同，原版匹配 8/9，Mutual KNN 3 的图有 10 个非孤立连通分量和 3 个孤立点，划分不唯一，不作为原版一致。npm test 通过，51 个 JS 用例。

### 23:20 MST · 第四批已归档，第五批界面联调

* 提交 dbcb5a3。tools/book20_gate.py 已归档 docs/next/results/book20，7 个反例。npm run test:book 与 npm run test:replay 均通过。第 7 章交互脚本 visit20 的 Desktop / Web 结果仅矩阵 4 个 p 值相差 1 ULP（约 1.54e-33），ID、计数和其余结果相同。第 8 章另有 8 次浏览器联动，6 个条件面板和三维选择 3→9。
* tests/reference/averages20.py 按教材图 7.21–26 的像素范围复原地图选框，采用同一个 992 像素宽与 2 像素纵偏移的映射，按 GeoDa 顶点均值确定命中，再投到 Web Mercator 做 Wasm 选框、表格与直方图联动，6 组数值均匹配书中显示精度。教材无原始选择 ID，不能声称框选键与作者完全相同。另有 Region=8 的 121 vs 449、均值差 F=64.99，以及 Oaxaca 高海拔示例虚拟政策交互 9.902147、1140 行、R²=.830374，独立 NumPy/SciPy 检验通过。
* visit21 无头端已通过。Ceará 默认 acu_mic_4q 缺失 65 行，用两个完整属性 sanitation、infra 进行联动计数对照。grid17 在完成时间和 12 章，tables17 做 10 章持久化权重管理器，我负责 11 章距离权重及双端集成，pca17 完成第二卷第 9 和 10 章、正在做最后两章。尚有未提交变动。

### 23:29 MST · 第五批通过，权重工作中

* Book21 已归档并通过 test:replay。双端核对 Oaxaca 的三期时间组、箱线图中位数 9.13/4.53/4.51、上端 16/13/22 个离群点、跨期散点图、政策实验 190 个高海拔地区。Ceará 自动空间权重 .89，86 次移动后重分配 114 个，SCHC 与 SKATER 12 棵树、76 次切分。详见 results/book21。
* 第 11 章距离方法对 ItalyBanks 261 条数据通过 12 组 Native/Wasm 自动核对和原版 C++ 与 SciPy 的独立基准。平面坐标阈值 124659.9812，10324 条有向边，73000 时孤岛 269、287。最大相对差 6e-13。第 10 章管理器、12 章进阶权重、第二卷 11/12 章界面接入中。仅运行日常验收，不运行多窗口压力测试。

### 23:38 MST · 第六批已归档

* tools/book22_gate.py 和 npm run test:replay 通过。第 10–12 章及第二卷第 11–12 章桌面与浏览器交互结果匹配，9 个反例验证门槛。联动发现 Desktop 表格缓存页遗漏 weights22 等行为，已改为保留完整 client，真实测试验证邻居扩展 1→14→40。Oaxaca 平滑结果选中 23/21/10 个区县。第二卷 12 章 5 种内部验证和 10 对外部评价，ARI .351953 / .910418 / .061792，双图选中 41 再同选 11。AZP 与 Max-p 的 12 组中 4 组相同原版分区，8 组不同，原版参考需避开已失效迭代器，详见结果中的 driver。npm test 通过。
* 进入第一卷 13、14、15 章与第二卷第 7 章抽样聚类。后续 grid17 负责 16、18，tables17 负责 17、19，pca17 负责 20 及跨卷应用。主线程负责 15、交互集成与所有章节索引和核验。

### 23:54 MST · 第七、八批

* 已提交 49fbb13。之前 npm run test:book 已无窗口全量通过。第一卷 13–15、第二卷 7 的新增界面与数字验收由 tools/book23_gate.py 归档并通过，8 个反例。13 章 ChicagoCCA INCPERCAP 一阶 Queen 999 次 I=.601129、z=8.822277，原版 1514 次核对。第 14 章 Oaxaca 差分 I=.278891、EB .268021、双变量 −.008251，41,062 项比较。CLARA / CLARANS 的 8 组代表点均相同。
* 第 15 章新增 Space 菜单、原版工具栏图标、Spatial Correlogram 和 Distance Scatter Plot。GeoDa 原始 C++ 和 C LOESS 7 种配置共 140 个点，最大归一化误差 1.12e−13。ItalyBanks 原始数据 33930 对，15 万米时 6579 对，15 箱首箱 .503389，过零约 52.2 km。全距离末箱 104 对，最大距离一半范围内 24320 对，与书中 102 和 17095 不同。双端散点图移动刷选 69→92，端点 ID 与 SciPy 独立矩形计算完全一致。
* 16、17 章已过 tools/book24_gate.py 的界面与数值关卡，Oaxaca 570，999 置换 HH 40、显著 116，99,999 次显著 117，FDR 17 核心、84 邻居。G/G* 的 999 次热点均 52 行且键一致。这里 book24 是第八批章节代码，桌面照常三幅联动图，未运行任何 24 窗口性能测试。
* grid17 继续 18，tables17 继续 19，pca17 完成 20 章及跨卷 HDBSCAN（待统一 UI），正在处理 t-SNE 兼容。我负责课堂手册、21 章扩展、逐节进度、整体验收。

### 00:08 MST · 两卷各章首轮案例

* 7eb7b91 为离线课堂与逐节索引。Help → Classroom Exercises 和 Web 的 Sample Data 菜单共用一份双语菜单索引。现已为 33 章各写一个可操作练习，698 个目录编号中有 318 个对应具体验收项目。无头浏览器已查完 698 个原文链接的目标字符串、33 项答案和 39 个已有演练。目录编号含理论小节与章标题，不能作为功能完成百分比。
* 工具 book25 / book26 的双端真实界面及独立数值关卡均通过，14 个破坏数据的反例均被拒绝。ChicagoSDOH 791 行，I 18 按 6 最近邻的双变量局部 Moran 换序，99,999 次的 Low–High 15 / 38；局部邻居两次匹配 10 个。I 19 图 19.6 正文 61，原版 C++ 和双端 69。UI 切换 6 组 Join Count 放到 999 次做联动，分别选中 98、7、59、78、1、8。
* I 20 ItalyBanks 12 组标签与原版吻合，HDBSCAN 的 6 组/78 噪声不同于书中 7/69。I 21 是理论章，借用 I 3 的 ChicagoCCA 作尺度扩展，Desktop/Web 实际操作 Dissolve、结果层、两次 Scatter，77 → 9 行，R² .900961 → .947429。II 4 保留修正后的默认 t-SNE 自身排除，另提供原版 1.x 兼容开关。固定种子和单线程下 4 组 261 家银行和 6170 行面板数据高学习率的坐标逐位匹配 C++ 参考。书中未给种子，不能据此推断逐点复现书图。
* 进入第二轮。grid17 负责 I 2–5 数据与地图，tables17 负责 I 6–9 时间计算和绘图，pca17 负责 II 2 及后续章节，主线程负责验收与其余空缺。结束时刻为 2026-12-19 08:10:44 MST。持续禁用多窗口性能实验。

### 00:17 MST · 第二轮联动

* af6dcd3、5a73c55 和 book28–30。Oaxaca 按年计算并原子保存分组三列，1710 项与源数据差 < 5.0e−9。ItalyBanks 反转 PC2 异常值为 224、385；PC1 Geary 命中 39 / 19。多元 Geary 42 比图 2.14 少 1，ID 91 的 p=.01005。ChicagoSDOH 条件箱图、Aggregate、Dissolve 三视图选择 60、44、60，人口 213285 和 122842。为对应教材，显式交换同样大小的 5、6 组。
* GML 读写、三种坐标系独立 GDAL 比对、多层重排仍选中 Douglas。Quixeré 相对风险 4.344，Guaramiranga 平滑率十万分之 5.55。Oaxaca 右键精度、分类、3D、PCP、条件分箱在双端选中 5、121、9、21、202 个。首次 Desktop 选择单一 Ceará 地区时默认散点轴存在缺失，像素检查未见高亮。验收改用都有值的 sanitation 和 infra 字段，保留橙色像素要求。MDS 权重 1566 条、交集 109 条，21 家银行选区保留。
* 354 个目录编号有验收。第一次 test:book 全量计算已到第 27 批，运行中的脚本被本轮追加测试导致 bash 最后读到了半行。已让 bash 启动时解析完整函数，将重新运行。主线将按原版 toolbar.xrc 补 25 个位置与操作，分支同步推进地图工具、权重、第二卷区域化。

### 00:31 MST · 原版工具和地图输出

* 7effeb6 后的 book31–33。按原版 toolbar.xrc 顺序逐个核对前 25 个按钮、8 组菜单和 13 个快捷入口。Desktop 以实际 click handler 驱动系统弹出菜单，未自动操控 macOS 菜单。重开各窗口保留 Douglas 的键 35。
* GAL / GWT / KWT 共 15138 条边与原版参考文件对照。Oaxaca 三期共 1710 行。Arizona 14 县先合并 8 和 14，再合并 9，区域树切分的前三步均检查准则值和联动。
* Ceará housing 自然断点图例为 9 / 36 / 66 / 67 / 6。图例换色、缩放、平移、复位、PNG / BMP / SVG 输出过程高档六个键不变。桌面用临时输出路径，未覆写用户剪贴板。npm test 通过（补齐新菜单的断言），test:book 新计算通过第 30 批，test:replay 通过第 33 批，376 / 698 个目录编号有关联证据。

### 00:49 MST · 分类、推断与联动

* e0d67bc 之后通过 book34–42 的单窗口组双端验收。工具栏、表格、3 个绘图窗加单个教学视图逐项运行。未做 24 窗口测试。第 33 批预览打包和签名核验通过。第 42 批 test:replay 通过，共 62 张练习卡、435 / 698 个目录编号有实证。后续重做最终打包，保留旧预览。
* ChicagoCCA 77 区 Queen 的 I=0.601129、Geary c=0.373341，正态和随机化方差对应 z=8.5405 与 8.7000。Python 从几何重新构造稠密邻接并计算矩，Rust 以小图全排列检查非对称矩阵。LOWESS、极值社区对双端联动。Calculator 固定种子 123456789 的 SHUFFLE 保留全部真实收入，8 分位交叉表 8 个社区类别不变。SAR ±0.9 是另行标注的模拟练习。
* Ceará 复刻图例类别交换、并列地图交叉选择、Natural Earth 离线底图及透明度。Oaxaca 570 条记录小面要素 20503 的橙色内区仅 13 像素，小于原测试统一阈值 32。改为按实际轮廓逐像素核对所有内部像素且禁止区外误高亮。半透明底图独立重算颜色混合。已通过缺色、错位和错误透明度反例。复测 book30 旧窗口流程通过。
* ItalyBanks 13 张权重矩阵与 Oaxaca 合计 8310 项原版参考，原始率与 EB 相关 0.984。PCA 重构 10440 个得分；MDS 主轴镜像和 3D 旋转后选择不丢失。七点例子 7 种组合复核原版树，Ward 默认并列顺序与兼容模式不同。AZP 的 21 个边界方案逐个检查，Max-p 地区按数据 234253，与书中人口例子有差异。下一阶段 43–45 正在并行，第 46 批主线 Local Moran / Geary / Getis-Ord 的逐项比较。

### 01:07 MST · 表格、课堂算法与多重比较

* book43–49 两端验收，目录引用 468 个。ALTID 平均数和分组回归 6 个选区，Cars 三期 5、48、84 条。K Means 重新分配的 2 个点、20 组肘部曲线、PAM 手选和自动交换、Spirals 全部 300×300 权重和拉普拉斯复核。手选交换按书中路径，最大收益首先选 7 换 1 或 2。
* ChicagoCCA 本地 GeoPackage 两种坐标系 33 + 44 个社区。Table → Merge → Stack 后总人口 2708500，独立检查数据库和 52641 个顶点。Ceará 并列值、图例与跨页排序稳定，第三组 38 个键。Prim 九点取图 3.11，每一步检查并列与可选边，对照图 3.12 共 36 个距离，ChicagoCCA 核对两种中心。
* Oaxaca 99999 次置换对照新编译 GeoDa 原版对象。Local Geary 两地 p 差 0.00001，排查发现原版对观测量用了融合乘加。Rust 和 Wasm 只在观测量采用同样舍入，保留随机统计量原除法顺序。Moran、Median、Geary、G、G* 共 8550 项原版数值已完全对齐，FDR 第 17 名与 7 组选区在两端逐键一致。增加课堂无窗口重算门禁，记录启动时批次，拒绝缺失的新数值或变动的 UI 记录。

### 01:13 MST · 逐行核对与操作还原

* 61b2a63 之后 book50–53。Oaxaca 差分、EB、Geary、G、G* 在六页属性表中逐行核对，570 × 17 = 9690 个值。差分与 EB 另取原版求值 6840 项，最大差 2.67e−15。EB 高高由 47 变 50，新增 4 个且减少 1 个。交叉表改停靠布局以便同时查看两张图。
* 九点 DBSCAN 观察暂列噪声转边界。HDBSCAN 米制核心距离 261 个与原版相同，图 20.18 簇数 / 噪声与两端及 C++ 仍有差异。ItalyBanks 两次 t-SNE 共 202 帧原版对照，误差与教材数字的差异列入练习说明。Web 数据入口支持公开 HTTPS GeoJSON 和 WFS，使用隔离 Worker，不放宽页面 CSP。真实拒绝路径 + 离线响应替身，无公网服务验证。
* npm test 已过第 49 批。第 48 批 test:book 的 71 个新生成文件、211 个反例均通过，但在运行时脚本追加测试后 bash 再读到半行，整体命令曾返回失败。现将调用与退出解析为单组。第 53 批新一轮重算中。

### 01:27 MST · 可下载的练习、显著性与聚类过程

* 第 53 批 test:book 整条命令正常退出，37 个批次、75 个新文件、264 个反例。第 56 批 npm test 通过，第 59 批 test:replay 通过，第 60 批已有 516 / 698 个目录编号涉及具体断言。离线课堂练习在第 2、3 章提供 Chicago45.gpkg 和 Table57.gdan。打包时以归档指纹检查，浏览器复核每个下载链接指向的数据内容，没有写浏览器下载目录。
* ChicagoSDOH 重新编译原版对照 99,999 次置换，双变量与多元 Geary 共 9492 项，最大差 8.89e−16。按两种连接方式对比校正后 23 个核心，第 2 组 3 条标准分曲线复现图 18.11。首次界面抓图在 GPU 着色器准备就绪前只显示了坐标轴，增加小图加载时的临时显示和 GPU 帧前景/背景像素断言。Oaxaca 3,306 条 Queen 有向边由共享顶点重算。FDR 圈中 17 核心和 84 个邻居，Moran 和中位数法在 0.05 共同命中 84 个，FDR 共同命中 3 个。
* 七点层次聚类 105 项更新、ChicagoCCA 42 种切分、九点 HDBSCAN 16 次剪枝复核。Carjackings 选中 207 条，指示变量的更新与撤销保留未选中的原值。55 区被选中，全期 18 / 47 区未命中。AZP 搜索复核 192 个禁忌搜索步骤、89 个退火温度和 49 个起始划分，退火终值差异保留。Ceará 变形地图 184 圆复核布局、类别、保存值。

### 01:35 MST · 61–64

- I.3 ChicagoCCA 空间连接复核、I.6 Ceará 原始率/SMR/EB 并排操作，II.2 PCA 特征向量与反变换、II.12 八分区比较和交集保存已在独立桌面会话及无头 Web 运行并封存。离线指南增加 Join61 和 Valid63 两个可下载工程。
- 1,412 条劫车记录有 3 条落在社区外。184 市镇的六分位人数按实际断点验算。意大利银行 10,440 个还原值跨引擎比较。Ceará 28 对分区比较保留了原书、原版和实测差异，见 volume2-notes.md。教材 ARI 的正文数值支持标准公式，网页公式存在括号歧义。
- 已启动截至 64 的新一轮离线数值验收。接续 65 输入格式、66 MDS、67 约束聚类、68 PCP。仅运行按章功能验证。

### 01:48 MST · 第 64 批全量数值重算完成

- 48 个章节批次重新生成 85 份输入与数值文件。397 个反例均被拒绝。此命令重用归档的界面证据，双端界面另按新增案例跑。
- 课堂指南改为嵌入 gzip，按章节检查长度与 SHA-256 后提供下载，并在离开时释放文件。4 个练习文件、33 章、698 个原书链接和 39 个原版对比的单页无头检查通过。相同内容由 21,914,910 缩减至 8,030,085 字节。
- 待归档的 66–68、70–72 已分别通过两端界面，其中 70 用原版 C++ Thiessen 和 Local Moran 重新输出 261 家银行 × 5 列，1,305 值误差为 0。65 首轮发现浏览器 GDAL 能枚举驱动却打不开部分工作簿和单独 DBF，已更换读取路径后再验。

### 01:51 MST · 65–68

- CSV、DBF、ODS、XLSX 双端导入，ChicagoCCA 两个工作表逐单元核查 21,000 项 GDAL 对照和 38,566 项双端比较，最大差 0。四个文件可从指南下载，均由公开图层的真实字段整理。旧版 .xls 仅提示转换。单页离线指南验证和 npm test 通过。
- 经典 MDS 与 PCA、SMACOF 优化轨迹和双中心化核对 138,346 次。Ceará 空间加权聚类修复手工 0.29、0.57、0.58 取整，原版 28 种权重比较。Oaxaca PCP 显示原版轴统计、双列表选择变量、拖动排序和分类，结合 3D 与直方图选区。第 68 批共 547 个目录编号有案例。
- 实现 70–72 并完成双端访问，待 69 空间滞后完成后依序入册。

### 02:05 MST · 案例 69–76 双端通过

- I §12.3 Calculator 支持空间滞后、势和 ID 核实。2,610 项与原版差值最大 1.78×10⁻¹⁵。I §14.2、§15 增加 Oaxaca 差分 Moran 跨期对比与 14 个离群点、LOWESS/LOESS 参数、ItalyBanks 6,579 对及 102 条联动。
- II 降维后可由 Compare with Map 对照 ItalyBanks 的 LISA。TE_OUT_13、Queen、99,999 置换和种子 123456789 产生 23 HH、8 LL、2 LH、4 HL，原版 1,305 个指标完全一致。t-SNE 保留邻居率实测 59.45%，教材 62.2%，继续区分原版复算与图中数字。K-Means/K-Medians 修复 ARM64 浮点乘加导致的随机起点差异，交叉检查原版 1,392 组 × 791 条。
- Chicago Moran 可保留 K8/Queen 计算历史，切换动态和静态斜率，Chow 检验实测 0.004722。Map → Compare Maps 支持两幅图分别分级、直方图联动、保留和移动刷框，核实同一房价数据最高组 7→6 与移动刷框 75→73。
- Desktop 与 Web 通过 Open → Textbook 搜索课堂操作，直接加载本地样本、GeoPackage 子层和课程项目，验证 Other areas 44 行、Douglas 35 条和银行 ID 1。9 个练习文件有校验和。当前共 113 张练习卡，698 个目录编号有 574 个已被自动验收用例引用，不能据此推断整节全部完成。

### 02:14 MST · 案例 77–80

- §2.3、§3.7 的格网对话框支持另一份 Shapefile / GeoJSON 提供范围。逐个核对 52,641 个顶点和 50 格的计数，ChicagoCCA 范围内 1,412 条劫车数据，19 个空格、最大 246 条。离线指南提供 SHP、PRJ 两个配套文件。
- §20.5.5 树图现在支持跟随光标缩放、重置和选分支。成员概率和 GLOSH 按自然断点分级，图例同步两张地图。以逐个枚举分割点的独立算法检验 20 组分级。默认最高两组分别选中 71 和 20 家银行，原版评分可另选。图 20.18 的分组差异仍在。
- 第二卷第 8 章加入谱分解重根检查和单向量对照。Spirals 和芝加哥共 26 组，双端 23,802 个数值差为零，复杂情形的分组保留原版和替代算法的分别记录。
- 第 15 章可对照无重复点对和原版有放回抽样，以及原版曼哈顿距离的平方根。1,000,000 抽样有 197,151 对在 150 公里内，其中 3,947 个自配对。点选第一组 260 家银行，未漏算最后一条记录的无重复版本有 6,579 对在范围内。
- 76 批为止 npm run test:book 实时重算 98 份非界面输入，552 个反例。到 80 批 npm test、npm run test:replay、离线指南双端一致检查通过。

### 02:24 MST · 案例 81–85 双端通过

- 图 3.23 图层右键可按图层全范围、选区缩放，修改点半径。按图中高亮轮廓和中心点核对 14 个社区，切换关联点层联动 297 条记录。保留图示来源和读取脚本。
- GIS 输入按类型筛选，桌面和 Web 可直接打开单图层 ZIP Shapefile，支持目录、存储及 Deflate。沿用工作簿的限量解压和校验，检查 SHX、SHP、DBF、字段映射及稳定键。练习包读取 52,641 个边界顶点、1,412 个事件点和 13 个错误输入。当前只支持 XY 点、面和单图层，SHP+DBF 仍遵循 64 MiB 上限。离线指南提供 14 份练习输入。
- AZP-SA 可选 GeoDa 串行搜索，六组参数、96 个温度阶段、174,534 次候选移动和 1,104 个最终标签与固定 C++ 驱动核实。双端数值误差最大 3.41×10⁻¹³。不是所有系统、线程和随机实现复现承诺。
- 芝加哥图 18.17 的双匹配 10 区，与多元 Geary 重叠 6 区，逐对核实另外 4 区的 40 条边。Table → Aggregate 与 Tools → Dissolve 恢复双击和左右箭头选字段。9 区人数与图 3.18 存在版本差异，当前官方文件合计 2,708,500，图中合计 2,708,522，保留 22 人差值。2000 和 2010 年逐区一致。
- npm test 及离线指南浏览器检查通过。698 个目录编号已有 579 个被验收报告引用。
