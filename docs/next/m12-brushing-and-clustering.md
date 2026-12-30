# M12　移动选框、约束区域化与 t-SNE 复现

[English](m12-brushing-and-clustering.en.md) · [文档首页](README.md)

[两卷 33 章练习册](results/m12/m12-classroom.html) · [本轮验收](results/m12/m12.json) · [t-SNE](results/m12/tsne12.json) · [性能记录](results/m12/performance.json) · [M13 起步](results/m12/m13-start.json)

在 Desktop 选 **Help → Classroom Exercises**，在 Web 选 **Sample Data → Classroom Exercises**。从 [M11](m11-large-samples.md) 的 31 组进阶参数扩展到 39 组。每章保留可运行的课堂案例，具体范围见[章节索引](lessons.md)。本轮重点对应第一卷的地图、探索性图表和多变量联动，以及第二卷的降维与空间区域化。两本书仍有未覆盖的操作，例如 Time Player。

## 用 Guerry 练习动态刷选

1. 打开 Guerry，选择 Litercy，以 Queen 权重计算 Local Moran。依次从地图、散点图、直方图、Moran 散点图、LISA 聚类图和显著性图开始操作。
2. 拖出矩形后松开，选框留在原图。按住框内任意位置平移，观察表格和其他窗口的高亮随拖动更新。框内单击不改变选择，框外拖动新建选框。按 Shift 在框外追加选择，平移已有框时按当前范围重新选择。
3. 拖动中取消可恢复之前的框和选中记录。右键收起框并保留选择。聚焦视图后按 Esc 可取消拖动或清除选择。切换数据或坐标时重新画框。

对应[第一卷多变量探索](https://lanselin.github.io/introbook_vol1/CHmultieda.html)。地图刷选使用多边形顶点的平均中心，点选仍可命中整个多边形。直方图按矩形与实际柱体相交判断。举例来说，即使选框的水平范围跨过某根柱子，竖直方向完全位于柱顶之上也不会选中该柱。

[Desktop 记录](results/m12/native-brush12.json)和 [Web 记录](results/m12/web-brush12.json)各包含 6 × 21 个状态。核对每一步的记录键、所有柱的选中计数、表格高亮、框位置和拖动状态。另检查 Desktop GPU 回读和 Web 选框边界。9 个回归、聚类及探索图表窗口另测全选、移出、取消、清除，分别应选中 77、0、77、0 条。t-SNE 单独核对移动选框内的记录键。

测试在真实 Electron、winit 和 Chrome WebGPU 窗口中注入可重放的事件。Desktop 走窗口的按下、预览、松开和取消处理路径，Web 走 DOM 事件和 Rust/Wasm Worker。原版对照固定在 GeoDa `4052f761`，以原版 C++ 选取函数、柱体相交判断和三个 HighlightState 观察者复算，使用归一化视口消除不同窗口尺寸的影响。原版的对照范围是计算和联动内核，未录制 wxWidgets 图形界面的鼠标操作。

## 2.11　约束区域化

参考[第二卷空间区域化](https://lanselin.github.io/introbook_vol2/CHspatialpartition.html)。从 **File → Sample Data** 或 Web **Sample Data** 打开 Chicago Community Areas。

- [Clusters → AZP](results/m12/regions-azp.png) 固定区域数。试用 4 区、Queen、每区 5–26 个社区、medinc 合计 200,000–1,830,000。也可为下限和上限选择不同变量，或用 Initial Regions 提供起始分区。约束使用原始值，目标函数使用变换后的分析变量。
- [Clusters → max-p](results/m12/regions-maxp.png) 根据约束搜索区域数。先用默认最小规模 6，再比较 Tabu 和模拟退火。展开 **Check constraints** 逐区查看成员数和总和，点击行定位成员。通过 **Save Results CSV** 导出分区。这里用社区收入中位数之和复算测试条件，该值不能解释为区域家庭总收入。
- Chicago 的 5 组 AZP 和 3 组 max-p 均核对 77 条标签、连通性、原始约束、初始和最终组内平方和，以及 32 次联动结果。3 组 max-p 分别得到 12、10、12 区。另把最小规模改为 1,000 验证两种方法都会清空旧结果、禁用导出并显示原因。

原版 AZP 对话框提供下限。双边约束通过原版 ZoneControl 验证，整数数据的严格比较用半单位偏移表达含端点的区间。max-p 固定原版任务为顺序执行，避免并行调度改变候选顺序。搜索为启发式，最多 128 区，受搜索预算限制，未实现 max-p 的指定核心区域，不能保证全局最优或所有可行解都能找到。
## 2.04　大样本 t-SNE

在[第二卷非线性降维](https://lanselin.github.io/introbook_vol2/CHSNE.html)对应的 **Clusters → t-SNE** 打开 US Homicides · 1980 & 1990，选择 hr、ue、rd。设 Perplexity 10、Learning Rate 200、500 次迭代、Seed 42。两年共有 6,170 条县年记录，同一县的两期在地图上重叠，使用表格里的县年键核对成员。

M11 的大样本高学习率运行和原版相差 45 个横坐标非负的 ID。M12 对齐了标量指数、对数和融合乘加的舍入顺序。查找表从数学级数生成，运行时不读参考坐标。在固定的 macOS arm64 单线程原版基准上，Desktop 和 Web 都选中 3,063 条，ID 对称差为 0，KL 为 1.779003200485416。

[五组对照](results/m12/tsne12.json)覆盖 Chicago 的 3 组和 CountyPanel 的 2 组。逐行检查首个记录帧和末帧的双精度坐标哈希、指标、半平面及平移选框，未对齐、缩放或重排坐标。特意把一个纵坐标改动一个可表示的最小步长，两组反例均被拒绝。结论限于已测输入、种子和原版平台，不覆盖所有中间帧、编译器及并行调度。10 万条持续刷选不代表 t-SNE 的建模容量。t-SNE 最多 32,768 条、32 个变量，还会检查近邻数、维度与迭代成本。M11 记载的 Mutual 32 谱嵌入组内平方和差异仍须单独解读。

## 分级性能测试

改动涉及原生窗口、选择与着色器，由 `tools/perf_policy.py` 选中完整档。Apple M2 Max、Metal、DPR 2。每端三轮，每轮 60 秒，10 万行、60 Hz、8 张地图、8 个散点图、7 个直方图和 1 张表。Desktop 额外计入工具栏内存。每轮从输入期限到 GPU 完成和表格 DOM 确认取较晚值，统计包括合并等待。表中延迟和刷选内存为三轮中位数，峰值取三轮最高。未测显示器扫描出光。长测连续拖动一个来源，保留框平移和取消使用上面的独立真实数据轨迹。

| 阶段 | 平台 | P50 ms | P95 ms | P99 ms | 刷选 MiB | 峰值 MiB | 送达 / 合并 |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| M11 | Desktop | 11.907 | 16.735 | 18.053 | 570.28 | 614.76 | 10,800 / 0 |
| M11 | Web | 12.200 | 15.267 | 17.833 | 934.43 | 1120.37 | 10,800 / 0 |
| M12 | Desktop | 15.997 | 19.995 | 21.905 | 609.27 | 668.40 | 10,799 / 1 |
| M12 | Web | 11.800 | 16.700 | 21.400 | 930.83 | 1110.93 | 10,800 / 0 |

与 M11 相比，Desktop P95 增加 3.260 ms，刷选内存多 38.99 MiB。Web P95 增加 1.433 ms，刷选内存少 3.60 MiB。60 Hz 是输入频率。Desktop 有 4,448 次、Web 有 1,076 次确认超过一个输入周期。后 30 秒相对前 20 秒的最差 P95 比值分别为 1.74 和 1.62，两端稳定性均未通过。继续对渲染与选区改动做完整档，其他运行时改动做短测，文档和独立计算做功能测试。

重复内容的对照各一轮，Desktop 和 Web 的 P95 为 8.342 和 8.833 ms。相同异构负载下，用旧绘制和同步等待路径跑一轮 Desktop，P95 为 28.670 ms、合并 35 次。这里的旧路径是 GeoDa Next 内的对照实现，与原版 wxWidgets GeoDa 的算法基准分开。

[首版失败记录](results/m12/candidate1.json)中 Desktop 为 18.317 ms，同次旧路径为 17.432 ms，未达到独立绘制更快的要求。[补充记录](results/m12/supplement.json)保留另一次因 Web 对照窗口遮挡而中止的测试。随后对批量点的相同颜色使用固定插值，先提交前三个图面，继续获取其余窗口。重新执行全套对照，刷选前后各 23 张纹理与旧路径逐字节相同。两版对照值有明显波动，不能把两次运行的差值归因于某个单项改动。

## 复验和下一阶段

- `npm run test:advanced12` 运行聚焦用例，单独运行不推进里程碑。
- `npm run test:m12` 运行完整验收。此轮为提前发现联动差异，先单独运行刷选和约束案例，并把完整的性能原始轨迹交给同一组验收脚本。未降低性能阈值。重建原版对照使用 `GEODA_REFRESH_REFERENCE=1`，需相邻原版仓库、C++ 编译器和对应依赖。
- `python3 -B tools/m12_gate.py docs/next/results/m12 require` 核对依赖的结果、练习册和源数据摘要。`python3 -B tools/m12_gate.py docs/next/results/m12 verify` 复算动态选区及区域对照。`python3 docs/next/check.py` 同时核对归档的 M11 和 M12。
- [M13 首项](results/m12/m13-start.json)把 max-p 迁移到 Guerry 的 85 个地区。用 Litercy 和 Crm_prs 做极差变换，Queen 邻接，最小规模 7，得到 10 个连通区域。核对两端结果，另按原版邻接关系独立检查连通性和组内平方和。[界面](results/m12/transfer12-maxp.png)

### 何时重跑 24 窗口长测

现在 M8 至 M12 共用的验收入口会先对照本机最近一份通过的完整测试，判断关键路径源码、数据、系统和浏览器是否有变化。选区、表格、数据布局、原生绘制、WebGPU、IPC 或基准本身改变会触发完整测试。普通 UI 与计算模块改变做 240 帧双端短测。文档和独立验证脚本沿用功能测试。后两档从本机原始轨迹重新核算，不会将历史指标记成新测量。[复用验证](results/m12/perf-reuse.json)的结果摘要与完整测试相同。首次没有基准或平台变化要建立完整基准，原始记录损坏则拒绝沿用。使用 `GEODA_PERF_FULL=1 npm run test:m12` 可强制完整测量。专用的历史基准命令仍可显式启动。

[M13 数据实验和接口设计](arrow-and-duckdb.md)讨论 Arrow、GeoArrow、DuckDB、空间连接和选区来源。
