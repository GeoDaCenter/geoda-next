//! Fixed-rate desktop driver. Input deadlines are independent of both GPU
//! completion and the renderer's DOM acknowledgement. When late, dispatch
//! only the newest preview due at this instant, never skip the final release.
use super::{enabled, App, Mode};
use serde::Serialize;
use serde_json::json;
use std::{
    env, fs,
    time::{Duration, Instant},
};
use winit::event_loop::ActiveEventLoop;

#[derive(Serialize)]
struct Sample {
    i: usize,
    start: f64,
    gpu: f64,
    copied: usize,
    dom: Option<f64>,
    count: usize,
    hash: u32,
    rev: u64,
    seq: usize,
    #[serde(skip)]
    flags: String,
}
pub struct Replay {
    frames: usize,
    warmup: usize,
    origin: Option<Instant>,
    samples: Vec<Sample>,
    max_pending: usize,
    confirmed: usize,
    paused: bool,
    ids: Vec<isize>,
}
fn offset(i: usize) -> Duration {
    Duration::from_secs_f64(i as f64 / 60.)
}
fn due(elapsed: Duration, next: usize, frames: usize) -> usize {
    next.max((elapsed.as_secs_f64() * 60.) as usize)
        .min(frames - 1)
}
fn millis(d: Duration) -> f64 {
    d.as_secs_f64() * 1000.
}
fn endpoint(i: usize) -> [f32; 2] {
    [(160 + 3 * (i % 200).abs_diff(100)) as f32, 192.]
}
fn digest(bits: &[u8]) -> u32 {
    bits.iter()
        .enumerate()
        .filter(|(_, bit)| **bit != 0)
        .fold(2166136261u32, |h, (i, _)| {
            (h ^ i as u32).wrapping_mul(16777619)
        })
}
impl Replay {
    pub fn new() -> Self {
        let frames = env::var("GEODA_FRAMES").map_or(3600, |s| s.parse().unwrap());
        assert!((1..=3600).contains(&frames));
        Self {
            frames,
            warmup: 0,
            origin: None,
            max_pending: 0,
            confirmed: 0,
            paused: false,
            samples: Vec::with_capacity(frames),
            ids: Vec::new(),
        }
    }
    fn finished(&self) -> bool {
        self.samples.last().is_some_and(|s| s.i + 1 == self.frames)
    }
}
impl App {
    fn verify_surfaces(&mut self) {
        let multi = enabled("GEODA_MULTI");
        assert_eq!(self.views.len(), if multi { 23 } else { 3 });
        assert_eq!(self.data.rows.len(), 100000);
        let mut ids = vec![];
        for v in &self.views {
            let id = v.window_number(!enabled("GEODA_OCCLUDED"));
            assert!(
                id > 0 && !ids.contains(&id),
                "expected distinct, visible native windows"
            );
            assert_ne!(v.window.is_minimized(), Some(true));
            assert_eq!(v.window.scale_factor(), 2.);
            assert_eq!(
                v.window.inner_size(),
                if multi && ids.len() != 1 {
                    winit::dpi::PhysicalSize::new(570, 398)
                } else {
                    winit::dpi::PhysicalSize::new(1168, 656)
                }
            );
            ids.push(id);
        }
        assert!(!self.views[0].layer);
        assert_eq!(self.views[1].layout.scale, [512., 256.]);
        let r = self.replay.as_mut().unwrap();
        if r.ids.is_empty() {
            r.ids = ids;
        } else {
            assert_eq!(ids, r.ids);
        }
    }
    pub fn ack(&mut self, msg: &str, received: Instant) {
        let (_, suffix) = msg.split_once(' ').unwrap();
        let (sequence, flags) = suffix.split_once(' ').unwrap();
        let sequence: usize = sequence.parse().unwrap();
        let r = self.replay.as_mut().unwrap();
        if sequence == 1 && r.ids.is_empty() {
            assert_eq!(flags, "0".repeat(100));
            self.verify_surfaces();
            println!("PHASE ready");
            self.next = Some(Instant::now() + Duration::from_millis(600));
            return;
        }
        if sequence <= 7 {
            return;
        }
        let j = r
            .samples
            .binary_search_by_key(&sequence, |s| s.seq)
            .expect("unknown table sequence");
        let s = &mut r.samples[j];
        assert_eq!(s.flags, flags, "stale DOM flags for sequence {sequence}");
        assert!(s.dom.is_none(), "duplicate DOM sequence");
        s.dom = Some(millis(
            received.duration_since(r.origin.unwrap() + offset(s.i)),
        ));
        r.confirmed = j + 1;
        if s.i + 1 == r.frames {
            r.paused = true;
            self.verify_surfaces();
            println!("PHASE pause");
            self.next = Some(Instant::now() + Duration::from_millis(3200));
        }
    }
    fn stroke(&mut self, i: usize, begin: bool, release: bool) {
        let v = &mut self.views[1];
        let [x, y] = v.layout.origin;
        if begin {
            let store = &mut self.data.table.store;
            store.begin(store.revision(), Mode::Replace).unwrap();
            v.anchor = Some([x + 64., y + 48.]);
        }
        let [u, w] = endpoint(i);
        v.cursor = [x + u, y + w];
        let seq = self.seq;
        self.pointer(1, release);
        self.gpu.wait();
        assert_eq!(self.seq, seq + 1);
    }
    pub fn replay_tick(&mut self, el: &ActiveEventLoop) {
        let r = self.replay.as_ref().unwrap();
        if r.paused {
            self.next = None;
            let bits = self.data.table.store.bits();
            assert!(!self.data.table.store.is_active());
            assert_eq!(self.data.plot.selection(), bits);
            let selected: Vec<_> = bits
                .iter()
                .enumerate()
                .filter_map(|(i, &b)| (b != 0).then_some(i))
                .collect();
            let output = json!({
                "rows":bits.len(),"frames":r.frames,"dpr":2,"plot":[512,256],"windowIds":r.ids, "surfaces":self.views.iter().map(|v| {
                    let size=v.window.inner_size();
                    (format!("{:?}",v.kind),size.width,size.height)
                }).collect::<Vec<_>>(),
                "visible":!enabled("GEODA_OCCLUDED"),"maxPending":r.max_pending,"samples":r.samples,
                "final":selected,"bins":self.data.plot.counts().1,"statistics":self.data.plot.statistics()});
            fs::write(
                env::var("GEODA_OUTPUT").unwrap(),
                serde_json::to_vec(&output).unwrap(),
            )
            .unwrap();
            el.exit();
            return;
        }
        assert!(!r.finished(), "final table acknowledgement timed out");
        if r.warmup < 6 {
            if r.warmup == 0 {
                println!("PHASE warmup");
            }
            let t = Instant::now();
            self.stroke(r.warmup, true, true);
            self.replay.as_mut().unwrap().warmup += 1;
            self.next = Some(t + offset(1));
            return;
        }
        let r = self.replay.as_mut().unwrap();
        let origin = *r.origin.get_or_insert_with(|| {
            println!("PHASE measure");
            Instant::now()
        });
        let now = Instant::now();
        let next = r.samples.last().map_or(0, |s| s.i + 1);
        let i = due(now.duration_since(origin), next, r.frames);
        let t = origin + offset(i);
        let start = millis(now.duration_since(t));
        let released = i + 1 == r.frames;
        self.stroke(i, next == 0, released);
        let gpu = millis(t.elapsed());
        let store = &self.data.table.store;
        let bits = store.bits();
        assert_eq!(
            store.count(),
            self.data.plot.counts().1.iter().sum::<u32>() as usize
        );
        let flags = bits[..100]
            .iter()
            .map(|b| if *b == 1 { '1' } else { '0' })
            .collect();
        let r = self.replay.as_mut().unwrap();
        r.samples.push(Sample {
            i,
            start,
            gpu,
            copied: self.gpu.last_copies.get(),
            dom: None,
            count: store.count(),
            hash: digest(bits),
            seq: self.seq,
            rev: store.revision(),
            flags,
        });
        r.max_pending = r.max_pending.max(r.samples.len() - r.confirmed);
        self.next = Some(if released {
            Instant::now() + Duration::from_secs(5)
        } else {
            origin + offset(i + 1)
        });
        self.verify_surfaces();
    }
}

#[test]
fn deadlines_coalesce_and_release() {
    assert_eq!(due(Duration::ZERO, 0, 3600), 0);
    assert_eq!(due(Duration::from_millis(123), 5, 3600), 7);
    assert_eq!(due(Duration::from_secs(110), 5, 3600), 3599);
    assert_eq!(endpoint(0), [460., 192.]);
    assert_eq!(endpoint(3599), [457., 192.]);
    assert_eq!(
        digest(&[1, 0, 1]),
        (2166136261u32.wrapping_mul(16777619) ^ 2).wrapping_mul(16777619)
    );
}
