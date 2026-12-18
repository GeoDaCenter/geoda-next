//! Small portable kernels for the two places where rounding the last bit
//! can change the t-SNE trajectory. They only cover the ranges used here.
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

// Polar Box–Muller only calls this function with 0 < x < 1.
pub(super) fn log_radius(x: f64) -> f64 {
    let (mut m, mut k) = libm::frexp(x);
    if m < std::f64::consts::FRAC_1_SQRT_2 {
        m *= 2.;
        k -= 1;
    }
    // ln(m) = 2 atanh(u), |u| < 0.172.
    let u = Pair(m - 1., 0.).div(Pair::sum(m, 1.));
    let z = u.mul(u);
    let mut term = u;
    let mut sum = u;
    for i in 1..16 {
        term = term.mul(z);
        sum = sum.add(term.div(Pair((2 * i + 1) as f64, 0.)));
    }
    let base = Pair(LN_2, LN2_TAIL).mul(Pair(k as f64, 0.));
    base.add(sum.add(sum)).0
}

const N: usize = 128;
pub(super) struct Exp([(f64, f64); N]);
impl Exp {
    pub(super) fn new() -> Self {
        // Split 2^(j/N) into h (1 + t); generate once per graph.
        Self(std::array::from_fn(|j| {
            let x = Pair(LN_2, LN2_TAIL).mul(Pair(j as f64 / N as f64, 0.));
            let mut y = Pair(1., 0.);
            for i in (1..=26).rev() {
                y = y.mul(x).div(Pair(i as f64, 0.)).add(Pair(1., 0.));
            }
            (y.0, y.1 / y.0)
        }))
    }
    pub(super) fn eval(&self, x: f64) -> f64 {
        if x < -700. {
            return libm::exp(x);
        }
        let n = N as f64;
        let k = (x * (n / LN_2)).floor();
        // Split ln(2)/N with space for an exact multiplication by the
        // integer k. Carry the low part of the reduced argument into
        // expm1 before restoring the power of two.
        let hi = (LN_2 / n * 68719476736.).round() / 68719476736.;
        let lo = (LN_2 / n - hi) + LN2_TAIL / n;
        let a = x - k * hi;
        let r = fma(-k, lo, a);
        let dr = fma(-k, lo, a - r);
        let j = k as i32;
        let (h, t) = self.0[(j as usize) & (N - 1)];
        // expm1(r), 0 <= r <= ln(2)/128. Degree 7 truncation < 2e-23.
        let p =
            0.5 + r * (1. / 6. + r * (1. / 24. + r * (1. / 120. + r * (1. / 720. + r / 5040.))));
        let q = r * r * p;
        let v = fma(h, r + (q + (dr + t) * (1. + r + q)), h);
        libm::scalbn(v, j.div_euclid(N as i32))
    }
}
