# M4　空间权重、Moran 和 LISA

[English](spatial.en.md) · [文档首页](README.md)

[工作区](results/lisa-workspace.png) · [分析设置](results/lisa-settings.png) · [三方结果](results/m4.json) · [Chicago 回归](results/m5-start.json)

## 从选区查到空间关联

1. 在仓库运行 `npm start` 或 `npm run web`。打开 Guerry，点工具栏 **Spatial**。选择 Litercy、Queen、999 次置换、种子 12345、显著性阈值 0.05。点击 **Run Moran & LISA**。
2. 从 Moran 散点的右上象限框选，地图、普通散点、直方图、聚类图、显著性图和表格一起更新。横轴为标准化变量 z，纵轴为空间滞后 Wz。图中斜率和统计检验基于整层，刷选只改变高亮。橙色用于选中记录，清除选区后可以查看原始类别颜色。
3. 点击表格的 **Local I** 或 **p** 表头排序，点击任一行反查地图。结果列跟随原始行键，原文件保持不变。缺失和无邻居单独标出。
4. 再次点击 **Spatial**，展开 **Inspect neighbors**，输入行键 `01`。应看到 `38、39、69、71`。点击图中邻居可继续检查，不改变当前选区。可下载结果 CSV、GAL 或二元 GWT。最近四组权重设置可在当前会话复用。
5. 保存项目后，在另一端重新打开。含分析的项目使用版本 2，逐层存入数据、行键、选择和当前分析配置，导入的权重一并保存。恢复时重新计算。无分析的项目仍写版本 1。近期列表、窗口位置和撤销历史不随项目转移。

![从表格选择四个地区，六幅图同时高亮](results/lisa-selected.png)

## 三方对照

[Guerry](../../assets/demo/Guerry.geojson) 包含 85 个地区。以 CODE_DE 为行键，按源数据顺序排列邻居。每组用 999 次全局置换和每行 999 次条件置换。在此样本上两种邻接都产生 420 条有向边，每行 2 到 8 个邻居。另以仅共角点的测试区分两种算法。

| 字段 | 权重 | 种子 | α | 全局 I | 全局伪 p | HH | LL | LH | HL | 不显著 |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Litercy | Queen | 12345 | .05 | 0.717605262809136 | .001 | 18 | 20 | 0 | 0 | 47 |
| Crm_prs | Rook | 54321 | .01 | 0.411459718312980 | .001 | 4 | 5 | 0 | 0 | 76 |
| MainCty | Queen | 12345 | .05 | 0.027142857142857 | .289 | 65 | 0 | 1 | 1 | 18 |

三组的 255 个 z、空间滞后和 Local I 与原版差异均为零。全局 I 最大绝对误差 1.11 × 10⁻¹⁶。逐行比较置换计数、伪 p、象限、显著性分级、聚类，并比较两类置换按抽样顺序计算的 64 位指纹。三方均通过。MainCty 用于测试并列值。原版在 z 或 Wz 为零时将记录归入 HH，局部统计量相等时也计入大于等于一侧，因此该字段的 HH 数量要结合并列情况解读。局部 p 未作多重检验校正。

[原版探针](../../tests/reference/legacy.py)在独立构建目录运行 GeoDa `4052f761` 的 C++ 多边形邻接、LisaCoordinator 和 RandomizationPanel 数值代码。[驱动](../../tests/reference/legacy.cpp.in)固定单个 CPU 区间和均值模式，手动调用原版置换例程并记录抽样序列，避免默认并发调度。全局随机化使用原版 Randik。没有操作原版 GUI，也未验证不同线程分区或 GPU 随机化。新应用的运行和构建均无需 C++ 参照库。

[验收脚本](../../tests/integration/check-reference-parity.cjs)检查原始数据摘要、所有行键和边表，要求桌面与 Web 分析摘要完全相同，并对照[冻结结果](../../tests/reference/guerry-legacy.json)。浮点量绝对容差 1e-12，类别、计数、伪 p 和抽样指纹精确匹配。六个故意破坏两端结果的反例覆盖错误邻接、统计量、置换、类别和选区。

## 联动与恢复

[桌面测试](../../tests/integration/desktop-spatial.cjs)运行六个可见的 winit 窗口和 Electron 表格。[Web 测试](../../tests/integration/spatial.ts)在 Chrome 的单个 WebGPU 画布中运行六个视口及 React 表格。两端分别从七个视图发起选择，通过 GPU 回读和表格核对高亮。地图、散点、直方图、表格、Moran、聚类图和显著性图的固定操作分别选中 1、19、12、1、31、1、1 行。验收比较具体行键。普通地图和两幅分析地图点击巴黎均返回 `75`。

桌面与 Web 分别保存 Rook 分析项目，文件逐字节相同。Web 读取桌面文件后再次核对分析与选区。覆盖桌面图形设备重建、Web Worker 重启、长任务取消、结果列排序和导出回读。桌面在后台线程计算，可在置换时取消。Web 在有可恢复快照时允许中止并重建 Worker，保留上次提交的项目和选择，撤销历史会清空。测试使用程序驱动的输入，没有测量物理鼠标到显示器的延迟。

## 适用范围

- 当前覆盖单变量 Moran。样本标准差计算 z，行标准化后计算 Local I = z × Wz。局部条件置换固定自身，抽取其他记录且样本内不重复。B 次置换计数为 c 时，伪 p = (1 + min(c, B − c)) / (B + 1)。聚类采用 p ≤ α。
- Queen 按完整共享顶点，Rook 按方向无关的完整共边匹配。无容差吸附或拓扑修复。距离带和有向 kNN 使用球面距离，单位公里。多边形取经纬度包围盒中心，等距时按源行序决胜。距离构建最多 5,000 行、100 万条边。
- 权重文件上限 8 MiB。GWT 仅接受值为 1 的边。GAL 和 GWT 导出优先用 GeoDa Next 的 `__key__` 行键，无法表示的键回退到从 1 开始的 `ogc_fid` 源行号。跨软件使用前需核对 ID 字段和行序。带权 GWT、距离法以及缺失与孤岛情形没有做原版三方等价认证。
- 界面提供 99、999 和 9999 次置换。内核约束为 9 至 99999 次，且（行数 + 边数）× 次数不超过 2 亿。大规模基准中的刷选结果不能用来推断置换性能。

## 复测与自动进入 M5

在已解锁的 macOS 桌面按[根目录说明](../../README.md)安装依赖。默认运行不依赖原版仓库。

```sh
npm run test:m4
# 可选，在原版 macOS CMake / Ninja 构建已就绪时重建并逐字节比对参照
GEODA_SOURCE=../geoda GEODA_BUILD=../geoda/build GEODA_REFRESH_REFERENCE=1 npm run test:m4
```

测试目录 `runs/parity-*/` 中的 `Guerry-LISA.gdan` 可直接打开。M4 有任何失败都会阻止[自动流程](../../tests/integration/m4-full.sh)进入 M5。

首项 M5 验证读取原版样例数据库的 [Chicago Community Areas 77 行](../../tests/reference/chicago.csv)。可用[提取程序](../../tests/reference/chicago.py)重新生成。模型为 `medinc ~ 1 + unemprt + lt_high`。原生 Rust 示例和浏览器 Worker 共用 Householder QR，R² = 0.7311186659517073。[独立参照](../../tests/integration/chicago.py)用有理数消元验证系数、常规标准误、R² 和残差平方和，绝对及相对容差为 1e-10。此项覆盖计算接口。后续的[回归界面和模型对照](models.md)覆盖诊断、空间滞后及误差模型。
