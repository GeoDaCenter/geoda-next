# M14　数据管理、字段计算和空间连接

[English](m14-data-management.en.md) · [文档首页](README.md)

[验收摘要](results/m14/m14.json) · [Desktop 界面记录](results/m14/native-data14.json) · [Web 界面记录](results/m14/web-data14.json) · [原版参考值](../../tests/reference/data14-legacy.json)

## 用 Guerry 做一次完整练习

从 **File → Sample Data** 打开 Guerry，使用 Table 窗口的工具按钮。Web 的表格面板使用相同入口。保留原版的 Calculator 和 Spatial Join 名称，使用共享的结果预览和 Apply 操作。经典版的对话框未逐项复刻。

1. **Data Manager** 显示活动表 `geoda`、其余图层 `layer_1` 等及会话内的表。查看列类型、行数和几何，打开空间文件作为 `overlay`，可重命名、删除临时表或转到 SQL。受保护的项目表不能通过管理面板删除。会话随编辑器关闭或活动数据改变而重置。要长期保留输入图层，使用工具栏 **+ Layer** 并保存项目。
2. **Calculator** 新建 `CrimeRatio`，输入 `Crm_prs / Litercy`，点击 **Preview**。这是一道除法练习，不定义新的犯罪率指标。省区 `01` 应得到约 780.27027。点 `75` 时地图、直方图与散点图同步高亮。反向框选散点，预览也会更新。点击 **Apply**，新列随原选区写入 Table。可以使用 SQL 标量、CASE 和窗口表达式，分母可能为零时可用 `NULLIF(分母, 0)`。
3. **Spatial Join** 以活动层为左表，选择 `geoda` 自连接，谓词选 Intersects，计算 Litercy 的平均值，输出 `LocalMean`。省区 `01` 与自身及 4 个邻区相交，均值为 43.2。上一阶段的空间滞后排除了自身，得到 44.75。不要将二者混淆。
4. 以下 SQL 按键取回两列原始数据和两列计算结果。运行后选择新建图层，输入 `Literacy summary`，预览后应用。此例省略 geometry，由源键取回面几何。新图层自动成为活动层并继承匹配键的选区。
5. 在新图层用 **Spatial Join** 与 `layer_1` 做 Intersects 计数，输出 `Matches`。选中 `02` 后保存为 `.gdan`。恢复后新图层保留 `02`，切回原图层时仍选中 `75`。应用后的图层有各自的 Selection Store，后续刷选互相独立。活动层的地图、图表和表格始终共享选择。

```sql
SELECT __geoda_id, Litercy, Crm_prs, CrimeRatio, LocalMean
FROM geoda
ORDER BY 1
```

![空间连接参数](results/m14/data14-setup.png)

[计算器预览](results/m14/data14-calculator.png) · [空间连接预览](results/m14/data14-join.png) · [查询图层预览](results/m14/data14-layer.png)

## 结果与边界

- 预览显示前 100 行，Apply 写入完整结果。字段计算或连接必须为每个源键恰好产生一个标量。Rust 先检查缺失键、重键、类型与表格容量，再把新列放入 Arrow RecordBatch。已有列和几何缓冲区继续共享。新数值列可用于专题图和散点图。暂时只允许新字段，用户数据源不被覆盖。
- 支持 Intersects、Contains、Within、Touches、Covers、Covered By 和计数、总和、平均、中位数、总体标准差、最小、最大。谓词方向为活动层相对于目标层。真实数据边界可能有细小重叠，Touches 一般不能替代 Queen 权重。零命中时计数、总和、平均、中位数、总体标准差为 0。最小、最大和匹配值全为空的聚合保留空值。
- 查询转图层需要唯一且有效的 `__geoda_id` 或一个可用几何列。无键几何结果生成独立键。键重复时先聚合，避免误继承选区。地图当前只接受非空 Point、Polygon 和 MultiPolygon。若没有足够的数值轴，会自动补足记录编号或常量列。
- 新图层预览会重新执行原 SELECT，非确定性查询可能和第一次显示不同，Apply 提交的是预览对应的快照。SQL 编辑器仍限制显示 10 万行，截断结果无法直接转图层。图层和项目各有 64 MiB 限制，数据集最多 256 列、800 万单元格。GeoJSON 组装、项目导出与部分查询仍需完整物化，当前优化范围不包括所有内存分配。
- 新增了重叠图层回归。选中下层面时，上层像素会避开已选面。下层为点数据且有选区时，降低上层不透明度。隐藏或者完全透明的图层继续尊重可见性设置。
- 当前本地桌面包使用 Apple Silicon macOS 的 DuckDB Native，Web 使用 Chrome 和 DuckDB-Wasm。会话库、临时表、脚本文本不会随项目写入。SQL 权限及受支持的文件格式见 [M13](m13-spatial-sql.md)。

## 真实数据对照

[原版对照程序](../../tests/reference/data_management.py)在临时目录使用 GeoDa 提交 `4052f761b8c694d9a40d3902f6bed6c926881c95` 的编译和链接参数。直接提取 FieldNewCalcBinDlg 的除法分支、SpatialJoinDlg 的多边形索引、相交与汇总代码，链接原版 GenUtils，使用 OGR 读取同一份 Guerry。该对照验证计算核心，未自动操纵原版 wxWidgets 窗口。

- 85 行除法、五种聚合逐键比较。相交含自身共 505 条匹配。另用冻结的原版 Queen 邻接表和独立统计实现复核，数值容差为绝对和相对各 1e-12。
- [双端引擎验证](results/m14/tools14.json)包含 12 组空间连接、5 个计算字段、3 种图层和 10 个无效输入。2,061 条点记录跨 3 批按倒序保留，末批错误时拒绝整个图层并清理临时表。
- 真实桌面与 Web 在计算器、图层预览、字段提交和图层切换中核对键、直方图分箱和绘图像素。两个项目逐字节相同，Web 还实际重新加载了 Desktop 文件。预览后换层导致旧指令过期，数据层校验 epoch 以免写入错误图层。
- [M15 首例](results/m14/m15-start.json)用 `ST_Union_Agg` 按 Region 合并成 5 个区域。两端引擎各自导出查询图层，核对几何有效性、成员键、行数和 Litercy 均值。此项为引擎实验，未交付独立的合并工具界面。

## Arrow 分批与内存

原生 Rust 将连续批次写入同一个 IPC 流，数据库子进程把文件移动到受限的暂存区并读取。Electron 不再读取并转发所有层的完整字节。Web 每次从 Wasm 导出一批，转移缓冲区，等待 DuckDB-Wasm 消费完成后再请求下一批。单批最多 8,192 行，并按约 2 MiB 预算控制变长字段，超宽单个几何可单独成批。查询转图层时先在 DuckDB 中生成带序号的临时表，再按每批最多 1,024 行或 65,536 个单元读取。

| 数据 | 批数 | 原始峰值 MiB | 分批峰值 MiB | 降幅 | 最大 IPC 批次字节 |
|---|---:|---:|---:|---:|---:|
| Guerry · 85 行 | 1 | 2.11 | 2.11 | 0.3% | 739144 |
| Points · 100000 行 | 13 | 15.56 | 0.81 | 94.8% | 447560 |
| Double · 200000 行 | 25 | 31.44 | 0.81 | 97.4% | 455752 |

[实测](results/m14/batch14.json)比较同一个 release 测量程序中一次性编码和流式导出的额外 Rust 堆峰值，排除已加载数据集。Web 统计最大 IPC 批次字节，并在真实 Chrome Worker 与 Native 核对总数、唯一键、几何、条件计数与内容校验值。10 万行来自固定合成 Points，20 万行将相同点集重复一遍并分配新键。

## 联动性能

[按策略](results/m14/performance-policy.json)运行完整测试。10 万点、24 个真实窗口，8 张地图、8 张散点图、7 张直方图和一个 Table，桌面另有工具栏。每端交替运行 3 轮，每轮 60 秒、60 Hz。P95 取三轮中位数，时间截至 GPU 完成且表格确认，内存为刷选期间的进程树占用。长测期间 SQL 编辑器关闭，数据库注册和查询另测。

| 端 | 阶段 | P50 ms | P95 ms | P99 ms | 刷选 MiB | 峰值 MiB | 合并输入 |
|---|---|---:|---:|---:|---:|---:|---:|
| desktop | M13 | 15.418 | 19.217 | 20.646 | 610.08 | 645.99 | 0 |
| desktop | M14 | 15.002 | 18.689 | 19.955 | 599.71 | 634.96 | 0 |
| web | M13 | 11.6 | 14.2 | 16.5 | 929.7 | 1120.01 | 0 |
| web | M14 | 12.533 | 16.5 | 20 | 938.52 | 1125.94 | 0 |

正式性能验收通过。desktop 三轮 P95 为 15.745–19.441 ms，轮间最大值与最小值之比为 1.2347，后段与前段最大比为 1.6434，未通过附加稳定性检查。 web 三轮 P95 为 16.4–18.467 ms，轮间最大值与最小值之比为 1.126，后段与前段最大比为 1.285，未通过附加稳定性检查。

[首版失败记录](results/m14/before14.json)保留了额外对照的两次测量。重复内容的 Desktop 窗口 P95 为 10.052 和 10.071 ms，均超过 M7 基准加 15% 的 9.9728 ms。后续版本提前提交地图与散点图的 GPU 指令，在第一个直方图前刷新当前选区的统计量。无直方图时，仍在通知 Table 前更新。改动后重新运行完整验收，未放宽阈值。

[M13](results/m13/performance.json) · [M14 分轮记录与稳定性](results/m14/performance.json)

## 复现

在仓库根目录执行 `npm run test:data` 进行专项验证，`npm run test:m14` 进行完整验收并通过后进入 M15。先准备 Chrome、ogr2ogr、Rust Wasm 目标和桌面依赖。设置 `GEODA_REFRESH_REFERENCE=1` 会用相邻原版 GeoDa 的 CMake/Ninja 构建重新生成并比较参考值。执行 `python3 -B tools/m14_gate.py docs/next/results/m14 require` 可离线复核归档。
