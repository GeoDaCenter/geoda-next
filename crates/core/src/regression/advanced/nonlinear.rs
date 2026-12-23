use super::*;
fn phi(v: f64) -> f64 {
    (-0.5 * v * v).exp() / TAU.sqrt()
}
fn cdf(v: f64) -> f64 {
    0.5 * libm::erfc(-v / std::f64::consts::SQRT_2)
}

#[derive(Deserialize, Default)]
#[serde(default, deny_unknown_fields)]
struct Probit {
    maxiter: Option<usize>,
    bstart: Option<Vec<f64>>,
    return_last: bool,
    predflag: bool,
    vm: Option<bool>,
    latex: Option<bool>,
    name_y: Option<String>,
    name_x: Option<Vec<String>>,
    legacy_optimizer: bool,
    optim: Option<String>,
    spat_diag: bool,
    scalem: Option<String>,
}
fn probit_tex(y: &str, labels: &[String], beta: &[f64], vm: &Matrix, show_vm: bool) -> String {
    use std::fmt::Write;
    let escape = |s: &str| {
        let mut out = String::new();
        for c in s.chars() {
            match c {
                '\\' => out.push_str(r"\textbackslash{}"),
                '~' => out.push_str(r"\textasciitilde{}"),
                '^' => out.push_str(r"\textasciicircum{}"),
                '&' | '%' | '$' | '#' | '_' | '{' | '}' => {
                    out.push('\\');
                    out.push(c);
                }
                _ => out.push(c),
            }
        }
        out
    };
    let mut text = format!("Probit ({})\n", escape(y));
    text.push_str(
        r"\begin{tabular}{lrr}
Variable & Coefficient & Std. Error \\
",
    );
    for (i, name) in labels.iter().enumerate() {
        writeln!(
            text,
            r"{} & {:.7} & {:.7} \\",
            escape(name),
            beta[i],
            vm[i][i].sqrt()
        )
        .unwrap();
    }
    text.push_str(r"\end{tabular}");
    if show_vm {
        writeln!(
            text,
            "\nVariance-covariance matrix\n\\begin{{tabular}}{{l{}}}",
            "r".repeat(labels.len())
        )
        .unwrap();
        for (name, row) in labels.iter().zip(vm) {
            text.push_str(&escape(name));
            for v in row {
                write!(text, " & {v:.7}").unwrap();
            }
            text.push_str("\\\\\n");
        }
        text.push_str(r"\end{tabular}");
    }
    text
}
pub(super) fn probit(data: &request::Prepared, options: Value) -> Result<Value, String> {
    let opts: Probit = serde_json::from_value(options).map_err(|e| e.to_string())?;
    let limit = opts.maxiter.unwrap_or(100);
    if !(1..=10000).contains(&limit) {
        return Err("Choose 1–10000 Newton iterations".into());
    }
    let (x, y, n, k) = (&data.design, &data.outcome, data.n, data.k);
    let share = y.iter().sum::<f64>() / n as f64;
    if y.iter().any(|v| *v != 0. && *v != 1.) || !(share > 0. && share < 1.) {
        return Err("Probit requires both 0 and 1 and no other outcome values".into());
    }
    let step = |b: &[f64]| -> Result<_, String> {
        let xb = linear(x, b);
        let mut score = Vec::with_capacity(n);
        let mut weight = Vec::with_capacity(n);
        let mut ll = 0.;
        for (&v, &obs) in xb.iter().zip(y) {
            let sign = 2. * obs - 1.;
            let t = sign * v;
            let prob = cdf(t);
            if prob <= 0. || !prob.is_finite() {
                return Err("Unstable Probit likelihood. Check separation".into());
            }
            let ratio = phi(t) / prob;
            ll += prob.ln();
            score.push(sign * ratio);
            weight.push((ratio * (ratio + t)).sqrt());
        }
        let weighted: Matrix = x
            .iter()
            .map(|col| col.iter().zip(&weight).map(|(a, w)| a * w).collect())
            .collect();
        let vm = least_squares(&weighted, &vec![0.; n])?.inverse;
        let g: Vec<_> = x.iter().map(|col| dot(col, &score)).collect();
        let delta = linear(&vm, &g);
        let decrement = dot(&delta, &g);
        Ok((xb, score, vm, ll, delta, decrement, g, weighted))
    };
    if !matches!(
        opts.optim.as_deref(),
        None | Some("newton" | "bfgs" | "ncg")
    ) {
        return Err("Choose newton, bfgs or ncg".into());
    }
    let mut beta = match opts.bstart {
        None => coefficients(x, y)?.1,
        Some(v) if v.len() == k && v.iter().all(|x| x.is_finite()) => v,
        _ => return Err("Include one starting value per coefficient".into()),
    };
    let mut state = step(&beta)?;
    let method = opts.optim.as_deref().unwrap_or("newton");
    // spreg passes maxiter to Newton only. Keep an internal safety cap on the other solvers.
    let limit = if method == "newton" { limit } else { 200 };
    let mut h = vec![vec![0.; k]; k];
    for i in 0..k {
        h[i][i] = 1.;
    }
    let mut decrease = if method == "bfgs" {
        norm(&state.6) * 0.5
    } else {
        f64::INFINITY
    };
    for iteration in 1..=limit {
        let direction = match method {
            "bfgs" => linear(&h, &state.6),
            "ncg" => cg_step(&state.7, &state.6, opts.legacy_optimizer),
            _ => state.4.clone(),
        };
        let delta = &direction;
        let prev = beta.clone();
        let (scale, next) = if method == "newton" || opts.legacy_optimizer {
            let mut scale = 1.;
            loop {
                let candidate = minus(&beta, -scale, delta);
                if let Ok(next) = step(&candidate) {
                    let gain = if method == "newton" {
                        0.
                    } else {
                        1e-4 * scale * dot(delta, &state.6)
                    };
                    if next.3 >= state.3 + gain - 1e-12 {
                        beta = candidate;
                        break (scale, next);
                    }
                }
                scale *= 0.5;
                if scale < 1e-8 {
                    return Err("Probit line search failed".into());
                }
            }
        } else if norm(delta) == 0. {
            (0., step(&beta)?)
        } else {
            let (scale, (candidate, next)) =
                wolfe::search(-state.3, -dot(delta, &state.6), decrease, 1e-4, 0.9, |t| {
                    let b = minus(&beta, -t, delta);
                    let next = step(&b)?;
                    Ok((-next.3, -dot(delta, &next.6), (b, next)))
                })?;
            decrease = next.3 - state.3;
            beta = candidate;
            (scale, next)
        };
        if method == "bfgs" {
            let s = minus(&beta, 1., &prev);
            let diff = minus(&state.6, 1., &next.6);
            let sy = dot(&s, &diff);
            if sy > 1e-16 {
                let hy = linear(&h, &diff);
                let c = 1. + dot(&diff, &hy) / sy;
                for i in 0..k {
                    for j in 0..k {
                        h[i][j] += (c * s[i] * s[j] - s[i] * hy[j] - s[j] * hy[i]) / sy;
                    }
                }
            }
        }
        let converged = iteration < limit
            && match method {
                "newton" => state.5 < 1e-4 && scale == 1.,
                _ if opts.legacy_optimizer => norm(&next.6) < 1e-8,
                "ncg" => scale * delta.iter().map(|v| v.abs()).sum::<f64>() <= 1e-5 * k as f64,
                _ => next.6.iter().all(|v| v.abs() <= 1e-5),
            };
        if converged || (iteration == limit && opts.return_last) {
            let (xb, score, vm, ll, ..) = next;
            if xb.iter().zip(y).all(|(&v, &a)| (2. * a - 1.) * v >= 0.) {
                return Err("Complete separation in Probit".into());
            }
            let fitted: Vec<_> = xb.iter().map(|&v| cdf(v)).collect();
            let classes: Vec<_> = fitted.iter().map(|&v| u8::from(v > 0.5)).collect();
            let accuracy = classes
                .iter()
                .zip(y)
                .filter(|(a, b)| **a as f64 == **b)
                .count() as f64
                / n as f64;
            let u = minus(y, 1., &fitted);
            let l0 = n as f64 * (share * share.ln() + (1. - share) * (1. - share).ln());
            let means: Vec<_> = x.iter().map(|v| v.iter().sum::<f64>() / n as f64).collect();
            let avg = dot(&means, &beta);
            let scale = match opts.scalem.as_deref().unwrap_or("phimean") {
                "phimean" => xb.iter().map(|&v| phi(v)).sum::<f64>() / n as f64,
                "xmean" => phi(avg),
                _ => return Err("Choose phimean or xmean".into()),
            };
            let grad: Matrix = (1..k)
                .map(|i| {
                    (0..k)
                        .map(|j| scale * (f64::from(i == j) - avg * beta[i] * means[j]))
                        .collect()
                })
                .collect();
            let sv: Matrix = grad
                .iter()
                .map(|g| {
                    let v = linear(&vm, g);
                    grad.iter().map(|r| dot(&v, r)).collect()
                })
                .collect();
            let slopes: Vec<_> = beta[1..].iter().map(|v| v * scale).collect();
            let mut result = inference_result(&beta, &vm, None)?;
            let more = json!({"n":n,"df":n-k,"fitted":fitted,"residuals":u,"pred_error":u,
                "classification":classes,"generalized":score,"xb":xb,"loglik":ll,
                "loglik_null":l0,"mcfadden":1.-ll/l0,"accuracy":accuracy,"slopes":slopes,
                "diagnostics":[test("lr","Likelihood ratio",k,2.*(ll-l0))],
                "solver":{"method":"Probit Newton","iterations":iteration}});
            result
                .as_object_mut()
                .unwrap()
                .extend(more.as_object().unwrap().clone());
            if method != "newton" {
                result["solver"]["method"] = json!(format!("Probit {method}"));
            }
            result["solver"]["converged"] = json!(converged);
            if !converged {
                result["warnings"]=json!(["Probit stopped at the iteration limit without convergence. The last iterate is provisional. Do not interpret inference."]);
            }
            result["marginal"] = inference_result(&slopes, &sv, None)?;
            result["marginal"]["scale_factor"] = json!(scale);
            result["marginal"]["scale"] = json!(opts.scalem.as_deref().unwrap_or("phimean"));
            if opts.vm.is_some()
                || opts.latex.is_some()
                || opts.name_y.is_some()
                || opts.name_x.is_some()
            {
                let mut labels = vec!["CONSTANT".to_string()];
                let defaults: Vec<_> = (1..k).map(|i| format!("var_{i}")).collect();
                let xs = opts.name_x.as_ref().unwrap_or(&defaults);
                let response = opts.name_y.as_deref().unwrap_or("dep_var");
                if xs.len() != k - 1
                    || xs
                        .iter()
                        .map(String::as_str)
                        .chain([response])
                        .any(|s| s.trim().is_empty() || s.chars().any(char::is_control))
                {
                    return Err("Probit needs one nonempty label per predictor and response".into());
                }
                labels.extend_from_slice(xs);
                let mut report = json!({"name_y":response,"name_x":labels});
                if opts.vm == Some(true) {
                    report["vm"] = json!(vm);
                }
                if opts.latex == Some(true) {
                    report["latex"] = json!(probit_tex(
                        response,
                        &labels,
                        &beta,
                        &vm,
                        opts.vm == Some(true)
                    ));
                }
                result["report"] = report;
            }
            if opts.predflag {
                let mut table = [[0usize; 2]; 2];
                for (&obs, &pred) in y.iter().zip(&classes) {
                    table[obs as usize][pred as usize] += 1;
                }
                let [[tn, fp], [fn_, tp]] = table;
                result["predtable"] = json!({"actpos":tp+fn_,"actneg":tn+fp,"predpos":tp+fp,"predneg":tn+fn_,
                    "truepos":tp,"trueneg":tn,"falsepos":fp,"falseneg":fn_});
                let tpr = 100. * tp as f64 / (tp + fn_) as f64;
                let tnr = 100. * tn as f64 / (tn + fp) as f64;
                result["fit"] =
                    json!({"TPR":tpr,"TNR":tnr,"BA":(tpr+tnr)*0.5,"PREDPC":100.*accuracy});
            }
            if opts.spat_diag {
                let w = data.weights.ok_or("Probit diagnostics require weights")?;
                let var: Vec<_> = fitted.iter().map(|p| p * (1. - p)).collect();
                if var.iter().any(|v| *v <= 0.) {
                    return Err("Degenerate Probit probabilities".into());
                }
                let s = xb
                    .iter()
                    .zip(&var)
                    .map(|(&v, d)| phi(v).powi(2) / d)
                    .sum::<f64>()
                    / n as f64;
                let z: Vec<_> = u.iter().zip(&var).map(|(a, b)| a / b.sqrt()).collect();
                let t = diagnostics::trace(w, None);
                let q = |v: &[f64]| dot(v, &w.lag_vector(v));
                let kp = q(&u) / diagnostics::trace(w, Some(&var)).sqrt();
                result["diagnostics"].as_array_mut().unwrap().extend([
                    test("Pinkse_error","Pinkse LM",1,(q(&score)/s).powi(2)/t),
                    json!({"id":"KP_error","name":"Kelejian–Prucha Moran","df":null,"stat":kp,"p":chi(kp*kp,1)}),
                    test("PS_error","Pinkse–Slade",1,q(&z).powi(2)/t)]);
            }
            return Ok(result);
        }
        state = next;
    }
    Err("Probit did not converge. Check iteration limit and separation".into())
}

mod bfgs;
mod wolfe;
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Nslx {
    var_flag: Option<u8>,
    conv_flag: Option<Value>,
    gradient: Option<String>,
    #[serde(default)]
    verbose: bool,
    #[serde(default)]
    legacy_optimizer: bool,
    options: Option<bfgs::Settings>,
    coords: [String; 2],
    neighbors: Option<usize>,
    leafsize: Option<usize>,
    slx_vars: Option<Vec<bool>>,
    transform: Option<String>,
    distance_metric: Option<String>,
    params: Option<Vec<(usize, Option<f64>, String)>>,
}

struct Profile {
    beta: Vec<f64>,
    fitted: Vec<f64>,
    u: Vec<f64>,
    sse: f64,
    derivative: Matrix,
    covariance_design: Matrix,
}

pub(super) fn nslx(
    ds: &Dataset,
    data: &request::Prepared,
    x: &[String],
    options: Value,
) -> Result<Value, String> {
    let opts: Nslx = serde_json::from_value(options).map_err(|e| e.to_string())?;
    let (n, p) = (data.n, data.k);
    let k = opts.neighbors.unwrap_or(10);
    let leaf = opts.leafsize.unwrap_or(n);
    if leaf == 0 {
        return Err("NSLX leafsize must be positive".into());
    }
    let mask = opts.slx_vars.unwrap_or_else(|| vec![true; x.len()]);
    if mask.len() != x.len() || !mask.contains(&true) {
        return Err("Select at least one NSLX covariate".into());
    }
    let vars: Vec<_> = (0..x.len()).filter(|&i| mask[i]).collect();
    let h = vars.len();
    let arc = match opts.distance_metric.as_deref().unwrap_or("Euclidean") {
        "Euclidean" => false,
        "Arc" => true,
        _ => return Err("Choose Euclidean or Arc distances".into()),
    };
    if opts.params.is_some() && (opts.neighbors.is_some() || opts.transform.is_some()) {
        return Err("Use params or a single neighbor and decay setting".into());
    }
    let mut params = opts.params.unwrap_or_else(|| {
        vec![(
            k,
            None,
            opts.transform.unwrap_or_else(|| "exponential".into()),
        )]
    });
    // A full list follows the original design. A compact list follows the mask.
    if params.len() > 1 && params.len() == mask.len() {
        params = vars.iter().map(|&i| params[i].clone()).collect();
    }
    for (_, _, kind) in &mut params {
        kind.make_ascii_lowercase();
    }
    if params.len() != 1 && params.len() != h {
        return Err("Use one parameter tuple or one per selected variable".into());
    }
    let mut terms = 0usize;
    for (k, band, kind) in &params {
        if !(1..n).contains(k)
            || (*k == 1 && kind == "power")
            || band.is_some_and(|d| !d.is_finite() || d <= 0.)
            || !matches!(kind.as_str(), "power" | "exponential")
        {
            return Err("Invalid NSLX neighbors, bandwidth or transform".into());
        }
        terms += k;
    }
    if n <= p + h || n > 5000 || n * terms * (h / params.len()) > 2_000_000 {
        return Err(
            "NSLX requires positive residual df, at most 5,000 rows and 2M lag terms".into(),
        );
    }
    if opts.coords[0] == opts.coords[1] {
        return Err("Choose two different planar or geographic coordinate fields".into());
    }
    let east = request::column(ds, &opts.coords[0])?;
    let north = request::column(ds, &opts.coords[1])?;
    if arc && (east.iter().any(|v| v.abs() > 180.) || north.iter().any(|v| v.abs() > 90.)) {
        return Err("Arc needs longitude and latitude in degrees".into());
    }
    // Differencing SSE magnifies last-bit differences between system libms.
    // Use identical kernels across targets for the finite-difference path.
    let details = match opts.conv_flag.as_ref() {
        None => false,
        Some(Value::Bool(b)) => *b,
        Some(v) if v == 0 || v == 1 => v == 1,
        _ => return Err("Use 0 or 1 for NSLX conv_flag".into()),
    } || opts
        .options
        .as_ref()
        .is_some_and(|s| s.disp.unwrap_or(false));
    let supplied_eps = opts.options.as_ref().is_some_and(|s| s.eps.is_some());
    let gradient = opts.gradient.as_deref().unwrap_or(if supplied_eps {
        "forward"
    } else if opts.legacy_optimizer {
        "analytic"
    } else {
        "stable_forward"
    });
    if !matches!(gradient, "analytic" | "forward" | "stable_forward")
        || (supplied_eps && gradient == "analytic")
    {
        return Err("Choose an NSLX gradient compatible with eps".into());
    }
    let forward = gradient != "analytic";
    let legacy = opts.legacy_optimizer;
    let joint = (!legacy && h > 1)
        || opts.var_flag == Some(0)
        || opts.options.is_some()
        || opts.gradient.is_some();
    let portable = joint && (forward || !legacy);
    let settings = opts.options.unwrap_or_default();
    let steps = settings.steps(p + h, forward)?;

    let mut graphs = vec![Vec::with_capacity(n); params.len()];
    for i in 0..n {
        // Scan blocks in source order. Keep the extra candidate needed to detect a tie.
        let keep = params.iter().map(|p| p.0).max().unwrap() + 1;
        let mut row = Vec::with_capacity(n.min(leaf.saturating_add(keep)));
        for start in (0..n).step_by(leaf.min(n)) {
            row.extend(
                (start..start.saturating_add(leaf).min(n))
                    .filter(|&j| j != i)
                    .map(|j| {
                        let dx = east[j] - east[i];
                        let dy = north[j] - north[i];
                        let d = if portable && arc {
                            let a = libm::sin(dy.to_radians() / 2.).powi(2)
                                + libm::cos(north[i].to_radians())
                                    * libm::cos(north[j].to_radians())
                                    * libm::sin(dx.to_radians() / 2.).powi(2);
                            12742. * libm::asin(a.clamp(0., 1.).sqrt())
                        } else if portable {
                            libm::hypot(dx, dy)
                        } else if arc {
                            let a = (dy.to_radians() / 2.).sin().powi(2)
                                + north[i].to_radians().cos()
                                    * north[j].to_radians().cos()
                                    * (dx.to_radians() / 2.).sin().powi(2);
                            12742. * a.clamp(0., 1.).sqrt().asin()
                        } else {
                            dx.hypot(dy)
                        };
                        (d, j)
                    }),
            );
            if row.len() > keep {
                row.select_nth_unstable_by(keep, |a, b| a.0.total_cmp(&b.0));
                row.truncate(keep);
            }
        }
        row.sort_unstable_by(|a, b| a.0.total_cmp(&b.0));
        for (graph, (k, band, _)) in graphs.iter_mut().zip(&params) {
            let count = (*k).min(row.partition_point(|v| v.0 < band.unwrap_or(f64::INFINITY)));
            if count == 0
                || row[0].0 <= 0.
                || (count < row.len() && row[count].0 == row[count - 1].0)
            {
                return Err("Empty, tied or duplicate NSLX neighborhood".into());
            }
            let max = row[count - 1].0;
            let mut selected = row[..count].to_vec();
            selected.sort_unstable_by_key(|r| r.1);
            for (d, _) in &mut selected {
                *d /= max;
            }
            graph.push(selected);
        }
    }
    // Profile out linear coefficients. The optimizer uses the exact model
    // Jacobian. spreg's analytic covariance uses a different exponential
    // transform, so preserve it separately from the search direction.
    let profile = |alpha: &[f64], beta: Option<&[f64]>| -> Result<Profile, String> {
        if alpha
            .iter()
            .enumerate()
            .any(|(i, v)| !v.is_finite() || (*v <= 0. && params[i % params.len()].2 == "power"))
        {
            return Err("NSLX requires finite decay and positive power exponents".into());
        }
        let mut lag = vec![0.; n];
        let mut derivative = vec![vec![0.; n]; h];
        let mut covariance_design = derivative.clone();
        for (m, &j) in vars.iter().enumerate() {
            let idx = m % params.len();
            let power = params[idx].2 == "power";
            let interval = if beta.is_some() && gradient == "stable_forward" {
                Some(bfgs::interval(alpha[m], steps[p + m])?)
            } else {
                None
            };
            for (i, row) in graphs[idx].iter().enumerate() {
                let mut wx = if legacy { lag[i] } else { 0. };
                for &(d, index) in row {
                    // At the adaptive boundary lim(t^alpha log t) = 0 for alpha > 0.
                    if power && d == 1. {
                        continue;
                    }
                    let log_weight = if power && portable {
                        libm::log1p(-d)
                    } else if power {
                        (-d).ln_1p()
                    } else {
                        -d
                    };
                    let arg = alpha[m] * log_weight;
                    let term = if portable { libm::exp(arg) } else { arg.exp() }
                        * data.design[j + 1][index];
                    wx += term;
                    derivative[m][i] += term
                        * match interval {
                            Some(dx) => libm::expm1(dx * log_weight) / dx,
                            None => log_weight,
                        };
                    covariance_design[m][i] += term
                        * if power {
                            log_weight
                        } else if alpha[m] <= 0. {
                            // Exponential trial steps need not be positive.
                            // Only the positive final solution is used for inference.
                            0.
                        } else {
                            -d * if portable {
                                libm::log(alpha[m] * d)
                            } else {
                                (alpha[m] * d).ln()
                            }
                        };
                }
                if legacy {
                    lag[i] = wx;
                } else {
                    lag[i] += wx;
                }
            }
        }
        let adjusted = minus(&data.outcome, 1., &lag);
        if let Some(b) = beta {
            let xb = linear(&data.design, b);
            let u = if legacy {
                minus(&adjusted, 1., &xb)
            } else {
                minus(&minus(&data.outcome, 1., &xb), 1., &lag)
            };
            return Ok(Profile {
                beta: b.to_vec(),
                fitted: minus(&data.outcome, 1., &u),
                sse: dot(&u, &u),
                u,
                derivative,
                covariance_design,
            });
        }
        let fit = qr(&data.design, &adjusted, Details::FitOnly)?;
        let fitted = minus(&data.outcome, 1., &fit.residual);
        Ok(Profile {
            beta: fit.beta,
            fitted,
            u: fit.residual,
            sse: fit.sse,
            derivative,
            covariance_design,
        })
    };
    let flag = opts.var_flag.unwrap_or(1);
    if flag > 1 {
        return Err("NSLX var_flag must be 0 or 1".into());
    }

    let finish = |mut fit: Profile,
                  alpha: &[f64],
                  iteration: usize,
                  hessian: Option<Matrix>|
     -> Result<Value, String> {
        if alpha.iter().any(|&v| v <= 0.) {
            return Err("No interior positive NSLX decay optimum".into());
        }
        let sigma = fit.sse / n as f64;
        let vm = if let Some(h) = hessian {
            h
        } else {
            let (factor, _, _) = coefficients(&data.design, &data.outcome)?;
            let mut vm = inference::inverse_gram(&factor, p, 1.);
            for row in &mut vm {
                row.resize(p + h, 0.);
            }
            for row in least_squares(&fit.covariance_design, &fit.u)?.inverse {
                let mut full = vec![0.; p];
                full.extend(row);
                vm.push(full);
            }
            vm
        };
        fit.beta.extend(alpha);
        let mut names = vec!["CONSTANT".to_string()];
        names.extend_from_slice(x);
        for (i, &v) in vars.iter().enumerate() {
            let power = params[i % params.len()].2 == "power";
            let name = format!("W{}_{}", if power { "p" } else { "e" }, x[v]);
            if names.contains(&name) {
                return Err("Duplicate NSLX coefficient name".into());
            }
            names.push(name);
        }
        let mut out = inference_result(&fit.beta, &scaled(vm, sigma), None)?;
        let ll = likelihood(n, fit.sse);
        let more = json!({"names":names,"n":n,"df":n-p-h,"fitted":fit.fitted,"residuals":fit.u,
                "pred_error":fit.u,"sigma2":sigma,"sse":fit.sse,"loglik":ll,
                "aic":2.*((p+h) as f64-ll),"bic":(n as f64).ln()*(p+h) as f64-2.*ll,
                "solver":{"method":"Profiled nonlinear least squares","iterations":iteration,"neighbors":k}});
        out.as_object_mut()
            .unwrap()
            .extend(more.as_object().unwrap().clone());
        if params.len() > 1 || params[0].1.is_some() || arc {
            out["solver"]["params"] = json!(params);
            out["solver"]["distance_metric"] = json!(if arc { "Arc" } else { "Euclidean" });
        }
        out["solver"]["neighbors"] = json!(params[0].0);
        if details {
            out["solver"]["message"] = json!("Optimization terminated successfully.");
            out["solver"]["status"] = json!(0);
            out["solver"]["converged"] = json!(true);
        }
        if joint {
            out["solver"]["method"] = json!("BFGS");
            out["solver"]["var_flag"] = json!(flag);
        }
        Ok(out)
    };

    let mut alpha = vec![1.; h];
    if joint {
        let mut start = qr(&data.design, &data.outcome, Details::FitOnly)?.beta;
        start.extend(&alpha);
        let trace = bfgs::Trace::new(settings.return_all.unwrap_or(false), opts.verbose);
        let (mut fit, hess, it, trace) = bfgs::solve(
            start,
            settings,
            &steps,
            gradient,
            legacy,
            trace,
            |v| {
                let mut f = profile(&v[p..], Some(&v[..p]))?;
                f.beta.extend_from_slice(&v[p..]);
                Ok(f)
            },
            &data.design,
        )?;
        let alpha = fit.beta.split_off(p);
        let inverse = ((trace.points.is_some() || opts.verbose) && flag == 0).then(|| json!(hess));
        let mut out = finish(fit, &alpha, it, (flag == 0).then_some(hess))?;
        if let Some(m) = inverse {
            out["solver"]["inverse_hessian"] = m;
        }
        out["solver"]["converged"] = json!(true);
        out["solver"]["gradient"] = json!(gradient);
        if let Some(values) = trace.objectives {
            out["solver"]["sse_path"] = json!(values);
        }
        if flag == 0 {
            out["warnings"]=json!(["The BFGS inverse Hessian depends on the gradient and accepted steps. Standard errors can differ from finite-difference fits."]);
        }
        if let Some(path) = trace.points {
            out["solver"]["allvecs"] = json!(path);
        }
        return Ok(out);
    }
    let mut fit = profile(&alpha, None)?;
    let mut history = opts.verbose.then(|| vec![fit.sse]);
    for iteration in 1..=100 {
        let jacobian = fit
            .derivative
            .iter()
            .map(|v| qr(&data.design, v, Details::FitOnly).map(|f| f.residual))
            .collect::<Result<Matrix, _>>()?;
        let step = least_squares(&jacobian, &fit.u)?.beta;
        if norm(&step) <= 1e-8 * (1. + norm(&alpha)) {
            let mut out = finish(fit, &alpha, iteration, None)?;
            if let Some(path) = history {
                out["solver"]["sse_path"] = json!(path);
            }
            return Ok(out);
        }
        let mut rate = 1.;
        loop {
            let candidate = minus(&alpha, -rate, &step);
            if candidate.iter().all(|a| *a > 0. && a.is_finite()) {
                let next = profile(&candidate, None)?;
                if next.sse < fit.sse {
                    if let Some(path) = &mut history {
                        path.push(next.sse);
                    }
                    alpha = candidate;
                    fit = next;
                    break;
                }
            }
            rate *= 0.5;
            if rate < 1e-10 {
                return Err("No interior positive NSLX decay optimum".into());
            }
        }
    }
    Err("NSLX did not converge".into())
}

// Conjugate gradients for (X' D X) delta = score, using the weighted design.
fn cg_step(x: &Matrix, g: &[f64], legacy: bool) -> Vec<f64> {
    let mut r = g.to_vec();
    let mut d = r.clone();
    let mut step = vec![0.; g.len()];
    let mut rr = dot(&r, &r);
    let l1 = |v: &[f64]| v.iter().map(|x| x.abs()).sum::<f64>();
    let threshold = l1(g) * l1(g).sqrt().min(0.5);
    let limit = if legacy { g.len() } else { 20 * g.len() };
    for _ in 0..limit {
        if (legacy && rr < 1e-24) || (!legacy && l1(&r) <= threshold) {
            break;
        }
        let xd = linear(x, &d);
        let q: Vec<_> = x.iter().map(|c| dot(c, &xd)).collect();
        let scale = rr / dot(&d, &q);
        step = minus(&step, -scale, &d);
        r = minus(&r, scale, &q);
        let next = dot(&r, &r);
        d = minus(&r, -next / rr, &d);
        rr = next;
    }
    step
}
