//! Feasible GLS and IV systems. Equations share rows, not necessarily predictors.
use std::collections::BTreeSet;
// Form the coefficient blocks directly, without an NT by NT Kronecker matrix.
use super::*;

pub(super) fn supports(m: &str) -> bool {
    matches!(
        m,
        "sur" | "three_sls" | "sur_lag_iv" | "sur_error_gm" | "sur_error_ml"
    )
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Equation {
    y: String,
    x: Vec<String>,
    #[serde(default)]
    yend: Vec<String>,
    #[serde(default)]
    q: Vec<String>,
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Options {
    equations: Vec<Equation>,
    #[serde(default)]
    yend: Vec<String>,
    #[serde(default)]
    q: Vec<String>,
    #[serde(default)]
    iter: bool,
    max_iter: Option<usize>,
    epsilon: Option<f64>,
    w_lags: Option<usize>,
    lag_q: Option<bool>,
}

struct System {
    y: Matrix,
    z: Vec<Matrix>,
    x: Vec<Matrix>,
    offset: Vec<usize>,
    k: usize,
}
struct Solution {
    b: Vec<f64>,
    vm: Matrix,
    sig: Matrix,
    u: Matrix,
}
fn covariance(e: &Matrix) -> Matrix {
    e.iter()
        .map(|a| e.iter().map(|b| dot(a, b) / a.len() as f64).collect())
        .collect()
}
fn logdet(a: &Matrix) -> Result<f64, String> {
    let mut l = a.clone();
    let mut result = 0.;
    for i in 0..a.len() {
        for j in 0..=i {
            let v = a[i][j] - dot(&l[i][..j], &l[j][..j]);
            if i == j {
                if !(v > 1e-13 * a[i][i] && v.is_finite()) {
                    return Err("Singular system residual covariance".into());
                }
                l[i][i] = v.sqrt();
                result += v.ln();
            } else {
                l[i][j] = v / l[j][j];
            }
        }
    }
    Ok(result)
}
impl System {
    fn solve(&self, e: &Matrix, filter: Option<(&Weights, &[f64])>) -> Result<Solution, String> {
        let m = e.len();
        let transform = |i: usize, v: &[f64]| {
            if let Some((w, l)) = filter {
                minus(v, l[i], &w.lag_vector(v))
            } else {
                v.to_vec()
            }
        };
        let x: Vec<Matrix> = (0..m)
            .map(|i| self.x[i].iter().map(|v| transform(i, v)).collect())
            .collect();
        let y: Matrix = (0..m).map(|i| transform(i, &self.y[i])).collect();
        let sig = covariance(&(0..m).map(|i| transform(i, &e[i])).collect());
        logdet(&sig)?;
        let weight = inverse(sig.clone())?;
        let mut gram = vec![vec![0.; self.k]; self.k];
        let mut rhs = vec![0.; self.k];
        for r in 0..m {
            for t in 0..m {
                for (i, a) in x[r].iter().enumerate() {
                    let row = self.offset[r] + i;
                    rhs[row] += weight[r][t] * dot(a, &y[t]);
                    for (j, b) in x[t].iter().enumerate() {
                        gram[row][self.offset[t] + j] = weight[r][t] * dot(a, b);
                    }
                }
            }
        }
        let vm = inverse(gram)?;
        let b = linear(&vm, &rhs);
        let u = (0..m)
            .map(|i| minus(&self.y[i], 1., &linear(&self.z[i], &b[self.offset[i]..])))
            .collect();
        Ok(Solution { b, vm, sig, u })
    }

    fn sur(
        &self,
        e: &Matrix,
        iter: bool,
        limit: usize,
        eps: f64,
    ) -> Result<(Solution, usize), String> {
        let mut s = self.solve(e, None)?;
        if !iter {
            return Ok((s, 1));
        }
        let mut old = (0..e.len()).map(|i| s.sig[i][i].ln()).sum::<f64>();
        let mut det = logdet(&s.sig)?;
        let mut i = 0;
        while (old - det).abs() > eps && i <= limit {
            i += 1;
            old = det;
            s = self.solve(&s.u, None)?;
            det = logdet(&s.sig)?;
        }
        Ok((s, i))
    }

    fn ml(
        &self,
        w: &Weights,
        eps: f64,
        limit: usize,
    ) -> Result<(Solution, Vec<f64>, usize, f64), String> {
        let spectrum = lu::Exact::new(w)?;
        let mut lam = vec![];
        for (z, y) in self.z.iter().zip(&self.y) {
            lam.push(
                spatial_solver(z, y, w, false, None, None, w.keys.len() > 512)?
                    .fit
                    .beta[z.len()],
            );
        }
        let mut s = self.sur(&self.initial()?, true, 5, 1e-5)?.0;
        let mut prev = f64::INFINITY;
        for it in 1..=limit {
            s = self.solve(&s.u, Some((w, &lam)))?;
            let (next, ll) = profile(&s.u, w, &spectrum, lam)?;
            lam = next;
            if (prev - ll).abs() <= eps {
                return Ok((s, lam, it, ll));
            }
            prev = ll;
        }
        Err("SUR error ML did not converge".into())
    }

    fn initial(&self) -> Result<Matrix, String> {
        (0..self.y.len())
            .map(|i| {
                let b = least_squares(&self.x[i], &self.y[i])?.beta;
                Ok(minus(&self.y[i], 1., &linear(&self.z[i], &b)))
            })
            .collect()
    }
}

// At fixed betas, det(Sigma) factors into the determinant for the other
// equations and the residual sum of squares conditional on those equations.
// Each coordinate therefore has a scalar profile score.
fn profile(
    e: &Matrix,
    w: &Weights,
    spec: &lu::Exact,
    mut lam: Vec<f64>,
) -> Result<(Vec<f64>, f64), String> {
    let n = e[0].len() as f64;
    let we: Matrix = e.iter().map(|r| w.lag_vector(r)).collect();
    let mut u: Matrix = (0..e.len()).map(|i| minus(&e[i], lam[i], &we[i])).collect();
    for _ in 0..120 {
        let mut diff: f64 = 0.;
        for i in 0..e.len() {
            let other: Matrix = u
                .iter()
                .enumerate()
                .filter(|(j, _)| *j != i)
                .map(|(_, v)| v.clone())
                .collect();
            let residual = |v: &[f64]| -> Result<Vec<f64>, String> {
                Ok(minus(
                    v,
                    1.,
                    &linear(&other, &least_squares(&other, v)?.beta),
                ))
            };
            let a = residual(&e[i])?;
            let b = residual(&we[i])?;
            let mut lo = -0.9999999;
            let mut hi = 0.9999999;
            // Reuse the last coordinate. The sparse factor gives the score
            // and its derivative, allowing a safeguarded Newton step. Keep
            // the same bisection for dense and nonconcave profiles.
            let mut v = if matches!(spec, lu::Exact::Sparse(_)) {
                lam[i]
            } else {
                0.
            };
            let bb = dot(&b, &b);
            for step in 0..62 {
                let residual = minus(&a, v, &b);
                let ss = dot(&residual, &residual);
                let numerator = dot(&residual, &b);
                let (score, curvature) = match spec {
                    lu::Exact::Sparse(plan) => plan.score(v)?,
                    _ => (spec.logdet(v)?.1, f64::NAN),
                };
                let g = score + n * numerator / ss;
                let h = curvature + n * (2. * (numerator / ss).powi(2) - bb / ss);
                if !g.is_finite() {
                    return Err("Singular SUR profile".into());
                }
                if g > 0. {
                    lo = v;
                } else {
                    hi = v;
                }
                let candidate = v - g / h;
                if step < 12 && h < 0. && candidate >= lo && candidate <= hi {
                    if (candidate - v).abs() <= 1e-14 {
                        v = candidate;
                        break;
                    }
                    v = candidate;
                } else {
                    v = (lo + hi) * 0.5;
                }
                if hi - lo < 2e-15 {
                    break;
                }
            }
            if v.abs() > 0.9999998 {
                return Err("SUR error optimum on boundary".into());
            }
            diff = diff.max((v - lam[i]).abs());
            lam[i] = v;
            u[i] = minus(&e[i], v, &we[i]);
        }
        if diff < 1e-10 {
            let ll = lam
                .iter()
                .try_fold(0., |ll, v| spec.logdet(*v).map(|s| ll + s.0))?
                - 0.5 * n * logdet(&covariance(&u))?;
            return Ok((lam, ll));
        }
    }
    Err("SUR error likelihood profile failed to converge".into())
}

pub(super) fn fit(
    ds: &Dataset,
    w: Option<&Weights>,
    model: &str,
    y: &str,
    x: &[String],
    options: Value,
) -> Result<Value, String> {
    let o: Options = serde_json::from_value(options).map_err(|e| e.to_string())?;
    let mut eqs = o.equations;
    if !(1..=7).contains(&eqs.len()) {
        return Err("Choose two to eight equations".into());
    }
    eqs.insert(
        0,
        Equation {
            y: y.into(),
            x: x.to_vec(),
            yend: o.yend,
            q: o.q,
        },
    );
    let m = eqs.len();
    let n = ds.keys.len();
    let lag = model == "sur_lag_iv";
    let ml = model == "sur_error_ml";
    let spatial = lag || ml || model == "sur_error_gm";
    let iv = lag || model == "three_sls";
    if spatial != w.is_some() {
        return Err("Only spatial systems require a graph".into());
    }
    if let Some(graph) = w {
        request::validate(ds, graph, ml)?;
    }
    if (!lag && (o.w_lags.is_some() || o.lag_q.is_some()))
        || (o.iter && model != "sur")
        || (!o.iter && !ml && (o.epsilon.is_some() || o.max_iter.is_some()))
    {
        return Err("Incompatible system options".into());
    }
    let limit = o.max_iter.unwrap_or(if ml { 600 } else { 5 });
    let eps = o.epsilon.unwrap_or(if ml { 1e-7 } else { 1e-5 });
    if !(eps > 0. && eps < 1.) || !(1..=if ml { 600 } else { 200 }).contains(&limit) {
        return Err("Invalid system iteration controls".into());
    }
    let mut sys = System {
        z: vec![],
        x: vec![],
        y: vec![],
        k: 0,
        offset: vec![],
    };
    let mut names = vec![];
    let mut terms = vec![];
    let mut warnings = vec![];
    let mut seen = BTreeSet::new();
    for eq in &eqs {
        if !seen.insert(&eq.y) {
            return Err("Choose distinct system outcomes".into());
        }
        let (obs, z, design, labels) = if iv {
            let opts = IvOptions {
                yend: eq.yend.clone(),
                q: eq.q.clone(),
                w_lags: o.w_lags,
                lag_q: o.lag_q,
                ..Default::default()
            };
            let d = extensions::design(
                ds,
                w,
                if lag { IvMethod::GmLag } else { IvMethod::Tsls },
                &eq.y,
                &eq.x,
                &opts,
            )?;
            warnings.extend(d.warnings);
            (d.outcome, d.z, d.projected, d.names)
        } else {
            if !eq.yend.is_empty() || !eq.q.is_empty() {
                return Err("Excluded instruments require an IV system".into());
            }
            let d = request::prepare(
                ds,
                &Request {
                    model: Model::Ols,
                    weights: None,
                    y: &eq.y,
                    x: &eq.x,
                },
            )?;
            let labels = std::iter::once("CONSTANT".into())
                .chain(eq.x.iter().cloned())
                .collect();
            (d.outcome, d.design.clone(), d.design, labels)
        };
        sys.offset.push(sys.k);
        sys.k += z.len();
        if sys.k > 128 || n > 2_000_000 / sys.k {
            return Err("System exceeds 128 coefficients or 2 million design cells".into());
        }
        names.extend(labels.iter().map(|s| format!("{} · {s}", eq.y)));
        terms.push(labels);
        sys.z.push(z);
        sys.x.push(design);
        sys.y.push(obs);
    }
    let e = sys.initial()?;
    let mut extra = json!({});
    let (s, it) = match model {
        "sur_error_ml" => {
            let (s, l, i, ll) = sys.ml(w.unwrap(), eps, limit)?;
            extra["lambda"] = json!(l);
            extra["concentrated_loglik"] = json!(ll);
            extra["loglik"] = json!(ll - 0.5 * (m * n) as f64 * (1. + TAU.ln()));
            (s, i)
        }
        "sur_error_gm" => {
            let w = w.unwrap();
            let lam = e
                .iter()
                .map(|v| gmm::moments::classic(w, v))
                .collect::<Result<Vec<_>, _>>()?;
            extra["lambda"] = json!(lam);
            (sys.solve(&e, Some((w, &lam)))?, 1)
        }
        _ => sys.sur(&e, o.iter, limit, eps)?,
    };
    let mut result = inference_result(&s.b, &s.vm, None)?;
    if terms.iter().all(|t| t.len() == terms[0].len()) {
        if terms.iter().any(|v| *v != terms[0]) {
            warnings.push("Cross-equation Chow tests compare terms by position. Verify the order before interpreting them.".into());
        }
        result["diagnostics"] = contrasts(&s.b, &s.vm, &sys.offset, &terms[0])?;
    }
    let mut equations = vec![];
    for i in 0..m {
        let fitted = minus(&sys.y[i], 1., &s.u[i]);
        let start = sys.offset[i];
        let stop = start + terms[i].len();
        equations.push(json!({"y":eqs[i].y,"names":terms[i],"beta":s.b[start..stop],"fitted":fitted,"residuals":s.u[i],"sigma2":s.sig[i][i],"df":n-terms[i].len()}));
    }
    let corr: Matrix = (0..m)
        .map(|i| {
            (0..m)
                .map(|j| s.sig[i][j] / (s.sig[i][i] * s.sig[j][j]).sqrt())
                .collect()
        })
        .collect();
    if model == "sur" {
        extra["loglik"] = json!(-0.5 * n as f64 * (m as f64 * (1. + TAU.ln()) + logdet(&s.sig)?));
    }
    let common = json!({"model":model,"y":y,"x":x,"n":n,"names":names,"equations":equations,"sigma":s.sig,"corr":corr,
 "fitted":equations[0]["fitted"],"residuals":s.u[0],"pred_error":s.u[0],"links":w.map_or(0,|g|g.neighbors.iter().map(Vec::len).sum::<usize>()),
 "solver":{"method":model,"iterations":it},"warnings":warnings});
    result
        .as_object_mut()
        .unwrap()
        .extend(common.as_object().unwrap().clone());
    result
        .as_object_mut()
        .unwrap()
        .extend(extra.as_object().unwrap().clone());
    Ok(result)
}
