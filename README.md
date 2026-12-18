# GeoDa Next

第四版原型的独立本地仓库。Electron + React 只承载工具栏，一个 Rust 进程管理地图、散点图和直方图。每个绘图窗口使用独立的 winit 原生窗口和 wgpu Surface，共用 Metal 设备与选区。当前仅验证 **Apple Silicon macOS**，数据固定为 10 万条模拟点。完整 GeoDa 项目、通用导入、表格、空间分析和 Web 应用仍在计划中。

[架构与计划](docs/next/README.md) · [开发任务板](docs/next/board.html) · [功能对照与教材](docs/next/coverage.md) · [原型迁入清单](docs/import.json) · [迁移测量](docs/migration-benchmark.json)

## 在已构建的电脑上

双击 [GeoDa Next.command](GeoDa%20Next.command)，或在仓库目录执行 `npm start`。默认打开一个工具栏和三个可独立操作的原生窗口。拖动框选，Shift 追加，Esc 清空；工具栏可反选、清空和新建图。地图滚轮缩放，右击切换离线底图。关闭工具栏或全部绘图窗口后退出。

## 从干净检出构建

使用 Apple Silicon Mac、Xcode Command Line Tools、Rust stable 与 Cargo、Node 24、npm 和 Python 3.10+。首次安装需要下载锁定的 npm 与 Rust 依赖，Electron 可能在第一次启动时安装运行时。没有旧 GeoDa 仓库也能运行。无需安装 wxWidgets、GDAL、Dawn 或 deck.gl。

```sh
npm ci
npm run build
npm test
npm start
```

`npm run build` 生成并验证示例、打包 React、编译 release Rust 应用。修改源码后重新执行。构建脚本优先使用可选的本机 `.local/rust/bin` 与 `.local/cargo`，不存在时使用系统 Rust 和默认 Cargo 缓存。工具链、生成的 Points、编译输出和用户配置都不进入 Git。

| 路径 | 用途 |
|---|---|
| [crates/core](crates/core) | 数据列、分箱、回归与选区，保留已有 Wasm 计算导出 |
| [hosts/native](hosts/native) | Rust 应用、winit、wgpu、WGSL、示例底图 |
| [apps/desktop](apps/desktop) | Electron 主进程、preload、React 工具栏 |
| [assets](assets) | 旧版图标、离线 MVT、河流和地名、校验清单 |
| [tools](tools) | 数据生成、构建、窗口基准及选区对照 |
| [docs/next](docs/next) | 方案、接口草案、工作包与验证计划 |

## 复测

保持 macOS 桌面已解锁、窗口可见。24 窗口基准要求 2× 主显示器和至少 1728 × 1026 逻辑像素的可用区域。自动测试会打开和关闭自己创建的窗口。

```sh
npm run smoke
npm run bench -- scatter map long
# 可选，读取 GPU 纹理验证高亮，随后恢复标准版本
bash tools/cargo.sh build --release --locked --features pixel-probe
mkdir -p runs/pixels
GEODA_CAPTURE="$PWD/runs/pixels" npm run smoke
npm run build
```

测试程序按固定顺序回放 60 次散点、60 次地图与散点交替、360 次散点。逐组核对原第四版的所有选中行、窗口 ID、尺寸、实际绘制数和 React 提交。任何哈希差异都使测试失败。输出在 runs/windows-*/summary.json。该目录还有试验用户配置，不要整目录对外分发。

[历史四版对照](docs/next/benchmarks.json)与[迁入复测](docs/migration-benchmark.json)分开保留。迁入复测每场景一轮，延迟计至 GPU 队列完成；内存为 macOS 应用进程树 phys_footprint 采样。不要将其当作单次鼠标到屏幕的实际延迟或与历史两轮汇总等同。

## 对照与归属

旧版按原路径独立保留。只有主动使用 [旧仓库快照检查工具](docs/next/reference.py) 才需指定旧版路径。新仓库使用本地生成的固定数据，运行时不读取旧仓库。

- 继承原项目 [COPYING](COPYING) 和 GeoDa 版权声明。旧版工具栏图标和新旧路径见 [来源清单](docs/import.json)。
- 底图采用 [MapLibre 演示瓦片](https://demotiles.maplibre.org/) 的 6 个固定样本，附 [BSD 3-Clause 声明](assets/demo/MapLibre-LICENSE)。河流和地名来自 [Natural Earth](https://www.naturalearthdata.com/) 的 1:50m 数据。示例解析器面向这些固定资产。
- 字体由 macOS 提供。第三方依赖分别遵循各自许可证。当前仓库用于本地开发。
