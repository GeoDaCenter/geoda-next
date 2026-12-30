# GeoDa Next　桌面与 Web 共用的空间分析工作台

[English](README.en.md)

当前使用请从[课堂指南](teaching-preview.md)、[逐节练习](textbook.md)或[构建与测试](../../README.md)开始。下方的设计目标、原型限制与里程碑数据均保留其记录时的范围。

**设计提案 v0.1 · 基于第四版原型 · 2026-12-17**

本仓库已从第四版建立独立的 `geoda-next/` 起点。旧版 GeoDa 保留其既有构建、发行与回归测试。以第四版的 Rust + wgpu 为起点，先做一次跨端闭环。打开同一份数据，在地图上框选，散点、直方图、已排序的表格同时更新，再从表格反向刷选。Desktop 和 Web 的选中行、统计值和撤销结果应一致。通过这道验收后再扩展统计方法和窗口种类。

**Desktop** 使用 Electron + React 提供工具栏、对话框和表格，Rust + winit 创建独立绘图窗口。**Web** 使用 React 管理工作区，Rust/Wasm 管理会话和计算，一个 WebGPU 画布承载多个可移动视口。新应用不链接 GeoDa C++ 或 wxWidgets。既有客户端继续独立维护，作为行为与数值对照。

## 当前实现

[GeoDa Next 0.1 Teaching Preview](teaching-preview.md) 面向课堂试用，提供独立桌面应用、可离线缓存的 Web 版与跨端 Chicago 项目。构建命令见[仓库首页](../../README.md)。

[逐项对照与验收摘要](classic-ui-audit.md) · [18 个项目开窗](results/teaching-preview/projects.json) · [连续 45 轮切层](results/teaching-preview/lesson45.json)

[练习册界面](results/teaching-preview/guide.png) · [33 章入口和配套文件检查](results/teaching-preview/guide.json) · [两次断网重载](results/teaching-preview/offline.json) · [试用包清单](results/teaching-preview/preview.json)

[教材逐节索引与验收证据](textbook.md)涵盖两卷 698 个目录编号，列出已有课堂操作和仍缺少专项验证的部分。

[M15 开发预览](m15-spatial-operations.md)包含空间处理、结果图层、教材逐行核对与复测策略。完整稳定性验收待测。

[M14 数据管理、空间连接和字段计算器](m14-data-management.md)提供与原版的逐键对照、Arrow 分批测量和 M15 的区域合并练习。

[M13 Arrow、GeoArrow 与 DuckDB Spatial](m13-spatial-sql.md)涵盖双端数据源、SQL 结果联动、性能测量与 M14 入口。

[M12 动态刷选、区域约束与 t-SNE](m12-brushing-and-clustering.md)提供双端移动选框、Chicago 区域化及县年数据原版对照。

[M11 大样本分析与原版差异](m11-large-samples.md)新增 13 组双端实验，含多重检验、中心对象、t-SNE、谱聚类与 AZP。

[M10 进阶教材与原版对照](m10-advanced-exercises.md)新增 18 个双端进阶实验，涵盖平滑率、t-SNE、谱聚类与 AZP。

[M9 两卷课堂案例](m9-chapter-walkthroughs.md)记录 Box Map、空间分析、降维、聚类诊断的双端界面验证和 M10 首项参数实验。

[M8 独立绘制与联动实测](m8-rendering.md)记录 24 个内容各异的真实窗口、历史对照、按改动分档的测试方式和 M9 首项同步练习。

[M7 逐章练习与联动实测](m7-classroom.md)记录两卷 33 章的验收范围、六类图的共享 WebGPU 渲染和同一组 24 窗口的性能差异。

[M6 候选与 24 个真实窗口](m6-teaching-preview.md)记录两端压力测试、教材检查和 10 万行计算。

[M5 课堂练习与 M6 项目安全验收](models.md)记录 Chicago 的三种回归、聚类、复杂统计图及原版数值对照。

[M4 空间统计和 M5 首项回归](spatial.md)记录七视图联动、权重管理、Moran、LISA、原版 CPU 对照和 Chicago OLS。

[M3 跨端项目与 M4 首批计算](projects.md)记录 CSV、投影、离线底图、图层、项目往返、Queen 和 Rook、全局 Moran 的复现方法及限制。

[M2 持续刷选与恢复](continuous.md)记录了新的配对测试和进入 M3 的条件。[早期跨端实测](parity.md)记录了 Guerry 的 24 个检查点和首轮容量测试。[早期桌面验证](guerry.md)保留为历史记录。当前两端均已跑通七视图，完整 G1、G2、G3 验收仍有待办。以下为目标设计。

## 如何比较两代 GeoDa

推荐让旧版提供行为和科学计算参照，第四版提供窗口性能参照，新仓库独立运行候选版。三个入口使用同一份只读数据与测试序列。把差异定位到数据键、计算、渲染或宿主，避免直接比较两个不同功能范围的程序总内存。目录、快照和比较方法见[双仓库方案](delivery.md)。

[功能对照与教材索引](coverage.md) · [迁入源文件清单](../import.json) · [独立运行说明](../../README.md)

## 阅读入口

| 要决定的事情 | 依据 |
|---|---|
| 哪些代码共用，谁持有数据与 GPU | [架构和资源生命周期](architecture.md) |
| 怎么对接模块，如何保证所有视图选中同一行 | [领域与通信接口](interfaces.md) · [可类型检查的接口草案](contracts/protocol.ts) |
| 先做什么，如何并行，怎么交接和回退 | [实施与 1+3 协作](delivery.md) · [可筛选任务板](board.html) |
| 哪些结果足以进入下一阶段 | [验证、性能预算与发布](verification.md) · [四版实测摘要](benchmarks.json) |
| 如何检查计划完整性 | [任务定义](work.json) · [检查脚本](check.py) · [选择语义参考用例](contracts/selection.test.ts) |

## 先把已验证和待验证的边界划清

| 已有证据 | 后续决策 |
|---|---|
| [第四版](../../hosts/native/src/main.rs)在一台 Apple Silicon Mac 上运行 24 个独立绘图窗口，Rust 负责项目内联动 | 保留共享设备与选择缓冲。先拆除固定数据、平台调用和同步回读，再考虑进一步 GPU 优化 |
| [Rust 统计库](../../crates/core/src/lib.rs)已有部分 Wasm 路径，deck.gl 版使用过它 | 第四版的 wgpu Web 端还没有跑通。首次跨端集成就验证同一 WGSL 与数据语义 |
| [四版测量](verification.md)覆盖 10 万个模拟点。第四版短测 P50 为 13.94 ms，刷选内存 383 MiB | 数据加载器、静态图层和节奏有差异，不能把节省的内存全归因于语言。须另测大面、时序、多变量和真实拖动 |
| 旧版项目（旧仓库 `Project.h`）还有表、时间、权重、分类、配对选择等状态 | 第一批迁移显式建模这些边界，未实现的命令保留旧版入口。新旧进程默认不互联 |
| 早期方案（旧仓库 `NativeRendering/MigrationPlan.zh-CN.md`）讨论 wx、Dawn、Qt 和 MapLibre Native | 本提案选用第四版路线。早期方案保留为记录，底图将以可替换接口接入 |

## 首次交付与决策点

1. **M0 冻结可比较的参照。** 主 Agent 先确定接口版本、输入文件哈希、独立期望值、测试环境和目录所有权。用三条独立的测试路径分别验证数据、绘图和 UI。
2. **M1 跨端联动样例。** 用 Guerry 的 85 行和 Points 的 10 万行，在同一测试中验证 Desktop 与 Web 的四种视图。先做可运行的最小版，避免桌面完成后再处理 Web 限制。
3. **M2–M3 可用工作区。** 多窗口、多视口、真实文件、投影、分层地图、表格与项目恢复。达到可邀请内部用户试用的范围。
4. **M4–M5 分析链。** 从空间权重、Moran 和 LISA 到回归与复杂 plots。每种方法均需独立数值参照和可复现实验记录。
5. **M6 分平台候选版。** 只发布通过矩阵的功能与平台。试验发布、替换默认入口、退役旧版是三次独立决定。

最早的停止条件是 M1 仍需两套选择逻辑或每个窗口复制整份数据。此时优先修复数据与视图边界。第二个决策点是 M2 的 WebGPU 兼容性和桌面性能。如果 Web 只能稳定呈现较少视图，公布已验证的上限，保留共同的计算和联动接口。

## 检查本提案

在仓库根目录使用 Python 3.10+、Node 24 和 TypeScript 运行。检查无需 GPU、联网或启动 GeoDa。

```sh
python3 docs/next/check.py
node tools/textbook.mts check
node tools/teaching-audit.mts
node_modules/.bin/tsc --strict --noEmit --target es2020 --module esnext --moduleResolution bundler docs/next/contracts/*.ts
node --experimental-strip-types docs/next/contracts/selection.test.ts
# 修改 work.json 后重新生成任务板
python3 docs/next/check.py --write
```

脚本验证任务依赖、责任区、产物路径、验收编号、文档链接、历史样本总数和任务板同步。TypeScript 用例只定义预期行为，待 M1 用相同向量独立验证 Rust 与 Wasm。通过这些检查只表示计划及示例内部一致，不能宣称完成产品验收。
