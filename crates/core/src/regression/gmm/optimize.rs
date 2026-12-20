//! Box-constrained quasi-Newton search specialized to the one- to
//! three-parameter spreg moment objectives. The scale and stopping criteria
//! matter even for a common scalar rescaling of all moments.
use super::*;
type Update<const N: usize> = ([f64; N], [f64; N]);

fn product<const N: usize>(a: [[f64; N]; N], x: [f64; N]) -> [f64; N] {
    a.map(|row| dot(&row, &x))
}
fn bound<const N: usize>(mut x: [f64; N]) -> [f64; N] {
    x[0] = x[0].clamp(-0.99, 0.99);
    for v in &mut x[1..] {
        *v = v.max(0.);
    }
    x
}
fn advance<const N: usize>(x: [f64; N], d: [f64; N], t: f64) -> [f64; N] {
    std::array::from_fn(|i| x[i] + t * d[i])
}
fn diff<const N: usize>(x: [f64; N], y: [f64; N]) -> [f64; N] {
    std::array::from_fn(|i| x[i] - y[i])
}

// Rebuild the tiny Hessian from the ten most recent curvature pairs.
// Follow projected steepest descent to its first local minimum and
// minimize the remaining free subproblem on that face.
fn direction<const N: usize>(x: [f64; N], g: [f64; N], history: &[Update<N>]) -> [f64; N] {
    let Some((s, y)) = history.last() else {
        return diff(bound(diff(x, g)), x);
    };
    let scale = dot(y, y) / dot(s, y);
    let mut b = [[0.; N]; N];
    for i in 0..N {
        b[i][i] = scale;
    }
    for (s, y) in history {
        let bs = product(b, *s);
        for i in 0..N {
            for j in 0..N {
                b[i][j] += y[i] * y[j] / dot(y, s) - bs[i] * bs[j] / dot(s, &bs);
            }
        }
    }
    let mut d = g.map(|v| -v);
    let mut step = [0.; N];
    for _ in 0..N {
        let grad = advance(g, product(b, step), 1.);
        let curvature = dot(&d, &product(b, d));
        if curvature <= 0. {
            break;
        }
        let t = (-dot(&d, &grad) / curvature).max(0.);
        let proposed = advance(advance(x, step, 1.), d, t);
        let clipped = bound(proposed);
        if proposed == clipped {
            break;
        }
        let mut hit = (t, 0);
        for j in 0..N {
            if clipped[j] != proposed[j] {
                let time = (clipped[j] - x[j] - step[j]) / d[j];
                if time <= hit.0 {
                    hit = (time, j);
                }
            }
        }
        step = advance(step, d, hit.0);
        step[hit.1] = clipped[hit.1] - x[hit.1];
        d[hit.1] = 0.;
    }
    // Eliminate active variables before solving for the free ones.
    let free: Vec<_> = (0..N).filter(|&i| d[i] != 0.).collect();
    let rhs = |i: usize| {
        -(g[i]
            + (0..N)
                .filter(|&j| d[j] == 0.)
                .map(|j| b[i][j] * step[j])
                .sum::<f64>())
    };
    match free.as_slice() {
        [] => {}
        &[i] => step[i] = rhs(i) / b[i][i],
        &[i, j] => {
            let (u, v) = (rhs(i), rhs(j));
            let det = b[i][i] * b[j][j] - b[j][i] * b[i][j];
            step[i] = (b[j][j] * u - b[i][j] * v) / det;
            step[j] = (b[i][i] * v - b[j][i] * u) / det;
        }
        _ => {
            step = g.map(|v| -v);
            for i in 0..N {
                for j in i + 1..N {
                    let ratio = b[j][i] / b[i][i];
                    for k in i..N {
                        b[j][k] -= ratio * b[i][k];
                    }
                    step[j] -= ratio * step[i];
                }
            }
            for i in (0..N).rev() {
                step[i] = (step[i] - dot(&b[i][i + 1..], &step[i + 1..])) / b[i][i];
            }
        }
    }
    diff(bound(advance(x, step, 1.)), x)
}

#[derive(Clone, Copy)]
struct Point {
    t: f64,
    f: f64,
    slope: f64,
}

// Safeguarded cubic interpolation with a quadratic/secant fallback.
fn trial(a: Point, b: Point, bracket: bool) -> f64 {
    let dt = b.t - a.t;
    let theta = 3. * (a.f - b.f) / dt + a.slope + b.slope;
    let root = (theta * theta - a.slope * b.slope)
        .max(0.)
        .sqrt()
        .copysign(dt);
    let cubic = a.t + dt * (theta + root - a.slope) / (2. * root + b.slope - a.slope);
    let secant = b.t - dt * b.slope / (b.slope - a.slope);
    if b.f > a.f {
        let quad = a.t + 0.5 * dt * a.slope / (a.slope + (a.f - b.f) / dt);
        if (cubic - a.t).abs() < (quad - a.t).abs() {
            cubic
        } else {
            (cubic + quad) / 2.
        }
    } else if a.slope * b.slope < 0. {
        if (cubic - b.t).abs() > (secant - b.t).abs() {
            cubic
        } else {
            secant
        }
    } else if b.slope.abs() < a.slope.abs() {
        let far = b.t + 4. * dt;
        let c = if (cubic - b.t) * dt > 0. { cubic } else { far };
        if ((c - b.t).abs() < (secant - b.t).abs()) == bracket {
            c
        } else {
            secant
        }
    } else {
        b.t + 4. * dt
    }
}

// Rows contain the coefficients of lambda, lambda² and variance, then
// the right hand side. The two-equation problem omits variance.
pub(super) fn solve(rows: Vec<[f64; 4]>) -> Result<f64, String> {
    solve_initial(rows).map(|v| v[0])
}

pub(in crate::regression) fn solve_initial(mut rows: Vec<[f64; 4]>) -> Result<[f64; 2], String> {
    let variance = rows.len() == 3;
    // The unused variance slot of a two-equation system is padding.
    let scale = rows
        .iter()
        .flat_map(|row| row.iter().enumerate())
        .filter(|(i, _)| variance || *i != 2)
        .map(|(_, v)| *v)
        .fold(f64::INFINITY, f64::min);
    if !scale.is_finite() || scale == 0. {
        return Err("Degenerate spatial error moments".into());
    }
    for v in rows.iter_mut().flatten() {
        *v /= scale;
    }
    let objective = |[l, s]: [f64; 2]| -> f64 {
        rows.iter()
            .map(|r| (r[3] - (r[0] * l + r[1] * (l * l) + r[2] * s)).powi(2))
            .sum()
    };
    minimize([0., 1.], if variance { 2 } else { 1 }, objective)
}

pub(in crate::regression) fn minimize<const N: usize>(
    mut x: [f64; N],
    active: usize,
    objective: impl Fn([f64; N]) -> f64,
) -> Result<[f64; N], String> {
    let eval = |x: [f64; N]| {
        let f = objective(x);
        let mut grad = [0.; N];
        for i in 0..active {
            let mut y = x;
            y[i] += if i == 0 && x[i] + 1e-8 > 0.99 {
                -1e-8
            } else {
                1e-8
            };
            grad[i] = (objective(y) - f) / (y[i] - x[i]);
        }
        (f, grad)
    };
    let (mut f, mut g) = eval(x);
    let mut history = Vec::new();
    for it in 0..150 {
        if !f.is_finite() || g.iter().any(|v| !v.is_finite()) {
            break;
        }
        if diff(bound(diff(x, g)), x).iter().all(|v| v.abs() <= 1e-5) {
            return Ok(x);
        }
        let d = direction(x, g, &history);
        let initial = dot(&d, &g);
        if initial >= 0. {
            break;
        }
        let mut limit: f64 = if it == 0 { 1. } else { 1e10 };
        if d[0] != 0. {
            limit = limit.min((0.99f64.copysign(d[0]) - x[0]) / d[0]);
        }
        for i in 1..N {
            if d[i] < 0. {
                limit = limit.min(-x[i] / d[i]);
            }
        }
        let mut t = if active > 1 && it == 0 {
            (1. / norm(&d)).min(1.)
        } else {
            1.
        };
        let mut lo = Point {
            t: 0.,
            f,
            slope: initial,
        };
        let mut hi = None;
        let mut accepted = None;
        for _ in 0..20 {
            t = t.min(limit);
            let next = bound(advance(x, d, t));
            let (value, grad) = eval(next);
            let slope = dot(&d, &grad);
            let cur = Point { t, f: value, slope };
            let decrease = value <= f + 1e-3 * t * initial;
            if decrease
                && (slope.abs() <= -0.9 * initial || (t == limit && slope <= 1e-3 * initial))
            {
                accepted = Some((next, value, grad));
                break;
            }
            let span = t - lo.t;
            let mut candidate = trial(lo, cur, hi.is_some());
            if value > lo.f {
                hi = Some(t);
            } else {
                if slope * lo.slope < 0. {
                    hi = Some(lo.t);
                }
                lo = cur;
            }
            if let Some(right) = hi {
                if !candidate.is_finite() || (candidate - lo.t) * (candidate - right) >= 0. {
                    candidate = (lo.t + right) / 2.;
                }
            } else {
                candidate = candidate.clamp(t + 0.1 * span, t + 4. * span);
            }
            t = candidate;
        }
        let Some((next, value, grad)) = accepted else {
            if !history.is_empty() {
                history.clear();
                continue;
            }
            break;
        };
        if f - value <= 1e7 * f64::EPSILON * f.abs().max(value.abs()).max(1.) {
            return Ok(next);
        }
        let s = diff(next, x);
        let y = diff(grad, g);
        if dot(&s, &y) > -f64::EPSILON * dot(&s, &g) {
            if history.len() == 10 {
                history.remove(0);
            }
            history.push((s, y));
        }
        (x, f, g) = (next, value, grad);
    }
    Err("Spatial error moment optimization did not converge".into())
}
