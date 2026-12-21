//! Joint NSLX minimization. Keep the unscaled inverse SSE Hessian through
//! the last accepted step, as in scipy.optimize.minimize(method="BFGS").
use super::*;

#[derive(Deserialize, Default)]
#[serde(deny_unknown_fields)]
pub(super) struct Settings {
    pub(super) eps: Option<f64>,
    maxiter: Option<usize>,
    gtol: Option<f64>,
    norm: Option<f64>,
    c1: Option<f64>,
    c2: Option<f64>,
    xrtol: Option<f64>,
}
pub(super) fn solve(
    mut x: Vec<f64>,
    settings: Settings,
    evaluate: impl Fn(&[f64]) -> Result<Profile, String>,
    design: &Matrix,
) -> Result<(Profile, Matrix, usize), String> {
    let k = x.len();
    let max = settings.maxiter.unwrap_or(200 * k);
    let tol = settings.gtol.unwrap_or(1e-5);
    let order = settings.norm;
    if order.is_some_and(|p| !p.is_finite() || p < 1.) {
        return Err("Choose a gradient norm of order at least one".into());
    }
    let converged = |g: &[f64]| {
        let peak = g.iter().map(|x| x.abs()).fold(0_f64, f64::max);
        if peak == 0. {
            return true;
        }
        match order {
            None => peak <= tol,
            Some(1.) => g.iter().map(|x| x.abs()).sum::<f64>() <= tol,
            Some(2.) => norm(g) <= tol,
            Some(p) => {
                peak * libm::pow(
                    g.iter().map(|x| libm::pow(x.abs() / peak, p)).sum::<f64>(),
                    1. / p,
                ) <= tol
            }
        }
    };
    let c1 = settings.c1.unwrap_or(1e-4);
    let c2 = settings.c2.unwrap_or(0.9);
    let xt = settings.xrtol.unwrap_or(0.);
    if !(1..=10000).contains(&max)
        || !(tol > 0. && tol.is_finite() && 0. < c1 && c1 < c2 && c2 < 1. && xt >= 0.)
    {
        return Err("Invalid NSLX BFGS options".into());
    }
    if settings.eps.is_some_and(|e| !e.is_finite() || e <= 0.) {
        return Err("Invalid difference step".into());
    }
    let gradient = |f: &Profile, at: &[f64]| -> Result<Vec<f64>, String> {
        if let Some(eps) = settings.eps {
            return (0..at.len())
                .map(|i| {
                    let mut trial = at.to_vec();
                    trial[i] += eps;
                    let dx = trial[i] - at[i];
                    if dx == 0. {
                        return Err("NSLX difference step too small".into());
                    }
                    Ok((evaluate(&trial)?.sse - f.sse) / dx)
                })
                .collect();
        }
        Ok(design
            .iter()
            .chain(&f.derivative)
            .map(|v| -2. * dot(&f.u, v))
            .collect::<Vec<_>>())
    };
    let mut f = evaluate(&x)?;
    let mut g = gradient(&f, &x)?;
    let mut h = vec![vec![0.; k]; k];
    for (i, row) in h.iter_mut().enumerate() {
        row[i] = 1.;
    }
    let mut decrease = norm(&g) / 2.;
    for iter in 0..=max {
        if converged(&g) {
            return Ok((f, h, iter));
        }
        if iter == max {
            break;
        }
        let dir: Vec<_> = h.iter().map(|v| -dot(v, &g)).collect();
        let slope = dot(&dir, &g);
        if slope >= 0. || !slope.is_finite() {
            break;
        }
        let mut a = (2.02 * decrease / -slope).min(1.);
        let (mut lo, mut hi) = (0., f64::INFINITY);
        let mut accepted = None;
        for _ in 0..48 {
            let trial = minus(&x, -a, &dir);
            let next = evaluate(&trial)?;
            let grad = gradient(&next, &trial)?;
            let s = dot(&grad, &dir);
            let sufficient = next.sse <= f.sse + c1 * a * slope;
            if sufficient && s.abs() <= -c2 * slope {
                accepted = Some((trial, next, grad));
                break;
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
            let z = slope + s + 3. * (f.sse - next.sse) / a;
            let gamma = (z * z - slope * s).sqrt();
            let cubic = a * (gamma - slope + z) / (2. * gamma - slope + s);
            let quadratic = -slope * a * a / (2. * (next.sse - f.sse - a * slope));
            let candidate = if next.sse > f.sse && cubic > quadratic {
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
        let (trial, next, grad) = accepted.ok_or("NSLX BFGS line search failed")?;
        let dx = minus(&trial, 1., &x);
        if norm(&dx) <= xt * (xt + norm(&trial)) {
            return Ok((next, h, iter + 1));
        }
        let dg = minus(&grad, 1., &g);
        let denom = dot(&dx, &dg);
        if denom <= 0. {
            break;
        }
        let u: Vec<_> = h.iter().map(|row| dot(row, &dg)).collect();
        let scale = 1. + dot(&dg, &u) / denom;
        for i in 0..k {
            for j in 0..k {
                h[i][j] += (scale * dx[i] * dx[j] - dx[i] * u[j] - dx[j] * u[i]) / denom;
            }
        }
        decrease = f.sse - next.sse;
        (x, f, g) = (trial, next, grad);
    }
    Err("NSLX BFGS did not converge".into())
}
