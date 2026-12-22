//! Strong Wolfe search for BFGS and Newton-CG. Interpolate on the
//! directional objective, keeping the best point and the opposite endpoint.
#[derive(Clone, Copy)]
struct Point {
    a: f64,
    f: f64,
    d: f64,
}
impl Point {
    fn shifted(self, rate: f64) -> Self {
        Self {
            a: self.a,
            f: self.f - self.a * rate,
            d: self.d - rate,
        }
    }
    // Stationary point of the cubic Hermite interpolant.
    fn cubic(self, other: Self) -> f64 {
        let span = other.a - self.a;
        let t = 3. * (self.f - other.f) / span + self.d + other.d;
        let m = t.abs().max(self.d.abs()).max(other.d.abs());
        let z = m
            * ((t / m).powi(2) - (self.d / m) * (other.d / m))
                .max(0.)
                .sqrt()
                .copysign(span);
        self.a + span * ((z - self.d + t) / (z - self.d + z + other.d))
    }
}

pub(super) fn search<T>(
    value: f64,
    slope: f64,
    decrease: f64,
    c1: f64,
    c2: f64,
    mut evaluate: impl FnMut(f64) -> Result<(f64, f64, T), String>,
) -> Result<(f64, T), String> {
    if !(slope < 0. && slope.is_finite()) {
        return Err("Expected a finite descent direction".into());
    }
    let mut x = Point {
        a: 0.,
        f: value,
        d: slope,
    };
    let mut y = x;
    let mut a = (2.02 * decrease / -slope).min(1.);
    if a <= 0. {
        a = 1.;
    }
    let mut bound = 5. * a;
    let mut bracket = false;
    let mut widths = [f64::INFINITY; 2];
    let mut stage_one = true;
    for _ in 0..64 {
        let (f, d, state) = match evaluate(a) {
            Ok((f, d, state)) if f.is_finite() && d.is_finite() => (f, d, state),
            _ => {
                a = (x.a + a) * 0.5;
                continue;
            }
        };
        // Account for rounding of the summed likelihood at a stationary point.
        // The curvature test must still hold, even for an indistinguishable decrease.
        let armijo = f <= value + a * c1 * slope + 8. * f64::EPSILON * value.abs();
        if armijo && d.abs() <= -c2 * slope {
            return Ok((a, state));
        }
        if armijo && d >= 0. {
            stage_one = false
        }
        let rate = if stage_one && f <= x.f && !armijo {
            c1 * slope
        } else {
            0.
        };
        let best = x.shifted(rate);
        let trial = Point { a, f, d };
        let p = trial.shifted(rate);
        let span = a - x.a;
        let secant = a - span * (p.d / (p.d - best.d));
        let mut next;
        if p.f > best.f {
            let c = best.cubic(p);
            let q = x.a + 0.5 * span * (best.d / ((best.f - p.f) / span + best.d));
            next = if (c - x.a).abs() <= (q - x.a).abs() {
                c
            } else {
                (q + c) * 0.5
            };
            y = trial;
            bracket = true;
        } else {
            if p.d.signum() != best.d.signum() {
                let c = p.cubic(best);
                next = if (c - a).abs() > (secant - a).abs() {
                    c
                } else {
                    secant
                };
                y = x;
                bracket = true;
            } else if p.d.abs() < best.d.abs() {
                let c = p.cubic(best);
                let c = if (c - a) * span > 0. { c } else { bound };
                let near = (c - a).abs() < (secant - a).abs();
                next = if near == bracket { c } else { secant };
                if bracket {
                    let edge = a + 0.66 * (y.a - a);
                    next = if span > 0. {
                        next.min(edge)
                    } else {
                        next.max(edge)
                    };
                } else {
                    next = next.min(bound).max(a + 1.1 * span);
                }
            } else {
                next = if bracket {
                    p.cubic(y.shifted(rate))
                } else {
                    bound
                };
            }
            x = trial;
        }
        if bracket {
            let width = (y.a - x.a).abs();
            if width == 0. {
                break;
            }
            if width >= 0.66 * widths[0] || !(next > x.a.min(y.a) && next < x.a.max(y.a)) {
                next = x.a + 0.5 * (y.a - x.a);
            }
            widths = [widths[1], width];
        } else {
            bound = next + 4. * (next - x.a);
        }
        if next == a || !(1e-100..=1e100).contains(&next) {
            break;
        }
        a = next;
    }
    Err("Strong Wolfe line search did not converge".into())
}

// Projects through v7 interpolated relative to zero on every trial. Keep
// those steps on replay because the reported inverse Hessian is path dependent.
pub(super) fn project_v7<T>(
    start: f64,
    slope: f64,
    decrease: f64,
    c1: f64,
    c2: f64,
    mut evaluate: impl FnMut(f64) -> Result<(f64, f64, T), String>,
) -> Result<(f64, T), String> {
    let mut a = (2.02 * decrease / -slope).min(1.);
    let (mut lo, mut hi) = (0., f64::INFINITY);
    for _ in 0..48 {
        let (value, s, state) = evaluate(a)?;
        let sufficient = value <= start + c1 * a * slope;
        if sufficient && s.abs() <= -c2 * slope {
            return Ok((a, state));
        }
        if !sufficient || s >= 0. || !s.is_finite() {
            hi = a
        } else {
            lo = a
        }
        if hi.is_infinite() {
            a *= 5.;
            continue;
        }
        // Interpolate value and derivative at both ends of the trial.
        let z = slope + s + 3. * (start - value) / a;
        let gamma = (z * z - slope * s).sqrt();
        let cubic = a * (gamma - slope + z) / (2. * gamma - slope + s);
        let quadratic = -slope * a * a / (2. * (value - start - a * slope));
        let candidate = if value > start && cubic > quadratic {
            (cubic + quadratic) / 2.
        } else {
            cubic
        };
        a = if candidate > lo && candidate < hi {
            candidate
        } else {
            (lo + hi) / 2.
        };
    }
    Err("NSLX BFGS line search failed".into())
}
