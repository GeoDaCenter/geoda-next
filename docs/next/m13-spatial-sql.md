# M13　从空间文件到联动查询

[English](m13-spatial-sql.en.md) · [文档首页](README.md)

[验收摘要](results/m13/m13.json) · [Desktop](results/m13/native-sql13.json) · [Web](results/m13/web-sql13.json) · [M14 首例](results/m13/m14-start.json)

## 在 Guerry 上试用

1. 打开样例 Guerry，进入 **Table → SQL Editor**，选择 **Neighbors** 后执行。85 个省区得到 420 条有方向的邻接记录。双端逐对核对了原版 GeoDa 的 Queen 邻接表。
2. 点击第 5 页的第一行。该页三行以 `86` 为源，三行同时高亮，地图只选中一个省区。地图、散点图或直方图刷选也会更新 SQL 结果。关闭编辑器返回属性表后选区仍在。
3. 在编辑器 **Open file** 中选矢量文件，使用 **Spatial join · overlay**。也可在工具栏 **+ Layer** 添加图层，再使用 **Spatial join · layer_1**。活动层叫 `geoda`，其余图层按项目顺序编号。换数据后重新执行。

![空间连接查询结果](results/m13/sql-join.png)

### 可以直接运行的 SQL

巴黎点落在 Seine，键为字符串 `75`。经度在前，纬度在后。

```sql
SELECT __geoda_id, Dprtmnt
FROM geoda
WHERE ST_Within(ST_Point(2.35, 48.855), geometry)
```

按区汇总并保留全部成员。选择第一组 C 应联动 17 个省区。

```sql
SELECT Region, count(*) AS n, avg(Litercy) AS mean_literacy,
       list(__geoda_id ORDER BY __geoda_id) AS __geoda_ids
FROM geoda
GROUP BY Region ORDER BY Region
```

空间连接后保留活动层的键。若目标表也有同名键，给它单独的别名。

```sql
SELECT a.__geoda_id, b.__geoda_id AS related_key
FROM geoda a JOIN layer_1 b
  ON ST_Within(ST_PointOnSurface(a.geometry), b.geometry)
ORDER BY 1, 2
```

联动按活动层稳定字符串键进行，保留 `01` 等前导零。结果只应有一个关联列，单行用 `__geoda_id`，分组用 `__geoda_ids`。没有关联列、出现多列歧义或行内有未知键时，相关结果只供浏览。用户给出的键代表用户声明的源记录，系统核对键是否存在，无法推断任意表达式的真实来源。**Select results** 选中已返回页面的全部关联记录。重复键自动去重。

## 数据与执行边界

- [Rust 数据集](../../crates/core/src/dataset/arrow.rs)冻结为 Apache Arrow RecordBatch。数值、文本、空值、行键和带 OGC:CRS84 元数据的 GeoArrow WKB 空间列进入同一快照。切片和默认绘图轴借用缓冲区。旧算法仍可请求连续数组副本，地图仍有解析后的几何缓存，键也有索引。原生嵌套坐标数组留待后续评估。
- Desktop 在独立子进程运行 DuckDB Native 1.4.4，macOS arm64 构建随附 Spatial 和 nanoarrow。Rust 写入临时 Arrow IPC，Electron 读取传给数据库。Web 使用单独的 SQL Worker 和 DuckDB-Wasm 1.4.3。数据从 Rust/Wasm 线性内存复制出来，再转移 ArrayBuffer 的所有权。两端均在首次查询时创建会话并物化表。刷选更新 Selection Store，无需每帧运行 SQL。
- [DuckDB Spatial 内置 GDAL](https://duckdb.org/docs/1.4/core_extensions/spatial/gdal)。用 `ST_Drivers()` 探测实际驱动，`ST_Read_Meta` 检查首图层坐标系，`ST_Read` 读取，必要时用 `ST_Transform` 转成经纬度。未知 CRS 会报错。面积、距离等需按问题选择投影，平面函数对经纬度使用角度单位。
- **Open / + Layer** 新增 GeoPackage 和 FlatGeobuf。转换到 2D GeoJSON 后沿用现有 Rust 导入，受现有地图几何与数值列要求限制。原有 Shapefile、GeoJSON 和 CSV 路径保留。SQL 编辑器可另外载入 GeoJSON、Shapefile 及配套文件、GeoPackage、FlatGeobuf 和 KML。单次选择一个数据源，最多 64 MiB，取首图层和单一几何列。测试用 `ogr2ogr` 从同一份真实 Guerry 生成格式副本，另有 EPSG:3857 的 GPKG。KML 只验几何和范围，部分属性可能丢失。[引擎结果](results/m13/sql-pair.json)
- 允许在会话中输入 DuckDB SQL，包括 CTE、窗口函数、临时表、增删改和空间函数。会话写入仅影响查询副本，取消、关闭或更换数据会重置会话。每次执行上限 120 秒，单线程，DuckDB 配置 512 MB 内存限额。单次最多展示 100,000 行，每页 100 行。Web 会先物化查询，所以展示上限不等于内存上限，建议限制大结果。
- 构建期固定并校验扩展文件，Web 将 [Wasm 扩展](https://duckdb.org/docs/1.4/clients/wasm/extensions)随应用离线缓存。启动后关闭自动安装和自动加载，锁定配置并限制外部访问到导入暂存区。SQL 文件需要手动执行。配置限制无法提供完整的操作系统隔离，请仅使用可信脚本和数据，参阅 [DuckDB 安全说明](https://duckdb.org/docs/1.4/operations_manual/securing_duckdb/overview)。

## 哪些地方共享了内存

[指针与耗时证据](results/m13/arrow13.json)来自 release Rust 示例和在 Node 中实例化的生产 Wasm 模块。用非零偏移切片，检查值、偏移和有效位图的缓冲区地址。Guerry 共享 33/33 个缓冲区，10 万点共享 6/6 个。分别解码双端 IPC，逐列核对值、键与类型。字段元数据映射允许顺序差异。

10 万行两条 Float64 坐标轴共用 1,600,000 字节。Native 的 256 次取列中位数为 41 ns，复制数组为 26375 ns。单次 IPC 编码生成 5440200 字节，Native 0.908 ms、Wasm 0.362 ms。以上结果衡量取列与编码成本，无法推算整条界面链路的加速比。

下表在已启动的引擎中注册同一份 Arrow IPC，然后统计行数、非空几何、不同键数和满足条件的行数。重复查询取后 10 次中位数。Web 用真实 Chrome Worker，耗时含 DuckDB-Wasm 通信。文件读取、启动应用和绘制不在计时范围内。

| 数据 | 引擎 | 注册并物化 ms | 首次查询 ms | 重复查询 ms |
|---|---|---:|---:|---:|
| Guerry | native | 8.287 | 0.376 | 0.235 |
| Guerry | web | 5.100 | 1.700 | 0.500 |
| Points | native | 12.359 | 2.535 | 2.345 |
| Points | web | 34.300 | 5.300 | 3.650 |

## 24 个窗口持续刷选

本次改动触及数据布局、表格和 IPC，按[分级策略](../../tools/perf_policy.py)执行完整测试。10 万行合成点，8 张地图、8 张散点图、7 张直方图和 1 个表格，Desktop 另有工具栏。两端交替各 3 轮，每轮 60 秒、60 Hz。计时到 GPU 完成与表格确认，不含显示器扫描输出。内存为刷选时进程树占用。SQL 编辑器关闭，查询与反向联动另测。

| 端 | 阶段 | P50 ms | P95 ms | P99 ms | 刷选 MiB | 峰值 MiB | 合并输入 |
|---|---|---:|---:|---:|---:|---:|---:|
| desktop | M12 | 15.997 | 19.995 | 21.905 | 609.27 | 668.4 | 1 |
| desktop | M13 | 15.418 | 19.217 | 20.646 | 610.08 | 645.99 | 0 |
| web | M12 | 11.8 | 16.7 | 21.4 | 930.83 | 1110.93 | 0 |
| web | M13 | 11.6 | 14.2 | 16.5 | 929.7 | 1120.01 | 0 |

可见性检查曾拒绝两轮被遮挡的 Chrome 测试，重新开始后仅计入有效轮次。desktop 三轮 P95 范围 17.008–20.112 ms，未通过附加稳定性检查，轮间最大与最小值之比为 1.1825，后段与前段最大比为 1.5404。 web 三轮 P95 范围 14–16.133 ms，未通过附加稳定性检查，轮间最大与最小值之比为 1.1524，后段与前段最大比为 0.9979。

最后修正 SQL 文件过滤器和启动依赖检查后，[分级策略](results/m13/perf-recheck.json)选择了[额外短测](results/m13/quick.json)，并重新核验本次[六轮主测](results/m13/performance-policy.json)的原始数据。

[M12 对照](results/m12/performance.json) · [本轮分布、稳定性与对照](results/m13/performance.json)

## 复现与后续

`npm run test:sql` 构建双端，运行真实界面、文件、SQL、负例与 Arrow 验证。完整验收用 `npm run test:m13`。准备好 Chrome、ogr2ogr、Rust Wasm 目标和桌面依赖，在长测期间保持窗口可见。归档可用 `python3 -B tools/m13_gate.py docs/next/results/m13 require` 复核。定位结果偏差时运行 `verify`，仅验证 M13 数据和联动。

M14 入口把教材 1.12 的邻居均值写成 SQL。在本地签名的应用包中调用 Native 引擎，在断网 Web 上从 SQL Editor 执行两次，逐键比较 85 个均值与原版 Queen 权重独立计算值。对照两端 Rust 课堂案例中 `01、02、75` 的显示值 44.75、54.5、55。后续可沿用此法逐项验证计算，还需独立评估 SQL 会话常驻内存、多图层导入与不同几何布局的成本。
