# GeoDa Next 0.1 Teaching Preview

供教师备课和课堂试用。桌面包面向 Apple Silicon Mac，采用本地临时签名，未公证。Web 版需要支持 WebGPU 的 Chrome。桌面和浏览器均可独立完成下面的练习。

主工具栏默认使用 Modern 图标，25 个按钮的顺序和分组与原版 GeoDa 一致。对照参考书插图时，在偏好设置的 **Main toolbar icons** 选择 **Classic** 并点击 **Apply**。Mac 用 ⌘, 打开偏好设置，Web 用 **File → Preferences**。图标偏好保存在本机，随项目分享的文件不含此设置。

## 窗口和表格

- 打开新的 Scatter Plot 或 New Map… 时单独选择变量。要修改启动时的默认图组，在初始散点图上右键选择 **Overview Variables…**。初始散点图和直方图仍共享这套设置。
- 项目可恢复最多 16 个独立窗口，支持散点图、直方图、箱线图、单变量地图、对比地图、层次聚类、DBSCAN（含 DBSCAN*）和 Heat Map。底图设置仍在初始地图窗口。
- 后三种分析保存上次运行成功的设置。重新打开时，用项目内的数据重算结果。自动重算限于不超过 1,000 行、32 个输入变量且字段齐全的分析，更大数据需核对参数后点击 **Run**。HDBSCAN 仍需重新打开。
- 双击属性表单元格或按 F2 开始编辑。Enter 或移开焦点提交，Esc 取消，Ctrl 或 ⌘ 加 Delete 设为缺失。Shift+F2 打开编辑对话框。点击列头类型标志修改字段类型。用 Save 将修改保存到项目。
- 表格工具栏的两个弯箭头分别撤销和重做变量编辑。每层独立保存最近最多 20 步，内存用量较大时会缩短历史。重新打开项目或追加分析列后历史清空。主工具栏的 Undo 仍然用于选区。
- **Edit Variable Properties** 会列出变量类型、时间组、时期、缺失数和相关窗口。改名会更新这些引用。删除或改为非数值类型前，请先解除时间组或图表依赖。
- 散点图选择时间组后，可分别设置 X 和 Y 的年份。默认 X 固定，Y 跟随 Time Player。手动选年会固定该轴。在 **Time Variable Options** 中选择同步轴，勾选 **Fixed scale over time** 保持原始数值的坐标范围。
- Time Editor 右栏选择已有组，点 **Edit group…** 修改。层次聚类的 **Summary** 显示各类人数。DBSCAN 图例可切换类别和核心点、边界点、噪声。热图菜单支持带宽滑块。

## 第一堂课

1. 桌面端打开 **GeoDa Next 0.1 Teaching Preview.app**。Web 端在试用包目录运行 `python3 -m http.server 4173 --bind 127.0.0.1 --directory Web`，访问 本机页面 `http://127.0.0.1:4173/`。第一次加载请保持服务开启，等浏览器缓存完成。
2. 默认样例 Guerry 有 85 条记录。点击巴黎，在表格确认选中行键为 `75`。按 Esc 清空选区，试着从表格反选，观察地图和直方图。
3. 点击地图窗口的色带图标，展开 **Color scheme**，搜索 Ocean。按 Enter 选择，试用反转或编辑单个色块，点 **OK**。分类断点和选区应保持不变。
4. 用 **Open → File** 打开试用包中的 `Chicago.gda`。该项目包含 77 个社区和 2020 年 1,412 条劫车记录。当前选区为 11 月的 207 条记录，涉及 55 个社区。字段 Month 和 Day 由 Date 计算，Flag 是练习字段。
5. 改变选区，用 **Save** 另存为新的 `.gda`。将这一个文件移到另一端打开，核对图层、选区和表格排序。保留原练习文件便于重做。旧版 XML 项目需要从 **Legacy XML** 导入并配对源文件。

## 继续练习

从桌面 **Help → Classroom Exercises** 或 Web **Sample Data → Classroom Exercises** 打开两卷 33 章练习册。按章节、方法或数据搜索。先动手，再展开核对结果。点击 **标记完成** 记录自评，重复点击撤销。进度只保存在当前浏览器的本地存储，换设备、文件路径、端口或清理站点数据后可能不可见。自评不会写入项目。

教材原文和在线底图需要联网。默认可使用离线底图。选择在线主题后会按当前地图范围请求 OpenFreeMap 瓦片。项目重开时需重新确认联网。

## 试用范围

- 本版本用于小班试用，尚未完成正式公证、Windows/Linux 桌面验证、24 窗口稳定性验收和真实课堂反馈。请保留原始数据备份。
- 桌面地图 MCP 默认关闭。需要时从试用包目录执行 `"./GeoDa Next 0.1 Teaching Preview.app/Contents/MacOS/GeoDa Next" --map-mcp`，客户端用 Node 24 运行包内 `Contents/Resources/app/tools/map-mcp.cjs` 的绝对路径。支持 WebMCP 的浏览器可直接发现同名地图工具。
- 试用包中的 `preview.json` 列出版本、样例校验值、色带名称和离线资源数量。练习册中的预期值和历史验证记录供核对，实际操作结果取决于数据、选区和参数。
