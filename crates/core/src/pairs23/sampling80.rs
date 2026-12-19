//! Boost-compatible MT19937 for the legacy GeoDa correlogram draw only.
//! MakeCorrRandSamp samples ordered pairs with replacement via
//! floor(U * (n-1)). This excludes row n-1 and permits self-pairs.
//! Keep it explicitly opt-in. The default samples unique unordered pairs.
const N: usize = 624;
pub(super) struct LegacyDraws {
    state: [u32; N],
    index: usize,
    end: u64,
}
impl LegacyDraws {
    pub(super) fn new(seed: u64, n: usize) -> Self {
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
            end: (n - 1) as u64,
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
    pub(super) fn slot(&mut self) -> usize {
        ((self.word() as u64 * self.end) >> 32) as usize
    }
}
#[cfg(test)]
mod tests {
    use super::*;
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
