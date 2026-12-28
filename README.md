# GeoDa Next

当前里程碑为 **[GeoDa Next 0.1 Teaching Preview](docs/next/teaching-preview.md)**。在 Apple Silicon Mac 运行 `npm run package:teaching` 构建本地试用包。每次在 `dist/teaching-*/` 生成独立目录，内含临时签名的桌面应用、Web 站点、Chicago.gda、课堂指南和清单。相邻 ZIP 包可用于本地转移。未公证，未对外发布。

[按 Cheat Sheet 查看实施计划和截图](docs/next/cheatsheet-plan.md)。主工具栏下方的全局变量选择器已移除。从工具打开新窗口时选变量，各窗口共享选区。表格支持直接编辑和列类型转换。

主工具栏沿用原版 GeoDa 的 25 个按钮和分组，默认使用 **Classic HD**。在偏好设置中可改用 **Original PNG** 或 **Modern**。见[中文课堂说明](docs/next/teaching-preview.md)和 [English guide](docs/next/teaching-preview.en.md)。

锁屏时可显式运行 `npm run package:teaching -- --occluded`。此时仍检查原生窗口 ID、显示状态和联动，允许窗口被遮挡。清单中的 `requiresUnoccludedWindows` 为 `false`，不能证明前台可见性。默认打包仍要求无遮挡。

`npm run test:teaching` 只执行构建和课堂专项检查。它会实际启动 Electron 和 Chrome，检查练习册、离线恢复、色带、地图 AI 工具和项目跨端往返。练习册核对使用归档的 M12 答案页。该检查不启动 24 窗口测试，不代表逐节重新执行全部教材或通过 M15 完整稳定性验收。

[功能对照与试用验收](docs/next/classic-ui-audit.md)列出逐项证据和已知差异。运行 `node tools/teaching-audit.cjs` 可检查工具栏、中文提示、教材索引和自动化入口。附加本地试用目录还会比对 MCP 工具、双语讲义中的项目清单、18 个项目和 Web 离线资源的文件摘要。

在本机生成试用包后，可用下列命令检查随包的 18 个项目。将路径换成刚生成的目录。这个步骤会执行目录中的应用代码，请只使用自己构建的包。

```sh
node_modules/.bin/electron tests/integration/preview-projects.cjs dist/teaching-XXXXXXXX runs/preview-check
```

脚本通过本地 Electron 载入包内桌面资源，在 Chrome 中打开包内 Web 站点。两端通过 **File → Open Project** 依次打开项目，检查活动图层行数、选中数、分析窗口及联动窗口，关闭后核对空工作区。结果写入 `desktop.json` 和 `web.json`。末尾可追加项目名（例如 `Oaxaca-Local-Moran`）单独定位失败项。

桌面版由 Electron + React 承载工具栏和属性表，winit + wgpu 管理独立的地图和图表窗口。浏览器版由专用 Web Worker 运行 Rust/Wasm，主线程管理 WebGPU 画布、输入和 React 表格。两个宿主共用 Rust 数据模型、选择事务、几何命中、分类、分箱和回归，也共用 React 变量选择器、图例与表格。

[两卷教材逐节验收索引](docs/next/textbook.md)列出课堂步骤、数据、原版差异和对应报告。用 `npm run test:book` 重新计算案例，或用 `npm run test:book:replay` 离线复核。两个命令默认都不打开窗口。

- `npm run test:book` 重新生成数值结果和数据文件，再用归档的 Desktop、Web 操作记录和界面截图复核各节断言。缺少新计算文件时测试会失败。各批次来源与反例数写入本次运行目录的 `computed-lessons.json`。
- `npm run test:book:replay` 只读归档，适合检查文档和已有结果。
- `npm run test:book -- --ui` 才逐个重新打开课堂练习窗口并采集操作结果。课堂验收不启动 24 窗口性能测试。

[M15 开发预览、教材案例与无窗口复核](docs/next/m15.md) · [M14 数据管理、字段计算、空间连接与查询图层](docs/next/m14.md) · [M13 Arrow、SQL 与空间连接](docs/next/m13.md) · [M12 动态刷选、约束区域化与 t-SNE 对照](docs/next/m12.md) · [M11 大样本分析、原版差异与逐章核对](docs/next/m11.md) · [M10 进阶教材与原版对照](docs/next/m10.md) · [M9 双端课堂与 Box Map](docs/next/m9.md) · [M8 独立绘制与性能对照](docs/next/m8.md) · [M7 逐章课堂练习、GPU 图表与联动](docs/next/m7.md) · [M6 课堂兼容与 24 窗口实测](docs/next/m6.md) · [M5 回归、复杂图、聚类与课堂练习](docs/next/models.md) · [M4 空间分析与原版核对](docs/next/spatial.md) · [多图层项目与 M4 计算验证](docs/next/projects.md) · [10 万行持续刷选实测](docs/next/continuous.md) · [Desktop 与 Web 验证结果](docs/next/parity.md) · [四视图截图](docs/next/results/workspace.png) · [早期桌面验证](docs/next/guerry.md)

[架构与计划](docs/next/README.md) · [开发任务板](docs/next/board.html) · [功能对照与教材](docs/next/coverage.md) · [原型迁入清单](docs/import.json) · [迁移测量](docs/migration-benchmark.json)

课堂上可在 Desktop 的 **Help → Classroom Exercises** 或 Web 的 **Sample Data → Classroom Exercises** 打开离线练习册。按卷、章节或分析方法查找练习，完成后展开核对结果。每张卡片标明哪些步骤已在两端实际运行，另见[进阶练习与限制](docs/next/m12.md)。

使用 Chicago 可从 **Clusters** 菜单打开 t-SNE、Spectral、AZP 或 max-p。拖动框选后松开，按住框内移动即可连续刷选。右键收起框，拖动时按 Esc 还原。使用 SIDS 时选择 **Map → Rates-Calculated Map** 比较四种率地图。打开[带实测值的 33 章练习册](docs/next/results/m12/m12-classroom.html)查看参数和原版结果。

使用 **Table → Calculator** 预览并添加计算字段，或用 **Spatial Join** 将匹配数量和汇总值写入活动图层。**Data Manager** 可检查图层、导入空间表和管理临时关系。查询生成的图层及选区可随项目保存。[课堂演练和限制](docs/next/m14.md)

在 **Table → SQL Editor** 中选择 **Neighbors** 并执行。Guerry 应返回 420 条有向邻接记录。点结果行可联动地图和图表，返回属性表后保留选区。详见[空间文件、SQL 模板、关联键与限制](docs/next/m13.md)。

## 桌面版

双击 [GeoDa Next.command](GeoDa%20Next.command)，或在仓库目录执行 `npm start`。默认进入空项目。点 **Open → Sample Data**，选 [Guerry](assets/demo/Guerry.geojson)。按需打开表格、直方图和散点图。

1. 点 **Table**，在地图上选巴黎，在表格中核对行键 `75`。滚轮缩放，地图窗口的 **Base Map** 切换底图。
2. 打开直方图选 `Litercy`，点击一根柱子查看联动选区。按 Esc 取消拖动或清空选区。
3. 点击表头 **Litercy** 升序排序。点首行再按 Shift 点第三行，检查行键 `19、03、18`。表格支持页内范围选择、⌘ 切换、⌘ + Shift 追加、Option 减选。
4. 打开 **Scatter Plot** 单独选择 X、Y。在 **Map** 菜单选择分类方式和变量，双击主地图图例项调整配色。点击图例选中该组，表格反选时可查看各组的选中数。
5. 保存后关闭当前项目，再点 **Open** 打开 GeoPackage、FlatGeobuf、GeoJSON、Shapefile、CSV、TSV 或 GeoDa Next 项目（`.gda`、`.gdan`）。同名 .dbf 应在 .shp 所在目录，存在 .prj 和 .cpg 时也会读取。导入失败保留原状态。
6. 用 **+ Layer** 叠加数据，切换活动层、调整顺序和透明度。各图层的选区和专题设置独立。用 **Save** 保存单个 [DuckDB 项目文件](docs/next/projects.md)（`.gda`）。当前图层、数据、权重、时间位置、地图和表格设置可在另一端恢复。原版 XML 请使用 **Open → File → Legacy XML** 导入。
7. 点 **Spatial**，选择变量、权重、置换数和种子，点击 **Run Moran & LISA**。新增 Moran 散点、聚类图和显著性图与同层已打开的视图联动。[操作与限制](docs/next/spatial.md)

8. 在 **File → Sample Data → Chicago Community Areas** 打开课堂样例。在 **Regression → Regression** 中选择模型，或在 **Explore** 与 **Clusters** 中打开独立窗口。Web 顶栏直接提供 **Sample Data**。

![GeoDa Next 桌面工具栏](docs/next/results/chicago-toolbar.png)

## 浏览器版

安装 Rust 的 `wasm32-unknown-unknown` 目标并执行 `npm ci`。运行 `npm run web`，然后在支持 WebGPU 的 Chrome 打开 [本机工作区](http://127.0.0.1:4173/)。运行 `npm run build:web` 可单独构建静态目录 `dist/web/`。需通过 localhost 或 HTTPS 提供页面。

浏览器的 Open 按钮可打开上述文件。导入 Shapefile 时同时选择同名 .shp 和 .dbf，可一并选择 .prj 与 .cpg。文件由本地 Worker 处理，保存项目时浏览器下载包含各图层数据的 DuckDB `.gda` 文件。两端支持相同的滚轮缩放、活动层联动、离线底图和四套在线 MapLibre 主题。参见[地图工具栏、配色、MCP 与 WebMCP](docs/next/map-tools.md)。

CSV 需带表头且有至少一列数值，坐标可选。支持 WGS84、Web Mercator 和 WGS84 UTM 分区。详见[格式限制与实测](docs/next/projects.md)。

## 从干净检出构建

使用 Apple Silicon Mac、Xcode Command Line Tools、Rust stable 与 Cargo、Node 24、npm 和 Python 3.10+。首次安装需要下载锁定的 npm 与 Rust 依赖，Electron 可能在第一次启动时安装运行时。没有旧 GeoDa 仓库也能运行。无需安装 wxWidgets、GDAL、Dawn 或 deck.gl。

```sh
npm ci
npm run build
npm test
npm start
```

桌面和 Web 界面及浏览器集成测试使用 `.ts` 和 `.tsx`。运行 `npm run typecheck` 可检查 `apps/`、`tests/`、`tools/` 下的 TypeScript 源文件，并阻止新增 `.js` 或 `.jsx` 文件。所有迁移文件均启用 `strict`，包括隐式 `any` 和空值检查。检查脚本会拒绝关闭严格选项、跳过文件检查或遗漏源文件。`tsconfig.strict.json` 和 `tsconfig.workers.json` 对原有核心模块和 Worker 额外检查索引访问和可选属性（`noUncheckedIndexedAccess`、`exactOptionalPropertyTypes`）。Node 脚本保留 `.cjs` 和 `.mjs` 扩展名，TypeScript 从导入的 JavaScript 模块推断接口，但不检查这些模块的实现。浏览器加载的 JavaScript 由 esbuild 生成。

Desktop 当前打包 macOS arm64 的 DuckDB Native。首次构建若没有通过校验的扩展缓存，需联网下载固定版本的 DuckDB 扩展。构建后可离线使用 SQL 和 Spatial。

`npm run build` 生成并验证示例、打包 React、编译 release Rust 应用。修改源码后重新执行。构建脚本优先使用可选的本机 `.local/rust/bin` 与 `.local/cargo`，不存在时使用系统 Rust 和默认 Cargo 缓存。工具链、生成的 Points、编译输出和用户配置都不进入 Git。

| 路径 | 用途 |
|---|---|
| [crates/core](crates/core) | 项目、导入、投影、矢量瓦片、选区、分类、统计与空间权重 |
| [hosts/native](hosts/native) | Rust 应用、winit、wgpu、WGSL、示例底图 |
| [apps/desktop](apps/desktop) | Electron 主进程、preload、React 工具栏和表格 |
| [apps/web](apps/web) | 浏览器工作区、WebGPU 渲染和 Wasm 适配器 |
| [apps/shared](apps/shared) | 两端共用的 React 表格和专题控件 |
| [assets](assets) | 旧版图标、离线 MVT、河流和地名、校验清单 |
| [tools](tools) | 数据生成、构建、窗口基准及选区对照 |
| [docs/next](docs/next) | 方案、接口草案、工作包与验证计划 |

## 复测

日常运行 `npm test` 或 `npm run test:perf`，默认不启动 24 窗口。只有明确安排前台压测时才在单条命令前加 `GEODA_ALLOW_24_WINDOWS=1`，例如 `GEODA_ALLOW_24_WINDOWS=1 npm run test:m15`。不要全局导出。未授权的压测和依赖它的里程碑会提前退出，不会被算成通过。即使复用了六轮计时，完整验收仍会打开窗口检查生命周期。其他 GUI 功能测试也可能打开少量窗口。

保持 macOS 桌面已解锁、窗口可见。24 窗口基准要求 2× 主显示器和至少 1728 × 1026 逻辑像素的可用区域。自动测试会打开和关闭自己创建的窗口。

```sh
npm run verify          # 完整 M2 至 M5，通过后运行 M6 项目安全测试
npm run test:perf -- --plan   # 仅查看本次改动的测试档位
npm run test:perf       # 默认只跑功能检查，同时提示建议的性能档位
npm run test:advanced   # 仅重跑 18 组双端进阶案例
npm run test:advanced11 # 13 组新增高级 UI 实验及原版对照
npm run test:replay     # 不启动应用，复核 M15 与教材留存结果
npm run test:spatial    # M15 空间操作专项，会打开少量界面窗口
npm run test:data       # M14 双端 UI、计算与 Arrow 分批专项验收
npm run test:m14        # 完整回归，验证通过后执行 M15 区域合并
npm run test:sql        # 仅双端 SQL、GDAL、Arrow 与联动，需 ogr2ogr 和 Chrome
npm run test:m13        # 完整验收，通过后用安装包及断网 Web 验证空间滞后
npm run test:m12        # 完整验收，通过后进行 M13 的 Guerry max-p 迁移实验
npm run test:advanced12 # 聚焦刷选、区域约束和 t-SNE，不自动推进
npm run test:m11        # 完整验收，通过后进行 M12 约束区域化实验
npm run test:m10        # 全量回归、双端对照和 M11 入口
npm run test:m9         # 33 章双端界面、完整回归、通过后启动 M10 参数验证
npm run test:m8         # 逐章复核、独立绘制、历史对照、通过后启动 M9 箱线图练习
npm run test:m7         # 逐章练习、GPU 像素、M6 全套、关闭帧内复用的对照，再启动 M8 六图测试
npm run test:m6         # 本地 macOS 候选、教学、10 万行、离线和 24 真实窗口三轮长测
npm run test:multi      # 单独跑三轮 24 窗口长测
npm run test:m5         # M3、M4、Chicago 三方回归、聚类、图形与 M6 入口
npm run test:m4         # 七视图、三方核对、自动进入 Chicago OLS
npm run test:m3         # 四视图、双向项目交换，通过后验证 M4 权重与全局 Moran
npm run test:m2         # 跨端对照、三组 60 Hz 配对、24 窗口和故障恢复
npm run test:continuous # 只跑一组 60 秒配对，供开发调试
npm run test:windows    # 原生窗口 1/6/12/24 及 100 次开关
npm run test:parity     # 只运行跨端对照及其依赖测试
npm run test:link       # 桌面四视图及 GPU 回读
npm run test:wasm       # Node 中的独立 Wasm 用例
npm run smoke           # 桌面 10 万点冒烟测试
npm run bench -- scatter map long
```

`npm run test:link` 会验证四视图联动，输出 `runs/guerry-*/index.html` 和原图。

24 窗口基准按固定顺序回放 60 次散点、60 次地图与散点交替、360 次散点。逐组核对原第四版的所有选中行、窗口 ID、尺寸、实际绘制数和 React 提交。任何哈希差异都使测试失败。输出在 runs/windows-*/summary.json。该目录还有试验用户配置，不要整目录对外分发。

[历史四版对照](docs/next/benchmarks.json)与[迁入复测](docs/migration-benchmark.json)分开保留。迁入复测每场景一轮，延迟计至 GPU 队列完成；内存为 macOS 应用进程树 phys_footprint 采样。不要将其当作单次鼠标到屏幕的实际延迟或与历史两轮汇总等同。

## 对照与归属

旧版按原路径独立保留。只有主动使用 [旧仓库快照检查工具](docs/next/reference.py) 才需指定旧版路径。新仓库包含独立的 Guerry 样例，运行时不读取旧仓库。

- 继承原项目 [COPYING](COPYING) 和 GeoDa 版权声明。旧版工具栏图标和新旧路径见 [来源清单](docs/import.json)。
- 底图采用 [MapLibre 演示瓦片](https://demotiles.maplibre.org/) 的 6 个固定样本，附 [BSD 3-Clause 声明](assets/demo/MapLibre-LICENSE)。河流和地名来自 [Natural Earth](https://www.naturalearthdata.com/) 的 1:50m 数据。离线全球底图另含该项目的 [1:110m 公有域陆地矢量](https://www.naturalearthdata.com/downloads/110m-physical-vectors/110m-land/)，仅保留 127 个多边形的经纬度，精确到小数点后四位。示例解析器面向这些固定资产。
- 字体优先使用 GEODA_FONT 指向的字体文件，缺省时查找系统字体。第三方依赖分别遵循各自许可证。当前仓库用于本地开发。
