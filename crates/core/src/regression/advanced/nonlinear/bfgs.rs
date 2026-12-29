//! Joint NSLX minimization. Keep the unscaled inverse SSE Hessian through
//! the last accepted step, as in scipy.optimize.minimize(method="BFGS").
use super::*;

#[derive(Deserialize, Default)]
#[serde(deny_unknown_fields)]
pub(super) struct Settings {
    pub(super) eps: Option<Step>,
    hess_inv0: Option<Matrix>,
    pub(super) return_all: Option<bool>,
    finite_diff_rel_step: Option<Step>,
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
impl Settings {
    pub(super) fn steps(&self, k: usize, forward: bool) -> Result<Vec<f64>, String> {
        let expand = |value: &Step| -> Result<Vec<f64>, String> {
            let v = match value {
                Step::Scalar(x) => vec![*x; k],
                Step::Vector(xs) => xs.clone(),
            };
            if v.len() != k || v.iter().any(|e| !e.is_finite() || *e <= 0.) {
                return Err("Invalid difference step".into());
            }
            Ok(v)
        };
        // SciPy only uses relative steps for a named difference Jacobian.
        // NSLX calls minimize with jac=None and absolute eps.
        if let Some(rel) = &self.finite_diff_rel_step {
            expand(rel)?;
        }
        if let Some(v) = &self.eps {
            return expand(v);
        }
        Ok(if forward {
            vec![f64::EPSILON.sqrt(); k]
        } else {
            vec![]
        })
    }
}
pub(super) fn interval(x: f64, eps: f64) -> Result<f64, String> {
    let dx = (x + eps) - x;
    if !dx.is_finite() || dx <= 0. {
        Err("NSLX difference step too small or nonfinite".into())
    } else {
        Ok(dx)
    }
}
#[derive(Default)]
pub(super) struct Trace {
    pub(super) points: Option<Matrix>,
    pub(super) objectives: Option<Vec<f64>>,
    pub(super) gradient_inf: f64,
    pub(super) stop: &'static str,
    pub(super) status: u8,
}

impl Trace {
    pub(super) fn new(points: bool, objectives: bool) -> Self {
        Self {
            points: points.then(Vec::new),
            objectives: objectives.then(Vec::new),
            ..Self::default()
        }
    }
    fn record(&mut self, x: &[f64], sse: f64, g: &[f64]) {
        self.gradient_inf = g.iter().fold(0f64, |p, v| p.max(v.abs()));
        if let Some(path) = &mut self.points {
            path.push(x.to_vec());
        }
        if let Some(values) = &mut self.objectives {
            values.push(sse);
        }
    }
}

pub(super) fn solve(
    mut x: Vec<f64>,
    settings: Settings,
    eps: &[f64],
    mode: &str,
    legacy: bool,
    return_last: bool,
    mut trace: Trace,
    evaluate: impl Fn(&[f64]) -> Result<Profile, String>,
    design: &Matrix,
) -> Result<(Profile, Matrix, usize, Trace), String> {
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
    let gradient = |f: &Profile, at: &[f64]| -> Result<Vec<f64>, String> {
        if mode == "forward" {
            return (0..at.len())
                .map(|i| {
                    let mut trial = at.to_vec();
                    let dx = interval(at[i], eps[i])?;
                    trial[i] += eps[i];
                    Ok((evaluate(&trial)?.sse - f.sse) / dx)
                })
                .collect();
        }
        Ok(design
            .iter()
            .chain(&f.derivative)
            .enumerate()
            .map(|(i, v)| {
                // D = (prediction(x+dx)-prediction(x))/dx. Expand the
                // difference of squared residuals before summing it, so
                // subtraction of almost equal SSE values cannot erase it.
                let g = -2. * dot(&f.u, v);
                if mode == "stable_forward" {
                    Ok(g + interval(at[i], eps[i])? * dot(v, v))
                } else {
                    Ok(g)
                }
            })
            .collect::<Result<Vec<_>, String>>()?)
    };
    let mut f = evaluate(&x)?;
    let mut g = gradient(&f, &x)?;
    let mut h = initial(k, settings.hess_inv0)?;
    trace.record(&x, f.sse, &g);
    let mut decrease = norm(&g) / 2.;
    let mut accepted = 0;
    for iter in 0..=max {
        if converged(&g) {
            trace.stop = "gradient";
            return Ok((f, h, iter, trace));
        }
        if iter == max {
            trace.stop = "iteration_limit";
            trace.status = 1;
            break;
        }
        let dir: Vec<_> = h.iter().map(|v| -dot(v, &g)).collect();
        let slope = dot(&dir, &g);
        if slope >= 0. || !slope.is_finite() {
            trace.stop = "descent";
            trace.status = 2;
            break;
        }
        let evaluate_step = |a: f64| {
            let trial = minus(&x, -a, &dir);
            let next = evaluate(&trial)?;
            let grad = gradient(&next, &trial)?;
            Ok((next.sse, dot(&grad, &dir), (trial, next, grad)))
        };
        let search = if legacy {
            wolfe::project_v7(f.sse, slope, decrease, c1, c2, evaluate_step)
        } else {
            wolfe::search(f.sse, slope, decrease, c1, c2, evaluate_step)
        };
        let (a, (trial, next, grad)) = match search {
            Ok(step) => step,
            Err(e) if !return_last => return Err(e),
            Err(_) => {
                trace.stop = "line_search";
                trace.status = 2;
                break;
            }
        };
        trace.record(&trial, next.sse, &grad);
        let dx: Vec<_> = if legacy {
            minus(&trial, 1., &x)
        } else {
            dir.iter().map(|v| v * a).collect()
        };
        // SciPy exits before the rank-two update on the terminal step.
        if (!legacy && converged(&grad)) || norm(&dx) <= xt * (xt + norm(&trial)) {
            trace.stop = if !legacy && converged(&grad) {
                "gradient"
            } else {
                "step"
            };
            return Ok((next, h, iter + 1, trace));
        }
        let dg = minus(&grad, 1., &g);
        let denom = dot(&dx, &dg);
        if denom <= 0. || !denom.is_finite() {
            trace.stop = "curvature";
            trace.status = 2;
            if return_last {
                return Ok((next, h, iter + 1, trace));
            }
            break;
        }
        let u: Vec<_> = h.iter().map(|row| dot(row, &dg)).collect();
        let scale = 1. + dot(&dg, &u) / denom;
        for i in 0..k {
            for j in 0..k {
                h[i][j] += (scale * dx[i] * dx[j] - dx[i] * u[j] - dx[j] * u[i]) / denom;
            }
        }
        accepted = iter + 1;
        decrease = f.sse - next.sse;
        (x, f, g) = (trial, next, grad);
    }
    if return_last && trace.status != 0 {
        Ok((f, h, accepted, trace))
    } else {
        Err("NSLX BFGS did not converge".into())
    }
}
