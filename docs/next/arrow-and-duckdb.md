# M13 前期数据层实验　Arrow、GeoArrow 与 DuckDB Spatial

[English](arrow-and-duckdb.en.md) · [文档首页](README.md)

本文保留 M12 结束时的 Python 探针和设计设想。实际实现、偏差与双端结果见 [M13 验收](m13-spatial-sql.md)。

## 建议

保留 Rust 的 Selection Store 和统计计算，把不可变数据快照放进 Arrow RecordBatch。空间列用 GeoArrow，查询交给单独的 DuckDB 会话。Desktop 每项目一个原生查询服务，Web 每项目一个 DuckDB-Wasm Worker，所有表格、地图和图表复用同一份快照及稳定行键。拖动选框时只更新选择位图，避免在每一帧执行 SQL 或重建 Arrow 表。

### 已验证的边界

[探针](../../tests/integration/arrow_spatial.py)用本地 Python 验证接口，[结果](results/m12/arrow-spatial.json)来自 PyArrow 21.0.0、DuckDB 1.4.4 和 Shapely 2.0.7。执行 `python3 tests/integration/arrow_spatial.py` 需要本机已安装对应的 spatial 扩展。实验不向生产包添加 Python 依赖。

- Guerry 的 85 个 CODE_DE 保留为字符串，避免 01 失去前导零。数值列直接包装连续 double 数组。通过 Arrow C Data 接口导出再导入，并从非零偏移位置切片。前后五个缓冲区的地址一致，几何元数据也一致。
- 把原始几何转换成带 CRS 的 `geoarrow.wkb`。本机 DuckDB 扫描到 BLOB，显式调用 `ST_GeomFromWKB`。把由 Shapely 生成的面内代表点逆序注册后按 `ST_Within` 连接，85 条均匹配原始键。排序后的查询结果已使用新的数值缓冲区。
- 用 `ST_Intersects` 自连接，排除自身，逐对核对原版 Queen 的 420 条有向边。对左表 01 和 75 两个键做一对多映射，得到 6 行，去重回选仍是原两键。仅在这份数据上二者一致，不能一般性地把相交等同于 Queen 邻接。
- 实验只验证本地数据互操作和键的往返。尚未替换应用内部数据集，也未接入表格 SQL 编辑器或实测 DuckDB-Wasm。

### 迁移顺序和验收

1. **数据快照**。当前 [Dataset](../../crates/core/src/dataset.rs) 的数值列和有效位图已经连续，可在构建结束后移交所有权，冻结至读者释放。将文本的逐行 String 改为偏移与 UTF-8 缓冲区，布尔值改为位图，缺失值和 NaN 分开保留。行键使用数据集 ID、快照版本和源行 ID，表格排序只改变索引。用空值、重复显示值、前导零、跨批次切片和旧快照存活验证。参见 [Arrow 列式格式](https://arrow.apache.org/docs/format/Columnar.html)。
2. **几何**。点和多面优先采用原生坐标及嵌套偏移。保留洞、多部件、原始 CRS、坐标顺序与单位，显示投影另缓存。WKB 作为兼容路径，仅在查询服务中按需解码。对比导入前后的空间范围、地图拾取、平均中心、权重和空间连接。参见 [GeoArrow 内存布局](https://geoarrow.org/format.html)及[扩展字段](https://geoarrow.org/extension-types.html)。
3. **查询与表格**。在 Table 增加可折叠 SQL 编辑区，支持 SQL、CTE、窗口函数和[空间函数](https://duckdb.org/docs/2.0/core_extensions/spatial/overview)。分页请求携带快照版本和稳定排序，过期响应不得改写选区。普通查询按源键联动，多表连接保留每一侧的源键，分组结果需显式提供成员集合。无法推导来源的任意 SQL 允许查看或另存结果，禁止按结果行号猜测原始记录。写操作在临时工作库中执行，保存到项目时才创建新版本。
4. **执行边界**。仅在同一地址空间且布局和生命周期兼容时承诺共享缓冲区。跨进程可映射只读 Arrow IPC 文件，跨 Wasm 实例优先传可转移分批缓冲区。序列化、几何转换、排序和 GPU 上传单列测量。Web 按 [DuckDB-Wasm 扩展说明](https://duckdb.org/docs/2.0/clients/wasm/extensions)固定引擎与 spatial 扩展版本并验证离线缓存。与桌面共用 SQL 用例，比较 NULL、Unicode、CRS、空间谓词、成员键和中断恢复。
5. **权限与响应**。让用户手动运行项目内 SQL，打开项目时不自动执行。查询服务隔离运行，预装审核过的扩展，关闭自动安装、未授权的文件和网络访问，限制内存、线程和运行时间，支持取消。对外部 SQL 还需系统级沙箱。参见 [DuckDB 安全说明](https://duckdb.org/docs/2.0/operations_manual/securing_duckdb/overview)。

引入 DuckDB 与更换列存、表格分页、选择或 IPC 路径都可能改变性能，应重新跑一次六轮长测。新增普通查询、统计参数、练习或文档可以沿用分级策略。
