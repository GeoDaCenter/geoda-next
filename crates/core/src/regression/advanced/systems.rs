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
    regimes: Option<String>,
    #[serde(default)]
    regime_lag_sep: bool,
    #[serde(default)]
    spat_diag: bool,
    nonspat_diag: Option<bool>,
    #[serde(default)]
    vm: bool,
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
    ) -> Result<(Solution, Vec<f64>, usize, f64, f64, f64), String> {
        let spectrum = lu::Exact::new(w)?;
        let mut lam = vec![];
        let mut independent = 0.;
        for (z, y) in self.z.iter().zip(&self.y) {
            // Replace the first group intercept by the sum of all intercepts.
            let mut cols = z.clone();
            cols[0].fill(1.);
            let fit = spatial_solver(
                &cols,
                y,
                w,
                false,
                None,
                None,
                Controls {
                    method: if w.keys.len() > 512 {
                        Method::Lu
                    } else {
                        Method::Auto
                    },
                    epsilon: None,
                },
            )?;
            independent += fit.loglik + 0.5 * y.len() as f64 * (1. + TAU.ln());
            lam.push(fit.fit.beta[z.len()]);
        }
        let mut s = self.sur(&self.initial()?, true, 5, 1e-5)?.0;
        let null = -0.5 * w.keys.len() as f64 * logdet(&s.sig)?;
        let mut prev = f64::INFINITY;
        for it in 1..=limit {
            s = self.solve(&s.u, Some((w, &lam)))?;
            let (next, ll) = profile(&s.u, w, &spectrum, lam)?;
            lam = next;
            if (prev - ll).abs() <= eps {
                return Ok((s, lam, it, ll, independent, null));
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
    // spreg also accepts this reporting switch on GM and IV systems,
    // but only SUR and SURerrorML compute correlation tests.
    let nonspat = o.nonspat_diag.unwrap_or(true);
    let spatial = lag || ml || model == "sur_error_gm";
    let iv = lag || model == "three_sls";
    let groups = o
        .regimes
        .as_deref()
        .map(|f| regimes::partition(ds, f))
        .transpose()?;
    if o.regime_lag_sep && (!lag || groups.is_none())
        || o.vm && !ml && model != "sur_error_gm"
        || o.spat_diag && !(spatial || model == "sur")
    {
        return Err("Unsupported system diagnostic or lag options".into());
    }
    if (spatial || o.spat_diag) != w.is_some() {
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
        let (obs, z, design, labels) = if let Some(gs) = &groups {
            if let Some(f) = &o.regimes {
                if *f == eq.y || eq.x.iter().chain(&eq.yend).chain(&eq.q).any(|v| v == f) {
                    return Err("Exclude regimes from system variables".into());
                }
            }
            system_design(ds, eq, gs, w, iv, lag, &o.w_lags, o.lag_q, o.regime_lag_sep)?
        } else if iv {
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
    let mut tests = vec![];
    let (s, it) = match model {
        "sur_error_ml" => {
            let (s, l, i, ll, independent, null) = sys.ml(w.unwrap(), eps, limit)?;
            if nonspat {
                tests.push(test(
                    "lrtest",
                    "LR (cross-equation correlation)",
                    m * (m - 1) / 2,
                    2. * (ll - independent),
                ));
            }
            if o.spat_diag {
                tests.push(test(
                    "likrlambda",
                    "LR (spatial errors)",
                    m,
                    2. * (ll - null),
                ));
            }
            if o.vm {
                lambda_inference(w.unwrap(), &l, &s.sig, o.spat_diag, &mut tests, &mut extra)?;
            }
            extra["lambda"] = json!(l);
            extra["concentrated_loglik"] = json!(ll);
            extra["loglik"] = json!(ll - 0.5 * (m * n) as f64 * (1. + TAU.ln()));
            (s, i)
        }
        "sur_error_gm" => {
            // spreg accepts vm and spat_diag here as reporting switches.
            // The GM fit does not estimate a covariance matrix for lambda.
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
    if let Some(groups) = &groups {
        extra["regimes"] = json!(o.regimes);
        extra["groups"] = json!(groups
            .iter()
            .map(|(label, rows)| json!({"label":label,"n":rows.len()}))
            .collect::<Vec<_>>());
        for (i, eq) in eqs.iter().enumerate() {
            let k = eq.x.len() + 1;
            let mut at = sys.offset[i];
            for width in [k, eq.yend.len() + usize::from(o.regime_lag_sep)] {
                if width == 0 {
                    continue;
                }
                let offsets = (0..groups.len())
                    .map(|j| at + j * width)
                    .collect::<Vec<_>>();
                let values = contrasts(&s.b, &s.vm, &offsets, &names[at..at + width])?;
                for mut v in values.as_array().unwrap().clone() {
                    v["id"] = json!(format!("eq_{i}_{at}_{}", v["id"].as_str().unwrap()));
                    v["name"] = json!(format!("{} · {}", eq.y, v["name"].as_str().unwrap()));
                    tests.push(v);
                }
                at += width * groups.len();
            }
        }
    }
    if model == "sur" && (o.spat_diag || nonspat) {
        sur_tests(&sys, &s, &e, w, nonspat, &mut tests)?;
    }
    if lag && o.spat_diag {
        let idx: Vec<_> = (0..m)
            .flat_map(|i| {
                let k = terms[i].len();
                let count = if o.regime_lag_sep {
                    groups.as_ref().unwrap().len()
                } else {
                    1
                };
                let stride = 1 + eqs[i].yend.len();
                (0..count)
                    .map(move |j| k - 1 - j * stride)
                    .map(|j| sys.offset[i] + j)
                    .collect::<Vec<_>>()
            })
            .collect();
        let b: Vec<_> = idx.iter().map(|&i| s.b[i]).collect();
        let vm = idx
            .iter()
            .map(|&i| idx.iter().map(|&j| s.vm[i][j]).collect())
            .collect();
        tests.push(test(
            "joinrho",
            "Joint spatial lags",
            idx.len(),
            quadratic(&b, vm)?,
        ));
    }
    result["diagnostics"].as_array_mut().unwrap().extend(tests);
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
    if groups.is_some() {
        result["solver"]["method"] = json!("Joint regimes");
        result["vm_names"] = json!(names);
    }
    Ok(result)
}

// SURlagIV forms spatial instruments after expanding the exogenous columns.
// A common Wy is appended last, whereas local Wy joins the endogenous block.
fn system_design(
    ds: &Dataset,
    eq: &Equation,
    groups: &[(String, Vec<usize>)],
    w: Option<&Weights>,
    iv: bool,
    lag: bool,
    order: &Option<usize>,
    lag_q: Option<bool>,
    local: bool,
) -> Result<(Vec<f64>, Matrix, Matrix, Vec<String>), String> {
    let d = request::prepare(
        ds,
        &Request {
            model: Model::Ols,
            weights: None,
            x: &eq.x,
            y: &eq.y,
        },
    )?;
    if (!iv && (!eq.yend.is_empty() || !eq.q.is_empty()))
        || (iv && !lag && eq.yend.is_empty())
        || eq.yend.len() > eq.q.len()
        || eq.yend.is_empty() != eq.q.is_empty()
    {
        return Err("Invalid system instruments".into());
    }
    let mut seen = BTreeSet::new();
    if eq.yend.len() > 16
        || eq.q.len() > 16
        || std::iter::once(&eq.y)
            .chain(&eq.x)
            .chain(&eq.yend)
            .chain(&eq.q)
            .any(|v| !seen.insert(v))
    {
        return Err("Use distinct equation fields and up to 16 instruments".into());
    }
    let order = order.unwrap_or(1);
    if !(1..=8).contains(&order) {
        return Err("Invalid spatial instrument order".into());
    }
    let n = d.n;
    let k = groups.len() * (eq.x.len() + 1);
    let q = groups.len() * eq.q.len();
    let h = k
        + q
        + if lag {
            order * (k - 1 + if lag_q.unwrap_or(true) { q } else { 0 })
        } else {
            0
        };
    check_size(n, h)?;
    check_size(
        n,
        k + groups.len() * (eq.yend.len() + usize::from(local)) + usize::from(lag && !local),
    )?;
    let expand = |v: &Matrix| -> Matrix {
        let mut out = vec![];
        for (_, rows) in groups {
            for col in v {
                let mut a = vec![0.; n];
                for &i in rows {
                    a[i] = col[i];
                }
                out.push(a);
            }
        }
        out
    };
    let names = |labels: &[String]| -> Vec<String> {
        groups
            .iter()
            .flat_map(|(g, _)| labels.iter().map(move |s| format!("{g}_{s}")))
            .collect()
    };
    let mut z = expand(&d.design);
    let mut labels = names(
        &std::iter::once("CONSTANT".to_string())
            .chain(eq.x.iter().cloned())
            .collect::<Vec<_>>(),
    );
    if !iv {
        return Ok((d.outcome, z.clone(), z, labels));
    }
    let get = |cols: &[String]| {
        cols.iter()
            .map(|c| request::column(ds, c))
            .collect::<Result<Matrix, _>>()
    };
    let mut instruments = z.clone();
    instruments.extend(expand(&get(&eq.q)?));
    let mut end = get(&eq.yend)?;
    let mut vars = eq.yend.clone();
    if local {
        end.push(w.unwrap().lag_vector(&d.outcome));
        vars.push(format!("W_{}", eq.y));
    }
    z.extend(expand(&end));
    labels.extend(names(&vars));
    if lag {
        let w = w.unwrap();
        if !local {
            z.push(w.lag_vector(&d.outcome));
            labels.push(format!("_Global_W_{}", eq.y));
        }
        let mut src = instruments[1..if lag_q.unwrap_or(true) { k + q } else { k }].to_vec();
        for _ in 0..order {
            for col in &mut src {
                *col = w.lag_vector(col);
            }
            instruments.extend(src.clone());
        }
    }
    let basis = gmm::joint::orthonormal(&instruments)?;
    let projected = z
        .iter()
        .map(|v| linear(&basis, &basis.iter().map(|c| dot(c, v)).collect::<Vec<_>>()))
        .collect();
    Ok((d.outcome, z, projected, labels))
}

fn quadratic(x: &[f64], v: Matrix) -> Result<f64, String> {
    let q = dot(x, &linear(&inverse(v)?, x));
    if q.is_finite() && q >= 0. {
        Ok(q)
    } else {
        Err("Invalid system test".into())
    }
}

fn sur_tests(
    sys: &System,
    s: &Solution,
    e: &Matrix,
    w: Option<&Weights>,
    nonspatial: bool,
    tests: &mut Vec<Value>,
) -> Result<(), String> {
    let n = e[0].len() as f64;
    let m = e.len();
    if nonspatial {
        let sig = covariance(e);
        let mut lm = 0.;
        for i in 0..m {
            for j in 0..i {
                lm += n * sig[i][j].powi(2) / (sig[i][i] * sig[j][j]);
            }
        }
        let lr = n * ((0..m).map(|i| sig[i][i].ln()).sum::<f64>() - logdet(&s.sig)?);
        let df = m * (m - 1) / 2;
        tests.push(test("lrtest", "LR (cross-equation correlation)", df, lr));
        tests.push(test("lmtest", "LM (cross-equation correlation)", df, lm));
    }
    let Some(w) = w else { return Ok(()) };
    let p = inverse(s.sig.clone())?;
    let t2 = w.squared_norm();
    let t1 = diagnostics::trace(w, None) - t2;
    let mut info = vec![vec![0.; m]; m];
    let mut err = vec![0.; m];
    let mut lag = vec![0.; m];
    let mut bp = vec![vec![0.; sys.k]; m];
    let mut fitted = vec![];
    for i in 0..m {
        let wy = w.lag_vector(&sys.y[i]);
        let we = w.lag_vector(&s.u[i]);
        fitted.push(minus(&wy, 1., &we));
        for j in 0..m {
            info[i][j] = p[i][j] * s.sig[i][j] * t2 + if i == j { t1 } else { 0. };
            err[i] += p[i][j] * dot(&s.u[j], &we);
            // spreg surLMlag takes column sums of Sigma^-1 (E'WY).
            lag[i] += p[j].iter().sum::<f64>() * dot(&s.u[j], &wy);
            for (k, col) in sys.x[j].iter().enumerate() {
                bp[i][sys.offset[j] + k] = p[j][i] * dot(col, &fitted[i]);
            }
        }
    }
    tests.push(test(
        "lmEtest",
        "LM (spatial errors)",
        m,
        quadratic(&err, info.clone())?,
    ));
    for i in 0..m {
        let v = linear(&s.vm, &bp[i]);
        for j in 0..m {
            info[i][j] += p[i][j] * dot(&fitted[i], &fitted[j]) - dot(&v, &bp[j]);
        }
    }
    tests.push(test(
        "lmlagtest",
        "LM (spatial lags)",
        m,
        quadratic(&lag, info)?,
    ));
    Ok(())
}

// Expected information for (lambda, vech(Sigma)). Stream columns of
// W(I-lambda W)^-1 to avoid retaining a dense n by n matrix per equation.
fn lambda_inference(
    w: &Weights,
    l: &[f64],
    sig: &Matrix,
    spatial: bool,
    tests: &mut Vec<Value>,
    out: &mut Value,
) -> Result<(), String> {
    let plan = lu::Plan::new(w)?;
    let n = w.keys.len();
    let m = l.len();
    if plan.work().saturating_mul(n).saturating_mul(m) > 200_000_000
        || n.saturating_mul(n).saturating_mul(m * m) > 300_000_000
    {
        return Err("SUR lambda inference exceeds work limit".into());
    }
    let p = inverse(sig.clone())?;
    let pairs: Vec<_> = (0..m).flat_map(|i| (i..m).map(move |j| (i, j))).collect();
    let size = m + pairs.len();
    let mut info = vec![vec![0.; size]; size];
    let factors = l
        .iter()
        .map(|&v| plan.spatial(v))
        .collect::<Result<Vec<_>, _>>()?;
    for k in 0..n {
        let mut unit = vec![0.; n];
        unit[k] = 1.;
        let col = w.lag_vector(&unit);
        let d: Matrix = factors.iter().map(|f| f.solve(&col, false)).collect();
        for i in 0..m {
            for j in 0..m {
                info[i][j] += p[i][j] * sig[i][j] * dot(&d[i], &d[j]);
            }
        }
    }
    for i in 0..m {
        let (score, curvature) = plan.score(l[i])?;
        info[i][i] -= curvature;
        for (j, &(a, b)) in pairs.iter().enumerate() {
            if i == a || i == b {
                info[i][m + j] = -score * p[a][b];
                info[m + j][i] = info[i][m + j];
            }
        }
    }
    for (u, &(i, j)) in pairs.iter().enumerate() {
        for (v, &(h, k)) in pairs.iter().enumerate() {
            let f = if i == j { 0.5 } else { 1. } * if h == k { 0.5 } else { 1. };
            info[m + u][m + v] = n as f64 * f * (p[i][h] * p[j][k] + p[i][k] * p[j][h]);
        }
    }
    let all = inverse(info)?;
    let vm: Matrix = all[..m].iter().map(|r| r[..m].to_vec()).collect();
    out["lambda_sigma_vm"] = json!(all);
    out["lambda_inference"] = inference_result(l, &vm, None)?;
    let equal = contrasts(l, &vm, &(0..m).collect::<Vec<_>>(), &["lambda".to_string()])?;
    tests.push(test(
        "lamtest",
        "Equal spatial errors",
        m - 1,
        equal[0]["stat"].as_f64().ok_or("Invalid lambda test")?,
    ));
    if spatial {
        tests.push(test(
            "joinlam",
            "Joint spatial errors",
            m,
            quadratic(l, vm)?,
        ));
    }
    Ok(())
}
