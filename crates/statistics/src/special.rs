//! The Special calculator uses the same MT engine as the classic map
//! sampler. Reconstruct equal-area ziggurat strips from the two base
//! widths, instead of keeping a host-specific distribution or lookup file.
use super::LegacyDraws;
use std::sync::OnceLock;

struct Strips<const N: usize> {
    x: [f64; N],
    y: [f64; N],
}

impl<const N: usize> Strips<N> {
    fn build(base: f64, tail: f64, gaussian: bool) -> Self {
        let mut x = [0.; N];
        let mut y = [0.; N];
        x[0] = base;
        x[1] = tail;
        y[1] = if gaussian {
            (-tail * tail / 2.).exp()
        } else {
            (-tail).exp()
        };
        let area = base * y[1];
        for i in 2..N - 1 {
            y[i] = y[i - 1] + area / x[i - 1];
            let z = -y[i].ln();
            x[i] = if gaussian { (2. * z).sqrt() } else { z };
        }
        y[N - 1] = 1.;
        Self { x, y }
    }
}

impl LegacyDraws {
    pub fn unit(&mut self) -> f64 {
        f64::from(self.word()) / 4294967296.
    }

    // Boost's integral-engine draw uses eight low bits for the strip,
    // then 24 low mantissa bits and 29 high bits from the next word.
    fn pair(&mut self) -> (usize, f64) {
        let first = self.word();
        let high = self.word() & 0x1fff_ffff;
        let bits = (u64::from(high) << 24) | u64::from(first >> 8);
        ((first & 255) as usize, bits as f64 / 9007199254740992.)
    }

    fn exponential(&mut self) -> f64 {
        static TABLE: OnceLock<Strips<257>> = OnceLock::new();
        let t = TABLE.get_or_init(|| Strips::build(8.69711747013105, 7.69711747013105, false));
        let mut shift = 0.;
        loop {
            let (i, u) = self.pair();
            let x = u * t.x[i];
            if x < t.x[i + 1] {
                return shift + x;
            }
            if i == 0 {
                shift += t.x[1];
            } else if t.y[i] + self.unit() * (t.y[i + 1] - t.y[i]) < (-x).exp() {
                return shift + x;
            }
        }
    }

    pub fn standard_normal(&mut self) -> f64 {
        static TABLE: OnceLock<Strips<129>> = OnceLock::new();
        let t = TABLE.get_or_init(|| Strips::build(3.7130862467403633, 3.442619855896652, true));
        loop {
            let (bucket, u) = self.pair();
            let sign = if bucket & 1 == 0 { -1. } else { 1. };
            let i = bucket >> 1;
            let x = u * t.x[i];
            if x < t.x[i + 1] {
                return sign * x;
            }
            if i == 0 {
                loop {
                    let excess = self.exponential() / t.x[1];
                    if 2. * self.exponential() > excess * excess {
                        return sign * (t.x[1] + excess);
                    }
                }
            }
            if t.y[i] + self.unit() * (t.y[i + 1] - t.y[i]) < (-0.5 * x * x).exp() {
                return sign * x;
            }
        }
    }
}
