//! Joint NSLX minimization. Keep the unscaled inverse SSE Hessian through
//! the last accepted step, as in scipy.optimize.minimize(method="BFGS").
use super::*;

#[derive(Deserialize, Default)]
#[serde(deny_unknown_fields)]
pub(super) struct Settings {
    pub(super) eps: Option<Step>,
    hess_inv0: Option<Matrix>,
    return_all: Option<bool>,
    pub(super) disp: Option<bool>,
    maxiter: Option<usize>,
    gtol: Option<f64>,
    norm: Option<f64>,
    c1: Option<f64>,
    c2: Option<f64>,
    xrtol: Option<f64>,
}
#[derive(Deserialize)]
#[serde(untagged)]
pub(super) enum Step {
    Scalar(f64),
    Vector(Vec<f64>),
}

// Validate dimensions and positive definiteness before the first search.
fn initial(k: usize, matrix: Option<Matrix>) -> Result<Matrix, String> {
    let Some(h) = matrix else {
        let mut h = vec![vec![0.; k]; k];
        for (i, r) in h.iter_mut().enumerate() {
            r[i] = 1.;
        }
        return Ok(h);
    };
    let msg = "NSLX hess_inv0 must be a symmetric positive definite matrix of parameter dimension";
    if h.len() != k || h.iter().any(|r| r.len() != k) {
        return Err(msg.into());
    }
    let mut l = vec![vec![0.; k]; k];
    for i in 0..k {
        for j in 0..=i {
            let v = h[i][j] - dot(&l[i][..j], &l[j][..j]);
            if h[i][j] != h[j][i] || !v.is_finite() || i == j && v <= 0. {
                return Err(msg.into());
            }
            l[i][j] = if i == j { v.sqrt() } else { v / l[j][j] };
        }
    }
    Ok(h)
}
pub(super) fn solve(
    mut x: Vec<f64>,
    settings: Settings,
    legacy: bool,
    evaluate: impl Fn(&[f64]) -> Result<Profile, String>,
    design: &Matrix,
) -> Result<(Profile, Matrix, usize, Option<Matrix>), String> {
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
    let eps = settings.eps.map(|e| match e {
        Step::Scalar(v) => vec![v; k],
        Step::Vector(v) => v,
    });
    if eps
        .as_ref()
        .is_some_and(|v| v.len() != k || v.iter().any(|e| !e.is_finite() || *e <= 0.))
    {
        return Err("Invalid difference step".into());
    }
    let gradient = |f: &Profile, at: &[f64]| -> Result<Vec<f64>, String> {
        if let Some(eps) = &eps {
            return (0..at.len())
                .map(|i| {
                    let mut trial = at.to_vec();
                    trial[i] += eps[i];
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
    let mut h = initial(k, settings.hess_inv0)?;
    let mut path = settings
        .return_all
        .unwrap_or(false)
        .then(|| vec![x.clone()]);
    let mut decrease = norm(&g) / 2.;
    for iter in 0..=max {
        if converged(&g) {
            return Ok((f, h, iter, path));
        }
        if iter == max {
            break;
        }
        let dir: Vec<_> = h.iter().map(|v| -dot(v, &g)).collect();
        let slope = dot(&dir, &g);
        if slope >= 0. || !slope.is_finite() {
            break;
        }
        let evaluate_step = |a: f64| {
            let trial = minus(&x, -a, &dir);
            let next = evaluate(&trial)?;
            let grad = gradient(&next, &trial)?;
            Ok((next.sse, dot(&grad, &dir), (trial, next, grad)))
        };
        let (a, (trial, next, grad)) = if legacy {
            wolfe::project_v7(f.sse, slope, decrease, c1, c2, evaluate_step)?
        } else {
            wolfe::search(f.sse, slope, decrease, c1, c2, evaluate_step)?
        };
        if let Some(history) = &mut path {
            history.push(trial.clone());
        }
        let dx: Vec<_> = if legacy {
            minus(&trial, 1., &x)
        } else {
            dir.iter().map(|v| v * a).collect()
        };
        // SciPy exits before the rank-two update on the terminal step.
        if (!legacy && converged(&grad)) || norm(&dx) <= xt * (xt + norm(&trial)) {
            return Ok((next, h, iter + 1, path));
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
