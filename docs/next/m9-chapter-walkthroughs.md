# M9　逐章运行 GeoDa 课堂案例

[English](m9-chapter-walkthroughs.en.md) · [文档首页](README.md)

[离线练习册](results/m9/ui-classroom.html) · [验证摘要](results/m9/m9.json) · [Desktop 界面记录](results/m9/native-chapters.json) · [Web 界面记录](results/m9/web-chapters.json) · [24 窗口逐轮结果](results/m9/performance.json)

## 课堂使用

Desktop 在 **File → Sample Data** 打开样例，Web 从 **Sample Data** 打开。Desktop 练习册在 **Help → Classroom Exercises**，Web 在 **Sample Data → Classroom Exercises**。菜单保留英文名称以便对照[第一卷](https://lanselin.github.io/introbook_vol1/)与[第二卷](https://lanselin.github.io/introbook_vol2/)。输入原始变量，点击 Run，点击结果分组后查看地图、散点图、直方图与表格，再从表格反向选一行。输入改变后旧结果清空。

### 第 1 卷第 5 章

Guerry 的 Map 变量选 Donatns，Method 选 Box Map，Hinge 设为 1.5。点击图例的 Upper outlier 得到 14、29。点击表格的 79，图例第 5 类显示 1 个选中值。清空后改用 3 倍，只有 14 超出上界。也可在 Explore → Box Plot 的同一变量上框选。

| 倍数 | 下界 | Q1 | 中位数 | Q3 | 上界 | 六类计数 |
| --- | ---: | ---: | ---: | ---: | ---: | --- |
| 1.5 | −5248 | 3446 | 4964 | 9242 | 17936 | 0、21、21、22、19、2 |
| 3 | −13942 | 3446 | 4964 | 9242 | 26630 | 0、21、21、22、20、1 |

两端逐行比较未选中地图像素、分类、选中行键、直方图、回归统计和图例。原版对照使用固定提交的 C++ 四分位数和分组代码，未自动操作旧版图形界面。[GeoDa 参考](../../tests/reference/box-legacy.json) · [重建脚本](../../tests/reference/box.py) · [Desktop](results/m9/native-box.json) · [Web](results/m9/web-box.json)

[原始率地图](results/m9/rate.png) · [两期变化](results/m9/change.png) · [PCA](results/m9/pca.png) · [DBSCAN*](results/m9/dbscan.png)

## 逐章覆盖范围

每个编号章节至少一个可复算的课堂任务。M8 的 11 个界面任务沿用原验收路径，部分章节共享跨端流程。本轮为另外 22 章加入实际界面和反向联动验证。仍保留原有独立数值核对。下表中“已有”表示沿用原路径，“新增”表示 M9 补齐的界面任务。

| 章节 | 样例 | 入口或任务 | 验收 | 范围 |
| --- | --- | --- | --- | --- |
| 1.01 | Guerry | 地图和表格 | 已有 | 核对地图到表格的单行联动。 |
| 1.02 | Guerry | 排序和范围选择 | 已有 | 比较选中主键集合，包含并列值。 |
| 1.03 | Guerry | 叠加与投影 | 已有 | 使用 M3 投影点层和项目夹具，误差按度数判定。 |
| 1.04 | Guerry | 等距专题图 | 已有 | 含最小值和最大值的四等分。 |
| 1.05 | Guerry | Map → Method → Box Map | 新增 | 核对两个上界和六类计数。上文给出两种倍数的上端离群值。 |
| 1.06 | SIDS NC | Rates → Raw Rate Map | 新增 | 全样本原始率，按分位数分类。未做经验贝叶斯平滑。 |
| 1.07 | Chicago | 箱线图 | 已有 | 原版五数参照与双端刷选。 |
| 1.08 | Chicago | 多图联动 | 已有 | 检查行键与反向联动，沿用默认轴。 |
| 1.09 | SIDS NC | Rates → Rate Change | 新增 | 两个时期共用一个地图色阶，Change 视图显示增减方向。仅比较配对截面。 |
| 1.10 | Guerry | 边界与顶点 | 已有 | 边数来自双端报告，邻居来自当前内核与原版对照。 |
| 1.11 | Guerry | Space → K-Nearest Neighbors | 新增 | 包围框中心的球面近邻，距离并列时按行号排序。 |
| 1.12 | Guerry | Space → Spatial Lag of a Variable | 新增 | 以 Queen 邻接行标准化。可查看每行结果，不改写原始表格。 |
| 1.13 | Guerry | 全局 Moran | 已有 | 单变量全样本及固定随机序列。 |
| 1.14 | Guerry | Space → Bivariate Moran’s I | 新增 | 比较两个方向的斜率，未做置换推断。 |
| 1.15 | Guerry | Space → Spatial Correlogram | 新增 | 按球面距离分三组，末组没有上界。按组选择的是与首行构成该距离段的邻居。 |
| 1.16 | Guerry | 局部 Moran | 已有 | 验证聚类计数和联动，未做多重校正。 |
| 1.17 | Guerry | Space → Local Geary | 新增 | 样本标准分之差的平方均值。仅报告局部统计量。 |
| 1.18 | Guerry | Space → Local Bivariate Moran’s I | 新增 | X 的标准分乘 Y 标准分的 Queen 空间滞后。仅报告局部统计量。 |
| 1.19 | Guerry | Space → Local Join Count | 新增 | 所选阈值及以上记为 1。使用 Queen 邻接，未做随机化检验。 |
| 1.20 | Spirals | Clusters → DBSCAN* | 新增 | DBSCAN* 只对核心点分组，最少点数包括自身。Spirals 是合成平面坐标，请勿作地理解释。 |
| 1.21 | Guerry | Space → Bonferroni Correction | 新增 | 按有效检验数作 Bonferroni 校正。校正阈值低于置换分辨率时，不能据此排除关联。 |
| 2.01 | Chicago | Explore → Standardize Variables | 新增 | 两个数值变量，按样本标准差标准化。 |
| 2.02 | Chicago | Clusters → PCA | 新增 | 两个标准化变量的相关矩阵，坐标为前两个主成分得分。 |
| 2.03 | Chicago | Clusters → Multidimensional Scaling | 新增 | 标准化欧氏距离的经典 MDS，核对距离重构误差。未做迭代 SMACOF。 |
| 2.04 | Chicago | Clusters → Neighbor Probabilities | 新增 | 首行为中心，比较给定带宽及其两倍的近邻概率。没有执行 t-SNE 优化。 |
| 2.05 | Chicago | Ward 层次聚类 | 已有 | 以包含首行的组为第一组。 |
| 2.06 | Chicago | K Means 划分 | 已有 | 仅核对此样例分组，原版随机流可能不同。 |
| 2.07 | Chicago | Clusters → Cluster Medoids | 新增 | 从 K Means 的既定分组中选代表点，没有迭代重分配。 |
| 2.08 | Chicago | Clusters → Normalized Cut | 新增 | 评估 K Means 分组的切边与归一化割，未计算谱嵌入。 |
| 2.09 | Chicago | Clusters → Spatial Connectivity | 新增 | 检查各组的 Queen 连通分量，不修改分组。 |
| 2.10 | Chicago | Clusters → Spatially Constrained Clustering | 新增 | 按相邻地区属性差做约束单链接，只涵盖一种空间约束聚类。 |
| 2.11 | Chicago | Clusters → Boundary Relocation | 新增 | 只评价一次可行的边界移动，未执行完整 AZP 搜索。 |
| 2.12 | Chicago | Clusters → Compare Clusters | 新增 | 比较 Ward 和 K Means 分区，不要求组编号一致。 |

## 边界与后续

* 逐章案例覆盖不等同于两卷全部操作。近邻与距离相关图的成对计算上限是 5,000 行，DBSCAN* 最多检查 2,000 万个候选点对。精确 MDS 核验和固定分组的代表点计算限制为 5,000 万对。数值分析需要完整变量。
* PCA 和经典 MDS 提供两个变量的坐标图。率图、两期变化、PCA、MDS、DBSCAN* 的辅助图使用独立 SVG，主地图和已有 GPU 图形保持共享渲染路径。新散点结果最多绘制 5,000 个点。大样本仍可查看分组和逐行结果。
* SIDS 和 Spirals 来自原版样例库的[测试样本](lessons.md)，打包时保留原键与顺序。Spirals 的 x、y 为合成平面坐标，距离计算使用原始列。样本分发许可仍需在对外发布前核对。
* M9 通过后自动启动 [M10 参数变化验证](results/m9/m10-start.json)，在 Guerry 和 Chicago 上把 k 依次设成 1、4、8，独立复算前两行的近邻并核对两端选择。这里只完成 M10 入口。

## 性能与复测

选区与宿主代码改动触发了完整档。沿用 [M8 测量口径](m8-rendering.md)，同一批 10 万行合成点、24 个内容各异的真实窗口、每端三轮 60 Hz 持续 60 秒。内存为整棵应用进程树的物理占用。每端 10,800 次输入，延迟从预定输入到 GPU 队列和表格均确认，不含屏幕扫描。该测试不代表同时打开 24 个新增分析窗口。

| 端 | P50 ms | P95 ms | P99 ms | 活跃 MiB | 峰值 MiB | 合并 | 稳定性 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| desktop | 15.496 | 18.177 | 18.985 | 567.12 | 611.46 | 0 | 仍有波动 |
| web | 11.633 | 16.433 | 21.467 | 924.82 | 1101.62 | 0 | 仍有波动 |

运行 `npm run test:perf -- --plan` 查看当前改动档位，运行 `npm run test:perf` 执行日常测试。里程碑全套用 `npm run test:m9`。安装同级原仓库及参考计算依赖后，用 `GEODA_REFRESH_REFERENCE=1 npm run test:m9` 重算原版参考。macOS arm64 试用包采用 ad hoc 签名，未完成 Developer ID、公证、跨系统验证及真实学生试用。
