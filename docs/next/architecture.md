# 架构与资源生命周期

[English](architecture.en.md) · [文档首页](README.md)

[总览](README.md) · [接口](interfaces.md) · [实施](delivery.md) · [验证](verification.md)

## 1　共享的单位是项目会话

同一应用实例先支持一个活跃项目。每个项目在 Rust 中只有一个 Session。它拥有表、几何、时间、空间权重、选择、视图配置与分析结果的引用。一个项目可以有多个数据集，每个数据集有自己的行空间。窗口只持有 ViewId 与必要的绘图资源。分析结果、过滤视图和表格排序都不能另建一份可独立修改的选择状态。

```mermaid
flowchart TB
  subgraph D[Desktop]
    DU[React 工具栏、表格、对话框] --> EP[Electron 主进程 / preload]
    EP <-->|本地管道| DN[Rust 宿主]
    DN --- WIN[winit 事件循环]
    WIN --> DS[多个独立 Surface]
  end
  subgraph W[Web]
    WU[React 工作区与 DOM 表格] <--> WA[浏览器适配器]
    WA <--> WM[Wasm 宿主]
    WM --> WS[一个 Surface / 多个视口]
  end
  DN --> S
  WM --> S
  subgraph S[两端各自编译同一组源码]
    CT[命令与会话调度] --> CORE[数据、选择、时序与分析]
    CORE --> VS[不可变快照与渲染计划]
    VS --> R[地图、统计图、wgpu、WGSL]
    CT <--> PORT[文件、瓦片、任务与持久化接口]
  end
  R -.桌面实例.-> DS
  R -.浏览器实例.-> WS
```

两个宿主各自实例化会话，图中的共享部分表示共用源码。跨设备同步、账号、在线协作和云计算不在首版范围。默认本地计算，网络仅用于用户启用的在线底图或明确选择的远程数据源。

## 2　从第四版拆出什么

| 当前代码和限制 | 迁移目标 | 第一个可观察结果 |
|---|---|---|
| [model.rs](../../hosts/native/src/model.rs) 将 10 万行、Litercy、Crm_prs、8 个箱与一份坐标数组绑在一起 | schema 与列、几何、变换、派生字段、分箱和命中测试分离。列和几何按需加载。把固定列名移到示例配置 | 85、100000、0 行走同一接口。空表给空状态，常量列不除零 |
| [compute](../../crates/core/src/lib.rs) 中 Plot 持有 x/y 和 mask，另有旧 C ABI 与 Wasm 入口 | 提取只读列切片上的纯算法。兼容入口留给旧原型。新 Session 统一提供选区 | 同一个掩码驱动所有图，不随视图数克隆列 |
| [main.rs](../../hosts/native/src/main.rs) 的窗口、命令、试跑和调度在一起 | 拆为 runtime、desktop-host、web-host、独立 benchmark runner | 普通包无法从 IPC 触发测试命令、截图或无人值守退出 |
| [gpu.rs](../../hosts/native/src/gpu.rs) 使用 AppKit、Metal、BGRA、阻塞等待，[Cargo](../../hosts/native/Cargo.toml) 只启用 Metal 与 WGSL | 将 AppKit 窗口号检查移入 macOS 测试层；按 target 选 backend，按 Surface 协商纹理格式和颜色空间。GPU 等待仅在仪器模式 | 共享 crate 在 native 和 wasm32 构建，无 AppKit、winit、文件系统或同步等待依赖 |
| [base.rs](../../hosts/native/src/base.rs) 仅读固定国家 MVT 和本地河流、城市，使用 macOS 字体 | 资产由平台注入；解码、样式、裁剪和标签独立；使用有分发授权的字体与后备字形 | 离线可用，平移无瓦片接缝，中文、重音、DPI 切换有图像用例 |
| [工具栏](../../apps/desktop/toolbar.tsx) 写死总数，宿主使用行文本管道 | React 组件仅依赖通用客户端，按能力和列类型启用命令。总数和统计来自带版本的摘要 | 同一组件运行在 Electron 与网页。焦点切换到另一张图时工具栏同步切换作用对象 |

## 3　目录和依赖方向

建议目录均相对于本仓库根目录。现有第四版先落在 hosts/native、crates/core、apps/desktop，表中其余目录是后续目标。目录是所有权边界，先用模块实现，出现平台依赖或编译隔离需求时再拆独立 crate。避免第一天就发布大量空包。

| 目录 | 可依赖 | 负责的状态／产物 |
|---|---|---|
| `crates/contracts` | 基础类型、序列化 | 版本、标识、命令、事件、错误码、能力、导出的 schema |
| `crates/core` | contracts | 列、行索引、几何、项目、选择、撤销、时间 |
| `crates/analysis`、`crates/io` | core、contracts | 可取消纯计算、格式解析与编解码。IO 消费字节，不打开系统路径 |
| `crates/visual` | contracts、core 的只读数据接口 | 地图、plots、坐标变换、拾取、图层、渲染计划，CPU 可测 |
| `crates/renderer` | visual、wgpu | device、queue、buffer、纹理、shader、资源预算 |
| `crates/runtime` | contracts、core、io、analysis、visual | 串行提交命令、生成快照、任务协调、错误恢复 |
| `crates/windowing` | renderer、winit 或 Web 适配器，按目标隔离 | 窗口、视口、Surface、输入事件转换。用回调提交，不引用 runtime 实现 |
| `hosts/native`、`hosts/wasm` | runtime、windowing、renderer | 组装进程／Wasm 实例与平台端口。Rust 可执行程序和 Wasm 导出仅在此层出现 |
| `packages/client`、`packages/ui` | 生成的类型、React | 用户意图、可复用组件、虚拟表、菜单与可访问性 |
| `apps/desktop`、`apps/web` | client、ui、各自平台 SDK | Electron 进程与打包、Web 生命周期与资源分发 |

依赖方向由 Cargo metadata、tsconfig 项目引用和 CI 导入规则验证。禁止在 core/analysis 中导入 wgpu、winit、Electron、web-sys 和系统文件 API。任何 crate 都不能回调 React 更新业务状态。生成协议包归主 Agent 管理。绘图层读取计算结果，计算层不接触窗口。

## 4　Desktop 运行时

- Electron 保留横向工具栏、熟悉的图标次序、快捷键和常用对话框。地图、散点、直方图、3D 各有可独立移动的 winit 窗口。表格需要独立窗口时用虚拟化的 React BrowserWindow，统计它的渲染进程成本。基准所说的 24 窗口均为绘图窗口。
- 主进程启动一个本地 Rust 子进程，后者在自己的主线程运行事件循环。输入可直接进入 Rust，菜单和表格命令通过管道进入同一调度器。子进程的控制通道和日志分开，协商成功才允许操作。UI 失联时暂停新命令并保留恢复快照，禁止自动丢弃脏数据。
- 计算任务使用有限工作线程，按数据版本读取不可变快照。短框选走低延迟路径，分箱增量和可见视图优先。置换、聚类、导出限制并发，协作取消。结果回主线程时检查输入签名。避免在鼠标回调里等待 IO、全量回归或 GPU。
- 解决双进程的焦点和生命周期风险。宿主维护 activeView、焦点来源、窗口菜单和所属项目。每个快捷键由当前焦点处理一次。关闭单图撤销订阅并释放资源，关闭最后一图保留工具栏。退出项目先统一检查脏状态，取消退出则会话继续。
- Electron 的 preload 只暴露有限方法，隔离上下文，校验发送窗口和主 frame、消息大小及类型。主进程授权文件访问，页面只拿作用域受限的句柄。遵循 [Electron IPC 安全建议](https://www.electronjs.org/docs/latest/tutorial/security)。原型使用的自动化脚本接口只在测试构建启用。

## 5　Web 运行时

**最先验证的方案**是浏览器主线程持有一个 Wasm 会话和一个 WebGPU 设备。React 管理 DOM 布局，单个画布在同一合成层绘制全部图表。分析 Worker 使用独立 Wasm 实例，仅接收任务需要的列和参数，返回结果与输入签名。窗口拖动和交互路径不能依赖 Worker 往返。Web 端不要求用户安装 Electron、Rust 或服务器计算服务。

- 每个视口携带 CSS 矩形、DPR、裁剪区域、Z 序、相机和转换版本。一次布局事务提交所有矩形，使用同一快照做命中和绘制。GPU viewport/scissor 采用物理像素，裁剪到画布边界；按由后到前绘制，输入按反序路由。共享画布上的不规则遮挡、透明窗口、滚动容器在 M2 先做验证。首版只允许矩形视口和独立 DOM 浮层，DOM 表格占保留区域或完整浮层，避免无法交错的层级。
- 浏览器不使用桌面的阻塞 poll。按 requestAnimationFrame 合并脏视图，一次提交。若交互仍阻塞，单独验证 OffscreenCanvas 与 Worker 渲染，需保留鼠标捕获、字体、缩放和无障碍行为。
- 使用浏览器文件选择器或拖放读字节，显式导出项目包。不能直接复用同步文件和线程代码，见 [Rust Wasm 目标限制](https://doc.rust-lang.org/rustc/platform-support/wasm32-unknown-unknown.html)。大数组先分块传输，保留 Session 所需数据，避免 transfer 后主线程丢失原 buffer。只在确认[跨源隔离](https://developer.mozilla.org/en-US/docs/Web/API/Window/crossOriginIsolated)时试用共享内存。
- 部署使用安全上下文并探测 [WebGPU](https://developer.mozilla.org/en-US/docs/Web/API/WebGPU_API)、适配器、设备上限和样式资源。设备不可用时仍提供表格、计算与导出，并说明绘图能力限制。记录实际缩减的点数、视口数和分辨率，性能测试禁止悄悄降级。浏览器多标签页和独立弹窗不承诺共用同一 GPU 设备。

## 6　绘制、地图与资源预算

| 生命周期 | 内容 | 更新策略 |
|---|---|---|
| 项目 | Float64 分析列、有效性位图、几何、空间索引、GPU 列与掩码 | 只上传需要的列，按数据集与字段版本复用；GPU 限制不足时分块 |
| 设备 | 管线、字形图集、网格、瓦片、选中缓冲 | 引用计数与按字节容量淘汰，保留当前帧在用资源 |
| 视图 | 坐标轴、直方图计数、相机、图例、标签位置 | 以视图规格、变量、时间、过滤和尺寸为键。静态底图缓存不包含选择版本 |
| 单次交互 | 选框、命中、delta、突出显示、统计摘要 | 合并移动事件；一次选区更新最多上传一次共享掩码。每个脏视图按需重绘 |

地图按底图、背景矢量、专题面线点、显式前景、标注、交互反馈排序。每层有源、CRS、样式、顺序、可见性、透明度、可拾取性与行映射。只向声明关联的图层传播选择。点用屏幕半径，面点击按最上层实际几何含洞判断，框选默认沿用已验证的中心点规则；旧版其他几何规则先由 M0 录制确定，差异以命名模式暴露。经纬度分析和显示投影分离，高精度坐标先在 CPU 端相对局部原点变换，再转 f32。

底图先抽象 TileSource、解码、样式和缓存。固定 MVT 仅用于回归，产品解析器需校验长度、坐标、资源上限及取消。M3 支持可配置的栅格和矢量来源，按 source/style/z/x/y/DPR 缓存，失败时保留可分析图层并显示归属。测试跨日期变更线、网络中断、过期相机响应、字体与瓦片边界。MapLibre 样式的支持范围以测试列出，MapLibre Native 可作独立对照，不作为共享内核前置依赖。

plots 共享比例尺、轴、分箱、图例、回归线、标记、选择命中和工具提示。每个 plot 通过 ViewSpec → 派生结果 → 绘图计划 → HitSet 工作。箱线图异常点、PCP 折线和散点矩阵复用 RowId，聚合柱维护反向行索引。3D 独立保留深度与相机，明确框选可见点或穿透点的规则。

设备丢失时保留 CPU 侧项目和 mask，递增 deviceEpoch，丢弃旧命令和回调，重建管线与所有活动 Surface，再上传最新快照。单个 Surface 失效优先局部重配。重复恢复失败进入显式降级并允许保存。Web 参考 [GPUDevice.lost](https://developer.mozilla.org/en-US/docs/Web/API/GPUDevice/lost)。关闭窗口和项目都需验证缓存、事件与任务不再持有已释放资源。
