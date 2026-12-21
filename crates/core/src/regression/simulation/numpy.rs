//! NumPy default_rng for nonnegative scalar seeds. Keep the sequence of
//! design, variance and innovation draws continuous across replications.
pub(super) struct Generator {
    state: u128,
    increment: u128,
    width: [f64; 256],
    height: [f64; 256],
}
const R: f64 = 3.654152885361009;
fn seed_words(seed: u64) -> [u64; 4] {
    let mut multiplier = 0x43b0d7e5u32;
    let mut mix = |v: u32| {
        let v = v ^ multiplier;
        multiplier = multiplier.wrapping_mul(0x931e8875);
        let x = v.wrapping_mul(multiplier);
        x ^ (x >> 16)
    };
    let mut pool = [seed as u32, (seed >> 32) as u32, 0, 0].map(&mut mix);
    for i in 0..4 {
        for j in 0..4 {
            if i != j {
                let m = 0xca01f9ddu32
                    .wrapping_mul(pool[j])
                    .wrapping_sub(0x4973f715u32.wrapping_mul(mix(pool[i])));
                pool[j] = m ^ (m >> 16);
            }
        }
    }
    let mut words = [0; 4];
    let mut multiplier = 0x8b51f9ddu32;
    for i in 0..8 {
        let v = pool[i % 4] ^ multiplier;
        multiplier = multiplier.wrapping_mul(0x58f38ded);
        let x = v.wrapping_mul(multiplier);
        words[i / 2] |= ((x ^ (x >> 16)) as u64) << (32 * (i % 2));
    }
    words
}
impl Generator {
    pub(super) fn new(seed: u64) -> Self {
        let [a, b, c, d] = seed_words(seed);
        let join = |a: u64, b: u64| ((a as u128) << 64) | b as u128;
        let increment = (join(c, d) << 1) | 1;
        let mut out = Self {
            state: increment,
            increment,
            width: [0.; 256],
            height: [0.; 256],
        };
        out.state = out.state.wrapping_add(join(a, b));
        out.step();
        // Equal-area rectangles under the positive half of the normal curve.
        let density = |x: f64| libm::exp(-0.5 * x * x);
        let area = R * density(R)
            + libm::sqrt(std::f64::consts::FRAC_PI_2) * libm::erfc(R / std::f64::consts::SQRT_2);
        out.width[0] = area / density(R);
        out.height[0] = 1.;
        let mut x = R;
        for i in (1..256).rev() {
            out.width[i] = x;
            out.height[i] = density(x);
            if i > 1 {
                x = libm::sqrt(-2. * libm::log(area / x + out.height[i]));
            }
        }
        out
    }
    fn step(&mut self) -> u64 {
        self.state = self
            .state
            .wrapping_mul(0x2360ed051fc65da44385df649fccf645)
            .wrapping_add(self.increment);
        let hi = (self.state >> 64) as u64;
        (hi ^ self.state as u64).rotate_right((hi >> 58) as u32)
    }
    pub(super) fn uniform(&mut self) -> f64 {
        (self.step() >> 11) as f64 / 9007199254740992.
    }
    pub(super) fn normal(&mut self) -> f64 {
        loop {
            let bits = self.step();
            let i = (bits & 255) as usize;
            let m = (bits >> 9) & ((1u64 << 52) - 1);
            let x = m as f64 * (self.width[i] / 4503599627370496.);
            let signed = if bits & 256 != 0 { -x } else { x };
            if i == 0 {
                if x < R {
                    return signed;
                }
                loop {
                    let a = -libm::log1p(-self.uniform()) / R;
                    if -2. * libm::log1p(-self.uniform()) > a * a {
                        return if m & 256 == 0 { R + a } else { -R - a };
                    }
                }
            }
            if (i > 1 && x < self.width[i - 1])
                || self.height[i] + self.uniform() * (self.height[i - 1] - self.height[i])
                    < libm::exp(-0.5 * x * x)
            {
                return signed;
            }
        }
    }
}
#[test]
fn scalar_seed_sequence() {
    let mut g = Generator::new(42);
    assert_eq!(g.uniform(), 0.7739560485559633);
    for n in [-1.0399841062404955, 0.7504511958064572, 0.9405647163912139] {
        assert!((g.normal() - n).abs() < 2e-13);
    }
}
