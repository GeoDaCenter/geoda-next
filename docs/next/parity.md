# Guerry 跨端验收与 M2 首轮测量

[English](parity.en.md) · [文档首页](README.md)

[运行方法](../../README.md) · [验证计划](verification.md) · [逐步结果](results/guerry-parity.json) · [浏览器版预览](results/workspace.png)

这里保留了迁移至 Worker 之前的首轮记录。当前测试方法和恢复行为见[持续刷选报告](continuous.md)。

## 结论与复现

在 Apple M2 Max 上用 Electron + winit 原生 Metal 窗口和独立 Chrome 159 的 Apple WebGPU 适配器运行，Guerry 共同回放的 24 个检查点一致。输入为 85 行、26 列、125 个面部件。GeoJSON 和 Shapefile 分别完成从地图、散点、直方图、表格发起的四视图联动。每个来源有三个目标，共 12 个方向。

在已安装依赖、Rust Wasm 目标和 Chrome 的 Mac 上运行 `npm run verify`。可通过环境变量 `CHROME_BIN` 指定 Chrome 路径。保持屏幕解锁，显示设置见[主说明](../../README.md)。[串行脚本](../../tests/integration/verify.sh)为每次运行生成独立目录 `runs/parity-*`。任何上游失败都会阻止后续阶段。只想核对正确性时使用 `npm run test:parity`。

- [桌面回放](../../tools/link.mts)走原生指针逻辑与真实 React 事件，检查窗口编号、DOM、选区及 Metal 纹理。操作通过应用内事件回放，系统文件选择器和物理鼠标延迟不在验证范围内。
- [Chrome 回放](../../tests/integration/browser.ts)用隔离配置、本机临时服务器和单独的测试入口加载实际工作区。检查 Wasm 计算、DOM、GPU 纹理和控件。生产构建不包含测试上报逻辑。
- [对照程序](../../tests/integration/compare.cjs)要求 24 个指定步骤齐全。每步严格比较排序后的全部行键、修订号、8 箱总量及选中量、极值、三组 OLS 系数、分类断点、每行颜色、字段名、图例和频数。另从源属性用独立两遍算法计算 OLS，误差上限为 1e-9 × max(1, |参考值|)。退化回归结果为 null。像素按每个省的内部点、未遮挡的散点和柱高核对，不要求底图与字体一致。

| 操作 | 两端结果 |
|---|---|
| 点巴黎 | 行键 75 |
| 散点框选和第三箱选择 | 分别为 19 行和 12 行 |
| Litercy 升序选择前三行 | 19、03、18，OLS 斜率 9078.5，撤销回 19 |
| Litercy 五分位 | 上界 23、31、43、54，各类 18、19、15、16、17 行 |
| Crm_prs 四类自然断点 | 上界 13945、19602、26747，各类 21、27、21、16 行 |
| 改为 X = Wealth、Y = Infants 后再框选 | 29、30、42、56、79、81、82 |

首次严格验收分别执行桌面、Chrome 与对照脚本，通过后启动 M2。最后补充原生地图类别颜色断言后，串行复跑遇到系统锁屏，严格模式在可见性检查处停止。用 `npm run test:link -- --occluded` 诊断复测独立原生窗口 ID 和 GPU 像素，再跑 Chrome 与对照，结果文件与前一轮逐字节一致。诊断模式没有确认窗口出现在显示器上。

[反例测试](../../tests/integration/compare.test.cjs) 在本次实测的副本中分别修改行键、删除一步、修改单端回归系数、同时修改两端回归系数。必须全部被对照程序拒绝，才会进入 M2。

## M2 已启动

[浏览器容量记录](results/web-capacity.json)来自 2876 × 1560 物理像素的单一画布，DPR 为 2。10 万模拟点首次导入到初帧 GPU 完成约 192 ms。连续移动后立即释放、缩回和取消均核对最终选区。四视图工作区逐项核对 60 次选区和当前表格页，回放输入至表格更新与 GPU 完成的 P50 / P95 为 7.9 / 8.9 ms。

| 绘图视口数 | 每视口物理像素 | WebGPU 渲染与队列完成 P50 / P95 |
|---|---|---|
| 4 | 1438 × 780 | 2.4 / 3.4 ms |
| 12 | 719 × 520 | 4.7 / 5.8 ms |
| 24 | 479 × 390 | 9.0 / 10.0 ms |

[容量回放](../../tests/integration/capacity.ts)复用已验证的选区快照，每组 6 次预热和 60 次测量。以上三组仅测地图与散点均分的渲染负载，检查最后一帧每个视口的高亮。实际 Web UI 仍为三张图加一张表。绘图视口没有各自的浏览器窗口。

[桌面容量记录](results/desktop-24.json)沿用桌面历史基准，24 个可见的独立原生绘图窗口，每个 570 × 398 物理像素，另有工具栏，未开表格。10 万模拟点的 480 个完整掩码与历史结果一致。散点、混合和长测的 GPU 队列 P95 分别为 17.13、16.84、18.31 ms，进程树刷选内存中位数分别为 405.8、398.1、403.9 MiB。浏览器和桌面测量范围、像素面积与窗口数量不同，不能直接算加速比。以上延迟都未计显示器呈现。

本轮结束时尚待 M2 继续验证 60 秒 60 Hz 输入、同场配对内存比较、跨显示器和设备丢失恢复。Web 主线程仍同步执行 Wasm，尚未接入 Worker。桌面和 Web 共用 Rust 数据与选择、几何命中、分类、统计及 React 表格和控件，GPU 管线与 WGSL 仍分开维护。完整接口版本、G1 至 G4 全部场景和其他操作系统仍未签收。

## 导入和分类边界

- [Shapefile](../../crates/core/src/shapefile.rs) 支持 WGS84 XY Point 和 Polygon，包含多部件与内孔。按顺序读 SHP 和同名 DBF，SHX 可省略。缺少 PRJ 时假定 WGS84。支持 UTF-8、CP1252 和 Latin-1。投影坐标、Z/M、线、已删除记录和空几何会报错。没有重投影和拓扑修复。每个面记录最多一百万个坐标，SHP 与 DBF 合计不超过 64 MiB。
- 样例由 `ogr2ogr -f "ESRI Shapefile" -lco ENCODING=UTF-8 -lco DBF_DATE_LAST_UPDATE=2026-12-17 assets/demo/guerry/Guerry.shp assets/demo/Guerry.geojson` 生成。构建与运行无需 GDAL。两种格式的哈希都由[输入清单](../../assets/checksums.txt)固定。
- [专题分类](../../crates/core/src/theme.rs) 可选 2 至 9 类。断点归入较低类，相等值不会被拆开，重复断点合并。等距可含空类，缺失值单列灰色。自然断点采用按重复次数加权的一维 Fisher–Jenks。所有组数按全表计算，橙色单独表示选区。
