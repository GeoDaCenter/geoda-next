# 新旧 GeoDa 功能对照入口

[English](coverage.en.md) · [文档首页](README.md)

[总览](README.md) · [阶段与协作](delivery.md) · [验收计划](verification.md)

本表是首次盘点的索引。未来按具体命令拆行，功能范围需要结合原版菜单、代码和可复现操作逐项核准。第四版在固定数据上运行通过，不等同于同名完整功能通过验收。

## 资料与用途

- [GeoDa Cheat Sheet](https://geodacenter.github.io/cheatsheet/) 用于登记工具入口、图标、变量个数和教程链接。[已整理 61 个教材目标及下一步验收任务](cheatsheet-plan.md)。
- [Luc Anselin 第一卷 Exploring Spatial Data](https://lanselin.github.io/introbook_vol1/) 用于挑选从导入、探索、制图到空间关联的端到端复现任务。
- [Luc Anselin 第二卷 Clustering Spatial Data](https://lanselin.github.io/introbook_vol2/) 用于整理聚类、空间约束、结果比较和解释的回归案例。

两卷前言均说明示例基于 GeoDa 1.22。教材用来确定用户目标与算法语义，当前可用入口以冻结的旧版实测为准。发现差异时记录版本、数据、参数与原始输出。数值验收另用独立参照，不能把示例截图当精确期望。

## 初始工作流清单

旧路径以原 GeoDa 仓库根目录为起点。最后一列指计划验收，未对外发布。

| 编号 | 用户任务 | 参照位置 | 本仓库起点 | 阶段与可推翻成功的检查 |
|---|---|---|---|---|
| UX01 | 工具栏打开或关闭多个图，切换焦点 | rc/toolbar.xrc、GeoDa.cpp | [原版图标与菜单、独立分析窗口](models.md) | M1–2　关闭一图，其他图仍能接收选择 |
| UX02 | 地图、散点、直方图、排序表格互选 | HighlightState.cpp、DataViewer | [桌面与 Chrome 已验证](parity.md) | M1　12 个方向逐行比较 |
| UX03 | 多变量、时间、投影与导出 | Project.h、DataViewer、ShapeOperations | [CSV、投影、项目恢复](projects.md)，时间轴待实现 | M3　项目跨端往返后行键与缺失标志不变 |
| MAP01 | 底图、专题层、图例、分类与拾取 | Explore/MapNewView.cpp、Explore/MapLayer.cpp | 两端均有多图层、离线 MVT、分类和图例 | M3　洞、多部件、遮挡、分类断点 |
| PLOT01 | 直方、散点、箱线、低阶平滑、条件视图 | Explore/HistogramView.cpp、Explore/ScatterNewPlotView.cpp | [箱线、平行坐标、矩阵、条件图、3D 和 LOWESS](models.md) | M1、M5　逐箱核对成员，缺失和并列值可复现 |
| W01 | 建立、检查并使用空间权重 | ShapeOperations/WeightsManager.cpp | [GAL、二元 GWT、Queen/Rook、距离带与 kNN](spatial.md) | M4　孤岛、邻接关系、行标准化 |
| ESDA01 | 局部空间关联、显著性与结果制图 | Explore/LisaCoordinator.cpp | [单变量 Moran、置换、聚类与显著性地图](spatial.md) | M4　冻结置换输入并核对聚类标签 |
| CL01 | 比较非空间聚类、空间约束与区域划分 | Algorithms、Explore/AbstractClusterMap.cpp | [K Means、Ward](models.md)，空间约束待迁移 | M5　比较成员、连通性、目标函数与种子 |
| REG01 | 回归、拟合指标、诊断和输出 | Regression、tests/chicago_spatial.cpp | [OLS、Spatial Lag / Error、诊断及 Chicago 验算](models.md) | M5　独立对照系数、标准误和似然 |
| API01 | 用脚本或菜单运行同一命令 | MCP、DialogTools | [模型命令与课堂脚本](models.md)，旧版 MCP 兼容待迁移 | M5–6　对照输入、结果、错误与权限 |

## 每条命令的证据

后续登记字段包括稳定 commandId、旧版菜单路径与版本、资料章节或链接、变量和权重条件、缺失及随机数处理、夹具哈希、操作序列、预期值来源、旧版输出、桌面与 Web 各自状态、测试路径、负责人、差异与用户回退路径。若资料和菜单不一致，保留两者并标为待核实。旧仓库的源码位置只用于人工对照，新程序启动和构建不读取这些文件。
