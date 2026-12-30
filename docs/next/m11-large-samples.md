# M11　高级课堂实验与大样本验证

[English](m11-large-samples.en.md) · [文档首页](README.md)

[33 章练习册](results/m11/m11-classroom.html) · [13 组新增实验](results/m11/m11.json) · [18 组回归实验](results/m11/m10.json) · [性能](results/m11/performance.json) · [M12 起步](results/m11/m12-start.json)

## 从教材到菜单

从 Desktop 的 File → Sample Data 或 Web 的 Sample Data 选择数据。练习册从 Desktop 的 Help 或 Web 的 Sample Data 打开。沿用[两卷 33 章索引](lessons.md)，下表列出新增的 5 章内容。其他章节沿用已有案例。31 组进阶实验是参数与数据组合，不代表两卷书的所有操作已覆盖。

| 教材 | 数据与入口 | 可以观察的结果 |
| --- | --- | --- |
| [1.21 多重检验](https://lanselin.github.io/introbook_vol1/CHlimits.html) | Guerry → Space → Inference Settings | 在 Litercy 上比较 999 和 9,999 次置换，再换 MainCty。点图例查看通过 FDR 的记录，比较未校正结果。[窗口](results/m11/fdr-inference.png) |
| [2.04 非线性降维](https://lanselin.github.io/introbook_vol2/CHSNE.html) | US Homicides · 1980 & 1990 → Clusters → t-SNE | 选 hr、ue、rd，比较学习率 12 和 200。选中横轴非负的点，从表格回选。两期共用地理位置，记录键带年份。[窗口](results/m11/panel-tsne.png) |
| [2.07 中心对象](https://lanselin.github.io/introbook_vol2/CHAdvancedClustering.html) | Chicago Community Areas → Clusters → K Medoids | 切换 3、4 组及距离函数。使用 BUILD 初始化，比较 Fast Swap 开关。点 Medoids 在地图和表格定位代表对象。[窗口](results/m11/medoids-pam.png) |
| 2.08 谱聚类 | Natural Earth · Populated Places → Clusters → Spectral | 在经纬度上比较 K-NN 16、Mutual 32 和 128、Gaussian σ = 0.75。检查类大小和归一化割。[窗口](results/m11/places-spectral.png) |
| 2.11 空间区域化 | Chicago 或 US Homicides · Counties → Clusters → AZP | 用 Initial Regions 指定起始分区，检查区域连通性，再将练习迁移到美国县域。[起始分区](results/m11/medoids-azp.png) · [县域结果](results/m11/counties-azp.png) |

已有 LISA 结果可直接展开 **Significance Filter → Custom Inference**，选择未校正、Bonferroni、FDR 或自定义阈值，应用后检查地图、Moran 散点图和表格。Guerry 的 85 个检验在 999 次置换下，GeoDa 的 FDR 阈值为 0.05/85，低于最小可达 p 值 0.001。应用后显著数为 0，Paris 记录 75 仍选中。9,999 次实验的阈值为 0.0141176471，显著数为 24。实现保留原版遇到首个未通过秩即停止的规则。[联动验证](results/m11/custom-inference.json)

## 对照方法与例外

两端从真实菜单打开分析，核对变量、参数、数值、CSV 行键、分组地图和正反向选区。Desktop 使用独立窗口，Chrome 使用专用 Worker 和 Wasm。原版基准来自固定提交 `4052f761` 的 C++ 计算及 HighlightState，三个观察者接收分组、表格和反选消息。新增 39 次事件，另有 13 个故意篡改结果的反例。没有自动操作原版 wxWidgets 界面。原版代码只用于基准生成，发布应用不依赖该仓库。

[样本提取程序](../../tests/reference/county_samples.py)只读访问 GeoDa 的 samples.sqlite，并生成 3,085 个县和 6,170 条县年记录。城市点使用已有 Natural Earth 样本。Web Mercator 显示范围将极点裁到 ±85.05112878°，计算仍使用原经纬度，包括南纬 90°。按记录键校验属性值与次序。

### t-SNE 的差异收窄到哪里

[M10](m10-advanced-exercises.md) 的 Chicago 高学习率实验曾有 34 条记录落在不同的半平面。现在按原版保留未平移指数、熵的乘法顺序和随机初始化顺序，使用可在 Wasm 和原生端复现的标量运算。精确 k-d 树搜索替代逐行全表排序。三组 Chicago 实验的原版坐标均通过 1e−5 容差，横轴非负选区差异均为 0。曾只比较质量的学习率 200 案例，现在也要求逐点核对。

| 样本 | 学习率 | 迭代 | 最大点距 | 横轴非负选区相差的 ID 数 | 对照标准 |
| --- | ---: | ---: | ---: | ---: | --- |
| Chicago | 8 | 400 | 0 | 0 | 坐标 |
| Chicago | 12 | 500 | 8.19234e-09 | 0 | 坐标 |
| Chicago | 200 | 500 | 0 | 0 | 坐标 |
| CountyPanel | 12 | 60 | 1.66533e-15 | 0 | 坐标 |
| CountyPanel | 200 | 500 | 7.69848 | 45 | 质量 |

县年数据学习率 200、500 次迭代时，Next 与原版的 KL 为 1.780541 和 1.779003，嵌入后前 5 个邻居的平均重合比例为 95.47%。横轴非负的两组选区分别有 3,074 和 3,063 条记录，对称差有 45 条。该实验通过的是质量比较，不能据此复用原版的圈选坐标。质量标准要求首帧误差不超过 1e−10，KL 相差不超过 0.03，邻域召回率相差不超过 0.05，两份嵌入的近邻重合比例至少为 70%。重算成本与检查坐标行序见[校验器](../../tests/reference/tsne_large_sample.py)。Desktop 与 Web 在这组的完整坐标和选中 ID 仍一致。

### 谱聚类、K Medoids 与 AZP

- 1,251 个城市的四组谱聚类标签逐行匹配原版。特征值最大误差小于 3e−15，归一化割独立复算误差小于 2e−14。Mutual 32 的嵌入组内平方和有差异。原版为 0.0380333383，Next 为 0.00010851585。原版返回向量的 Rayleigh 商只反映了三个零特征方向中的两个。对同一矩阵做独立全谱分解，结果与 Next 的差异小于 1e−13。[原始向量诊断](../../tests/reference/spectral11-legacy.json)
- FastPAM 的代表记录、分组和目标值分别与原版核对。计算沿用原版距离变换，欧氏距离取平方，曼哈顿距离和取平方根。当前只覆盖 BUILD 与两种交换设置，尚未覆盖 CLARA、CLARANS。
- Chicago 使用 ogc_fid 作为初始分区字段，美国县域从 3,085 个多边形构建 Queen 邻接。两组均逐行核对原版分区号，并独立检查连通性与组内平方和。原版区域搜索顺序可能随 Boost 版本而变。

## 容量边界

| 方法 | M10 行数上限 | M11 限制 | 本轮实测 |
| --- | ---: | --- | --- |
| t-SNE | 5,000 | 32,768 行、32 个变量，邻接条目最多 100 万，还受距离与迭代预算限制。超过 100 万对时省略秩相关 | 6,170 条真实县年记录，双端 UI |
| 谱聚类 | 1,024 | 稀疏近邻图 10 万行、200 万有向边，Gaussian 全图 3,072 行，最多 20 类 | 1,251 个真实城市，另测 10 万合成点 |
| AZP | 2,000 | 10 万行、128 区、32 个变量，有搜索预算 | 3,085 个真实县，另测 10 万合成格网 |
| FastPAM | 本轮新增 | 3,000 行、64 类，迭代与字段数也计入预算 | 77 个 Chicago 社区 |

[谱聚类](results/m11/spectral-scale.json)用 K-NN 16 生成稀疏图。大图使用多层预条件加速，在完整图检查特征残差。10 万点分成 35,923、34,498 和 29,579 个点，独立空间分桶重建邻居后归一化割为 0.0145212673。原生 Rust 用时 12.24 秒，Wasm 15.05 秒。[AZP](results/m11/azp-scale.json)维护边界候选集和增量平方和。400 × 250 格网生成 64 个连通区域，独立复算平方和差异小于 5e−11，分别用时 1.44 和 2.41 秒。两项测试的完整输出在两引擎序列化后哈希一致。时间为单次测量，含加载，Wasm 运行于 Node。未测 10 万行原版对照或 24 个窗口并行求解。

## 联动性能

Apple M2 Max，10 万合成记录，23 个不同 GPU 视图与 1 个表格。Desktop 额外计入工具栏。按 60 Hz 持续 60 秒，每端三轮。延迟从计划输入时刻到 GPU 队列和 DOM 确认，未测显示器出光时间。列出三轮中位延迟和最大内存用量。

| 版本 | 端 | P50 ms | P95 ms | P99 ms | 刷选 MiB | 峰值 MiB | 合并输入 |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| M10 | Desktop | 16.021 | 18.919 | 19.940 | 591.90 | 626.30 | 0 |
| M10 | Web | 11.700 | 15.333 | 18.967 | 930.91 | 1,120.40 | 0 |
| M11 | Desktop | 11.907 | 16.735 | 18.053 | 570.28 | 614.76 | 0 |
| M11 | Web | 12.200 | 15.267 | 17.833 | 934.43 | 1,120.37 | 0 |

[首轮作废记录](results/m11/supplement.json)保留 Chrome 切换可见性的原因及日志摘要，正式测试整套重跑。原有延迟、内存及绘制对照门槛通过，每端 10,800 个输入全部送达。Desktop 和 Web 三轮 P95 最大与最小之比分别为 1.213 和 1.317，均超过 1.15。最差后段相对前段之比也都超过 1.2。不能把单次中位数改善视为持续提速。完整测试期间未运行大样本分析。补入大图求解路径及 LISA 结果窗口操作后，另运行[最终短测](results/m11/quick.json)。

## 复现与下一步

- `npm test` 运行本地测试及归档检查。用 `npm run test:advanced11` 重跑 13 组双端高级实验。用 `npm run test:perf -- --plan` 查看分级结果。日常变更运行对应档位，发布和绘制路径变更继续完整测试。
- `npm run test:m11` 从基础测试开始，串联性能、教材、原版快照和双端 UI 验收，通过后启动 M12。设置 `GEODA_REFRESH_REFERENCE=1` 时需要同级原版仓库与其本地构建工具，详见 [M10](m10-advanced-exercises.md)。本次按阶段运行，使用已完成的同轮测试产物续跑。
- `python3 -B tools/m11_gate.py docs/next/results/m11 require` 检查证据及参考文件哈希。把最后一个参数换为 `verify` 可重新计算高级实验的差异。
- [M12 首项](results/m11/m12-start.json)在 Chicago 测试 4 个连通区，每区至少 6 个社区且 medinc 列之和至少为 200,000。该条件用作约束测试，收入中位数相加没有总收入含义。[实际界面](results/m11/bounds-azp.png)
