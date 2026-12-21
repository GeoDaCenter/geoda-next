//! ML error RE separates the within and between filters. Write
//! B = I - λW and q = log(1 + T σ²_u/σ²). The between Cholesky factor
//! operates on the unit means, with observations ordered by unit ID.
use super::*;

struct Filter {
    ls: LeastSquares,
    residuals: Vec<f64>,
    loglik: f64,
}

struct Profile<'a> {
    sample: &'a Sample<'a>,
    spatial: lu::Plan,
    between: lu::Plan,
    means: Matrix,
    mean_lags: Matrix,
    within: Matrix,
    within_lags: Matrix,
}
impl<'a> Profile<'a> {
    fn new(s: &'a Sample) -> Result<Self, String> {
        let spatial = lu::Plan::new(s.units)?;
        let between = lu::Plan::gram(s.units, true)?;
        if (spatial.work() + between.work()).saturating_mul(s.units.keys.len()) > 200_000_000 {
            return Err("Random error information exceeds sparse work limit".into());
        }
        let means: Matrix =
            s.x.iter()
                .map(|v| s.panel.means(v))
                .chain([s.panel.means(s.y)])
                .collect();
        let mean_lags = means.iter().map(|v| s.units.lag_vector(v)).collect();
        let within: Matrix =
            s.x.iter()
                .map(|v| s.panel.within(v, 1.))
                .chain([s.panel.within(s.y, 1.)])
                .collect();
        let within_lags = within.iter().map(|v| s.w.lag_vector(v)).collect();
        Ok(Self {
            sample: s,
            spatial,
            between,
            means,
            mean_lags,
            within,
            within_lags,
        })
    }

    fn filter(&self, lam: f64, q: f64) -> Result<Filter, String> {
        let s = self.sample;
        let l = self.between.between(lam, q.exp_m1())?;
        let mut cols = Vec::new();
        for j in 0..self.means.len() {
            let mut mean = minus(&self.means[j], lam, &self.mean_lags[j]);
            l.forward(&mut mean);
            let mut z = minus(&self.within[j], lam, &self.within_lags[j]);
            for (v, &u) in z.iter_mut().zip(&s.panel.unit) {
                *v += mean[u];
            }
            cols.push(z);
        }
        let y = cols.pop().unwrap();
        let ls = least_squares(&cols, &y)?;
        let residuals = minus(&y, 1., &linear(&cols, &ls.beta));
        let loglik = likelihood(y.len(), dot(&residuals, &residuals))
            + s.panel.periods as f64 * self.spatial.logdet(lam)?.0
            - 0.5 * l.logdet();
        if !loglik.is_finite() {
            return Err("Degenerate spatial error likelihood".into());
        }
        Ok(Filter {
            ls,
            residuals,
            loglik,
        })
    }

    // Damped Newton on the two concentrated parameters. The variance
    // component can be exactly zero. At that boundary use a one-sided score.
    fn optimum(&self, tol: f64) -> Result<(f64, f64, usize), String> {
        let objective = |a, b| {
            self.filter(a, b)
                .map(|f| -f.loglik / self.sample.y.len() as f64)
        };
        let (mut a, mut b) = (0., (self.sample.panel.periods as f64 * 0.1).ln_1p());
        let mut f = objective(a, b)?;
        let h = 0.0001;
        for it in 1..=60 {
            let (ap, am) = (objective(a + h, b)?, objective(a - h, b)?);
            let (bp, bm) = (objective(a, b + h)?, objective(a, b - h)?);
            let ga = (ap - am) / (2. * h);
            let gb = (bp - bm) / (2. * h);
            let aa = (ap + am - 2. * f) / (h * h);
            let bb = (bp + bm - 2. * f) / (h * h);
            let ab =
                (objective(a + h, b + h)? - objective(a + h, b - h)? - objective(a - h, b + h)?
                    + objective(a - h, b - h)?)
                    / (4. * h * h);
            let det = aa * bb - ab * ab;
            let (mut da, mut db) = if b == 0. && gb >= 0. {
                (-ga / aa.max(0.01), 0.)
            } else if aa > 0. && det > 1e-14 {
                ((ab * gb - bb * ga) / det, (ab * ga - aa * gb) / det)
            } else {
                (-ga, -gb)
            };
            if ga
                .abs()
                .max(if b == 0. { gb.min(0.).abs() } else { gb.abs() })
                < tol
            {
                return Ok((a, b, it));
            }
            let mut accepted = false;
            for _ in 0..40 {
                let x = (a + da).clamp(-0.999, 0.999);
                let y = (b + db).max(0.);
                let slope = ga * (x - a) + gb * (y - b);
                if slope < 0. && y < 700. {
                    let next = objective(x, y)?;
                    if next <= f + 1e-4 * slope {
                        (a, b, f) = (x, y, next);
                        accepted = true;
                        break;
                    }
                }
                da *= 0.5;
                db *= 0.5;
            }
            if !accepted {
                if ga
                    .abs()
                    .max(if b == 0. { gb.min(0.).abs() } else { gb.abs() })
                    < 1e-7
                {
                    return Ok((a, b, it));
                }
                break;
            }
        }
        Err("Spatial error random effects did not converge".into())
    }
}

// In unit-filtered coordinates the covariance derivatives are H+Hᵀ,
// T BBᵀ / σ² and I / σ². Whiten the between scores by solving LLᵀ.
fn covariance(
    profile: &Profile,
    fit: &Filter,
    lam: f64,
    q: f64,
    var: f64,
) -> Result<Matrix, String> {
    let s = profile.sample;
    let w = s.units;
    let n = w.keys.len();
    let t = s.panel.periods as f64;
    let l = profile.between.between(lam, q.exp_m1())?;
    let spatial = profile.spatial.spatial(lam)?;
    let mut info = vec![vec![0.; 3]; 3];
    // Accumulate the Frobenius products of L^-1 S_j L^-T one column
    // at a time. The within score uses the same operations without L.
    let score = |x: &[f64]| {
        let h = spatial.solve(&w.lag_vector(x), false);
        let ht = w.transpose_lag(&spatial.solve(x, true));
        minus(&h, -1., &ht)
    };
    for i in 0..n {
        let mut x = vec![0.; n];
        x[i] = 1.;
        let a = score(&x);
        info[0][0] += (t - 1.) * dot(&a, &a);
        info[0][2] += (t - 1.) * a[i] / var;
        l.backward(&mut x);
        let bt = minus(&x, lam, &w.transpose_lag(&x));
        let mut b = minus(&bt, lam, &w.lag_vector(&bt));
        for v in &mut b {
            *v *= t / var
        }
        let mut scores = [score(&x), b, x.iter().map(|v| v / var).collect()];
        for v in &mut scores {
            l.forward(v);
        }
        for j in 0..3 {
            for k in j..3 {
                info[j][k] += dot(&scores[j], &scores[k]);
            }
        }
    }
    info[2][2] += (t - 1.) * n as f64 / var.powi(2);
    for j in 0..3 {
        for k in j..3 {
            info[j][k] *= 0.5;
            info[k][j] = info[j][k];
        }
    }
    let lower = inverse(info)?;
    let k = s.x.len();
    let mut vm = scaled(fit.ls.inverse.clone(), var);
    vm.resize(k + 2, vec![]);
    for row in &mut vm {
        row.resize(k + 2, 0.);
    }
    for i in 0..2 {
        vm[k + i][k..].copy_from_slice(&lower[i][..2]);
    }
    Ok(vm)
}

pub(super) fn estimate(s: &Sample, epsilon: Option<f64>) -> Result<Estimate, String> {
    let profile = Profile::new(s)?;
    let (lam, q, it) = profile.optimum(epsilon.map_or(1e-9, |e| e / s.y.len() as f64))?;
    let fit = profile.filter(lam, q)?;
    let var = dot(&fit.residuals, &fit.residuals) / s.y.len() as f64;
    let vm = covariance(&profile, &fit, lam, q, var)?;
    let mut beta = fit.ls.beta;
    beta.extend([lam, q.exp_m1() * var / s.panel.periods as f64]);
    let extra = json!({"solver":{"method":"ML_ErrorRE","iterations":it},"loglik":fit.loglik,"e_filtered":fit.residuals});
    Ok(Estimate {
        beta,
        vm,
        parameters: vec!["lambda".into(), "sigma2_u".into()],
        extra,
        sigma2: var,
    })
}
