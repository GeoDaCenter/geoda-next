//! Indexable SplitMix64 streams. Each trace probe can start at its original
//! offset independent of scheduling and the number of workers.
pub(super) struct Stream(u64);
impl Stream {
    const STEP: u64 = 0x9e3779b97f4a7c15;
    pub fn at(seed: u64, offset: usize) -> Self {
        Self(seed.wrapping_add(Self::STEP.wrapping_mul(offset as u64)))
    }
    pub fn next(&mut self) -> u64 {
        self.0 = self.0.wrapping_add(Self::STEP);
        let mut z = self.0;
        z = (z ^ (z >> 30)).wrapping_mul(0xbf58476d1ce4e5b9);
        z = (z ^ (z >> 27)).wrapping_mul(0x94d049bb133111eb);
        z ^ (z >> 31)
    }
}

/// At most four simultaneous scratch sets and 64 MiB of additional
/// worker scratch. A failed thread allocation falls back to local work.
pub(super) fn ordered<T: Send>(
    count: usize,
    scratch: usize,
    f: impl Fn(usize) -> T + Sync,
) -> Vec<T> {
    #[cfg(not(target_arch = "wasm32"))]
    if scratch >= 128 * 1024 && count > 1 {
        let workers = std::thread::available_parallelism()
            .map_or(1, usize::from)
            .min(4)
            .min(1 + (64 << 20) / scratch)
            .min(count);
        if workers > 1 {
            let step = count.div_ceil(workers);
            let batch = |start| (start..count.min(start + step)).map(&f).collect::<Vec<_>>();
            return std::thread::scope(|scope| {
                let children = (step..count)
                    .step_by(step)
                    .map(|start| {
                        let run = &batch;
                        (
                            start,
                            std::thread::Builder::new().spawn_scoped(scope, move || run(start)),
                        )
                    })
                    .collect::<Vec<_>>();
                let mut out = batch(0);
                for (start, handle) in children {
                    out.extend(match handle {
                        Ok(h) => h.join().unwrap_or_else(|e| std::panic::resume_unwind(e)),
                        Err(_) => batch(start),
                    });
                }
                out
            });
        }
    }
    let _ = scratch;
    (0..count).map(f).collect()
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn preserves_serial_probe_order_and_bits() {
        let mut serial = Stream::at(7919, 0);
        let expected: Vec<_> = (0..13 * 4099).map(|_| serial.next()).collect();
        let actual = ordered(13, 4099 * 32, |i| {
            let mut stream = Stream::at(7919, 4099 * i);
            (0..4099).map(|_| stream.next()).collect::<Vec<_>>()
        });
        assert_eq!(actual.concat(), expected);
    }
}
