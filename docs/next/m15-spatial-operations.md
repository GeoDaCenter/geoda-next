# M15 开发预览与教材回归

[English](m15-spatial-operations.en.md) · [文档首页](README.md)

**功能已做专项核对。24 窗口最终稳定性仍待验证，未通过 M15 总验收，未自动进入 M16。** 压测占用当前桌面，日常不自动启动。以前的单轮试跑不能证明双端连续三轮稳定，不作为正式结果。窗口开关与命令见[复测说明](../../README.md#tests-and-benchmarks)。

## 空间工具

从 Table 的数据工具选择输入、叠加图层与字段。先预览，再生成图层。按源要素键追溯成员，切换、重命名或移除结果层，保存并在另一端恢复项目。原数据保留。地图、散点、直方图、表格共享选区。以下是 [Guerry 的双引擎记录](results/m15-preview/spatial15.json)，只对实际有原版源码对照的项目标记 GeoDa。

| 操作 | 样例输出 | 核对方式 |
| --- | ---: | --- |
| Dissolve | 5 区，每区 17 个省 | GeoDa 合并与聚合源码，逐区成员、统计值、面积、质心 |
| Buffer | 85 | GDAL/GEOS 平面角度缓冲，另核对 WGS84 点的 1 km 缓冲 |
| Clip | 31 | 独立几何裁剪 |
| Intersect | 31 | 独立求交 |
| Union | 112 | 交集 31、仅左 80、仅右 1 |
| 空间聚合 | 85 | 原版空间连接参考与均值 |

[桌面](results/m15-preview/native-data15.json)与 [Web](results/m15-preview/web-data15.json)专项覆盖九个联动状态。使用原版提取的 C++ 代码和独立 GIS 参考，没有自动操作原版 GUI。早期专项与后续教材 UI 测试分开采集。

[12 万行项目记录](results/m15-preview/web-large15.json)包含 79,741,226 字节，双端项目逐字节一致。预览 100 行，查询展示 10 万行，生成图层保留最后一行。传输按块暂存，生成图层上限 256 MiB，项目 384 MiB。直接导入文件仍限 64 MiB。全流程仍有拷贝。另用外部 ogr2ogr 转换、双端读取验证了 [5 区 GeoPackage](results/m15-preview/package16.json)，不代表已有导出界面。

## 教材作为代码检验

已有[两卷逐章练习](../../tests/lessons/catalog.json)覆盖 21 + 12 章，每章一个入口。以下为进一步细分的案例，未覆盖两卷所有小节。后续按节补齐，分别记录教材原值、独立推导和扩展练习。

* [第一卷 §2.5 图 2.25](https://lanselin.github.io/introbook_vol1/queries.html) 用 File → Sample Data → Chicago Carjackings (2020)。在 Calculator → Date & Time 选 Date 与 Month，预览并应用。在 Table → Selection Tool 或表格右键菜单设置新选区，Month 上下限均为 11。[界面截图](results/m15-preview/data16-november.png)显示 1,412 条中选中 207 条。独立解析日期核对每个 ID，避免只比数量。
* Guerry 用原版 RangeSelectionDlg 的[冻结参考](../../tests/reference/selection16-legacy.json)比对原始行号与指示变量。另测新选、交集、追加、反选、清空、空选区再筛选、保存标志、缺失值、恢复。Save Selected As 生成项目内图层，尚未直接写出外部文件。
* [第二卷主成分可视化](https://lanselin.github.io/introbook_vol2/vizpca.html)与[空间化](https://lanselin.github.io/introbook_vol2/spatializing-principal-components.html)在 Chicago 77 个社区上选 unemprt、lt_high，从得分散点切到各维分位数地图再选回。此处是双变量改编练习。独立标准化后用和、差除以 √2 核对 PCA 与经典 MDS 两轴，约定相同轴向，误差阈值 1e-10。尚未实现任意维主成分得分写回。
* [离线核对结果](results/m15-preview/book16.json)包含三个反例，替换 ID、修改得分、错选地图对象都必须失败。运行 `npm run test:replay` 仅复核归档，不能证明最新界面已重测。`npm test` 同时覆盖当前选区代码。新的前台完整验收才采集新界面与计时证据。原生像素对照共用同一组截图，离线检查 [46 + 69 张纹理](results/m15-preview/native-damage15.json)。

[Chicago Carjackings 数据来源](https://geodacenter.github.io/data-and-lab/Chi-Carjackings/)为 Chicago Open Data Portal 和 CSDS。下载包 Chi_Carjackings.zip SHA256 为 `266bb2a1a56b1254553a04d04b3d06cf0a4140904dd7dfc3cd5c32bf5d70d98f`。保留原属性和 WGS84 坐标，移除显式 CRS84 声明，从 ID 补充 feature.id 和字符串 CODE_DE 供行键映射。
