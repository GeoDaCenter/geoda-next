# 地图窗口和 AI 操作

桌面端用地图窗口顶部的图层图标，Web 端用地图面板内的 **Layers & style**，都能切换地图变量、分类和活动图层。平移、框选、缩放、全图、配色和底图也从地图工具栏进入。主工具栏保留散点图与直方图的 X、Y 设置。同一工作区的多张地图继续共用视角和当前工具。

[地图和工具栏](results/map141/dark.png) · [下拉色带](results/map141/picker141.png) · [色带编辑](results/map141/palette141.png) · [底图主题](results/map141/basemap141.png)

## 配色和底图

- 点击地图工具栏的色带，在 **Color scheme** 中展开下拉列表。24 套预设分为 GeoDa 原版、顺序色、发散色和分类色。可搜索名称或分组，用方向键预览选项，按 Enter 选择或 Esc 收起。也可以逐个编辑色块。支持 2 到 10 类。反转时保留缺失值颜色和分类断点。点击 **OK** 应用，**Cancel** 放弃。
- **Base Map** 提供离线世界轮廓、西欧示例瓦片和带公路、边界及地名的 Natural Earth 区域底图。离线道路经过简化，适合区域浏览。
- 选择 Positron、Liberty、Bright 或 Dark，然后点击 **Apply**。预览是示意图。MapLibre GL JS 从 [OpenFreeMap](https://openfreemap.org/quick_start/) 请求样式、矢量瓦片、字体和图标，范围会透露地图的大致位置。应用不向瓦片提供商上传属性表或自有几何。底图数据来自 [OpenMapTiles](https://openmaptiles.org/) 和 [OpenStreetMap 贡献者](https://www.openstreetmap.org/copyright)。
- 在线底图由两端共用的 MapLibre 渲染器生成。相机停止移动后，应用按 Web Mercator 坐标合成最新底图和 GPU 专题图。瓦片加载期间或连接不可用时显示 Natural Earth，连接恢复后自动重试。在线图像是有限范围的栅格快照，极宽的视口或导出尺寸可能在边缘显示离线底图。导出文件保留已加载的在线图像和署名。
- 项目保存主题、透明度和颜色。重新加载后先显示离线底图，点击 **Connect to OpenFreeMap** 恢复联网。瓦片和联网授权不写入项目。

## 桌面 MCP

正常启动时关闭接口。需要 AI 操作时，在仓库中运行 `npm run start:maps` 或 `./GeoDa\ Next.command --map-mcp`，打开要操作的项目。在支持 MCP stdio 的客户端中注册下列命令，将路径改为本机检出位置。Node 使用 24 或更高版本。

```json
{
  "mcpServers": {
    "geoda-next": {
      "command": "node",
      "args": ["/path/to/geoda-next/tools/map-mcp.cjs"]
    }
  }
}
```

适用于 Codex 的 TOML 示例

```toml
[mcp_servers.geoda-next]
command = "node"
args = ["/path/to/geoda-next/tools/map-mcp.cjs"]
```

适配器通过当前用户私有目录下的 Unix socket 操作已开启接口的桌面会话。多个会话时用环境变量 `GEODA_MAP_PID` 指定进程号。允许访问此目录的同用户本地程序也能调用地图工具。关闭应用即停止服务。

## WebMCP

页面在支持 [WebMCP](https://developer.chrome.com/docs/ai/webmcp) 的浏览器自动注册同名工具。开发测试可在 Chrome 中启用 `chrome://flags/#enable-webmcp-testing` 并重启浏览器。使用支持 WebMCP 的客户端访问已打开的工作区。无此接口时，所有图形控件仍可用。

| 工具 | 调用参数示例 | 作用 |
| --- | --- | --- |
| `geoda_map_state` | `{}` | 获取字段、分类、色带、图层、相机、工具、底图和可用来源 |
| `geoda_map_palette` | `{"preset":"lagoon","reverse":true}` | 选择色带，也可用 `colors` 传入与有效类数相同的十六进制颜色数组 |
| `geoda_map_basemap` | `{"source":"dark","online":true,"transparency":35}` | 切换主题。离线可用 `atlas`、`earth` 或有覆盖时的 `maplibre`，用 `none` 关闭 |
| `geoda_map_view` | `{"camera":[0.5,0.5,2]}` | 设置归一化中心和 1 到 24 倍缩放，也可指定 `tool` 或 `fit` |
| `geoda_map_layer` | `{"index":0,"opacity":0.7}` | 按从零开始的图层索引设置不透明度或 `visible` |

先读状态，按可用来源和类别数提交修改。在线主题需显式传入 `online: true`。返回的设置表示地图引擎已接受修改，在线瓦片异步加载，可再读取状态中的 `tiles`。接口只开放表中的地图能力。用户仍可在 GeoDa 中保存项目。新增地图命令时同时更新 [共享声明和校验](../../apps/shared/mapCommands.mjs) 和 [双端测试](../../tests/integration/map-automation.cjs)。

## 验证

先构建 Desktop 和 Web，运行 `npm run test:maps` 测试地图工具栏、MCP、WebMCP、色带及模拟离线回退。用 `GEODA_TEST_TILES=1 npm run test:maps` 额外加载四个真实主题并检查导出。需要支持 WebMCP 测试接口的 Chrome。查看[桌面记录](results/map141/desktop.json)和[浏览器记录](results/map141/web.json)。

[公共领域的 Natural Earth 数据](https://www.naturalearthdata.com/about/terms-of-use/)由 `python3 tools/natural_earth.py runs/natural-earth` 通过 GDAL 生成。脚本固定源文件校验和，运行应用无需下载它们。
