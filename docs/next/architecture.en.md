# Architecture and resource ownership

[Documentation](README.en.md) · [简体中文](architecture.md)

Desktop and web each open a local project session. Both compile the [Rust core](../../crates/core/src/lib.rs) and use [shared React components](../../apps/shared). Each host owns its file access, event loop and rendering resources. To transfer a session, [save and reopen the project](projects.en.md).

```mermaid
flowchart TD
  Desktop[Electron toolbar and table] <--> Main[Main process and preload]
  Main <--> Native[Rust native host]
  Native --> Windows[winit windows and wgpu surfaces]
  Web[React web workspace] <--> Worker[Web Worker and Wasm]
  Web --> Canvas[WebGPU canvas and viewports]
  Native --> Core[Shared Rust source]
  Worker --> Core
  Core --> Data[Project, geometry and selection]
  Core --> Analysis[Classification, weights and models]
```

## Follow a selection

A map hit resolves to rows in the active layer. The session commits one selection and publishes its revision. The table maps row keys through the display order. Each chart uses its own variables and camera to highlight those same observations. A sorted table, filtered chart or derived result must preserve the route back to the source keys. See the [transaction rules](interfaces.en.md).

Each layer retains its data, weights, time groups and view settings. Check the layer identity and version before accepting delayed reads. Switching between identically named layers must never apply a response to the wrong layer.

## Where changes belong

| Responsibility | Current entry points | What to check |
|---|---|---|
| Data, analysis and persistence | [Core](../../crates/core/src) · [Bindings](../../bindings) | Use the same inputs in native Rust and Wasm. Preserve nulls and stable keys. |
| Native windows and rendering | [Event loop](../../hosts/native/src/main.rs) · [GPU](../../hosts/native/src/gpu.rs) · [Basemap](../../hosts/native/src/base.rs) | Share resources across surfaces. Resize, close and recreate one window while another stays interactive. |
| Desktop shell | [Main process](../../apps/desktop/main.cjs) · [Toolbar](../../apps/desktop/toolbar.tsx) | Keep privileged file handling behind the host boundary. Validate IPC at runtime. |
| Web | [Worker](../../apps/web/worker.ts) · [Renderer](../../apps/web/renderer.ts) | Test device availability, resizing, hidden tabs, worker restart and offline reload. |
| Shared controls | [TypeScript](typescript.md) · [Shared views](../../apps/shared) | Retain per-window variables, legends and camera settings. Try both languages. |

## Resource lifecycle

Keep immutable columns and geometry shared where possible. Invalidate derived buffers when data, transforms or classifications change. Separate selection updates from expensive geometry uploads. Draw only active surfaces and refresh a restored view at the latest revision. Release subscriptions and per-window targets on close. Count live surfaces, cached buffers and process memory across repeated cycles.

Retain double precision for analysis. Transform to local coordinates before sending single-precision geometry to the GPU. Test boundaries, holes, multipart features, tile seams, labels, fallback glyphs and scale changes. A successful draw submission alone cannot confirm a visible highlight. Compare readbacks and visible windows separately.

The original [migration plan](delivery.en.md) proposed separate contracts, I/O, analysis, renderer and runtime crates. These are design boundaries. The current [workspace manifest](../../Cargo.toml) lists the crates that exist today. Use [verification criteria](verification.en.md) to evaluate changes against the earlier prototype.
