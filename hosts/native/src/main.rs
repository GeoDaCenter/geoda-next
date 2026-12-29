mod base;
mod map_bar;
mod map_legend;
mod map_tree;
mod brush;
mod gpu;
#[cfg(feature = "window-probe")]
mod lifecycle;
#[cfg(feature = "window-probe")]
mod pan_probe;
mod model;
mod polygon;
mod session;
mod sustained;
use geoda_plot_core::selection::Mode;
use serde_json::json;
#[cfg(feature = "pixel-probe")]
mod probe;
use base::Base;
use gpu::{Gpu, View};
use model::{Data, Kind};
use std::{
    collections::HashSet,
    env,
    io::{self, BufRead, Write},
    path::PathBuf,
    time::{Duration, Instant},
};
use winit::{
    application::ApplicationHandler,
    dpi::{LogicalPosition, LogicalSize},
    event::{ElementState, MouseButton, MouseScrollDelta, WindowEvent},
    event_loop::{ActiveEventLoop, ControlFlow, EventLoop},
    keyboard::{Key, ModifiersState, NamedKey},
    window::{Window, WindowId, WindowLevel},
};
fn enabled(key: &str) -> bool {
    env::var(key).as_deref() == Ok("1")
}
// Electron uses the operation to release its file-open state and display
// the correct dialog. Parse the envelope only on errors, since even an
// invalid command body can still have a valid operation tag.
fn dispatch_command(
    line: &str,
    run: impl FnOnce(session::Command) -> Result<(), String>,
) -> Result<(), serde_json::Value> {
    #[derive(serde::Deserialize)]
    struct Envelope {
        op: String,
    }
    serde_json::from_str(line)
        .map_err(|e| e.to_string())
        .and_then(run)
        .map_err(|error| {
            let envelope = serde_json::from_str::<Envelope>(line).ok();
            let op = match envelope.as_ref().map(|e| e.op.as_str()) {
                Some(
                    op @ ("applydata" | "open" | "save" | "layer" | "analyze" | "clear_analysis"),
                ) => op,
                _ => "command",
            };
            json!({"op": op, "error": error})
        })
}

#[test]
fn failed_commands_retain_the_operation_for_electron() {
    for (op, line) in [
        ("open", r#"{"op":"open","path":"test.gdan"}"#),
        ("save", r#"{"op":"save","path":"test.gdan","epoch":"1"}"#),
        (
            "layer",
            r#"{"op":"layer","epoch":"1","edit":{"action":"up"}}"#,
        ),
    ] {
        let err = dispatch_command(line, |_| Err("Busy".into())).unwrap_err();
        assert_eq!(err, json!({"op":op,"error":"Busy"}));
        let malformed = json!({"op":op}).to_string();
        let err =
            dispatch_command(&malformed, |_| panic!("invalid command dispatched")).unwrap_err();
        assert_eq!(err["op"], op);
        assert!(err["error"].as_str().is_some_and(|s| !s.is_empty()));
        dispatch_command(line, |_| Ok(())).unwrap();
    }
    let err = dispatch_command("{", |_| panic!("invalid JSON dispatched")).unwrap_err();
    assert_eq!(err["op"], "command");
}

type AnalysisResult = Result<Box<geoda_plot_core::analysis::ResultSet>, String>;
enum Event {
    Analyzed(u64, AnalysisResult),
    DeviceLost(u64),
    Line(String, Instant),
    Loaded(Result<Box<(Data, bool, bool)>, String>),
}
struct App {
    data: Data,
    base: Base,
    gpu: Gpu,
    generation: u64,
    views: Vec<View>,
    study_views: bool,
    sql_view: bool,
    bench: bool,
    scatter: bool,
    next: Option<Instant>,
    i: usize,
    n: usize,
    masks: Option<std::fs::File>,
    area: [i32; 4],
    mods: ModifiersState,
    proxy: winit::event_loop::EventLoopProxy<Event>,
    analysis_job: Option<std::sync::Arc<std::sync::atomic::AtomicBool>>,
    loading: bool,
    start_empty: bool,
    seq: usize,
    epoch: u64,
    page_keys: Vec<String>,
    replay: Option<sustained::Replay>,
}
impl App {
    fn update_cursor(&self, i: usize) {
        use geoda_plot_core::map_navigation::MapTool;
        let v = &self.views[i];
        v.window.set_cursor(if v.legend.on_edge(v.cursor) {
            winit::window::CursorIcon::EwResize
        } else if v.legend.contains(v.cursor) {
            if v.legend.tree.contains(v.cursor) || v.legend.item(v.cursor).is_some(){winit::window::CursorIcon::Pointer}else{winit::window::CursorIcon::Grab}
        } else if map_bar::on_status(v.kind,v.cursor[1],v.layout.size[1],&self.data) {
            if map_bar::status_hit(v.cursor[0],v.layout.size[0],&self.data).is_some(){winit::window::CursorIcon::Pointer}
            else {winit::window::CursorIcon::Default}
        } else if v.cursor[1]<map_bar::height(v.kind) {
            if map_bar::hit(v.cursor,v.layout.size[0],&self.data).is_some() {winit::window::CursorIcon::Pointer}
            else {winit::window::CursorIcon::Default}
        } else if v.brush.pan.is_some() {
            winit::window::CursorIcon::Grabbing
        } else if v.kind.is_map() && (v.brush.space || brush::pan_shortcut(self.mods)) {
            winit::window::CursorIcon::Grab
        } else if v.kind.is_map() && self.data.map_tool != MapTool::Select {
            use winit::window::CursorIcon;
            match self.data.map_tool {
                MapTool::Pan if v.brush.navigation.is_some()=>CursorIcon::Grabbing,
                MapTool::Pan=>CursorIcon::Grab,
                MapTool::ZoomOut=>CursorIcon::ZoomOut,
                _=>CursorIcon::ZoomIn,
            }
        } else if v.brush.movable(v.layout, v.cursor) {
            winit::window::CursorIcon::Move
        } else {
            winit::window::CursorIcon::Default
        });
    }

    // Three maps and the original scatter on top, two plots below.
    // Leave the lower-right half to the existing Electron table.
    fn spatial_bounds(&self, k: Kind) -> (i32, i32, i32, i32) {
        let [x, y, w, h] = self.area;
        let cell = match k {
            Kind::Map => 0,
            Kind::Cluster => 1,
            Kind::Significance => 2,
            Kind::Scatter => 3,
            Kind::Histogram => 4,
            Kind::Moran => 5,
        };
        let width = w / 4;
        let height = (h - 90) / 2;
        (
            x + width * (cell % 4),
            y + 90 + height * (cell / 4),
            (width - 6).max(175),
            (height - 38).max(140),
        )
    }
    fn spatial_views(&mut self, el: &ActiveEventLoop) {
        if self.data.analysis.is_none() || self.data.table.store.is_active() {
            return;
        }
        if !self.views.iter().any(|v| v.kind.is_spatial()) {
            for i in 0..self.views.len() {
                let kind = self.views[i].kind;
                if self.views[..i].iter().any(|v| v.kind == kind) {
                    continue;
                }
                let (x, y, w, h) = self.spatial_bounds(kind);
                let v = &mut self.views[i];
                let _ = v.window.request_inner_size(LogicalSize::new(w, h));
                v.window.set_outer_position(LogicalPosition::new(x, y));
                v.configure(&self.gpu, &self.data, &self.base);
            }
        }
        for kind in [Kind::Moran, Kind::Cluster, Kind::Significance] {
            if let Some(v) = self.views.iter().find(|v| v.kind == kind) {
                v.window.set_minimized(false);
                v.window.focus_window();
            } else {
                self.open(el, kind);
            }
        }
        self.link();
    }

    fn selected_slots(&self) -> Vec<usize> {
        self.data
            .table
            .store
            .bits()
            .iter()
            .enumerate()
            .filter_map(|(i, &b)| (b != 0).then_some(i))
            .collect()
    }
    fn open(&mut self, el: &ActiveEventLoop, k: Kind) {
        let i = self.views.len() as i32;
        let [x, y, w, h] = self.area;
        let (x, y, w, h) = if k.is_spatial() {
            self.spatial_bounds(k)
        } else if self.bench {
            (x + 288 * (i % 6), y + 90 + 234 * (i / 6), 285, 199)
        } else if self.replay.is_some() && enabled("GEODA_MULTI") {
            let (width, height) = if i == 1 { (584, 328) } else { (285, 199) };
            (
                x + (w / 6) * (i % 6),
                y + 90 + (h - 90) / 4 * (i / 6),
                width,
                height,
            )
        } else if self.replay.is_some() {
            (
                x + (w / 2) * (i % 2),
                y + 90 + (h - 90) / 2 * (i / 2),
                584,
                328,
            )
        } else {
            let a = w / 2;
            let b = (h - 90) / 2;
            (
                x + a * (i % 2) + 20 * (i / 4),
                y + 90 + b * ((i / 2) % 2) + 20 * (i / 4),
                a - 6,
                if i == 0 && map_bar::height(k) > 0. {
                    // Keep the first map tall enough for the left legend, like the web panel.
                    ((a - 6) * 78 / 100).min(h - 138).max(180)
                } else { b - 38 },
            )
        };
        let attrs = Window::default_attributes()
            .with_theme(self.base.window_theme())
            .with_title(self.data.title(k, i as usize))
            .with_inner_size(LogicalSize::new(w, h))
            .with_min_inner_size(if map_bar::height(k)>0. {LogicalSize::new(342,185)} else {LogicalSize::new(175,140)})
            .with_position(LogicalPosition::new(x, y))
            .with_window_level(
                if self.bench || self.replay.is_some() || enabled("GEODA_SMOKE") {
                    WindowLevel::AlwaysOnTop
                } else {
                    WindowLevel::Normal
                },
            );
        let window = el.create_window(attrs).unwrap();
        self.views
            .push(self.gpu.view(window, k, &self.data, &self.base));
        let varied = self.replay.as_ref().is_some_and(|r| r.hetero);
        if self.replay.is_some() && (k == Kind::Map || varied) {
            let v = self.views.last_mut().unwrap();
            if k == Kind::Map {
                v.layer = false;
            }
            if varied {
                v.scene = model::Scene::replay(i as usize, k, &self.data.rows);
            }
            v.configure(&self.gpu, &self.data, &self.base);
        }
    }
    fn rebuild(&mut self) {
        assert!(
            !self.bench && self.replay.is_none(),
            "device lost during performance measurement"
        );
        self.generation += 1;
        let gpu = Gpu::new(&self.data);
        gpu.watch(self.proxy.clone(), self.generation);
        if self.data.table.store.is_active() {
            self.data.table.store.cancel().unwrap();
        }
        self.views = self
            .views
            .drain(..)
            .map(|v| gpu.restore(v, &self.data, &self.base))
            .collect();
        self.gpu = gpu;
        self.link();
    }
    fn render(&mut self) -> usize {
        self.gpu.render(
            &mut self.views,
            &mut self.data,
            &self.base,
            self.bench,
            false,
        )
    }
    fn notify(&mut self) {
        self.seq += 1;
        let d = &self.data;
        if enabled("GEODA_MAP_BAR") {
            let slope = d.plot.statistics()[6];
            for (i, v) in self.views.iter().enumerate() {
                if v.kind == Kind::Scatter {
                    let mut title = format!("{} · {} × {}", d.title(v.kind, i), d.theme.y, d.theme.x);
                    if slope.is_finite() {
                        title.push_str(&format!(" · Selected OLS {slope:.4}"));
                    }
                    v.window.set_title(&title);
                }
            }
        }
        let mut stats = json!({"seq":self.seq,"epoch":self.epoch.to_string(),"rev":d.table.store.revision().to_string(),
            "selected":d.table.store.count(),"rows":d.rows.len(),"slope":d.plot.statistics()[6],"calls":d.calls,
            "analysisId":d.analysis.as_ref().map(|a|a.id()),"hasAnalysis":d.analysis.is_some(),
            "undo":d.table.store.can_undo(),"project":d.metadata(),"name":d.name,"x":d.theme.x,"y":d.theme.y,"theme":d.theme.metadata()});
        stats["mapAlphaDefault"] = json!(self.base.map_alpha);
        if d.base_style.is_some_and(|s|s.source.online()) && d.basemap() {
            if let Some(view) = self.views.iter().find(|v| v.kind == Kind::Map) {
                let [w,h] = view.layout.size;
                stats["mapViewport"] = json!([w,h,view.layout.scale[0]/d.camera[2]]);
            }
            stats["tiles"]=json!(if self.base.has_frame(d.camera) {"ready"}else{"offline"});
        }
        if let Some(slots)=d.neighbor_slots() {
            stats["neighborCount"]=json!(slots.len());
        }
        if stats["project"].get("associations").is_some() {
            stats["associationCounts"]=d.association_counts();
        }
        if let Some(counts) = d.theme.box_counts(d.table.store.bits()) {
            stats["legendCounts"] = json!(counts);
        }
        if d.analysis.is_some() || self.study_views || self.sql_view {
            stats["selectedSlots"] = json!(self.selected_slots());
        }
        if !self.page_keys.is_empty() {
            let flags = d
                .table
                .flags(&self.page_keys)
                .expect("page keys belong to this dataset");
            stats["pageFlags"] = json!({"keys": self.page_keys, "flags":flags});
        }
        println!("GEODA_STATS {stats}");
    }
    fn link(&mut self) -> usize {
        let mask = self.data.table.store.bits();
        if self.replay.as_ref().is_some_and(|r| r.hetero) {
            let mut charts = self.views.iter_mut().filter(|v| v.kind == Kind::Histogram);
            let series = std::array::from_fn(|_| &mut charts.next().unwrap().scene);
            model::Scene::update(series, self.data.plot.selection(), mask);
        }
        self.gpu.upload(&self.data);
        let drawn = self.gpu.render(
            &mut self.views,
            &mut self.data,
            &self.base,
            self.bench,
            true,
        );
        if enabled("GEODA_LINK_TEST") {
            self.gpu.wait();
            let d = &self.data;
            let keys: Vec<_> = d
                .table
                .dataset()
                .keys
                .iter()
                .zip(d.table.store.bits())
                .filter_map(|(k, b)| (*b != 0).then_some(k))
                .collect();
            let mut layouts = serde_json::Map::new();
            for v in &self.views {
                layouts.insert(v.kind.title().into(),json!({"origin":v.layout.origin,"scale":v.layout.scale,"dpi":v.window.scale_factor()}));
            }
            assert_eq!(drawn, self.views.len());
            let strict = !enabled("GEODA_TEST_OCCLUDED");
            let windows: Vec<_> = self.views.iter().map(|v| v.window_number(strict)).collect();
            let diagnostic = d.analysis.as_ref().filter(|_| d.rows.len() == 85);
            assert_eq!(d.plot.selection(), d.table.store.bits());
            println!(
                "GEODA_LINK {}",
                json!({"windows":windows,"moranRows":diagnostic.map(|a|&a.moran_rows),
                  "clusterColors":diagnostic.map(|a|&a.cluster_colors),
                  "significanceColors":diagnostic.map(|a|&a.significance_colors),
                  "keys":keys,"bins":d.plot.counts().1,"drawn":drawn,"layouts":layouts,"statistics":d.plot.statistics(),"total":d.plot.counts().0,"colors":if d.rows.len()==85 {Some(&d.theme.colors)}else{None}})
            );
        }
        if self.replay.is_some() {
            assert_eq!(drawn, self.views.len());
        }
        self.notify();
        drawn
    }
    fn test_windows(&self) -> bool {
        // Both --smoke and --link-test set GEODA_SMOKE. Occluded runs still
        // require visible, distinct native windows with nonzero IDs.
        let strict = !(enabled("GEODA_SMOKE") && enabled("GEODA_TEST_OCCLUDED"));
        let ids: HashSet<_> = self.views.iter().map(|v| v.window_number(strict)).collect();
        ids.len() == self.views.len() && !ids.contains(&0)
    }
    fn check(&self) {
        assert_eq!(self.views.len(), 24);
        let mut ids = HashSet::new();
        for v in &self.views {
            let id = v.native_id();
            assert!(
                id > 0 && ids.insert(id),
                "not 24 distinct visible macOS windows: {id}"
            );
            assert_eq!(v.window.scale_factor(), 2.);
            assert_eq!(
                v.window.inner_size(),
                winit::dpi::PhysicalSize::new(570, 398)
            );
            assert_eq!(v.layout.size, [285., 199.]);
        }
    }
    fn tick(&mut self, el: &ActiveEventLoop) {
        if self.i == self.n + 6 {
            self.check();
            self.next = None;
            el.exit();
            return;
        }
        self.check();
        if self.i == 0 {
            let ids: Vec<_> = self
                .views
                .iter()
                .map(|v| v.native_id().to_string())
                .collect();
            eprintln!(
                "WINDOWS native=24 legacy=0 client=285x199 scale=2.0 rows={} ids={}",
                self.data.rows.len(),
                ids.join(",")
            );
            eprintln!("PHASE warmup");
        }
        if self.i == 6 {
            eprintln!("PHASE measure")
        }
        let v = &self.views[self.i % 2];
        let k = v.kind;
        let l = v.layout;
        let u = (self.i * 7 % 31) as f32 / 50. + if self.scatter { 0.000122 } else { 0. };
        let (a, b) = (l.point([u, 0.21]), l.point([u + 0.34, 0.79]));
        let start = Instant::now();
        let hits = self.data.hits(k, l, a, b, false);
        self.data.calls += 1;
        let store = &mut self.data.table.store;
        store.apply(store.revision(), Mode::Replace, &hits).unwrap();
        let drawn = self.link();
        let submit = start.elapsed().as_secs_f64() * 1000.;
        self.gpu.wait();
        let queue = start.elapsed().as_secs_f64() * 1000.;
        assert_eq!(drawn, 24);
        self.check();
        if self.i >= 6 {
            let frame = serde_json::json!({"t":self.i-6,"source":k.title().to_lowercase(),"selected":self.data.table.store.count(),"submit":submit,"queue":queue,"drawn":drawn});
            eprintln!("FRAME {frame}");
            self.masks
                .as_mut()
                .unwrap()
                .write_all(self.data.plot.selection())
                .unwrap();
        }
        self.i += 1;
        if self.i == self.n + 6 {
            eprintln!("PASS windows=24 frames={}", self.n);
            eprintln!("PHASE done");
            self.next = Some(Instant::now() + Duration::from_millis(3200));
        } else {
            // Approximate the native benchmark's display-paced replay. Do not
            // include the inter-brush interval in queue latency.
            self.next = Some(start + Duration::from_micros(33333));
        }
    }
}
impl ApplicationHandler<Event> for App {
    fn resumed(&mut self, el: &ActiveEventLoop) {
        if self.start_empty || !self.views.is_empty() {
            return;
        }
        #[cfg(feature = "window-probe")]
        if enabled("GEODA_WINDOW_PROBE") {
            self.probe_windows(el, "1");
            return;
        }
        if self.bench {
            for i in 0..24 {
                self.open(
                    el,
                    if !self.scatter && i % 2 == 0 {
                        Kind::Map
                    } else {
                        Kind::Scatter
                    },
                )
            }
        } else {
            let count = if self.replay.is_some() && enabled("GEODA_MULTI") {
                23
            } else {
                3
            };
            for i in 0..count {
                self.open(el, [Kind::Map, Kind::Scatter, Kind::Histogram][i % 3])
            }
        }
        self.link();
        self.gpu.wait();
        if self.bench {
            eprintln!("PHASE idle");
            self.next = Some(Instant::now() + Duration::from_millis(1800))
        }
    }
    fn about_to_wait(&mut self, el: &ActiveEventLoop) {
        if self.next.is_some_and(|t| Instant::now() >= t) {
            if self.replay.is_some() {
                self.replay_tick(el)
            } else {
                self.tick(el)
            }
        }
        if let Some(t) = self.next {
            el.set_control_flow(ControlFlow::WaitUntil(t))
        }
    }
    fn user_event(&mut self, el: &ActiveEventLoop, event: Event) {
        let msg = match event {
            Event::DeviceLost(generation) => {
                if self.generation == generation {
                    self.rebuild();
                }
                return;
            }
            Event::Line(msg, received) => {
                if self.replay.is_some() && msg.starts_with("DOM ") {
                    self.ack(&msg, received);
                    return;
                }
                msg
            }
            Event::Analyzed(epoch, result) => {
                self.finish_analysis(epoch, result);
                return;
            }
            Event::Loaded(result) => {
                self.loading = false;
                match result {
                    Ok(pair) => {
                        let (d, add, overlay) = *pair;
                        if self.start_empty {
                            self.start_empty = false;
                            self.data = d;
                            if self.data.table.dataset().epsg != 0 {
                                self.open(el, Kind::Map);
                            }
                            self.refresh(true);
                        } else if let Err(e) = self.install(d, add, overlay) {
                            println!("GEODA_ERROR {}", json!({"op":"open","error":e}));
                        }
                    }
                    Err(e) => println!("GEODA_ERROR {}", json!({"op":"open","error":e})),
                }
                return;
            }
        };
        if msg == "EXIT" {
            el.exit();
            return;
        }
        #[cfg(feature = "window-probe")]
        if enabled("GEODA_WINDOW_PROBE") {
            self.probe_windows(el, &msg);
            return;
        }
        if self.bench {
            return;
        }
        match msg.as_str() {
            #[cfg(feature = "window-probe")]
            "TEST_PAN" if self.start_empty => self.probe_pan(el),
            #[cfg(feature = "window-probe")]
            s if s.starts_with("TEST_LAYERS") => self.probe_layers(el,s),
            s if s.starts_with('{') => {
                if let Err(error) = dispatch_command(s, |cmd| self.command(cmd)) {
                    println!("GEODA_ERROR {error}");
                }
            }
            "CANCEL_ANALYSIS" => {
                if let Some(cancel) = &self.analysis_job {
                    cancel.store(true, std::sync::atomic::Ordering::Relaxed);
                }
            }
            "SPATIAL_REPORT" => {
                let summary = self.data.analysis.as_ref().map(|a| {
                    let mut value = a.summary();
                    value["selected"] = json!(self.selected_slots());
                    value
                });
                println!("GEODA_ANALYSIS {}", json!(summary));
            }
            "SPATIAL_VIEWS" => self.spatial_views(el),
            "MAP" | "SCATTER" | "HISTOGRAM" => {
                self.open(
                    el,
                    match msg.as_str() {
                        "MAP" => Kind::Map,
                        "SCATTER" => Kind::Scatter,
                        _ => Kind::Histogram,
                    },
                );
                self.render();
                println!("GEODA_OPEN {} {}", msg, self.views.len())
            }
            s if s.starts_with("TEST_BRUSH ") && enabled("GEODA_LINK_TEST") => self.test_brush(s),
            "TEST_DEVICE" if enabled("GEODA_LINK_TEST") => {
                let ids: Vec<_> = self.views.iter().map(|v| v.window.id()).collect();
                self.rebuild();
                assert!(self.views.iter().map(|v| v.window.id()).eq(ids));
            }
            "TEST_VISIBLE" if enabled("GEODA_LINK_TEST") => {
                if matches!(self.views.len(), 3 | 6) && self.test_windows() {
                    println!("GEODA_VISIBLE");
                }
            }
            "TEST_BIN" | "TEST_MAP" | "TEST_SCATTER" | "TEST_MORAN" | "TEST_CLUSTER"
            | "TEST_SIGNIFICANCE"
                if enabled("GEODA_SMOKE") =>
            {
                let kind = match msg.as_str() {
                    "TEST_BIN" => Kind::Histogram,
                    "TEST_MAP" => Kind::Map,
                    "TEST_MORAN" => Kind::Moran,
                    "TEST_CLUSTER" => Kind::Cluster,
                    "TEST_SIGNIFICANCE" => Kind::Significance,
                    _ => Kind::Scatter,
                };
                let i = self
                    .views
                    .iter()
                    .position(|v| v.kind == kind)
                    .expect("missing tested view");
                let v = &mut self.views[i];
                let l = v.layout;
                self.data
                    .table
                    .store
                    .begin(self.data.table.store.revision(), Mode::Replace)
                    .unwrap();
                v.brush.scripted(l.point([0.26, 0.22]));
                v.cursor = l.point([if kind == Kind::Histogram { 0.34 } else { 0.59 }, 0.66]);
                if kind.is_map() && enabled("GEODA_LINK_TEST") {
                    // Exercise the current viewport including restored camera and shared extent.
                    let center = l.point([self.data.camera[0], self.data.camera[1]]);
                    // Only the main map reserves space for the sidebar and toolbars.
                    let [width, height] = l.size;
                    let top = map_bar::height(kind);
                    let viewport_center = if top > 0. {
                        let left = map_legend::panel_width(width, self.data.legend_width);
                        let bottom = map_bar::status_height(kind, &self.data);
                        [(width + left) * 0.5, (height + top - bottom) * 0.5]
                    } else {
                        [width * 0.5, height * 0.5]
                    };
                    for j in 0..2 {
                        assert!(
                            (center[j] - viewport_center[j]).abs() < 0.01,
                            "stale map camera"
                        );
                    }
                    let [x, y] = model::project([2.35, 48.855]);
                    let [a, b, w, h] = self.data.extent;
                    v.cursor = l.point([((x - a) / w) as f32, ((y - b) / h) as f32]);
                    v.brush.scripted(v.cursor);
                }
                self.pointer(i, true);
                assert_eq!(
                    self.data.table.store.count(),
                    self.data.plot.counts().1.iter().sum::<u32>() as usize
                );
                if kind == Kind::Histogram {
                    assert_eq!(
                        self.data.table.store.count(),
                        self.data.plot.counts().0[2] as usize
                    )
                }
                self.gpu.wait();
                assert!(self.test_windows());
            }
            _ => (),
        }
    }
    fn window_event(&mut self, el: &ActiveEventLoop, id: WindowId, e: WindowEvent) {
        let Some(i) = self.views.iter().position(|v| v.window.id() == id) else {
            return;
        };
        // Synthetic replay owns the gesture until its scheduled release.
        // A physical cursor crossing the scatter must not emit a second,
        // untagged preview. Keep actual redraw, resize and close events.
        if self.replay.is_some()
            && matches!(
                e,
                WindowEvent::Focused(_)
                    | WindowEvent::CursorMoved { .. }
                    | WindowEvent::MouseInput { .. }
                    | WindowEvent::KeyboardInput { .. }
                    | WindowEvent::MouseWheel { .. }
            )
        {
            return;
        }
        if matches!(
            e,
            WindowEvent::Focused(false)
                | WindowEvent::CloseRequested
                | WindowEvent::Resized(_)
                | WindowEvent::ScaleFactorChanged { .. }
                | WindowEvent::MouseWheel { .. }
        ) {
            self.cancel(i);
        }
        let v = &mut self.views[i];
        if matches!(e, WindowEvent::CloseRequested) {
            self.views.remove(i);
            if self.bench || (self.views.is_empty() && !enabled("GEODA_MAP_BAR")) {
                el.exit()
            }
            return;
        }
        if self.bench {
            return;
        }
        match e {
            WindowEvent::RedrawRequested => {
                if v.legend.dirty {
                    v.repaint_legend(&self.gpu, &self.data, &self.base);
                }
                if let Some(camera) = v.brush.pan {
                    let saved = std::mem::replace(&mut self.data.camera, camera);
                    v.preview_pan(&self.gpu, &self.data, &self.base);
                    self.data.camera = saved;
                }
                self.gpu.render(
                    std::slice::from_mut(v),
                    &mut self.data,
                    &self.base,
                    false,
                    false,
                );
            }
            WindowEvent::Resized(_) | WindowEvent::ScaleFactorChanged { .. } => {
                v.configure(&self.gpu, &self.data, &self.base);
                v.window.request_redraw();
                if v.kind == Kind::Map && self.data.basemap() { self.notify(); }
            }
            WindowEvent::Focused(false) => {
                self.mods = ModifiersState::empty();
                v.brush.space = false;
                if v.legend.end_resize() || v.legend.dragging.take().is_some() {
                    v.legend.dirty = true;
                    v.window.request_redraw();
                }
                if v.kind.is_map() { self.update_cursor(i); }
            }
            WindowEvent::KeyboardInput { event, .. }
                if v.kind.is_map() && event.logical_key == Key::Named(NamedKey::Space) =>
            {
                v.brush.space = event.state == ElementState::Pressed;
                self.update_cursor(i);
            }
            WindowEvent::ModifiersChanged(m) => {
                self.mods = m.state();
                if v.kind.is_map() { self.update_cursor(i); }
            }
            WindowEvent::CursorMoved { position, .. } => {
                let p = position.to_logical::<f32>(v.window.scale_factor());
                v.cursor = [p.x, p.y];
                if v.legend.resizing() {
                    v.legend.resize_to(p.x,v.layout.size);
                    v.window.request_redraw();
                    return;
                }
                if v.legend.dragging.is_some() {
                    v.legend.move_to(v.cursor,v.layout.size);
                    v.window.set_cursor(winit::window::CursorIcon::Grabbing);
                    v.window.request_redraw();
                    return;
                }
                self.update_cursor(i);
                self.pointer(i, false)
            }
            WindowEvent::MouseInput {
                button: MouseButton::Left,
                state,
                ..
            } => {
                if state == ElementState::Released && v.legend.end_resize() {
                    if self.data.legend_width != v.legend.width || self.data.legend_position != v.legend.position {
                        self.data.legend_width = v.legend.width;
                        self.data.legend_position = v.legend.position;
                        // Refit once, after release, keeping the world camera unchanged.
                        v.preview_pan(&self.gpu,&self.data,&self.base);
                        v.window.request_redraw();
                        self.notify();
                    }
                    return;
                }
                if state == ElementState::Released && v.legend.dragging.take().is_some() {
                    if self.data.legend_position != v.legend.position {
                        self.data.legend_position = v.legend.position;
                        self.notify();
                    }
                    return;
                }
                if state == ElementState::Pressed {
                    if v.legend.on_edge(v.cursor) {
                        v.legend.begin_resize(v.cursor,v.layout.size);
                        v.window.request_redraw();
                        return;
                    }
                    if v.legend.contains(v.cursor) {
                        if v.legend.tree.contains(v.cursor) {
                            let (action,index) = v.legend.tree.hit(v.cursor);
                            match action {
                                "toggle" => {
                                    v.legend.tree.collapsed = !v.legend.tree.collapsed;
                                    v.legend.dirty = true;
                                    v.window.request_redraw();
                                }
                                "layerOptions" | "layers" => {
                                    println!("GEODA_MAP_TOOL {}", json!({
                                        "epoch":self.epoch.to_string(),"id":action,"index":index
                                    }));
                                }
                                "" => (),
                                _ => {
                                    let Some(layer) = self.data.layers.get(index) else {return};
                                    let value = if action=="visible" {json!(!layer.visible)} else {json!(null)};
                                    let edit = geoda_plot_core::project::Edit { action:action.into(), index, value };
                                    if let Err(error) = self.command(session::Command::Layer {epoch:self.epoch.to_string(),edit}) {
                                        println!("GEODA_ERROR {}",json!({"op":"layer","error":error}));
                                    }
                                }
                            }
                            return;
                        }
                        let index=v.legend.item(v.cursor);
                        let double=v.legend.press(v.cursor);
                        if double || index.is_some() {
                            println!("GEODA_MAP_TOOL {}",json!({"epoch":self.epoch.to_string(),"id":if double{"legendOptions"}else{"legendClick"},"index":index}));
                        }
                        return;
                    }
                    if map_bar::on_status(v.kind,v.cursor[1],v.layout.size[1],&self.data) {
                        if let Some(id)=map_bar::status_hit(v.cursor[0],v.layout.size[0],&self.data) {
                            println!("GEODA_MAP_TOOL {}",json!({"epoch":self.epoch.to_string(),"id":id,
                                "base":self.data.table.store.revision().to_string()}));
                        }
                        return;
                    }
                    if v.cursor[1]<map_bar::height(v.kind) {
                        if let Some(id)=map_bar::hit(v.cursor,v.layout.size[0],&self.data) {
                            println!("GEODA_MAP_TOOL {}",json!({"epoch":self.epoch.to_string(),"id":id}));
                        }
                        return;
                    }
                    let mode = if self.mods.alt_key() {
                        Mode::Subtract
                    } else if self.mods.super_key() || self.mods.control_key() {
                        Mode::Toggle
                    } else if self.mods.shift_key() {
                        Mode::Add
                    } else {
                        Mode::Replace
                    };
                    self.press(i, mode);
                } else {
                    self.pointer(i, true)
                }
            }
            WindowEvent::MouseInput {
                button: MouseButton::Right,
                state: ElementState::Pressed,
                ..
            } => {
                if v.legend.contains(v.cursor) {
                    if v.legend.tree.contains(v.cursor) {
                        let tree = &v.legend.tree;
                        let (_,index) = tree.hit(v.cursor);
                        let id = if v.cursor[1] < tree.rect[1]+tree.head {"layers"} else {"layerOptions"};
                        println!("GEODA_MAP_TOOL {}",json!({"epoch":self.epoch.to_string(),"id":id,"index":index}));
                    } else {
                        println!("GEODA_MAP_TOOL {}",json!({"epoch":self.epoch.to_string(),"id":"legendOptions","index":v.legend.item(v.cursor)}));
                    }
                    return;
                }
                self.selection_menu(i);
            }
            WindowEvent::MouseWheel { delta, .. } if v.kind.is_map() => {
                if v.cursor[1]<map_bar::height(v.kind) {return;}
                let dy = match delta {
                    MouseScrollDelta::LineDelta(_, y) => y * 10.,
                    MouseScrollDelta::PixelDelta(p) => p.y as f32,
                };
                if map_bar::on_status(v.kind,v.cursor[1],v.layout.size[1],&self.data) {return;}
                if v.legend.contains(v.cursor) {
                    if v.legend.tree.contains(v.cursor) {
                        v.legend.tree.scroll(dy);
                        v.legend.dirty = true;
                    } else {
                        v.legend.scroll(dy);
                    }
                    v.window.request_redraw();
                    return;
                }
                if self.data.table.store.is_active() {
                    return;
                }
                let camera = gpu::zoom_camera(self.data.camera, v.layout, v.cursor, dy, self.data.camera_bounds(), self.data.min_zoom());
                if camera != self.data.camera {
                    self.reset_brushes();
                    self.data.camera = camera;
                    self.refresh_maps();
                }
            }
            WindowEvent::KeyboardInput { event, .. }
                if event.state == ElementState::Pressed
                    && event.logical_key == Key::Named(NamedKey::Escape) =>
            {
                self.escape(i);
            }
            _ => (),
        }
    }
}
fn main() {
    // One short-lived request, before starting winit or opening any project.
    if env::args_os().nth(1).as_deref() == Some(std::ffi::OsStr::new("--grid-output")) {
        let result = env::args().nth(2).ok_or_else(|| "Missing grid request".to_string())
            .and_then(|s| serde_json::from_str(&s).map_err(|e| e.to_string()))
            .and_then(geoda_plot_core::dataset::shape_tools::standalone_grid);
        let reply = result.unwrap_or_else(|e| json!({"error":e}));
        let _ = serde_json::to_writer(io::stdout().lock(), &reply);
        return;
    }
    let dir = PathBuf::from(env::args_os().nth(1).unwrap());
    let bench = enabled("GEODA_RUST_BENCH");
    let el = EventLoop::<Event>::with_user_event().build().unwrap();
    let proxy = el.create_proxy();
    std::thread::spawn(move || {
        for line in io::stdin().lock().lines().map_while(Result::ok) {
            if proxy.send_event(Event::Line(line, Instant::now())).is_err() {
                return;
            }
        }
        let _ = proxy.send_event(Event::Line("EXIT".into(), Instant::now()));
    });
    let area = serde_json::from_str(&env::var("GEODA_AREA").unwrap()).unwrap();
    let sample = if bench
        || enabled("GEODA_SUSTAINED")
        || (enabled("GEODA_SMOKE") && !enabled("GEODA_LINK_TEST"))
    {
        "Points.geojson"
    } else {
        "Guerry.geojson"
    };
    let data = model::load(&dir.join(sample)).expect("bundled demo");
    let base = Base::load(&data);
    let gpu = Gpu::new(&data);
    let mut app = App {
        data,
        base,
        gpu,
        generation: 0,
        views: vec![],
        study_views: false,
        sql_view: false,
        bench,
        scatter: enabled("GEODA_SCATTER_ONLY"),
        next: None,
        i: 0,
        n: if enabled("GEODA_LONG_BRUSH") { 360 } else { 60 },
        masks: bench.then(|| {
            std::fs::File::create(PathBuf::from(env::var("GEODA_TRIAL").unwrap()).join("masks.bin"))
                .unwrap()
        }),
        area,
        mods: ModifiersState::empty(),
        proxy: el.create_proxy(),
        analysis_job: None,
        loading: false,
        start_empty: enabled("GEODA_START_EMPTY"),
        seq: 0,
        epoch: std::env::var("GEODA_INITIAL_EPOCH").ok().and_then(|v|v.parse().ok()).unwrap_or(1),
        page_keys: Vec::new(),
        replay: enabled("GEODA_SUSTAINED").then(sustained::Replay::new),
    };
    app.gpu.watch(app.proxy.clone(), app.generation);
    el.run_app(&mut app).unwrap()
}
