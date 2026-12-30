# M10　GeoDa 高级课堂实验

[English](m10-advanced-exercises.en.md) · [文档首页](README.md)

[离线练习册](results/m10/m10-classroom.html) · [实测与误差](results/m10/m10.json) · [性能原始记录](results/m10/performance.json) · [M11 首项验收](results/m10/m11-start.json)

## 本轮覆盖

沿用 [M9 的逐章清单](m9-chapter-walkthroughs.md)和 33 个基础实验。[第一卷](https://lanselin.github.io/introbook_vol1/) 1.06 增加 8 组率地图练习。[第二卷](https://lanselin.github.io/introbook_vol2/) 2.04、2.08、2.11 增加 10 组进阶练习。其他章节继续回归既有范围。教材里的全部图例、数据和对话框选项仍有未覆盖部分。

在 Desktop 选择 File → Sample Data，在 Web 选择 Sample Data。工作区保留独立的分析窗口。改变参数会清空旧答案，点击 Run 重新计算。图例、分组、地图、多维嵌入点和结果行都能改变共享选区。可用 Shift 追加、⌘ 或 Ctrl 切换、Option 或 Alt 减选。点表格某行可检查反向高亮。Save Results CSV 导出完整记录键和末次计算结果，当前不会给原始表格增加永久字段。

### 1.06　率与平滑

打开 SIDS North Carolina。选择 **Map → Rates-Calculated Map**。按顺序选择事件和分母列。1974 年用 sid74、bir74，1979 年用 sid79、bir79。两期均使用四分位分组。Excess Risk 为无量纲比，其他三种按每千人计算。空间方法使用中心县加 Queen 邻县。对缺失值、零分母和无邻居的空间平滑显式报错。

[原版数值](../../tests/reference/rates-legacy.json)由[对照程序](../../tests/reference/rates.py)编译 GeoDa 的 RateSmoothing.cpp 函数体生成。按存储顶点独立重建邻接，使用等价的邻居访问接口提供数据。下表每行比较 100 个县，并检查图形、CSV、最小分位组和表格联动。

| 方法 | 变量 | 首组高亮 | 最大绝对误差 |
| --- | --- | --- | --- |
| Excess Risk | sid74/bir74 | 25 | 0 |
| Excess Risk | sid79/bir79 | 25 | 0 |
| Empirical Bayes | sid74/bir74 | 25 | 0 |
| Empirical Bayes | sid79/bir79 | 25 | 0 |
| Spatial Rate | sid74/bir74 | 25 | 0 |
| Spatial Rate | sid79/bir79 | 25 | 0 |
| Spatial Empirical Bayes | sid74/bir74 | 25 | 0 |
| Spatial Empirical Bayes | sid79/bir79 | 25 | 0 |

[经验贝叶斯地图](results/m10/eb.png) · [空间经验贝叶斯地图](results/m10/spatialeb.png) · [Desktop](results/m10/native-rates.json) · [Web](results/m10/web-rates.json)

### 2.04　t-SNE

[教材章节](https://lanselin.github.io/introbook_vol2/CHSNE.html) · [实际窗口](results/m10/tsne.png) · [原版数值](../../tests/reference/tsne-legacy.json)

打开 Chicago Community Areas，选择 **Clusters → t-SNE**。下文三个聚类窗口统一使用 77 行，变量顺序为 unemprt、lt_high、medinc，变换采用样本标准分。先运行默认设置，拖动 Iteration 或用 Play 回看中间布局。框选散点可看到按下、拖动预览和释放后的选区。坐标、统计、CSV 均对应最后一轮。动画保存首轮、末轮和约 20 个中间快照。

- 二维优化采用稀疏高斯近邻概率、早期夸大系数 12、自适应增益和动量切换。Theta 为 0 时精确计算排斥力，正值使用 Barnes–Hut 近似。Distance Function 和原版相同，用于距离秩相关。超过 100 万对时省略该附加统计。
- 为便于课堂快速重跑，默认 500 次迭代，困惑度为 15。满足样本规模约束时可以设为 5,000 次。三组测试动量为 0.5 和 0.8，首轮最大坐标误差低于 1e−10。
- 表中 KL 采用各实现输出的归一化方式。5 近邻保留率比较输入空间和二维空间。最大点差为逐行欧氏距离的最大值，没有旋转或镜像对齐。

| 困惑度 | Theta | 学习率 | 迭代 / 切换 | 种子 | KL，Next / 原版 | 近邻保留率，Next / 原版 | 最大点差 | Next 秩相关 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 5 | 0 | 8 | 400 / 50 | 12345 | 0.183045 / 0.183045 | 81.30% / 81.30% | 7.242e-07 | 0.79812 |
| 10 | 0.5 | 12 | 500 / 100 | 42 | 0.124067 / 0.124067 | 82.34% / 82.34% | 1.61e-09 | 0.91608 |
| 15 | 0.5 | 200 | 500 / 250 | 12345 | 0.136854 / 0.148543 | 81.82% / 78.96% | 29.73 | 0.82789 |

学习率为 200 时，原版和 Next 的最后坐标不一致。以第一轴非负为选择条件，两者选区的对称差为 34 行。两端 Next 的全部坐标、框选预览和释放结果一致。相同的表格键和结果行键仍能在三套选择机制中正确传递。此组保留单独的质量检查，要求相同精确归一化下 KL 差不超过 0.03，输入近邻保留率差不超过 5 个百分点，两个布局的 5 近邻重合率至少 70%，实测 84.42%。另外两组逐点误差上限为 1e−5，且邻域需要完全相同。

[诊断对照](../../tests/reference/tsne-controls.json)在原版的临时副本中先统一指数、对数和概率归一化，再强制展开包含查询点的树节点以避免自作用。第二步之后三组首末坐标的双精度哈希均与 Next 一致。此实验使用修改过的代码，仅用于追溯差异，原始参考保留不变。

### 2.08　谱聚类

[教材章节](https://lanselin.github.io/introbook_vol2/CHSpectralClustering.html) · [实际窗口](results/m10/spectral.png) · [原版数值](../../tests/reference/spectral-legacy.json)

选择 **Clusters → Spectral**。测试中每个设置运行 150 次 K-Means++ 初始化，单次最多 300 轮。对应原版先构造相似图，再提取归一化图拉普拉斯的最小特征向量，进行度数缩放和 K Means。另提供随机初始化和 Manhattan 距离。所有测试按原版对话框的组大小降序编号，逐行比较地图编号，独立重算归一化割。

| 相似度 | 近邻数或 σ | 种子 | 组大小 | 一致行数 | 特征值最大误差 | 嵌入平方和误差 |
| --- | --- | --- | --- | --- | --- | --- |
| knn | 8 | 12345 | 37 / 27 / 13 | 77/77 | 1.11e-15 | 1.86e-12 |
| gaussian | 0.75 | 2026 | 27 / 25 / 13 / 12 | 77/77 | 1.39e-15 | 6.4e-13 |
| mutual | 14 | 8192 | 60 / 17 | 77/77 | 1.91e-16 | 4.12e-14 |

### 2.11　自动分区

[教材章节](https://lanselin.github.io/introbook_vol2/CHspatialpartition.html) · [实际窗口](results/m10/azp.png) · [原版数值](../../tests/reference/azp-legacy.json)

选择 **Clusters → AZP**。每次边界移动同时检查邻接、移出区连通性和下限约束。可在 Min Region Size 设置最小记录数，也可在 Bound Variable 选非负列并指定 Minimum Sum。不能构造满足约束的解时会提示调整设置。下表用原版无下限约束的设置验证，另有 Rust 单元测试覆盖最小规模和属性和下限。Tabu 使用禁忌表长度 10、无改善上限 25。模拟退火的冷却率为 0.8，每个温度 3 轮。

| 方法 | 权重 | 重跑 | 种子 | 区大小 | 一致行数 | 初始平方和 | 最终平方和 | 绝对误差 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| azp | queen | 1 | 12345 | 34 / 18 / 17 / 8 | 77/77 | 107.10308 | 95.24380 | 1.42e-14 |
| azp | rook | 1 | 42 | 31 / 18 / 18 / 8 / 2 | 77/77 | 113.83073 | 89.50990 | 0 |
| tabu | queen | 4 | 77 | 26 / 18 / 14 / 10 / 8 / 1 | 77/77 | 88.03530 | 77.69104 | 0 |
| sa | queen | 1 | 13 | 30 / 21 / 13 / 10 / 3 | 77/77 | 93.83708 | 87.39442 | 1.42e-14 |

### 验收边界

- [Desktop 记录](results/m10/native-advanced.json)与[Web 记录](results/m10/web-advanced.json)使用同一套真实菜单操作，驱动只拿输入。核验实际显示的参数、统计值、导出 CSV 的每一行、结果分组、图中点选、主地图与统计图的绘制确认、直方图计数和表格主键。Web 使用专用 Rust/Wasm Worker。18 个篡改数值的反例逐个被拒绝。
- 原版为 GeoDa 4052f761。测试独立运行其 C++ 求解器和 [HighlightState](../../tests/reference/highlight.py)，由三个观察者接收 30 次通知，核验[原版菜单路径与行键](../../tests/reference/highlight-legacy.json)。未自动操作旧版 wxWidgets GUI。不同平台的随机数、数学库、相等距离、特征空间退化及并列组大小均可能影响重现。
- 每个高级工具支持最多 32 个完整数值变量。t-SNE 最多 5,000 行，谱聚类使用稠密矩阵，最多 1,024 行和 20 组，AZP 最多 2,000 行和 128 区。运算预算也会限制大参数组合。新分析图沿用 SVG，主地图和主统计图继续使用 GPU。验证未覆盖任意外部权重、自定义初始化、求解中途暂停或每个原版对话框选项。
- [下一阶段](results/m10/m11-start.json)切换到教材 Spirals 的合成点。仅传入 x 和 y 原值，K-NN 取 3，分成 2 组。cl 列只用于验收。双端 300 个分组与真值一致，归一化割为 0，点击地图和表格联动检查通过。

## 性能与复测

共享依赖和测试驱动变更触发完整档。沿用 [M8 口径](m8-rendering.md)，每端三轮 60 秒，10 万行合成点，60 Hz 输入，23 个独立绘制面和 1 张表格组成 24 个真实窗口。Desktop 的额外工具栏也计入进程树内存。延迟从计划输入时间算至 GPU 和表格均确认，不含显示器扫描。该负载衡量绘图联动，不能推断对 10 万行同时运行 24 个求解器的性能。

| 平台 | M9 P95 ms | P50 ms | P95 ms | P99 ms | 活跃 MiB | 峰值 MiB | 合并 | 跨轮稳定性 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| desktop | 18.177 | 16.021 | 18.919 | 19.94 | 591.9 | 626.3 | 0 | 仍有波动 |
| web | 16.433 | 11.7 | 15.333 | 18.967 | 930.91 | 1120.4 | 0 | 通过 |

每端都确认了 10,800 次输入，未合并任何一帧。三轮 P95 范围为 Desktop 18.354–19.536 ms、Web 14.567–16.267 ms。Desktop 最差一轮后段与前段的 P95 比值为 1.4203，Web 为 1.0161。两端通过功能与延迟上限检查。Desktop 未满足稳定性条件，关键路径仍保留长测。

第一轮尝试在 Web 发现选区纵向整体偏移 22 像素。测试桥在加载时缓存了散点图位置，实际处理器在按下时读取位置。修复后统一在按下时记录坐标。像素对照额外模拟该位移，之后完整重跑并逐帧验证。[排除记录](results/m10/rejected.json)还包含一次未进入计时的 Web 子窗口隐藏，以及一次重复内容对照组表格序号异常。重试前增加窗口可见性检查，隔离基准回放期间的外部输入，并检查所有表格序号连续。保留失败轮记录，汇总仅使用完成且通过逐帧验证的轮次。性能结果覆盖同一主绘图路径，随后新增的独立分析统计和练习册通过功能回归验证。

- `npm test` 运行快速单元与数据契约测试。`npm run test:advanced` 仅重跑本轮双端界面与原版快照对照。
- `npm run test:perf -- --plan` 查看等级，`npm run test:perf` 运行对应档位。短测不授予里程碑通过状态。
- `npm run test:m10` 从头运行 M5 至 M10 回归，成功后启动 M11 首项。使用 `GEODA_REFRESH_REFERENCE=1` 可重建旧版对照，需要同级 GeoDa 源码及其 CMake/Ninja 构建、wx-config、Boost 和本地 Rust 工具链。正常运行应用不依赖旧仓库。
- macOS arm64 试用包使用本机 ad hoc 签名，未完成开发者公证、其他系统验证、样例再分发许可复核及真实班级试用。
