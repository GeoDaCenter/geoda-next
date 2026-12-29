//! Permutation streams shared by Moran diagnostics and local tests.
//! A fixed seed must reproduce the same sampled rows on native and Wasm builds.

/// Fold the smaller tail and include the observed statistic in the sample.
pub(crate) fn pseudo_p(count: usize, permutations: usize) -> f64 {
    (1 + count.min(permutations - count)) as f64 / (permutations + 1) as f64
}

// Reproduce AbstractCoordinator's contiguous CPU partitions. The stream starts
// at seed + first slot in each range, independent of the host thread count.
pub(crate) fn range_start(i: usize, n: usize, ranges: usize) -> bool {
    debug_assert!(ranges > 0 && n > 0 && i < n);
    let width = n / ranges;
    let edge = (n % ranges) * (width + 1);
    if i < edge {
        i % (width + 1) == 0
    } else {
        (i - edge) % width == 0
    }
}

// GeoDa uses Wang's integer hash over an incrementing u64 counter, scales
// by 2^-64 and rounds to the nearest slot in [0, n-1], endpoints included.
pub(crate) fn draw(mut x: u64, n: usize) -> usize {
    x = (!x).wrapping_add(x << 21);
    x = (x ^ (x >> 24)).wrapping_mul(265);
    x = (x ^ (x >> 14)).wrapping_mul(21);
    x = (x ^ (x >> 28)).wrapping_mul((1 << 31) + 1);
    (x as f64 * 5.421010862427522e-20 * (n - 1) as f64 + 0.5) as usize
}

/// Reusable scratch space for conditional permutations. A trial samples
/// eligible rows without replacement, always excluding the focal row.
pub(super) struct ConditionalSampler<'a> {
    eligible: &'a [bool],
    seed: u64,
    ranges: usize,
    seen: Vec<bool>,
    sample: Vec<usize>,
    counter: u64,
    draws_left: usize,
}

impl<'a> ConditionalSampler<'a> {
    pub(super) fn new(eligible: &'a [bool], seed: u64, ranges: usize) -> Self {
        Self {
            eligible,
            seed,
            ranges,
            seen: vec![false; eligible.len()],
            sample: Vec::new(),
            counter: seed,
            // Bound rejection work across the whole analysis, including sparse rows.
            draws_left: 600_000_000,
        }
    }

    /// Advance the stream even if the first row in a range is missing or isolated.
    pub(super) fn begin_row(&mut self, row: usize) {
        if range_start(row, self.eligible.len(), self.ranges) {
            self.counter = self.seed.wrapping_add(row as u64);
        }
    }

    /// Return slots in draw order. Consume them in reverse for GeoDaSet sums.
    pub(super) fn sample(&mut self, focal: usize, degree: usize) -> Option<&mut [usize]> {
        self.sample.clear();
        while self.sample.len() < degree {
            self.draws_left = self.draws_left.checked_sub(1)?;
            let slot = draw(self.counter, self.eligible.len());
            self.counter = self.counter.wrapping_add(1);
            if slot != focal && !self.seen[slot] && self.eligible[slot] {
                self.seen[slot] = true;
                self.sample.push(slot);
            }
        }
        for &slot in &self.sample {
            self.seen[slot] = false;
        }
        Some(&mut self.sample)
    }
}

// The global permutation experiment uses a different stream: Randik's
// subtractive generator and an index sort. Keep the legacy tie order.
pub(crate) struct Randik {
    state: [i64; 55],
    cursor: usize,
}

impl Randik {
    const MOD: i64 = 1_000_000_000;
    pub(crate) fn new(seed: u64) -> Self {
        // The original constructor narrows to int before taking -abs(seed).
        let mut state = [0; 55];
        let mut a = (161_803_398 - (seed as i32 as i64).abs().max(1)) % Self::MOD;
        state[0] = a;
        let mut b = 1;
        for k in 1..55 {
            state[(21 * k) % 55] = b;
            let d = a - b;
            a = b;
            b = if d < 0 { d + Self::MOD } else { d };
        }
        let mut out = Self { state, cursor: 0 };
        for _ in 0..4 * 55 {
            out.step(31);
        }
        out
    }
    fn step(&mut self, offset: usize) -> i64 {
        self.cursor = (self.cursor + 1) % 55;
        let x = self.state[self.cursor] - self.state[(self.cursor + offset) % 55];
        self.state[self.cursor] = if x < 0 { x + Self::MOD } else { x };
        self.state[self.cursor]
    }
    pub(crate) fn shuffle(
        &mut self,
        slots: &mut [usize],
        random: &mut [i64],
        undefined: &[bool],
        pos: &mut [usize],
    ) {
        for (i, (key, index)) in random.iter_mut().zip(slots.iter_mut()).enumerate() {
            *index = i;
            *key = self.step(21);
        }
        Self::sort(slots, random);
        // Keep undefined slots fixed in the same order as Randik::Perm.
        // A reverse lookup avoids rescanning a long permutation for each hole.
        for (i, &s) in slots.iter().enumerate() {
            pos[s] = i;
        }
        for (i, &hidden) in undefined.iter().enumerate() {
            if hidden {
                let j = pos[i];
                pos[slots[i]] = j;
                slots.swap(i, j);
                pos[i] = i;
            }
        }
    }

    // Equivalent to IndexSort. Recurse on the smaller half for bounded stack.
    fn sort(mut slots: &mut [usize], keys: &[i64]) {
        while slots.len() > 1 {
            let mut left = 0;
            let mut right = slots.len() as isize - 1;
            let pivot = keys[slots[(slots.len() - 1) / 2]];
            while (left as isize) <= right {
                while keys[slots[left]] < pivot {
                    left += 1;
                }
                while keys[slots[right as usize]] > pivot {
                    right -= 1;
                }
                if left as isize <= right {
                    slots.swap(left, right as usize);
                    left += 1;
                    right -= 1;
                }
            }
            let (a, b) = slots.split_at_mut(left);
            let a = &mut a[..(right + 1) as usize];
            if a.len() < b.len() {
                Self::sort(a, keys);
                slots = b;
            } else {
                Self::sort(b, keys);
                slots = a;
            }
        }
    }
}

#[cfg(test)]
mod tests {
    use super::{range_start, ConditionalSampler};

    #[test]
    fn conditional_draws_exclude_the_focal_row_and_only_reset_at_range_boundaries() {
        let eligible = [true, true, false, true, true, true];
        let mut sampler = ConditionalSampler::new(&eligible, 42, 2);
        sampler.begin_row(0);
        for _ in 0..2 {
            let mut slots = sampler.sample(0, 4).unwrap().to_vec();
            slots.sort_unstable();
            assert_eq!(slots, [1, 3, 4, 5]);
        }
        let counter = sampler.counter;
        sampler.begin_row(2);
        assert_eq!(sampler.counter, counter);
        sampler.begin_row(3);
        assert_eq!(sampler.counter, 45);
    }

    #[test]
    fn streams_have_the_same_bounds_as_abstract_coordinator() {
        for (n, ranges) in [(570usize, 6usize), (5, 6), (85, 1), (15, 4), (100, 19)] {
            let starts = (0..n)
                .filter(|&i| range_start(i, n, ranges))
                .collect::<Vec<_>>();
            let expected = (0..ranges.min(n))
                .map(|i| i * (n / ranges) + i.min(n % ranges))
                .collect::<Vec<_>>();
            assert_eq!(starts, expected);
        }
    }
}
