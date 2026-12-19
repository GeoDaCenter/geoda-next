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
