//! Fixed-rate desktop driver. Input deadlines are independent of both GPU
//! completion and the renderer's DOM acknowledgement. When late, dispatch
//! only the newest preview due at this instant, never skip the final release.
use super::{enabled, App, Mode};
use serde::Serialize;
use serde_json::json;
use std::{
    env, fs,
    sync::mpsc,
    thread,
    time::{Duration, Instant},
};
use winit::event_loop::ActiveEventLoop;

#[derive(Serialize)]
struct Sample {
    i: usize,
    start: f64,
    submitted: f64,
    gpu: Option<f64>,
    copied: usize,
    dom: Option<f64>,
    count: usize,
    hash: u32,
    rev: u64,
    seq: usize,
    #[serde(skip)]
    flags: String,
}
// Register the callback before encoding any part of the next frame. This
// keeps the same "all submitted GPU work is complete" boundary as wait(),
// but lets the normal input path run while the GPU finishes the prior brush.
// Poll on a dedicated thread only while a submitted frame is outstanding.
struct FencePump {
    queue: wgpu::Queue,
    work: mpsc::SyncSender<usize>,
    permits: mpsc::Receiver<()>,
    completed: mpsc::Sender<(usize, Instant)>,
    worker: thread::JoinHandle<Vec<(usize, Instant)>>,
}
impl FencePump {
    fn new(device: wgpu::Device, queue: wgpu::Queue) -> Self {
        let (work, requests) = mpsc::sync_channel(2);
        let (release, permits) = mpsc::sync_channel(2);
        release.send(()).unwrap();
        release.send(()).unwrap();
        let (completed, stamps) = mpsc::channel();
        let worker = thread::spawn(move || {
            let mut results = Vec::new();
            for i in requests {
                let deadline = Instant::now() + Duration::from_secs(5);
                loop {
                    device.poll(wgpu::Maintain::Poll);
                    match stamps.recv_timeout(Duration::from_micros(200)) {
                        Ok((index, stamp)) => {
                            assert_eq!(index, i, "out-of-order GPU completion");
                            results.push((index, stamp));
                            release.send(()).unwrap();
                            break;
                        }
                        Err(mpsc::RecvTimeoutError::Timeout) => {
                            assert!(Instant::now() < deadline, "GPU did not finish frame {i}");
                        }
                        Err(e) => panic!("GPU completion channel closed: {e}"),
                    }
                }
            }
            results
        });
        Self {
            queue,
            work,
            permits,
            completed,
            worker,
        }
    }
    fn acquire(&self) {
        self.permits
            .recv_timeout(Duration::from_secs(5))
            .expect("GPU permit timeout");
    }
    fn track(&self, i: usize) {
        let completed = self.completed.clone();
        self.queue.on_submitted_work_done(move || {
            completed.send((i, Instant::now())).unwrap();
        });
        self.work.send(i).unwrap();
    }
    fn finish(self, samples: &mut [Sample], origin: Instant) {
        drop(self.work);
        let stamps = self.worker.join().expect("GPU completion worker");
        apply_stamps(samples, stamps, origin);
    }
}

fn apply_stamps(samples: &mut [Sample], stamps: Vec<(usize, Instant)>, origin: Instant) {
    assert_eq!(samples.len(), stamps.len(), "missing GPU completion");
    for (s, (i, stamp)) in samples.iter_mut().zip(stamps) {
        assert_eq!(s.i, i, "wrong GPU completion index");
        s.gpu = Some(millis(stamp.duration_since(origin + offset(i))));
    }
}

fn overlaps(first: &Sample, later: &Sample) -> bool {
    first.gpu.unwrap() > millis(offset(later.i) - offset(first.i)) + later.start
}

fn check_completions(samples: &[Sample]) {
    assert!(
        samples.windows(3).all(|w| !overlaps(&w[0], &w[2])),
        "three GPU frames in flight"
    );
    assert!(
        samples.iter().all(|s| s
            .gpu
            .is_some_and(|gpu| gpu >= s.submitted && s.submitted >= s.start)),
        "invalid GPU timeline"
    );
}

pub struct Replay {
    fences: Option<FencePump>,
    pub hetero: bool,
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
            fences: None,
            hetero: enabled("GEODA_HETERO") && enabled("GEODA_MULTI"),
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
            if !enabled("GEODA_LEGACY_DRAW") {
                let (device, queue) = self.gpu.replay_queue();
                r.fences = Some(FencePump::new(device, queue));
            }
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
            v.brush.scripted([x + 64., y + 48.]);
        }
        let [u, w] = endpoint(i);
        v.cursor = [x + u, y + w];
        let seq = self.seq;
        self.pointer(1, release);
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
            let mut output = json!({
                "legacyDraw":enabled("GEODA_LEGACY_DRAW"),
                "maxGpuInFlight": if r.samples.windows(2).any(|w|overlaps(&w[0],&w[1])) {2} else {1},
                "gpuCompletion":if enabled("GEODA_LEGACY_DRAW") {"wait"} else {"queue-callback"},
                "rows":bits.len(),"frames":r.frames,"dpr":2,"plot":[512,256],"windowIds":r.ids, "surfaces":self.views.iter().map(|v| {
                    let size=v.window.inner_size();
                    (format!("{:?}",v.kind),size.width,size.height)
                }).collect::<Vec<_>>(),
                "visible":!enabled("GEODA_OCCLUDED"),"maxPending":r.max_pending,"samples":r.samples,
                "final":selected,"bins":self.data.plot.counts().1,"statistics":self.data.plot.statistics()});
            if r.hetero {
                assert_eq!(self.views.len(), 23);
                assert!(r.samples.iter().all(|s| s.copied == 0));
                let views: Vec<_> = self.views.iter().map(|v| v.scene.spec).collect();
                let histograms: Vec<_> = self
                    .views
                    .iter()
                    .filter(|v| v.kind == crate::model::Kind::Histogram)
                    .map(|v| v.scene.validate(bits))
                    .collect();
                assert_eq!(histograms.len(), 7);
                output["views"] = json!(views);
                output["histograms"] = json!(histograms);
            }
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
            let frame = r.warmup;
            // Use the narrow end of the same trajectory in the extra
            // readback run. A wide selection saturates dense point maps.
            #[cfg(feature = "pixel-probe")]
            let frame = if frame == 0 && crate::probe::dump_stage(1) == Some("after-") {
                100
            } else {
                frame
            };
            self.stroke(frame, true, true);
            self.gpu.wait();
            self.replay.as_mut().unwrap().warmup += 1;
            self.next = Some(t + offset(1));
            return;
        }
        let r = self.replay.as_mut().unwrap();
        let origin = *r.origin.get_or_insert_with(|| {
            println!("PHASE measure");
            Instant::now()
        });
        // At most two strokes may be in flight. Wait before selecting the
        // due input so a GPU stall also counts towards the start latency.
        if let Some(fences) = &r.fences {
            fences.acquire();
        }
        let now = Instant::now();
        let next = r.samples.last().map_or(0, |s| s.i + 1);
        let i = due(now.duration_since(origin), next, r.frames);
        let t = origin + offset(i);
        let start = millis(now.duration_since(t));
        let released = i + 1 == r.frames;
        self.stroke(i, next == 0, released);
        let submitted = millis(t.elapsed());
        let gpu = if let Some(fences) = &self.replay.as_ref().unwrap().fences {
            fences.track(i);
            None
        } else {
            self.gpu.wait();
            Some(millis(t.elapsed()))
        };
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
            submitted,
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
            // No pause, output or success until every GPU callback has fired.
            if let Some(fences) = r.fences.take() {
                fences.finish(&mut r.samples, origin);
            }
            check_completions(&r.samples);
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

#[test]
fn gpu_completion_requires_exact_deadlines_not_submission_times() {
    let origin = Instant::now();
    let sample = |i| Sample {
        i,
        start: 1.,
        submitted: 3.,
        gpu: None,
        copied: 0,
        dom: Some(4.),
        count: 0,
        hash: 0,
        rev: 0,
        seq: 0,
        flags: String::new(),
    };
    // Frame 1 coalesced. A late callback for 0 still belongs to deadline 0.
    let mut samples = [sample(0), sample(2)];
    let stamps = vec![
        (0, origin + Duration::from_millis(21)),
        (2, origin + offset(2) + Duration::from_millis(9)),
    ];
    apply_stamps(&mut samples, stamps.clone(), origin);
    check_completions(&samples);
    assert_eq!(samples[0].gpu, Some(21.));
    assert!((samples[1].gpu.unwrap() - 9.).abs() < 1e-9);
    assert!(std::panic::catch_unwind(|| apply_stamps(&mut [sample(0)], vec![], origin)).is_err());
    assert!(
        std::panic::catch_unwind(|| apply_stamps(&mut [sample(0), sample(1)], stamps, origin))
            .is_err()
    );
    let mut backlog = [sample(0), sample(1), sample(2)];
    for s in &mut backlog {
        s.gpu = Some(40.);
    }
    assert!(std::panic::catch_unwind(|| check_completions(&backlog)).is_err());
    samples[0].gpu = Some(2.);
    assert!(std::panic::catch_unwind(|| check_completions(&samples)).is_err());
}
