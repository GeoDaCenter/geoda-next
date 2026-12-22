//! Sampling conventions shared with classic GeoDa maps and correlograms.
#[path = "special.rs"]
mod special;

const N: usize = 624;
pub struct LegacyDraws {
    state: [u32; N],
    index: usize,
    end: u64,
}
impl LegacyDraws {
    pub fn new(seed: u64, n: usize) -> Self {
        let mut state = [0; N];
        state[0] = seed as u32;
        for i in 1..N {
            let v = state[i - 1];
            state[i] = 1812433253u32
                .wrapping_mul(v ^ (v >> 30))
                .wrapping_add(i as u32);
        }
        Self {
            state,
            index: N,
            end: n.saturating_sub(1) as u64,
        }
    }
    fn word(&mut self) -> u32 {
        if self.index == N {
            for i in 0..N {
                let y = (self.state[i] & 0x80000000) | (self.state[(i + 1) % N] & 0x7fffffff);
                self.state[i] =
                    self.state[(i + 397) % N] ^ (y >> 1) ^ if y & 1 != 0 { 0x9908b0df } else { 0 };
            }
            self.index = 0;
        }
        let mut x = self.state[self.index];
        self.index += 1;
        x ^= x >> 11;
        x ^= (x << 7) & 0x9d2c5680;
        x ^= (x << 15) & 0xefc60000;
        x ^ (x >> 18)
    }
    pub fn slot(&mut self) -> usize {
        ((self.word() as u64 * self.end) >> 32) as usize
    }
}

/// Classic GeoDa SetNaturalBreaksCats for one period. A cut is the first
/// distinct value in the next class. Sample distinct cut indices within each
/// trial, with replacement across trials, and keep the first maximum GVF.
pub fn natural_breaks(sorted: &[f64], k: usize, seed: u32) -> Result<Vec<f64>, String> {
    let n = sorted.len();
    if n == 0 || !sorted.is_sorted() || sorted.iter().any(|x| !x.is_finite()) {
        return Err("Expected sorted finite values".into());
    }
    if !(2..=10).contains(&k) {
        return Err("Choose 2 to 10 categories".into());
    }
    let first: Vec<_> = (0..n)
        .filter(|&i| i == 0 || sorted[i] != sorted[i - 1])
        .collect();
    if first.len() <= k {
        return Ok(first[1..].iter().map(|&i| sorted[i]).collect());
    }
    let mut rng = LegacyDraws::new(seed as u64, first.len());
    let mut cuts = Vec::with_capacity(k - 1);
    let mut best = Vec::new();
    let mut loss = f64::INFINITY;
    let trials = (44_000_000 / n).clamp(10, 10_000);
    // Bound arithmetic for values whose squared deviations could overflow.
    let max = sorted[0].abs().max(sorted[n - 1].abs());
    let scaled;
    let values = if max > (f64::MAX / n as f64).sqrt() / 2. || max < 1e-150 {
        scaled = sorted.iter().map(|v| v / max).collect::<Vec<_>>();
        &scaled[..]
    } else {
        sorted
    };
    for _ in 0..trials {
        cuts.clear();
        while cuts.len() < k - 1 {
            let index = first[1 + rng.slot()];
            if !cuts.contains(&index) {
                cuts.push(index);
            }
        }
        cuts.sort_unstable();
        let mut start = 0;
        let mut sse = 0.;
        for end in cuts.iter().copied().chain(std::iter::once(n)) {
            let group = &values[start..end];
            let mean = group.iter().sum::<f64>() / group.len() as f64;
            sse += group.iter().map(|v| (v - mean) * (v - mean)).sum::<f64>();
            start = end;
        }
        if sse < loss {
            loss = sse;
            best.clone_from(&cuts);
        }
    }
    Ok(best.into_iter().map(|i| sorted[i]).collect())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn tied_values_are_indivisible() {
        let cuts = natural_breaks(&[1., 1., 2., 2., 5.], 5, 123456789).unwrap();
        assert_eq!(cuts, [2., 5.]);
        assert_eq!(natural_breaks(&[9., 9.], 2, 0).unwrap(), []);
        assert!(natural_breaks(&[3., 2.], 2, 0).is_err());
        assert!(natural_breaks(&[1., 2.], 11, 0).is_err());
    }
    #[test]
    fn original_draw_convention() {
        let mut mt = LegacyDraws::new(5489, 261);
        assert_eq!(
            [mt.word(), mt.word(), mt.word()],
            [3499211612, 581869302, 3890346734]
        );
        let mut mt = LegacyDraws::new(123456789, 261);
        let draws: Vec<_> = (0..10_000).map(|_| (mt.slot(), mt.slot())).collect();
        assert!(draws.iter().all(|(i, j)| *i < 260 && *j < 260));
        assert!(draws.iter().any(|(i, j)| i == j));
    }
}
