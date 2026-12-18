mod base;
mod gpu;
mod model;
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
struct App {
    data: Data,
    base: Base,
    gpu: Gpu,
    views: Vec<View>,
    bench: bool,
    scatter: bool,
    next: Option<Instant>,
    i: usize,
    n: usize,
    masks: Option<std::fs::File>,
    area: [i32; 4],
    mods: ModifiersState,
    initial: Vec<u8>,
    rev: usize,
}
impl App {
    fn open(&mut self, el: &ActiveEventLoop, k: Kind) {
        let i = self.views.len() as i32;
        let [x, y, w, h] = self.area;
        let (x, y, w, h) = if self.bench {
            (x + 288 * (i % 6), y + 90 + 234 * (i / 6), 285, 199)
        } else {
            let a = w / 2;
            let b = (h - 90) / 2;
            (
                x + a * (i % 2) + 20 * (i / 4),
                y + 90 + b * ((i / 2) % 2) + 20 * (i / 4),
                a - 6,
                b - 38,
            )
        };
        let attrs = Window::default_attributes()
            .with_title(format!("{} · Points {:02}", k.title(), i + 1))
            .with_inner_size(LogicalSize::new(w, h))
            .with_min_inner_size(LogicalSize::new(175, 140))
            .with_position(LogicalPosition::new(x, y))
            .with_window_level(if self.bench || enabled("GEODA_SMOKE") {
                WindowLevel::AlwaysOnTop
            } else {
                WindowLevel::Normal
            });
        let window = el.create_window(attrs).unwrap();
        self.views
            .push(self.gpu.view(window, k, &self.data, &self.base));
    }
    fn render(&mut self) -> usize {
        self.gpu
            .render(&mut self.views, &self.data, &self.base, self.bench)
    }
    fn notify(&mut self) {
        self.rev += 1;
        println!(
            "GEODA_STATS {} {} {} {} {}",
            self.rev,
            self.data.rows.len(),
            self.data.count,
            self.data.plot.statistics()[6],
            self.data.calls
        );
    }
    fn link(&mut self) -> usize {
        self.notify();
        self.gpu.upload(&self.data);
        self.render()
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
        self.data.select(k, l, a, b, None, false);
        let drawn = self.link();
        let submit = start.elapsed().as_secs_f64() * 1000.;
        self.gpu.wait();
        let queue = start.elapsed().as_secs_f64() * 1000.;
        assert_eq!(drawn, 24);
        self.check();
        if self.i >= 6 {
            let frame = serde_json::json!({"t":self.i-6,"source":k.title().to_lowercase(),"selected":self.data.count,"submit":submit,"queue":queue,"drawn":drawn});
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
    fn pointer(&mut self, i: usize, released: bool) {
        let v = &mut self.views[i];
        let Some(a) = v.anchor else { return };
        let b = v.cursor;
        if released {
            v.anchor = None
        }
        let click = (b[0] - a[0]).hypot(b[1] - a[1]) < 3.;
        if click && !released {
            return;
        }
        if click {
            self.data.change(&self.initial)
        }
        self.data.select(
            v.kind,
            v.layout,
            a,
            b,
            self.mods.shift_key().then_some(&self.initial),
            click,
        );
        self.link();
    }
}
impl ApplicationHandler<String> for App {
    fn resumed(&mut self, el: &ActiveEventLoop) {
        if !self.views.is_empty() {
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
            for k in [Kind::Map, Kind::Scatter, Kind::Histogram] {
                self.open(el, k)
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
            self.tick(el)
        }
        if let Some(t) = self.next {
            el.set_control_flow(ControlFlow::WaitUntil(t))
        }
    }
    fn user_event(&mut self, el: &ActiveEventLoop, msg: String) {
        if msg == "EXIT" {
            el.exit();
            return;
        }
        if self.bench {
            return;
        }
        match msg.as_str() {
            "CLEAR" | "INVERT" => {
                let bits: Vec<_> = self
                    .data
                    .plot
                    .selection()
                    .iter()
                    .map(|b| if msg == "CLEAR" { 0 } else { 1 - b })
                    .collect();
                self.data.change(&bits);
                self.link();
            }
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
            "TEST_BIN" | "TEST_MAP" | "TEST_SCATTER" if enabled("GEODA_SMOKE") => {
                let i = match msg.as_str() {
                    "TEST_BIN" => 2,
                    "TEST_MAP" => 0,
                    _ => 1,
                };
                let v = &mut self.views[i];
                let l = v.layout;
                self.initial = self.data.plot.selection().to_vec();
                v.anchor = Some(l.point([0.26, 0.22]));
                v.cursor = l.point([if i == 2 { 0.34 } else { 0.59 }, 0.66]);
                self.pointer(i, true);
                assert_eq!(
                    self.data.count,
                    self.data.plot.counts().1.iter().sum::<u32>() as usize
                );
                if i == 2 {
                    assert_eq!(self.data.count, self.data.plot.counts().0[2] as usize)
                }
                self.gpu.wait();
                assert!(self.views.iter().all(|v| v.native_id() > 0));
            }
            _ => (),
        }
    }
    fn window_event(&mut self, el: &ActiveEventLoop, id: WindowId, e: WindowEvent) {
        let Some(i) = self.views.iter().position(|v| v.window.id() == id) else {
            return;
        };
        let v = &mut self.views[i];
        if matches!(e, WindowEvent::CloseRequested) {
            self.views.remove(i);
            if self.bench || self.views.is_empty() {
                el.exit()
            }
            return;
        }
        if self.bench {
            return;
        }
        match e {
            WindowEvent::RedrawRequested => {
                self.gpu
                    .render(std::slice::from_mut(v), &self.data, &self.base, false);
            }
            WindowEvent::Resized(_) | WindowEvent::ScaleFactorChanged { .. } => {
                v.configure(&self.gpu, &self.data, &self.base);
                v.window.request_redraw()
            }
            WindowEvent::ModifiersChanged(m) => self.mods = m.state(),
            WindowEvent::CursorMoved { position, .. } => {
                let p = position.to_logical::<f32>(v.window.scale_factor());
                v.cursor = [p.x, p.y];
                self.pointer(i, false)
            }
            WindowEvent::MouseInput {
                button: MouseButton::Left,
                state,
                ..
            } => {
                if state == ElementState::Pressed {
                    self.initial = self.data.plot.selection().to_vec();
                    v.anchor = Some(v.cursor)
                } else {
                    self.pointer(i, true)
                }
            }
            WindowEvent::MouseInput {
                button: MouseButton::Right,
                state: ElementState::Pressed,
                ..
            } if v.kind == Kind::Map => {
                v.layer = !v.layer;
                v.configure(&self.gpu, &self.data, &self.base);
                v.window.request_redraw();
            }
            WindowEvent::MouseWheel { delta, .. } if v.kind == Kind::Map => {
                let dy = match delta {
                    MouseScrollDelta::LineDelta(_, y) => y * 10.,
                    MouseScrollDelta::PixelDelta(p) => p.y as f32,
                };
                let z = (v.camera[2] * (dy * 0.006).exp()).clamp(0.7, 24.);
                for j in 0..2 {
                    v.camera[j] += (v.cursor[j] - v.layout.size[j] * 0.5 - v.camera[j])
                        * (1. - z / v.camera[2])
                }
                v.camera[2] = z;
                v.configure(&self.gpu, &self.data, &self.base);
                v.window.request_redraw();
            }
            WindowEvent::KeyboardInput { event, .. }
                if event.state == ElementState::Pressed
                    && event.logical_key == Key::Named(NamedKey::Escape) =>
            {
                self.user_event(el, "CLEAR".into())
            }
            _ => (),
        }
    }
}
fn main() {
    let dir = PathBuf::from(env::args_os().nth(1).unwrap());
    let bench = enabled("GEODA_RUST_BENCH");
    let el = EventLoop::<String>::with_user_event().build().unwrap();
    let proxy = el.create_proxy();
    std::thread::spawn(move || {
        for line in io::stdin().lock().lines().map_while(Result::ok) {
            if proxy.send_event(line).is_err() {
                return;
            }
        }
        let _ = proxy.send_event("EXIT".into());
    });
    let area = serde_json::from_str(&env::var("GEODA_AREA").unwrap()).unwrap();
    let data = Data::load(&dir.join("Points.geojson"));
    let base = Base::load(&dir, data.extent);
    let gpu = Gpu::new(&data);
    let mut app = App {
        data,
        base,
        gpu,
        views: vec![],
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
        initial: vec![],
        rev: 0,
    };
    el.run_app(&mut app).unwrap()
}
