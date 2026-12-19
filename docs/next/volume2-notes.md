# 第二卷课堂案例与差异记录

[教材目录](https://lanselin.github.io/introbook_vol2/)中的第 1 章介绍研究问题与样本。下面按第 1–12 章列出已验证的练习，不表示每个小节、截图和上下文菜单都已复现。第一卷第 20 章与第二卷第 3 章共用同一个密度聚类工具。

## 复验

从仓库根目录执行。先构建原生计算示例和浏览器使用的 Wasm 模块，然后按下表单独选择脚本。命令不会打开桌面或浏览器窗口。

```sh
bash tools/cargo.sh build --release --locked -p geoda-plot-core --example study
bash tools/cargo.sh build --release --locked -p geoda-plot-core --target wasm32-unknown-unknown
mkdir -p runs/classroom
node tests/integration/component32.cjs runs/classroom
```

把 `component32` 替换为下表中的脚本名。各脚本在输出目录写同名 JSON。`sensitivity44` 由 `relocate44` 生成，`starts48`、`laplacian48` 由 `medoids48` 生成，`compare55` 由 `updates55` 生成。检查退出状态和 `passed`，并阅读报告中的 `boundary`、`exceptions` 与逐项比较。通过表示脚本列出的断言成立。图书舍入值、当前 C++ 的固定种子输出和双端一致性是三种不同的证据。原版数值来自 `tests/reference/` 下的参考文件和对应生成脚本。交互操作另看同一版本的 Desktop 和 Web 课堂访问报告，数值脚本本身不启动 GUI。

## 课堂路线

入口默认从 **Clusters** 菜单进入。样本名指向 `assets/demo/` 中的 GeoJSON。为便于定位，以下明确区分数据中的 ID 与从零开始的数组下标。

| 章 | 样本、菜单与动作 | 核对点 | 脚本 |
| --- | --- | --- | --- |
| [1.2 样本](https://lanselin.github.io/introbook_vol2/sample-data-sets.html) | Sample Data → Italy Community Banks，检查 idd 与 2013 年数据 | 261 个不重复的银行 ID，2013 年分析使用 10 列，摘要校验锁定样本 | `pca17`、`component32` |
| [2 PCA](https://lanselin.github.io/introbook_vol2/principal-components.html) | ItalyBanks 261 家银行，选 2013 年十个指标。PCA → Standardize → SVD 或 Eigen → Save。切换轴和变量贡献图 | 第一特征值约 2.98675，Kaiser 取 3 个，GeoDa 建议 7 个，第 8 个才达到 95% | `pca17`、`contributions17` |
| [2.3.1.2、2.3.2.2–4 得分和载荷](https://lanselin.github.io/introbook_vol2/principal-components.html#loadingsandpca) | ItalyBanks → PCA → SVD → 结果右键 Preview Text 或 Save Results as Text → Calculate a component score。切换第 1、2 行和 PC，按 r² 排序、反号，再选择 ID 8 | PC1 首两行 2.2624、1.1769。对四套求解与变换组合，逐行重构 10440 个得分，并独立核算 400 个平方相关。PC2 的 NPL、LLP、Z 各约 52.6%、36.1%、31.1%，正文只提及第一项和第三项。检查文本摘要内容，未自动写入用户下载目录 | `loading35` |
| [2.5 空间化](https://lanselin.github.io/introbook_vol2/spatializing-principal-components.html) | 保存 PC1/PC2。改用 Eigen，反向显示第二轴，保存时勾选同向写入并改名 PC1e/PC2e。主地图 Box Map 1.5 → Tools 中的 Weights Manager → Distance Weight → Thiessen · Queen → X and Y coordinates → Space 两项 Local Geary | PC2 上异常与 PC2e 下异常均为 ID 224、385。PC1 显著 39 家，其中 Low-Low 19 家。两种分析共同标出西西里的 San Cataldo 和 Agrigento | `component32` |
| [3 MDS](https://lanselin.github.io/introbook_vol2/spatializemds.html) | ItalyBanks → Multidimensional Scaling，比较经典法、SMACOF 欧氏和曼哈顿距离。保存坐标，查看 6 近邻交集。HDBSCAN 选择 SMACOF 输出 | 经典法应力约 0.394，秩相关 0.804。SMACOF 两种距离分别迭代 421、713 次。密度法识别 54、13、8 家银行的三个群组 | `mds17`、`neighbors17`、`density30` |
| [3.2.2.2–3 经典与幂迭代](https://lanselin.github.io/introbook_vol2/classic-metric-scaling.html#mds-and-pca) 及 [3.3.2.2 SMACOF](https://lanselin.github.io/introbook_vol2/smacof.html#smacofvsclassic) | ItalyBanks → PCA 保存 PC1、PC2。经典法保存 V1、V2，幂迭代保存 PW1、PW2，两者保存时勾选 Reverse V1 sign。SMACOF 欧氏保存 SM1、SM2。Explore → Scatter Plot 横轴 V1 或 V2，纵轴依次切换三组对应字段 | 默认经典法与 PCA 同向，反号后 PC1 斜率 −1。选 PC1 在 0.94–2.43 的 50 行。幂迭代 78 轮后最大误差约 3.14×10⁻¹¹。SMACOF 两个轴的 R² 为 0.894、0.831。Python 复核原始标准化矩阵、载荷及 Gram 矩阵特征向量关系 | `axes41` |
| [3.4.1–3 可视化](https://lanselin.github.io/introbook_vol2/vizmds.html) | ItalyBanks → SMACOF Manhattan → Category Variable 选 REGCODE，点 4。Inspect neighbors 输入 250，选 1 个近邻并打开 Parallel Coordinate Plot。另用 classic 3D，选 41 和 3 个近邻，水平旋转 90° | 第 4 区有 63 家银行。250 与 268 在 10 轴中有 5 轴差异低于 0.1 个标准差。41 与其近邻的初始投影距离均低于 0.314，最大三维距离为 6.144。3D stress 0.295、秩相关 0.866。教材未给所选 ID，课堂固定这些 ID 和阈值以便复验 | `viz36` |
| [3.5.2 散点图建立权重](https://lanselin.github.io/introbook_vol2/spatializemds.html#mds-spatial-weights) | 在 SMACOF 散点图右键 Create Weights，k 取 6。再选 Intersection with geographic KNN。Tools → Weights Manager 查看两张表 | 1566 条有向边，109 条共同边。173 个孤立点、67 个单匹配和 21 个双匹配。三维 MDS 用原始三轴，t-SNE 用当前暂停帧 | `embedding32` |
| [4 t-SNE](https://lanselin.github.io/introbook_vol2/implementation-2.html) | ItalyBanks → t-SNE，修改困惑度和 θ。需要复验原版时启用 VP 兼容选项并刷选自身近邻 | 固定种子 12345、学习率 200、5000 轮的四组原版首末坐标摘要一致。另测 CountyPanel 6170 条、种子 42、500 轮，KL 约 1.7790032 | `sne18`、`sne31` |
| [4.4.0.1、4.4.1、4.4.3](https://lanselin.github.io/introbook_vol2/implementation-2.html) | ItalyBanks → t-SNE → 原版兼容模式。运行后 Play，暂停并拖到第 250 次。勾选 Compare with map，框选地图或散点。Stop 只停止已完成拟合的回放，Final 恢复全部时间轴 | 两次共 202 个采样帧与原版坐标摘要相同。Momentum 示例中地理 6 近邻与降维 6 近邻最多交集 3 个，共 7 家银行达到 | `replay52` |
| [5.3.1.1–5.3.1.5 联接距离](https://lanselin.github.io/introbook_vol2/agglomerative-clustering.html#illustration---single-linkage) | Single Linkage · 7 illustrative points → Hierarchical → X、Y，Raw、Single、Euclidean、Show steps。第 3 步点选 3 与 4,5,7 的距离 | 图 5.3 示意坐标。六步最短距离约 1、2、2.24、2.24、2.24、2.83，第 3 步三组并列，第 4 步两组并列。七种方法与距离组合的树均可核对 C++，其中 Ward 需选 Original GeoDa Ward tie order | `seven34` |
| [5.3.1 更新公式](https://lanselin.github.io/introbook_vol2/agglomerative-clustering.html#linkage-and-updating-formula) | 七点同上，第二步展开 Update the distance，轮换 Cluster P。Ward 兼容模式下 P 选 4,5，点 Select P | 1 与 2 合并后到 4,5 的 Ward 距离为 7。用点对距离和质心公式独立核对七种方法共 105 项更新 | `updates55` |
| [5 层次聚类](https://lanselin.github.io/introbook_vol2/implementation-3.html) | ChicagoCCA 77 个社区 → Hierarchical。切换 Ward、Single、Complete、Average，切树并选择分支 | Ward 欧氏距离切成 5 类，成员数 21、15、15、13、13，组间平方和占比 0.644089 | `hierarchy18` |
| [5.4.6 敏感性](https://lanselin.github.io/introbook_vol2/implementation-3.html#sensitivity-analysis) | ChicagoCCA → Ward，Z 标准化、5 组，Pin current result。按 → 将树切为 8 组。再设 Complete、Manhattan、5 组，依次运行 Z 和 Range，点选变动表 2→1 | 8 组时 154 对分开，涉及 51 行。Range 下 88 对分开，131 对新同组，交叉格含 45、48、73、75。课堂比较依据成员关系，组号交换不影响结果 | `updates55`、`compare55` |
| [6.2.1–3 迭代分配](https://lanselin.github.io/introbook_vol2/the-k-means-algorithm.html#iterativerelocation) | 七点示例 → K Means，X/Y、2 类、Raw、Show relocation steps，指定种子 ID 4、7。Next 观察移动成员。再取消种子，用 12345 观察 KMeans++ 抽样权重 | 总平方和 62.286。组内平方和 30.900 → 22.667 → 15.333，先移动 5，再移动 4。允许 32 行以内的无约束单次起点，最多 100 轮。步骤保留种子编号，最终图例按人数排序 | `relocate44` |
| [6.3.4.3 变换](https://lanselin.github.io/introbook_vol2/implementation-4.html#standardization) | ChicagoSDOH → K Means，16 个变量的 4 个主成分，8 类，起点 1，150 次。Elbow plot 点选 k，切换六种 Transformation | 标准化下 8 类的 BSS/TSS 为 0.685055。与原版核对六组分区和 2–20 类的拟合曲线，1 类以总平方和为准。不同尺度下的目标值不可直接比较 | `sensitivity44` 由 `relocate44` 生成 |
| [6 K-Means](https://lanselin.github.io/introbook_vol2/implementation-4.html) | ChicagoSDOH 791 条 → K Means，16 变量取前 4 个主成分，K-Means++，8 类，150 次 | 默认组间占比 0.685055。四组 K-Means++ 与 C++ 核对，随机初始化只核对双端 | `partition18` |
| [6.4 聚类后比较](https://lanselin.github.io/introbook_vol2/cluster-categories-as-variables.html) | ChicagoSDOH → PCA 保存 PC1，K Means 运行后交换第 5 和 6 组并保存 CLkm。Explore → Conditional Plot → Box Plot，按 CLkm 唯一值分栏。Table → Aggregate 和 Tools → Dissolve 对 Pop2014 求和 | 两组同为 89 条，使用图例 Alt+↓ 将原第 5 组调到 6。箱线图中 1、2、6 组的第一四分位数大于零。第 7、8 组分别聚合 60、44 个普查区，人口 213285、122842 | `profile32` |
| [7.3.1–2 PAM](https://lanselin.github.io/introbook_vol2/kmedoids.html#the-pam-algorithm-for-k-medoids) | 七点示例 → K Medoids，X/Y、2 类、Raw、Manhattan、Classic PAM，起点选 4、7。点击 4→3 的 Use 按教材重算，最后选取 2、5 | 标准最优交换 20→14→13→12，照教材第一步选另一可行交换 20→15→13→12。经典模式使用普通距离，原版快速模式使用平方欧氏或曼哈顿距离的平方根。ChicagoSDOH 选择 Centroids，比对 LAB 和 BUILD，选取八个中心 | `medoids48`、`starts48` |
| [7 K-Medians 和 K-Medoids](https://lanselin.github.io/introbook_vol2/kmedoids.html) | ChicagoSDOH → K Medians / K Medoids，曼哈顿距离，8 类。切换 LAB、BUILD、CLARA、FastCLARANS | K-Medians 组内距离占比 0.527177。抽样法 8 组中心点与固定 C++ 结果一致 | `medians18`、`sampling23` |
| [8.3–5 图拉普拉斯](https://lanselin.github.io/introbook_vol2/the-spectral-clustering-algorithm.html) | Spirals → Spectral → Inspect graph row，ID 1。比较 K-NN 3、Mutual 3、K-NN 6 和 Gaussian σ 0.707107、0.08，选择 ID 和邻居 | K-NN 的对称权重为 0.5 或 1，ID 1 度数依次为 2.5、2、5.5。比较权重、拉普拉斯和对称归一化矩阵，核验用于聚类的两列特征坐标 | `laplacian48` 由 `medoids48` 生成 |
| [8 谱聚类](https://lanselin.github.io/introbook_vol2/implementation-6.html) | Spirals 300 点 → Spectral，2 类。比较 KNN、Mutual 和核参数 | KNN 3 得 150 和 150，ARI 为 1。Mutual 3 有重根，见下文 | `spectral18` |
| [9 空间约束](https://lanselin.github.io/introbook_vol2/constructingspatialcontiguous.html) | Ceara 184 个市镇 → SC K Means / Make Spatial，12 类，比较属性、坐标、空间权重和连通性修复 | 单独用属性组间占比 0.682038。检查修复前后每类的连通分量与移动记录 | `spatial21` |
| [10 区域化](https://lanselin.github.io/introbook_vol2/spatially-constrained-hierarchical-clustering-schc.html) | Ceara → SCHC / SKATER / REDCAP，Queen 一阶、12 区。改变最少成员数和人口下限 | SCHC Ward 组间占比 0.464124，全树 183 条边。比较成员集合和切边 | `regional21` |
| 10.2.1、10.3.1、10.4.1 | Sample Data → Arizona Counties (1990) → SCHC / REDCAP Complete 或 SKATER，Queen 一阶、ue90、标准化、4 区、Show steps | SCHC 先合并 8 与 14，再加 9。REDCAP 的 13 条边可逐项复核。SKATER 与 REDCAP 依次切除 5–10、8–11、1–10。减小组内平方和 9.820550、1.441520、0.957744，教材精度容差 0.001 | `arizona33` |
| [11 AZP 与 max-p](https://lanselin.github.io/introbook_vol2/automatic-zoning-procedure-azp.html) | Ceara → AZP，切换贪心、禁忌搜索、退火及初始解。max-p 修改人口比例 | 两组禁忌搜索的占比约 0.3724、0.4004。人口下限 10%、5%、3% 的固定试验得到 6、12、19 区 | `zoning22` |
| [11.2.2–5、11.2.7–8](https://lanselin.github.io/introbook_vol2/automatic-zoning-procedure-azp.html) | Ceara → SCHC，Ward、12 区，Save / Show Map 保存 CLschc。AZP 勾选 Inspect search steps，Tabu 保留空白 ConvTabu，再试 50 / 25。SA 依次运行 0.85 / 1、0.85 / 5、0.8 / 5，开启 ARiSeL 10、50 次，再从 Initial Regions 选 CLschc | Tabu 默认自动取 15，改 8 区时取 23。Tabu 50 / 25 的第 17 步涉及 ID 2308609。ARiSeL 50 次有 49 个不同起始种子，最优 123456833。用 CLschc 起始 SS 588.39149，最终 SS 549.59651，26 个市镇改变分区 | `search59` |
| 11.2.1.1、11.3.1.1 | Arizona Counties (1990) → AZP，ue90、4 区、初始字段 INITIAL → Compare boundary moves，目的区 3。max-p → PO90 下限 250000 → Test a region against bounds，依次点 12、4、10、5 | 移出 2 会导致不连通。移入 14 会使总组内平方和由 6.240869 增至 6.249256，移入 3 降至 2.521302。练习可检查候选并联动，不改变求解器最终分区 | `moves33` |
| [12 验证](https://lanselin.github.io/introbook_vol2/external-validity.html) | Ceara → Validation / Cluster Match Map，对照连通性、碎片度、紧凑度和一致性。点交集格后对照地图和表 | K-Means 与 Ward 的 ARI 约 0.352，SCHC 与 REDCAP 约 0.910。匹配图的 41 个成员中有一个含 11 个市镇的交集 | `validity22` |
| [第一卷 20](https://lanselin.github.io/introbook_vol1/) | ItalyBanks → 地图 Heat Map，或 Clusters → DBScan / HDBSCAN。切换 DBSCAN*、距离阈值和最小点数 | 73 km 热力半径下最高邻域计数 60。50 km、10 点的 DBSCAN 产生 7 类与 70 个噪声点。DBSCAN* 有 149 个噪声点 | `density30` |

## 尚未复现或需要区分的结果

- **2.5** 双端默认固定特征向量方向。反向显示与保存时反向写入分开控制，便于演示图 2.12。Queen 须在投影列 `COORD_X`、`COORD_Y` 上构造，ID 选 `idd`。直接在经纬度上生成会改变邻接关系。本例使用 99,999 次置换、6 段、种子 123456789、阈值 0.01。多元输入为 CAPRAT13、INTR_13、EQLN_13，得到 42 个显著点，图 2.14 为 43。ID 91 的 p 值为 0.01005，接近阈值。需拿到作者原始权重、随机种子与置换序列才能进一步定位。未据此改阈值。
- **3** 银行 ID 306 的边界近邻 ID 75、445 等距，先后次序导致 81 与 82 的差别。对照 `neighbors17.json` 的 `tie` 与 `between`。按 261 × 6 个有向邻接计算，经典法与曼哈顿法有 666 条共同连接，密度约 0.978%，与书中 0.08% 不符。二维坐标的旋转或翻转不影响该核对。HDBSCAN 的 C++ 对照基于共享 SMACOF 坐标，未独立重算一套 C++ SMACOF 坐标。
- **4** 原版 VP 树丢弃第一个候选。存在重合点时可能保留自身，默认按 ID 去除自身。兼容模式复现 macOS 单线程 C++ 路径。困惑度 30 时涉及下标 25、89。原版四次 KL 为 0.692134、0.761502、0.515770、0.534850，书中为 0.714386、0.737581、0.540604、0.525096。教材没有给出完全一致的初始化。排查时先核对近邻和首轮摘要，再查四叉树单元边界。用 `python3 tests/reference/replay52.py` 重建原版逐帧对照。首例第 250、300、2500、4000、5000 次误差分别为 53.9309、0.916363、0.693863、0.691795、0.691213，教材对应 54.7166、0.852884、0.71491、0.715028、0.713598。日志误差在更新前采集，最终 KL 在更新后计算。Momentum 例中第 67 行 Latsch 的共同近邻为 1，教材为 4。
- **5** 七点示例第 4 步 Ward 默认将 3 与 4,5 合并，原版在相同距离优先选 1,2。勾选兼容选项按原版更新压缩距离矩阵，上限 5000 行。逐步表仅适用于 32 行以内。重建参考命令为 `python3 tests/reference/hierarchy18.py --seven`，芝加哥 Range 对照使用 `python3 tests/reference/hierarchy18.py --sensitivity`。
- **5–7** 条件箱线图均值的绿点不占用观测索引。`profile32` 在 Native/Wasm 计算 PCA、聚类和各组箱线图，SQL 部分在 DuckDB Native 验证。另以 `visitProfile32` 在双端串联实际面板。CLARA 默认样本量 112、抽取 10 次，依照原版对话框。FastCLARANS 搜索得分沿用 C++ 对候选自身收益的处理，最终拟合对 791 条重新计算。
- **7.3.1** 图 7.3 第 2、6 行距离和各为 38，正文为 32 和 37。首个中心为 4 时，加入 1 或 2 均可使总距离下降 10，加入 7 下降 4。教材以 4、7 开始，称 4→3 的 −5 为最佳交换，实际 7→1 或 7→2 均可下降 6。界面并列表示计算最优路径和用户指定的改善路径。
- **8** Mutual 3 有 10 个非孤立连通分量，指定 2 类时零特征值子空间的基不唯一。特征谱一致，重新配对标签后仍有 139 个点与 C++ 不同。优先对照邻接矩阵、非孤立分量和特征值。
- **9–10** 仅坐标 K-Means 取 EPSG:32724 投影质心，实测约 0.944875，书中为 0.941。需确认原始质心计算和坐标系。区域化按成员集合比较，同规模类的编号可交换。GWT 边表在内存核对，未覆盖跨系统文件对话框。
- **亚利桑那示例** 从原版 samples.sqlite 读取，重建使用 `python3 tests/reference/arizona33.py`、`python3 tests/reference/regional21.py --arizona`、`python3 tests/reference/zoning22.py --arizona`。图 11.2 中 2 号县属于第 4 区，正文误记为第 2 区。Navajo（10 号）人口为 77658。教材误用了 7 号县的 120739，导致 12、4、10 合计写成 277334。实际合计 234253，低于下限，增加相邻的 5 号县后合计 260807。课堂验收保留原始数据和正文差异。
- **11** 12 组中 greedy、tabu、tabu50、max10 精确复现 C++ 分区。其余 8 组包括退火、不同初始化和 max-p 5% / 3%，均单列 C++ 目标值，未达到逐区一致。需逐步跟踪初始解、随机数消耗和候选访问顺序。当前断言覆盖区域数量、连通性、约束、独立目标值重算和双端一致。`search59` 进一步核对 9 组 AZP 初始 SS、49 个起始划分、192 个 Tabu 步骤和 89 个温度阶段。用 CLschc 时本实现、单线程 C++、教材给出的终值分别为 549.59651、545.53676、545.063。完整区域分配仅记录初始和最终两次，过程最多展示 1024 步。
- **12** C++ 直接对照包含 5 组空间验证。Ward 标签来自 SciPy，ARI、NID 另按公式核算。整数逐项相等，连续指标允许 1e-13 级浮点差。
- **第一卷 20.5.5** XKM、YKM 原始值和 10/10 下，当前 C++、Native、Wasm 得 6 类、78 个噪声点，拟合度 0.966351。书中是 7 类、69 个噪声点和 0.970。可先比较互达距离、最小生成树与压缩树。原版最后一支的最大 λ 可能漏记，默认使用完整分支最大值，兼容分数选项仅复现其成员概率与 GLOSH 算法。
