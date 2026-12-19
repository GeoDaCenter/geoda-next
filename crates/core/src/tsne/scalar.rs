//! Scalar arithmetic for the frozen macOS arm64, single-thread t-SNE replay.
//! The polynomial coefficients and evaluation order target the numeric
//! behavior of that platform's scalar exp/log. The grids are generated here
//! using double-double Taylor and atanh expansions, not sampled output.
//! These internal kernels cover non-positive exp and positive log only.
//! libm::fma provides the same fused rounding on native and Wasm.
use libm::fma;
use std::f64::consts::LN_2;
const LN2_TAIL: f64 = 2.3190468138462996e-17;

// Leading double plus a residual for range reduction and building the table.
#[derive(Clone, Copy)]
struct Pair(f64, f64);
impl Pair {
    fn sum(a: f64, b: f64) -> Self {
        let v = a + b;
        let d = v - a;
        Self(v, (a - (v - d)) + (b - d))
    }
    fn add(self, b: Self) -> Self {
        let s = Self::sum(self.0, b.0);
        Self::sum(s.0, s.1 + (self.1 + b.1))
    }
    fn mul(self, b: Self) -> Self {
        let v = self.0 * b.0;
        Self::sum(v, fma(self.0, b.0, -v) + (self.0 * b.1 + self.1 * b.0))
    }
    fn div(self, b: Self) -> Self {
        let q = self.0 / b.0;
        Self::sum(q, (fma(-q, b.0, self.0) + (self.1 - q * b.1)) / b.0)
    }
}

const N: usize = 128;
// Match the scalar rounding profile of the macOS arm64 reference. Tables
// are computed from ln(2), independent of the dataset and t-SNE parameters.
// Write exp(x) as 2^power * 2^(j/N) * 2^(fraction/N). The tabulated
// factor is rounded down, with its remainder expressed in fraction units.
pub(super) struct Exp([(f64, f64); N]);
impl Exp {
    pub(super) fn new() -> Self {
        Self(std::array::from_fn(|j| {
            let x = Pair(LN_2, LN2_TAIL).mul(Pair(j as f64 / N as f64, 0.));
            let mut y = Pair(1., 0.);
            for i in (1..=26).rev() {
                y = y.mul(x).div(Pair(i as f64, 0.)).add(Pair(1., 0.));
            }
            let h = if y.1 < 0. { y.0.next_down() } else { y.0 };
            let t = ((y.0 - h) + y.1) / h;
            (h, t * (N as f64 / LN_2))
        }))
    }
    pub(super) fn eval(&self, x: f64) -> f64 {
        if x < -746. {
            return 0.;
        }
        debug_assert!(x <= 0.);
        let scaled = x * (N as f64 / LN_2);
        let k = scaled.floor() as i32;
        let fraction = scaled - k as f64;
        // Low part of 128 / ln(2), after rounding its high part.
        let tail = fma(x, 2.6054750388391722e-15, fma(x, N as f64 / LN_2, -scaled));
        let (h, t) = self.0[k as usize & (N - 1)];
        let r = fraction + (t + tail);
        // Factored degree-five approximation of expm1(r * ln(2)/128).
        // Preserve the order of the fused products and final rounding.
        let a = fma(r, fraction + 990.1681116930791, 344055.6218268417);
        let b = fma(r, fraction - 68.92659198669341, 404678.88273443305);
        let z = r * 3.889343406648989e-14 * a * b;
        let power = k.div_euclid(N as i32);
        if power >= -1022 {
            libm::scalbn(fma(h, z, h), power)
        } else {
            // Shift subnormals upward and round in units of the least positive double.
            let base = libm::scalbn(h, power + 1022);
            let shifted = 1. + base;
            let correction = fma(base, z, base - (shifted - 1.));
            ((shifted + correction) - 1.) * f64::MIN_POSITIVE
        }
    }
}
// A 7-bit rounded mantissa indexes the reciprocal grid. Split -ln(a)
// into a short leading term and its remainder using the atanh series.
// The last 65 entries compensate for an extra power of two.
pub(super) struct Log([(f64, f64, f64); N + 1]);
impl Log {
    pub(super) fn new() -> Self {
        Self(std::array::from_fn(|i| {
            let grid = (1 << 21) as f64;
            let a = (N as f64 * grid / (N + i) as f64).round() / grid;
            let y = if i >= N / 2 { 2. * a } else { a };
            let u = Pair(1. - y, 0.).div(Pair(1. + y, 0.));
            let z = u.mul(u);
            let mut term = u;
            let mut sum = u;
            for j in 1..18 {
                term = term.mul(z);
                sum = sum.add(term.div(Pair((2 * j + 1) as f64, 0.)));
            }
            let hi =
                f64::from_bits((sum.0 * 2.).to_bits().wrapping_add(1 << 31) & !((1 << 32) - 1));
            (a, hi, (sum.0 * 2. - hi) + 2. * sum.1)
        }))
    }
    pub(super) fn eval(&self, x: f64) -> f64 {
        if !x.is_normal() || x < 0. {
            return libm::log(x);
        }
        let bits = x.to_bits();

        let mant = bits & ((1 << 52) - 1);
        let m = f64::from_bits(1f64.to_bits() | mant);
        let index = ((mant + (1 << 44)) >> 45) as usize;
        let expo = (bits >> 52) as f64 - 1023. + f64::from(index >= N / 2);
        let (a, hi, lo) = self.0[index];
        let r = fma(m, a, -1.);
        // Degree-seven log1p(r) in factored form. Keep the linear term
        // separate to avoid cancellation when adding the exponent.
        let p = fma(r, 0.14286095752552966, -0.18519546837240045);
        let q = fma(r, 1.3773968685260196 + r, 1.6167920880961428);
        let s = fma(r, -1.247722084649018 + r, 1.6698808086292567);
        let poly = r * r * p * q * s;
        if expo == 0. {
            // Near one there is no exponent term to dominate rounding.
            // Split m*a-1 into two parts before combining with -ln(a).
            let h = m * a;
            let r0 = h - 1.;
            let top = f64::from_bits(r0.to_bits() & !((1 << 27) - 1));
            let rest = (r0 - top) + fma(m, a, -h);
            (top + hi) + ((rest + lo) + poly)
        } else {
            let big = fma(expo, 0.6931471526622772, hi);
            let tiny = fma(expo, 2.7897668087737545e-08, lo);
            big + (r + (tiny + poly))
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn scalar_boundaries() {
        let e = Exp::new();
        let l = Log::new();
        assert_eq!(e.eval(0.), 1.);
        assert_eq!(l.eval(1.), 0.);
        for x in [-746., -745., -710., -650., -10., -1e-6, -1e-14] {
            assert!(e.eval(x).to_bits().abs_diff(libm::exp(x).to_bits()) <= 1);
        }
        for x in [
            f64::MIN_POSITIVE,
            0.125,
            0.75,
            1f64.next_down(),
            1f64.next_up(),
            3.,
            f64::MAX,
        ] {
            assert!(l.eval(x).to_bits().abs_diff(libm::log(x).to_bits()) <= 1);
        }
    }

    // Compare a deterministic sweep across the two domains to the
    // reference platform. No t-SNE samples enter this test.
    #[cfg(all(target_os = "macos", target_arch = "aarch64"))]
    #[test]
    fn arm64_scalar_replay() {
        let e = Exp::new();
        let l = Log::new();
        let mut rng = super::super::Random(42);
        for _ in 0..100_000 {
            let u = rng.draw();
            let x = -745. * u;
            assert_eq!(e.eval(x).to_bits(), x.exp().to_bits(), "exp({x})");
            assert_eq!(l.eval(u).to_bits(), u.ln().to_bits(), "log({u})");
        }
    }
}
