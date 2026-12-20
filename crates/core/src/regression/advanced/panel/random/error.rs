//! ML error RE separates the within and between filters. Write
//! B = I - λW and q = log(1 + T σ²_u/σ²). The between Cholesky factor
//! operates on the unit means, with observations ordered by unit ID.
use super::*;

fn chol(a: &Matrix, r: f64) -> Result<Matrix, String> {
    let n = a.len();
    let mut l = vec![vec![0.; n]; n];
    for i in 0..n {
        for j in 0..=i {
            let x = r * a[i][j] + f64::from(i == j) - dot(&l[i][..j], &l[j][..j]);
            if i == j && !(x > 0.) {
                return Err("Invalid between-unit covariance".into());
            }
            l[i][j] = if i == j { x.sqrt() } else { x / l[j][j] };
        }
    }
    Ok(l)
}
fn forward(l: &Matrix, b: &mut [f64]) {
    for (i, row) in l.iter().enumerate() {
        b[i] = (b[i] - dot(&row[..i], &b[..i])) / row[i];
    }
}

struct Filter {
    gram: Matrix,
    l: Matrix,
    ls: LeastSquares,
    residuals: Vec<f64>,
    loglik: f64,
}

struct Profile<'a> {
    sample: &'a Sample<'a>,
    spectrum: Spectrum,
    cross: Matrix,
    symmetric: Matrix,
    means: Matrix,
    mean_lags: Matrix,
    within: Matrix,
    within_lags: Matrix,
}
impl<'a> Profile<'a> {
    fn new(s: &'a Sample) -> Self {
        let n = s.units.keys.len();
        let mut cross = vec![vec![0.; n]; n];
        let mut symmetric = cross.clone();
        for (i, neighbors) in s.units.neighbors.iter().enumerate() {
            let a = 1. / neighbors.len() as f64;
            for &j in neighbors {
                symmetric[i][j] += a;
                symmetric[j][i] += a;
                for &k in &s.units.neighbors[j] {
                    cross[i][k] += a / s.units.neighbors[k].len() as f64;
                }
            }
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
        Self {
            sample: s,
            spectrum: Spectrum::new(super::symmetric(s.units)),
            cross,
            symmetric,
            means,
            mean_lags,
            within,
            within_lags,
        }
    }

    fn filter(&self, lam: f64, q: f64) -> Result<Filter, String> {
        let s = self.sample;
        let mut gram = self.cross.clone();
        for (i, row) in gram.iter_mut().enumerate() {
            for (j, v) in row.iter_mut().enumerate() {
                *v = lam * lam * *v - lam * self.symmetric[i][j] + f64::from(i == j);
            }
        }
        let l = chol(&gram, q.exp_m1())?;
        let mut cols = Vec::new();
        for j in 0..self.means.len() {
            let mut mean = minus(&self.means[j], lam, &self.mean_lags[j]);
            forward(&l, &mut mean);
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
            + s.panel.periods as f64 * self.spectrum.logdet(lam).0
            - l.iter()
                .enumerate()
                .map(|(i, row)| row[i].ln())
                .sum::<f64>();
        if !loglik.is_finite() {
            return Err("Degenerate spatial error likelihood".into());
        }
        Ok(Filter {
            gram,
            l,
            ls,
            residuals,
            loglik,
        })
    }

    // Damped Newton on the two concentrated parameters. The variance
    // component can be exactly zero. At that boundary use a one-sided score.
    fn optimum(&self) -> Result<(f64, f64, usize), String> {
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
                < 1e-9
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
fn covariance(s: &Sample, fit: &Filter, lam: f64, var: f64) -> Result<Matrix, String> {
    let h = influence(s.units, lam)?;
    let n = h.len();
    let t = s.panel.periods as f64;
    let mut scores = vec![vec![vec![0.; n]; n]; 3];
    let mut info = vec![vec![0.; 3]; 3];
    for i in 0..n {
        for j in 0..n {
            let a = h[i][j] + h[j][i];
            scores[0][i][j] = a;
            scores[1][i][j] = t * fit.gram[i][j] / var;
            scores[2][i][j] = f64::from(i == j) / var;
            info[0][0] += (t - 1.) * a * a;
        }
        info[0][2] += (t - 1.) * 2. * h[i][i] / var;
    }
    info[2][0] = info[0][2];
    info[2][2] = (t - 1.) * n as f64 / var.powi(2);
    for score in &mut scores {
        for row in score {
            forward(&fit.l, row);
            for i in (0..n).rev() {
                let sum: f64 = (i + 1..n).map(|j| fit.l[j][i] * row[j]).sum();
                row[i] = (row[i] - sum) / fit.l[i][i];
            }
        }
    }
    for i in 0..3 {
        for j in 0..3 {
            for a in 0..n {
                for b in 0..n {
                    info[i][j] += scores[i][a][b] * scores[j][b][a];
                }
            }
            info[i][j] *= 0.5;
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

pub(super) fn estimate(s: &Sample) -> Result<Estimate, String> {
    let profile = Profile::new(s);
    let (lam, q, it) = profile.optimum()?;
    let fit = profile.filter(lam, q)?;
    let var = dot(&fit.residuals, &fit.residuals) / s.y.len() as f64;
    let vm = covariance(s, &fit, lam, var)?;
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
