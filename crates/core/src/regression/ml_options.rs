//! Explicit spreg ML controls. Default studies retain the global score search.
use super::*;

#[derive(Clone, Copy, PartialEq, Default)]
pub(super) enum Method {
    #[default]
    Auto,
    Full,
    Ord,
    Lu,
}
#[derive(Clone, Copy, Default)]
pub(super) struct Controls {
    pub method: Method,
    pub epsilon: Option<f64>,
}
impl Controls {
    pub fn parse(o: &mut serde_json::Map<String, Value>) -> Result<Self, String> {
        let method = match o.remove("method") {
            None => Method::Auto,
            Some(v) => match v.as_str().unwrap_or("").to_ascii_uppercase().as_str() {
                "LU" => Method::Lu,
                "FULL" => Method::Full,
                "ORD" => Method::Ord,
                _ => return Err("Choose FULL, ORD or LU for spatial ML".into()),
            },
        };
        let epsilon = o
            .remove("epsilon")
            .map(|v| {
                v.as_f64()
                    .filter(|&a| a > 0. && a < 1.)
                    .ok_or("Choose ML epsilon strictly between zero and one")
            })
            .transpose()?;
        Ok(Self { method, epsilon })
    }
}

impl Spectrum {
    // Sturm counts on the symmetric tridiagonal also handle repeated eigenvalues.
    pub(super) fn eigenvalues(&self) -> Vec<f64> {
        // Degree scaling of numeric weights can put the symmetric
        // lower-triangle spectrum outside [-1,1]. Use a Gershgorin bound.
        let bound = self
            .diagonal
            .iter()
            .enumerate()
            .map(|(i, d)| {
                d.abs()
                    + i.checked_sub(1).map_or(0., |j| self.off_sq[j].sqrt())
                    + self.off_sq.get(i).map_or(0., |s| s.sqrt())
            })
            .fold(1., f64::max);
        (0..self.diagonal.len())
            .map(|k| {
                let (mut lo, mut hi) = (-bound, bound);
                for _ in 0..56 {
                    let m = (lo + hi) * 0.5;
                    let mut neg = 0;
                    let mut q = 0.;
                    for (i, &a) in self.diagonal.iter().enumerate() {
                        q = a - m - if i == 0 { 0. } else { self.off_sq[i - 1] / q };
                        if q.abs() < 1e-120 {
                            q = -1e-120
                        }
                        if q < 0. {
                            neg += 1
                        }
                    }
                    if neg <= k {
                        lo = m
                    } else {
                        hi = m
                    }
                }
                (lo + hi) * 0.5
            })
            .collect()
    }
}

// Brent bounded minimization of negative concentrated likelihood. Match the
// absolute tolerance and relative round-off term of spreg's bounded search.
pub(super) fn bounded(
    profile: &impl Fn(f64) -> Result<(f64, f64), String>,
    epsilon: f64,
) -> Result<(f64, f64), String> {
    bounded_interval(profile, epsilon, -1., 1.)
}
pub(super) fn bounded_interval(
    profile: &impl Fn(f64) -> Result<(f64, f64), String>,
    epsilon: f64,
    mut a: f64,
    mut b: f64,
) -> Result<(f64, f64), String> {
    let golden = 0.5 * (3. - 5_f64.sqrt());

    let mut x = a + golden * (b - a);
    let mut fx = -profile(x)?.0;
    let (mut w, mut v, mut fw, mut fv) = (x, x, fx, fx);
    let (mut prev, mut step) = (0_f64, 0_f64);
    for _ in 0..500 {
        let mid = (a + b) * 0.5;
        let tol = 2.2e-16_f64.sqrt() * x.abs() + epsilon / 3.;
        if (x - mid).abs() <= 2. * tol - (b - a) * 0.5 {
            return Ok((x, -fx));
        }
        let mut parabolic = false;
        if prev.abs() > tol {
            let r = (x - w) * (fx - fv);
            let q = (x - v) * (fx - fw);
            let p = (x - v) * q - (x - w) * r;
            let den = 2. * (q - r);
            let p = if den > 0. { -p } else { p };
            let den = den.abs();
            let old = prev;
            prev = step;
            if p.abs() < (0.5 * den * old).abs() && p > den * (a - x) && p < den * (b - x) {
                step = p / den;
                if x + step - a < 2. * tol || b - (x + step) < 2. * tol {
                    step = if mid < x { -tol } else { tol }
                }
                parabolic = true;
            }
        }
        if !parabolic {
            prev = if x < mid { b - x } else { a - x };
            step = golden * prev;
        }
        let u = x + if step < 0. {
            -step.abs().max(tol)
        } else {
            step.abs().max(tol)
        };
        let fu = -profile(u)?.0;
        if fu <= fx {
            if u >= x {
                a = x
            } else {
                b = x
            }
            (v, fv, w, fw, x, fx) = (w, fw, x, fx, u, fu);
        } else {
            if u < x {
                a = u
            } else {
                b = u
            }
            if fu <= fw || w == x {
                (v, fv, w, fw) = (w, fw, u, fu)
            } else if fu <= fv || v == x || v == w {
                (v, fv) = (u, fu)
            }
        }
    }
    Err("Bounded ML search failed to converge".into())
}
