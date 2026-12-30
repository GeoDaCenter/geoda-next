# M5–M6　用 Chicago 复现 GeoDa 的回归、图形和聚类练习

[English](models.en.md) · [文档首页](README.md)

[使用说明](../../README.md) · [验收结果](results/m5.json) · [原版计算记录](../../tests/reference/chicago-legacy.json) · [M6 项目安全测试](results/m6-start.json)

## 跟着原版教程操作

桌面在 **File → Sample Data → Chicago Community Areas** 打开数据，Web 直接点 **Sample Data**。内置的 [77 个社区](../../assets/demo/Chicago.geojson) 从原版样例库按 ogc_fid 提取，保留多边形、社区名和练习所用字段。样例没有包含原库的全部列。

![原版图标和工具栏分组](results/chicago-toolbar.png)

| 教材中的入口 | 在 GeoDa Next 中操作 | 看结果 |
|---|---|---|
| Regression → Regression | 在 Models 中选 Classic (OLS)、Spatial Lag 或 Spatial Error，按 Run | [OLS 诊断](results/chicago-ols.png)、[空间滞后](results/chicago-lag.png)、[空间误差](results/chicago-error.png) |
| Explore → Box Plot | 选择 medinc，调整 Hinge | [箱线图](results/chicago-box.png) |
| Explore → Parallel Coordinate Plot | 添加轴，改变变量或标准化方式 | [平行坐标](results/chicago-pcp.png) |
| Explore → Scatter Plot Matrix | 在任意子图刷选，对角线显示直方图 | [散点矩阵](results/chicago-matrix.png) |
| Explore → Conditional Plot → Scatter Plot | 也可直接选 Histogram、Box Plot，打开后用 Plot 切换 | [条件图](results/chicago-conditional.png) |
| Explore → 3D Scatter Plot | Rotate 旋转视角，Brush 切回框选 | [三维散点](results/chicago-3d.png) |
| 散点图选项中的 LOWESS | 新增直接入口 Explore → LOWESS，X 选 unemprt，Y 选 medinc | [平滑曲线](results/chicago-lowess.png) |
| Clusters → K Means / Hierarchical | 选择 unemprt、lt_high，分为 3 组 | [K Means](results/chicago-kmeans.png)、[Ward](results/chicago-ward.png) |

桌面工具栏沿用原版彩色图标，Conditional 和 Clusters 各有下拉菜单。Web 可用左右键切换菜单、上下键定位选项、Enter 打开或展开、Esc 收起。桌面各图和分析报告可独立移动，Web 的面板可拖动、缩放和最小化。模型选项集中在左侧，右侧显示输入预览、结果、诊断和逐行数据。原版的结果写回入口在这里由 **Results CSV** 导出代替，**Save to File** 保存报告。分析窗口不会永久修改原表。当前项目格式仍保存 M4 空间分析和选择，未保存新窗口布局或 M5 模型历史。

## 练习一　比较三种回归

1. 设置 **Dependent Variable** 为 `medinc`。在 **Covariates** 中先选 `unemprt`，再按 ⌘ 或 Ctrl 加选 `lt_high`。**Weights File** 选 Queen contiguity。全部模型带截距。
2. 先跑 **Classic (OLS)**，检查 F、Jarque–Bera、Breusch–Pagan、Koenker–Bassett、White、残差 Moran’s I、LM Lag 和 Error、两种 Robust LM、SARMA 共 11 项。无权重时不显示空间诊断。White 检验需要辅助设计矩阵满足秩和规模条件。
3. 改为 **Spatial Lag** 和 **Spatial Error**，每次按 Run。观察系数、标准误、似然、AIC、Schwarz、Breusch–Pagan 和似然比检验。结果区的快捷按钮可直达 **Diagnostics**、**Residual plot** 和 **Pred. Val. and Res.**，用 ↑ 回到摘要。点一个残差，观察社区在地图和表格中的位置。
4. 比较同一行的预测值与残差。空间滞后报告里的预测值使用约化形式，预测误差与创新残差有区别。选择只改变高亮，全样本模型保持不变。

![OLS 界面与诊断](results/chicago-ols.png)

| 模型 | 原版 GeoDa | Desktop 与 Web | 对数似然 |
|---|---:|---:|---:|
| OLS 的 R² | 0.731118665952 | 0.731118665952 | −843.942773 |
| Lag 的 ρ | 0.345603637770 | 0.345603699367 | −838.371744 |
| Error 的 λ | 0.560919682510 | 0.560919765696 | −836.459985 |

## 练习二　从聚类追踪到 LISA

先用 **Spatial** 对 medinc 运行 Queen 和 999 次置换。然后用 **Clusters → Hierarchical**，选上述两个解释变量，把 **Number of Clusters** 从默认的 2 改为 3，按 **Run**。K Means 初始不填类别数，复现下表时也填 3。点击第一个聚类的图例，28 个社区会同时在普通地图、LISA 图、显著性图和表格中高亮。也可点树状图分支或从表格反查。聚类使用按样本标准差标准化的数据和欧氏距离，没有加入空间连通约束。

![Chrome 中选中 Ward 的 28 个社区](results/chicago-linked.png)

| 方法 | 各组人数 | 组内平方和 | 与原版相同的成对关系 |
|---|---|---:|---:|
| K Means，150 次起点，种子 12345 | 27、36、14 | 41.1940802374 | 2926 / 2926 |
| Ward.D2 | 28、36、13 | 41.2890154295 | 2926 / 2926 |

验收逐对检查任意两个社区是否同组，避免类别编号差异影响判断。另行重算组内平方和、聚类中心和 Ward 每次合并代价。K Means 使用确定性的 K-Means++ 起点，随机数流与原版不同，其他数据可能收敛到不同局部最优解。

## 哪些教材步骤有自动验收

- [第一卷 §7.2](https://lanselin.github.io/introbook_vol1/analyzing-the-distribution-of-a-single-variable.html)介绍从 Explore 或工具栏进入直方图。[第二卷 §5.4](https://lanselin.github.io/introbook_vol2/implementation-3.html)和[第二卷 §6.3](https://lanselin.github.io/introbook_vol2/implementation-4.html)分别介绍层次聚类和 K Means 的入口、默认设置及结果。这里使用 Chicago 练习，教材中基于其他地区数据的数值不能直接套用。
- [菜单和图标基准](../../tests/reference/legacy-ui.json)由[独立脚本](../../tests/reference/legacy-ui.py)从原版 Git 提交 `4052f761` 的菜单、工具栏和回归对话框资源提取。常规测试可离线读取，刷新原版参照时逐字节复核。回归的标签依据原版对话框。两卷书未覆盖空间回归，见[第一卷前言](https://lanselin.github.io/introbook_vol1/)。
- [教材验收](../../tests/integration/check-teaching.cjs)在 Chicago 测试中检查桌面和 Web 的 13 条原版菜单路径，另核对桌面 13 个图标的顺序、提示与 PNG 哈希。11 个分析流程核对窗口控件、聚类初始值、回归系数与诊断、报告行顺序、图形记录数和选区。故意移动菜单、替换图标、改错结果等 11 个反例必须失败。每次运行在验收目录输出 `teaching.json`。
- 菜单位置和图标核对只覆盖已实现的子集。直方图及散点图复用已有视图，结果表导出 CSV，未复刻教材的所有变量设置、写回、聚类切线拖拽或完整菜单。自动验收不涉及学生课堂试用。

## 复现与验收范围

教师可编辑[课堂配置](../../tests/reference/teaching.json)后运行下面的命令。命令行、桌面和 Web Worker 使用同一份 Rust 分析接口。命令行也可读取 .gdan 的活动图层。

```sh
bash tools/cargo.sh run --release --locked -p geoda-plot-core --example study -- assets/demo/Chicago.geojson tests/reference/teaching.json
npm run test:m5
# 原版 macOS CMake / Ninja 构建已就绪时可重新计算 C++ 参照
GEODA_REFRESH_REFERENCE=1 npm run test:m5
```

- [数据提取](../../tests/reference/chicago_geo.py)使用原版 BuildTools/CommonDistFiles/web_plugins/samples.sqlite。原版哈希和样例 SHA-256 记录在验收文件中。原版参照通过[独立驱动](../../tests/reference/models.py)调用 GeoDa 4052f761 的 C++ 邻接、回归、聚类、箱线和 LOWESS 代码，原版应用的 GUI 没有参与逐项回放。空间回归另对照[独立的剖面似然计算](../../tests/reference/chicago-ml.json)，OLS 另对照 M4 入口的有理数计算。
- [桌面](../../tests/integration/desktop-models.cjs)与[浏览器](../../tests/integration/models.ts)打开内置样例、操作下拉框并运行模型。依次验证九类独立分析窗口和 11 个选择来源。每次核对三幅 GPU 地图的 77 个区域、表格、结果视图及反向选区。另验三维旋转复位和条件图切换。这组教学检查依次打开桌面分析窗口，24 窗口吞吐量另测。
- [数值验收](../../tests/integration/verify-models.py)核对 Desktop 与 Web 的 979 个数值，最大差异为 0。原版空间参数最大差异 8.32 × 10⁻⁸，拟合值及残差逐行最大差异小于 0.00244 美元，门限为 0.01 美元。箱线五数完全一致，LOWESS 的 77 个拟合值最大差异小于 6.2 × 10⁻¹¹。其余可视化核对选择与控件行为。10 个数值反例和 5 个联动反例均被拦截。
- 回归限完整数值列、1 到 16 个解释变量，含截距的设计矩阵最多 200 万个单元。空间极大似然需要无孤岛的对称二元邻接。512 行以内使用稠密算法，更大样本采用稀疏近似。**Sparse ML (approx.)** 报告列出对数行列式估计标准误、迭代数和相对残差。估计不稳定时会报错。Chicago 数值误差仅针对小样本路径。
- Ward 和 K Means 支持 1 到 32 个完整数值变量、2 到 20 组，行数乘变量数不超过 100 万。超过 160 行时，树状图展示最上层 159 次合并，点击分支仍选中该分支下的全部记录。超过 3000 个点或区域时聚类地图和模型点图使用 Canvas 缓存底层，保留源行索引。LOWESS 重现 macOS 原版的鲁棒权重约定，未核对其他标准库实现。
- 原有地图及图表保留 wgpu / WebGPU。新增桌面窗口采用 Electron。[M7](m7-classroom.md) 将六类 Explore 图的数据层迁到共享 WebGPU 渲染器，保留 Canvas 2D 回退。回归和聚类辅助图继续使用 Canvas 2D 和 SVG，三维散点使用可旋转透视投影。回归、聚类和 LOWESS 在 Rust 后台线程或 Wasm Worker 计算，箱线分位点和图形布局使用共享前端代码。各图通过源行索引接入同一个 Selection Store。
- [M6 入口](../../tests/integration/m6-entry.py)仅在 M5 验收通过后运行。[七项项目安全测试](results/m6-start.json)覆盖损坏和超限文件、未知版本、行键、错误编辑回滚、原子保存等。本地候选、签名方式和性能见 [M6 验收范围](m6-teaching-preview.md)。跨平台分发和旧版 MCP 兼容尚未验收。
