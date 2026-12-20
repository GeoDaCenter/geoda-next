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
    spat_diag: bool,
    scalem: Option<String>,
}
pub(super) fn probit(data: &request::Prepared, options: Value) -> Result<Value, String> {
    let opts: Probit = serde_json::from_value(options).map_err(|e| e.to_string())?;
    let limit = opts.maxiter.unwrap_or(100);
    if !(1..=200).contains(&limit) {
        return Err("Choose 1–200 Newton iterations".into());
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
        Ok((xb, score, vm, ll, delta, decrement))
    };
    let (_, mut beta, _) = coefficients(x, y)?;
    let mut state = step(&beta)?;
    for iteration in 1..=limit {
        let delta = &state.4;
        let mut scale = 1.;
        let next = loop {
            let candidate = minus(&beta, -scale, delta);
            if let Ok(next) = step(&candidate) {
                if next.3 >= state.3 - 1e-12 {
                    beta = candidate;
                    break next;
                }
            }
            scale *= 0.5;
            if scale < 1e-8 {
                return Err("Probit line search failed".into());
            }
        };
        if state.5 < 1e-4 && scale == 1. && iteration < limit {
            let (xb, score, vm, ll, _, _) = next;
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
                "mcfadden":1.-ll/l0,"accuracy":accuracy,"slopes":slopes,
                "diagnostics":[test("lr","Likelihood ratio",k,2.*(ll-l0))],
                "solver":{"method":"Probit Newton","iterations":iteration}});
            result
                .as_object_mut()
                .unwrap()
                .extend(more.as_object().unwrap().clone());
            result["marginal"] = inference_result(&slopes, &sv, None)?;
            result["marginal"]["scale"] = json!(opts.scalem.as_deref().unwrap_or("phimean"));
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

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Nslx {
    coords: [String; 2],
    neighbors: Option<usize>,
    slx_vars: Option<Vec<bool>>,
    transform: Option<String>,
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
    let mask = opts.slx_vars.unwrap_or_else(|| vec![true; x.len()]);
    if mask.len() != x.len() || !mask.contains(&true) {
        return Err("Select at least one NSLX covariate".into());
    }
    let vars: Vec<_> = (0..x.len()).filter(|&i| mask[i]).collect();
    let h = vars.len();
    let power = match opts.transform.as_deref().unwrap_or("exponential") {
        "exponential" => false,
        "power" => true,
        _ => return Err("Choose exponential or power decay".into()),
    };
    if k < 2 || k >= n || n <= p + h || n > 5000 || n * k * h > 2_000_000 {
        return Err("NSLX needs 2 to n−1 neighbors, positive residual df, at most 5,000 rows and 2M lag terms".into());
    }
    if opts.coords[0] == opts.coords[1] {
        return Err("Choose two different planar coordinate fields".into());
    }
    let east = request::column(ds, &opts.coords[0])?;
    let north = request::column(ds, &opts.coords[1])?;
    let mut graph = Vec::with_capacity(n);
    for i in 0..n {
        let mut row: Vec<_> = (0..n)
            .filter(|&j| j != i)
            .map(|j| ((east[j] - east[i]).hypot(north[j] - north[i]), j))
            .collect();
        row.select_nth_unstable_by(k - 1, |a, b| a.0.total_cmp(&b.0));
        let max = row[k - 1].0;
        if !max.is_finite() || row[k..].iter().any(|v| v.0 == max) {
            return Err("Ambiguous NSLX neighbor cutoff or invalid distance".into());
        }
        row.truncate(k);
        row.sort_unstable_by_key(|r| r.1);
        for (d, _) in &mut row {
            if *d <= 0. {
                return Err("NSLX requires unique coordinates".into());
            }
            *d /= max;
        }
        graph.push(row);
    }
    // Profile out linear coefficients. The optimizer uses the exact model
    // Jacobian. spreg's analytic covariance uses a different exponential
    // transform, so preserve it separately from the search direction.
    let profile = |alpha: &[f64]| -> Result<Profile, String> {
        let mut lag = vec![0.; n];
        let mut derivative = vec![vec![0.; n]; h];
        let mut covariance_design = derivative.clone();
        for (m, &j) in vars.iter().enumerate() {
            for (i, row) in graph.iter().enumerate() {
                for &(d, index) in row {
                    if power && d == 1. {
                        continue;
                    }
                    let log_weight = if power { (-d).ln_1p() } else { -d };
                    let term = (alpha[m] * log_weight).exp() * data.design[j + 1][index];
                    lag[i] += term;
                    derivative[m][i] += term * log_weight;
                    covariance_design[m][i] += term
                        * if power {
                            log_weight
                        } else {
                            -d * (alpha[m] * d).ln()
                        };
                }
            }
        }
        let adjusted = minus(&data.outcome, 1., &lag);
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
    let mut alpha = vec![1.; h];
    let mut fit = profile(&alpha)?;
    for iteration in 1..=100 {
        let jacobian = fit
            .derivative
            .iter()
            .map(|v| qr(&data.design, v, Details::FitOnly).map(|f| f.residual))
            .collect::<Result<Matrix, _>>()?;
        let step = least_squares(&jacobian, &fit.u)?.beta;
        if norm(&step) <= 1e-8 * (1. + norm(&alpha)) {
            let sigma = fit.sse / n as f64;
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
            fit.beta.extend(&alpha);
            let mut names = vec!["CONSTANT".to_string()];
            names.extend_from_slice(x);
            for &v in &vars {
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
            return Ok(out);
        }
        let mut rate = 1.;
        loop {
            let candidate = minus(&alpha, -rate, &step);
            if candidate.iter().all(|a| *a > 0. && a.is_finite()) {
                let next = profile(&candidate)?;
                if next.sse < fit.sse {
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
