# GeoDa Next 0.1 Teaching Preview

[English](teaching-preview.en.md)

供教师备课和课堂试用。桌面包面向 Apple Silicon Mac，采用本地临时签名，未公证。Web 版需要支持 WebGPU 的 Chrome。桌面和浏览器均可独立完成下面的练习。

首次启动进入空项目。点击 **Open** 文件夹，在 **Connect to Data Source → Sample Data** 选择样本，或在 **File** 页用 **Browse…** 选择项目。切换项目时先保存，再用 **File → Close** 关闭当前项目。打开随包项目也可用 **File → Open Project**。

在 **Open → Textbook** 选择 English 或简体中文。已打开项目时在 **Preferences → System → Language** 选择语言，点 **Apply**。Mac 用 ⌘, 打开偏好设置，Web 用 **File → Preferences**。25 个按钮按旧版顺序排列，默认使用 **Classic HD**。也可以在 **Main toolbar icons** 切换为 **Original PNG** 或 **Modern**。语言和图标偏好只保存在本机。

## ItalyBanks 项目

打开 `ItalyBanks-HDBSCAN.gda` 即可查看第一卷[图 20.18](https://lanselin.github.io/introbook_vol1/HDBSCAN.html#implementation-25)对应的七个簇。点图例的第 5 组可选中西西里岛的 19 家银行。在结果窗口的 **Options** 取消 **Classic GeoDa tie order** 可查看当前顺序的结果。这个选项控制等长边的处理，**GeoDa legacy scores** 单独控制末枝评分。

## 共址地图和独立的唯一值地图

打开 `Ceara-Co-location.gda` 可查看[第一卷图 5.8](https://lanselin.github.io/introbook_vol1/mapcategoricalvars.html) 的三幅独立地图。项目已选中两个指标同时为 1 的 17 个市。地图分别显示 `zika_d`、`mic_d` 和共址结果。

从 **Map → Co-location Map** 新建时，点击两个或更多含义可比较的整数变量。再次点击可以取消。右键 **Set up Co-locations** 可切换 18 套图例，取消勾选的匹配项归入 **Others**。更换配色只改变标签和颜色。右键 **Open Unique Values Map** 可为某个输入字段单独开窗。**Save Categories** 将当前结果写入新列，缺失值留空。

## 主工具栏与 Map Movie

工具栏沿用[教材图标顺序](https://lanselin.github.io/introbook_vol1/a-quick-tour-of-geoda.html)。缩放、底图和图层操作留在地图窗口。

打开 `Ceara-Cartogram.gda`，比较住房指标变形图与联动地图。用 **Improve Cartogram** 继续优化布局。

通过 **Map → Map Movie** 新建时，先在 **Animation → Variable** 选择排序变量，再播放或单步前进。需要两张地图时，先分别打开各自的地图窗口。动画会同时更新已有视图的选区。

打开 `Ceara-Map-Movie.gda` 查看[第一卷图 5.11–5.12](https://lanselin.github.io/introbook_vol1/mapanimation.html)。`sanitation` 和 `infra` 各有一个窗口。第 21 帧对应第 14 条记录，显示值为 0.536。输入阈值后按 **Go** 或回车。按界面显示的六位小数比较，升序包含小于等于阈值的记录，降序包含大于等于阈值的记录。关闭 **Cumulative** 只选中当前记录。重新打开项目时播放器暂停，项目中的选区保持原样。

## Guerry 项目

用 **Open → File** 打开随包附带的 `Guerry-Teaching.gda`。文件内含 85 条记录、Queen 权重和四个独立窗口，分别显示连通性直方图、PCA、K-Means 和 K-Medians。选中一组记录可在其他窗口中查看同一组选区。屏幕空间不足时可以移动窗口。

## 窗口和表格

- 在结果上右键，或点窗口内的 **Options**。键盘可在窗口内的按钮上按 **Shift+F10**，用方向键浏览，按 **Esc** 关闭。菜单只作用于当前窗口。
- 专题地图的 **Map settings** 可以更换变量、分类和色带。变形地图的 **Improve Cartogram** 可以按迭代次数或时间继续优化。直方图用 **Choose Intervals**，箱线图用 **Hinge**，散点图和矩阵用 **Smoother** 设置拟合线。
- 第六章示例 `Ceara-Rates.gda` 打开粗率与经验贝叶斯平滑率地图。右键 **Save Categories…** 写入当前分类编号，可同时保存对照图的分类。**Save Rates…** 保存率值。
- 第七章示例 `Oaxaca-Histogram.gda` 按柱显示区间和统计量。右键 **View → Statistics below bars** 切换排版，点击表头数值可选中该柱。**Color → Color by bin** 控制多色显示。`Oaxaca-Linked.gda` 打开海拔地图和九个唯一值的直方图，前两类的 99 条记录已选中。
- 在连通性直方图上右键可以调整分组、选取没有邻居的记录或把邻居数保存到表格。率图的 **Compare with Raw Rate** 会打开独立的原始率地图，两张图共用选区，各自计算分级。
- 聚类和回归运行后收起输入参数。点 **Parameters…** 修改参数，或从 **Options → View** 跳转到树状图、成员列表或回归诊断。热图可从 **Bandwidth…** 调整带宽，也可以在图上右键打开热图专用菜单。

- 打开 Scatter Plot 或 New Map… 时在各自窗口中选择变量。
- `Oaxaca-Correlations.gda` 包含四变量散点图矩阵，拖动变量后可比较 12 个非对角图。`Oaxaca-Averages.gda` 比较第 8 区的 121 个市与其他市的 `pfood_20` 均值。
- **Preferences → Data** 设置表格默认显示位数。自动实数列默认 6 位，列设置优先，编辑时显示原值。勾选 **Create CSVT when saving CSV file** 后，另存为 CSV 会下载 ZIP。解压后把 CSV、CSVT 和可能的投影文件放在同一目录。
- 除 Conditional Map 的分面外，每个地图窗口只显示一张地图。按教材比较地图时，将两个窗口并排。可以分别拖动、调整大小或关闭，点击图例或刷选时同一图层的窗口联动。关闭联动图后，点主图中的 **Reopen** 可重新打开。
- 每个图层可保存最多 16 个已配置的分析窗口。切回图层时还原该层的窗口、变量和选区。支持散点图、直方图、箱线图、单变量地图、对比地图、散点矩阵、条件图、气泡图、平行坐标图、3D 散点图、层次聚类、DBSCAN（含 DBSCAN*）、HDBSCAN、Heat Map、单变量与双变量 Local Moran、多变量 Local Geary 和 Local Neighbor Match。
- 每张独立地图有自己的底图和分类设置。切换年份时可以固定断点。平行坐标图保存轴顺序，气泡图分别记住大小与颜色字段，3D 图保留视角、投影和选择框。移动选择框才会更新联动选区。
- 聚类与热图保存上次运行成功的设置，重开时从项目数据重算。多变量图和聚类、热图在字段齐全且不超过 1,000 行、32 个输入变量时自动恢复。更大的数据集需手动确认变量或运行分析。
- 双击属性表单元格或按 F2 开始编辑。Enter 或移开焦点提交，Esc 取消，Ctrl 或 ⌘ 加 Delete 设为缺失。Shift+F2 打开编辑对话框。点击列头类型标志，查看整列的转换预览。修正不兼容的值或日期格式后再应用。用 Save 将修改保存到项目。
- **Calculator**、**Merge** 和 **Spatial Join** 写入列前，每页可核对 100 行。用 **Find key** 查找行键，或筛选缺失值。替换现有列时，可以对照原值，只看发生变化、被清空或填补的行。**Select page** 选中当前页。点击 **Assign To Target**、**Replace values**、**Merge** 或 **Apply** 时仍写入完整结果。翻页不会重新抽取随机数。
- 表格工具栏的两个弯箭头分别撤销和重做变量编辑。每层独立保存最近最多 20 步，内存用量较大时会缩短历史。重新打开项目或追加分析列后历史清空。选择操作和变量编辑使用独立的撤销记录。
- **Edit Variable Properties** 会列出变量类型、时间组、时期、缺失数和相关窗口。改名会更新这些引用。删除或改为非数值类型前，请先解除时间组或图表依赖。
- 散点图选择时间组后，可分别设置 X 和 Y 的年份。默认 X 固定，Y 跟随 Time Player。手动选年会固定该轴。在 **Time Variable Options** 中选择同步轴，勾选 **Fixed scale over time** 保持原始数值的坐标范围。
- Time Editor 右栏选择已有组，点 **Edit group…** 修改。层次聚类的 **Summary** 显示各类人数。DBSCAN 图例可切换类别和核心点、边界点、噪声。热图菜单支持带宽滑块。

## 第一堂课

1. 桌面端打开 **GeoDa Next 0.1 Teaching Preview.app**。Web 端在试用包目录运行 `python3 -m http.server 4173 --bind 127.0.0.1 --directory Web`，访问本机页面 `http://127.0.0.1:4173/`。浏览器默认按需加载。需要离线使用时，在首页或 **File** 菜单选择 **下载以供离线使用（Download for offline use）**。保持服务和页面开启，等到显示 **已可离线使用（Ready for offline use）**。断网后用同一浏览器配置打开原网址。清除站点存储后须重新下载。个人项目请单独保存，在线底图仍需联网。
2. 在 **Open → Sample Data** 选 Guerry（85 条记录）。点 **Table** 打开属性表，点 **Histogram** 选择 Litercy。点击地图上的巴黎，在表格确认选中行键为 `75`。按 Esc 清空选区，试着从表格反选，观察地图和直方图。
3. 双击主地图图例项，在 **Legend Options** 展开 **Color scheme**，搜索 Ocean。按 Enter 选择，试用反转或编辑单个色块，点 **OK**。分类断点和选区应保持不变。
4. 关闭当前项目，用 **File → Open Project** 打开试用包中的 `Chicago.gda`。该项目包含 77 个社区和 2020 年 1,412 条劫车记录。当前选区为 11 月的 207 条记录，涉及 55 个社区。字段 Month 和 Day 由 Date 计算，Flag 是练习字段。
5. 改变选区，用 **File → Save Project** 另存为新的 `.gda`。将这一个文件移到另一端打开，核对图层、选区和表格排序。保留原练习文件便于重做。旧版 XML 项目请在 **Open → File** 拖入或浏览选择，并按提示补齐源文件。

如果包内有 `NYC` 目录，里面的六个项目都包含[原版纽约数据](https://geodacenter.github.io/data-and-lab/nyc/)。`NYC-Periods.gda` 对应[跨期地图](https://geodacenter.github.io/workbook/3c_spacetime/lab3c.html)，`NYC-Matrix.gda`、`NYC-Scatter.gda`、`NYC-Bubble.gda` 和 `NYC-Space.gda` 对应[多变量探索](https://geodacenter.github.io/workbook/2b_eda_multi/lab2b.html)。`NYC-Backgrounds.gda` 用于并排比较两种底图。数据文件的来源和校验值见 `NYC/source.json`。

用 `Oaxaca-Local-Moran.gda` 打开[教材第 16 章](https://lanselin.github.io/introbook_vol1/local-moran.html)的显著性图和聚类图。点击 High-High 图例，选中 40 个地区。在主图上右键或点 **Options**，从 **Variables & Weights** 修改分析参数，从 **Significance Filter** 打开自定义推断。**Map Display** 可编辑颜色或切换状态栏，**Save & Export** 可复制或保存带图例的 PNG。联动窗口只提供该图的显示、刷选和导出操作。项目保存计算参数，重开后按原始数据重算。超过 1,000 行或 9,999 次置换的分析需要确认后再运行。

用 `Oaxaca-Conditional-Moran.gda` 打开[教材第 16.6 节](https://lanselin.github.io/introbook_vol1/condclustermap.html)的双图。Web 地址加 `?example=conditional-moran` 可直接打开。横轴 `p_PIND10` 按 Natural Breaks 分两组。点击组标题可选中该组，灰色区域只作地理参照。示例默认 999 次置换。要复现教材截图中的计算次数，点 **Options → Randomization**，选 99999 再点 **Run**。用 **Options → Show As Conditional Map…** 添加纵轴，用 **Single map** 返回单图。

## 继续练习

第 17 章的两个 Oaxaca 示例可用 `Oaxaca-Compare-Moran.gda`、`Oaxaca-Compare-Rates.gda` 或 Web 地址的 `?example=compare-moran` 和 `?example=compare-rates` 打开。右键 **Compare Maps → Compare Cluster Maps** 选择联动图。通过 **Map Display → Map type** 切换 **Significance Maps**。点 **Overlap** 查看两个窗口的显著性重叠情况。点击 **Cross Table** 的格子后展开 **Inspect selected records** 查看原值、空间滞后及 p 值。在 **Save & Export** 中用 **Save Both to Table** 另存两边的结果，**Save Both Maps As** 保存带两套图例的 PNG。默认 999 次置换，书中示例使用 99,999 次。

**Chicago · Bivariate Local Moran (Fig. 18.5)** 对比 `ChldPvt14` 与邻居 `EP_CROWD` 的关联以及交换后的方向。可直接打开 `Chicago-Bivariate-Moran.gda` 或 Web 的 `?example=bivariate-moran`。使用 EPSG 3435 下的六近邻，显著性门槛为 0.01。在 **Options → Randomization** 中将 **Permutations** 改为 99999 再点 **Run**，与教材图 18.5 对照。

**Chicago · Multivariate Local Geary** 使用 `Chicago-Multivariate-Geary.gda` 或 `?example=geary-multi`。打开 **Options → Variables & Weights**，点 **Variables** 可逐项勾选或取消。左侧平行坐标图与右侧地图联动。样例先用 999 次置换打开。核对[图 18.11](https://lanselin.github.io/introbook_vol1/multivariate-local-geary.html#fig:multiLGpcp)时，在 **Options → Randomization** 改成 99999 并点 **Run**，在 **Significance Filter → Custom Inference** 对 0.01 做 Bonferroni 校正。23 个正关联地区中，通过 **Select All → Connected Cores** 选择 Mutual 的第 2 组，观察三条邻近的线。

**Local Neighbor Match Test** 独立计算两套近邻的交集。**Linked map** 默认为 **None**，选定参照后会另开地图窗口。可选 **Current selection** 固定任意联动窗口的选区，刷选结果后参照组仍保持不变。点击 **Use current selection** 可以更新它。也可选 **Table variable**，指定数值字段、比较符和阈值。未参加对比的缺失值单列显示。点击 **Inspect distances** 旁的行键，可直接查两套名次。

**Chicago · Local Neighbor Match** 使用 `Chicago-Neighbor-Match.gda` 或 `?example=neighbor-match`。点击 **2 (10)** 选中两个邻居重合的 10 个地区。对照[图 18.17](https://lanselin.github.io/introbook_vol1/localneighbormatch.html#local-neighbor-match-and-multivariate-local-geary)，在 **Linked map** 选择 **Multivariate Local Geary**，选 99999，勾选 Bonferroni，运行 **Multivariate Local Geary**。点击 **Match only** 后在 **Inspect distances** 选一个地区。用 **Site** 切换这四个地区，点击 **Geo** 或 **Attr.** 切换排名顺序。粗体表示前六名。

这两份项目都包含 791 个地区和原始变量。重开项目时，从数据和已保存的参数重算。超过 9,999 次置换的配置要在窗口内点击运行。

从桌面 **Help → Classroom Exercises** 或 Web [Classroom Exercises](http://127.0.0.1:4173/classroom.html) 打开两卷 33 章练习册。按章节、方法或数据搜索。先动手，再展开核对结果。点击 **标记完成** 记录自评，重复点击撤销。进度只保存在当前浏览器的本地存储，换设备、文件路径、端口或清理站点数据后可能不可见。自评不会写入项目。

教材原文和在线底图需要联网。默认可使用离线底图。选择在线主题后会按当前地图范围请求 OpenFreeMap 瓦片。项目重开时需重新确认联网。

## 试用范围

- 本版本用于小班试用，尚未完成正式公证、Windows/Linux 桌面验证、24 窗口稳定性验收和真实课堂反馈。请保留原始数据备份。
- 桌面 MCP 默认关闭。开启后，本机有权限访问接口的客户端可以读取数据、改变选区和编辑表格。需要时从试用包目录执行 `"./GeoDa Next 0.1 Teaching Preview.app/Contents/MacOS/GeoDa Next" --map-mcp`，客户端用 Node 24 运行包内 `Contents/Resources/app/tools/map-mcp.mts` 的绝对路径。支持 WebMCP 的浏览器可直接发现同名工具。试用包根目录的 `tools.json` 列出工具名、参数和类型。
- 试用包中的 `preview.json` 列出版本、样例校验值、色带名称和离线资源数量。练习册中的预期值和历史验证记录供核对，实际操作结果取决于数据、选区和参数。
