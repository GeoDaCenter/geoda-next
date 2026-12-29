# 模块接口与 Brush & Link 语义

[English](interfaces.en.md) · [文档首页](README.md)

[总览](README.md) · [架构](architecture.md) · [协作](delivery.md) · [验收](verification.md)

这里规定行为。[TypeScript 草案](contracts/protocol.ts)给出第一条跨端链路的消息形状，可立即用于 mock。M0 经主 Agent 签收后，由 Rust contracts 导出对外 schema，生成 TS 类型、运行时解码器和样例。每次重新生成后检查差异，届时以生成文件替换草案，避免两套定义长期漂移。二进制协议、项目格式和分析方法版本独立演进。

## 1　身份、精度与所有权

| 概念 | 不变量 |
|---|---|
| SessionId、DatasetId、epoch | 项目打开产生新会话。数据集结构或行序重建时提升 epoch，旧命令必须拒绝。活动数据集改变不能让旧窗口改写新表 |
| RowKey、RowSlot | RowKey 是数据集内稳定、唯一且非空的外部键。无可信主键时在导入时分配并保存。RowSlot 是当前 epoch 的连续内部索引。重排只改显示顺序。重载按键重新建索引，不能按同位置猜测 |
| ColumnId、TimeId、LayerId、ViewId | ID 与显示名分离。列有逻辑类型、单位、时间维、有效性位图和版本。缺失与零分开。空间图层持有来源、CRS、变换和可选行映射 |
| DataVersion、SelectionRevision、OrderRevision | 数据编辑、选区改变、表格排序分别推进。传输 u64 使用十进制字符串，禁用隐式 JS 数值比较。排序索引和页缓存均带版本 |
| WeightId、ResultId、JobId | 权重记录行键顺序哈希、构建参数、标准化、孤岛与版本。结果记录输入签名、方法版本、种子和缺失处理。任务可取消，结果发布前再次核对签名 |

分析列用 Float64，字符串和类别用字典或 UTF-8，缺失用独立 bitmap。几何使用坐标、环和要素偏移数组，允许一个要素多个部件。CPU 保持双精度，GPU 用局部 f32。计算只借用列或不可变快照。不同数据集之间只有显式、可验证的关联才传播选择。多对多、去重和未匹配行规则必须在关系上声明。第一版禁用隐式跨表关联。

## 2　内部 Rust 接口

以下为签名草案。共享类型在 contracts 中定义，存储和生命周期由各自模块实现。跨模块只暴露只读快照、带版本的输入和显式返回值。

```rust
// A 管理数据、选区与统计
trait DatasetReader {
    fn snapshot(&self, scope: &Scope) -> Result<DataSnapshot, Fault>;
    fn page(&self, q: &PageQuery) -> Result<PageBatch, Fault>;
}
trait SelectionReducer {
    fn apply(&mut self, intent: SelectionIntent, hits: HitSet) -> Result<ChangeSet, Fault>;
    fn snapshot(&self) -> SelectionSnapshot;
}
trait Analysis {
    fn run(&self, input: AnalysisInput, cancel: &CancelToken,
           progress: &mut dyn FnMut(Progress)) -> Result<AnalysisResult, Fault>;
}
// B 管理坐标变换、命中与绘图
trait Visualization {
    fn prepare(&mut self, data: &DataSnapshot, spec: &ViewSpec) -> Result<Scene, Fault>;
    fn hit_test(&self, transform: &Transform, shape: &BrushShape) -> Result<HitSet, Fault>;
    fn plan(&mut self, frame: &FrameSnapshot, dirty: DirtyFlags) -> Result<DrawPlan, Fault>;
}
trait Renderer {
    fn sync_selection(&mut self, change: &ChangeSet) -> Result<(), Fault>;
    fn draw(&mut self, targets: &[TargetPlan]) -> Result<Submission, Fault>;
}
// 主 Agent 持有唯一写入入口和任务调度器
trait Session {
    fn dispatch(&mut self, cmd: Command) -> Result<Commit, Fault>;
    fn drain_events(&mut self, sink: &mut dyn FnMut(Notice));
}
```

- **A → B**　DataSnapshot 包含 Scope、dataVersion、行索引、只读列和坐标。HitSet 含 scope、view、transformVersion 和去重后的槽集合。B 返回命中，A 决定如何修改选择。命中集合没有权限直接写数据。
- **A → 主 → B**　SelectionSnapshot 含 rev、selected、只读全量位图。ChangeSet 可附 fromRev、added 和 removed。发现差量不连续时重新取快照。绘图计划包含 geometryKey、transform、clip、style、layerOrder 和 revision，无平台窗口指针。
- **C → 主**　通过 GeoDaClient 提交用户意图。按页数据包含 RowKey、有效性、显示值、选中标记和页版本。表格发回键而非显示行号。分析请求采用受支持方法的判别联合。进度、取消和错误进入统一任务列表。
- **主 → 平台**　FileSource 由授权句柄提供限长分块，TileSource 返回 bytes、归属、缓存信息和取消结果。Native 与 Web 的异步实现留在 hosts。Analysis.run 只是计算内核，宿主负责把大工作调度到工作线程或 Worker，不能在 UI 回调里阻塞。

## 3　选择事务

一个数据集同时允许一个活动笔势。由调度器串行分配顺序，避免两路输入互相覆盖。每帧和每个异步结果都带输入版本，最终提交必须可追溯。

1. **Begin** 校验 scope、base、来源视图、变换版本和模式，保存鼠标按下时的掩码 S₀。第二个来源的冲突写入返回 Busy，读取和其他数据集仍可进行。
2. **Move** 只接收该笔势递增的 seq。把屏幕坐标按同一变换转成命中 H。replace = H，add = S₀ ∪ H，subtract = S₀ − H，toggle = S₀ △ H。每次用 S₀ 计算，拖回时不残留之前掠过的行。点选用按下时的 S₀，箱选按明确的箱边界查行表，最右箱包含最大值。
3. **Preview** 有变化才增加 rev，向活动视图广播同一不可变快照。中间移动可合并，旧统计结果和晚到的 GPU 回调不能覆盖较新版本。后台图标记 dirty，恢复首帧直接使用当前版本。UI 更新不得再次发出选择命令。
4. **End** 总是用最后位置重算，早期 Move 可以缺失。即使结果等于上次预览也要发送 final 通知，只在掩码改变时增加 rev。整段拖动只产生一条撤销记录。Cancel、焦点丢失、视图关闭或变换失效恢复 S₀，必要时增加 rev 并发送 final，不产生撤销项。
5. **独立命令**　clear 清空，invert 按整个行域取补集，undo 恢复上一条已提交选择并产生新修订。无效几何不参与地图命中，仍能被表格选中。仅改变过滤或时间不改变行域选择，分别报告全局选中数和视图可见选中数。反选可见行应作为另一个明确命令。旧版 transparency 事件单列为样式变更。

例如按 `[a,b,c,d,e]` 为槽顺序，初始选择 b、d。Shift 拖到 a、c 时为 `0x0f`，缩回 c 时为 `0x0e`。若表首行排序为 e，追加该行后应为 `0x1e`。详见[可执行用例](contracts/selection.test.ts)。位序采用低位在前，尾部未使用位清零。10 万行的 CPU 位图为 12,500 字节。第四版 GPU 掩码按每行 u32 为 400,000 字节，压缩上传需先实测；两者都只需一份项目内共享状态。

## 4　从一次输入到一帧

```mermaid
sequenceDiagram
  participant V as 原生窗口或 Web 视口
  participant R as Session 调度器
  participant A as 选择内核
  participant B as 共享绘图设备
  participant C as 工具栏与表格
  V->>R: begin / move / end
  R->>V: 按 transform 做命中
  V-->>R: HitSet
  R->>A: 事务 + HitSet
  A-->>R: ChangeSet + snapshot
  R->>B: 一次上传，按相同版本绘制脏视图
  R-->>C: 摘要和可见页失效
  B-->>R: submitted / queueDone / presented 若可测
  R-->>C: 版本仍匹配的分析结果
```

计时从输入意图被接受前开始。selectionCommitted、submitted、queueDone、presented 和 uiCommitted 分开记录。Desktop 合并多个 Surface 的同一轮提交，Web 在同一 canvas 绘制所有视口。每个 view 记录最近绘制版本，设备完成时按 (deviceEpoch, submissionId, viewId, rev) 校验。最终事件必须在合理超时内收敛，错过预览可计数，不得误报已呈现。

## 5　传输、容错与持久化

| 场景 | 协议约束 |
|---|---|
| 握手 | 先协商协议主版本、图形能力、视图上限、格式、最大页和消息大小。主版本不匹配停止并显示升级提示。应用启动、打开项目和关闭属于会话外控制面 |
| 桌面管道 | 首版建议单连接双向帧，4 字节小端长度加 1 字节种类和负载，长度包括种类。控制 JSON 最多 64 KiB，二进制分块每块最多 4 MiB。先验长再分配，半包缓存、粘包拆分、越界断开。stderr 只放诊断 |
| Web | 直接调用同一 GeoDaClient，平台适配器接 Wasm 和 Worker。复用命令含义和错误码，省去桌面管道封包。页面和任务数据按页传递，避免逐行跨 JS 边界 |
| 可靠性 | request 在会话内幂等；同 ID 不同负载拒绝。用有界重放缓存和单调请求号，已淘汰旧号拒绝重放。回复表示命令已处理，绘制完成单独报告。按 scope 维护事件 cursor，在合并预览后分配，发现间断请求 snapshot |
| 二进制 | 页描述带 scope、order、rev、schema、行数、总长度和 binary ID。只允许同会话读取并按块释放。排序后的迟到页丢弃；超长行选择分批暂存、一次原子提交。M1 先限制操作规模并明确报错 |
| 重连 | 重开同一存活 Session 时请求快照。进程丢失后用项目快照和日志恢复并分配新 session。未确认的写入不得自动重放。冷启动失败保留原文件 |
| 文件 | 新格式先用版本化 manifest 加数据／权重／样式引用。含来源哈希、列和行键、CRS、参数、时间、图层与视图配置。选择可选保存为键集合；不保存 GPU 资源、文件授权或令牌。桌面先临时写入、验证后替换；浏览器下载新文件。旧 gda 首期只读导入并列出未迁移字段 |

JobStamp 的键来自所有真正影响输入的字段。全表 OLS 不因刷选而重算；选中子样本 OLS 必须带 selection rev。空样本、常数自变量或秩亏返回带原因的未定义值，不把 NaN 塞进 JSON。置换任务另存 RNG 算法、分流规则和有效置换次数。关闭项目后所有任务完成回调按 session 校验并丢弃。
