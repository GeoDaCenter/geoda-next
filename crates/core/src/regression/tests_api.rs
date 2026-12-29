//! Post-estimation functions shared by the native and WebAssembly hosts.
use super::*;
use serde::Deserialize;

/// Chi-squared Wald test of R beta = q in covariance-matrix column order.
pub fn wald_test(
    beta: &[f64],
    vm: &[Vec<f64>],
    r: &[Vec<f64>],
    q: &[f64],
) -> Result<Value, String> {
    let k = beta.len();
    let m = q.len();
    if m == 0
        || m > k
        || k > 256
        || vm.len() != k
        || r.len() != m
        || vm.iter().chain(r).any(|v| v.len() != k)
        || beta
            .iter()
            .chain(q)
            .chain(vm.iter().flatten())
            .chain(r.iter().flatten())
            .any(|x| !x.is_finite())
    {
        return Err("Invalid Wald dimensions or non-finite inputs".into());
    }
    let d: Vec<_> = r.iter().zip(q).map(|(v, b)| dot(v, beta) - b).collect();
    let mut l: Matrix = r
        .iter()
        .map(|v| {
            let a: Vec<_> = vm.iter().map(|row| dot(row, v)).collect();
            r.iter().map(|row| dot(row, &a)).collect()
        })
        .collect();
    // Cholesky on the restricted covariance rejects dependent restrictions.
    let mut u = vec![0.; m];
    for i in 0..m {
        for j in 0..=i {
            let x = l[i][j] - dot(&l[i][..j], &l[j][..j]);
            if i == j {
                if !(x > 1e-13 * l[i][i].abs() && x.is_finite()) {
                    return Err("Singular Wald restrictions".into());
                }
                l[i][i] = x.sqrt();
            } else {
                l[i][j] = x / l[j][j];
            }
        }
        u[i] = (d[i] - dot(&l[i][..i], &u[..i])) / l[i][i];
    }
    let stat = dot(&u, &u);
    if !stat.is_finite() {
        return Err("Invalid Wald statistic".into());
    }
    Ok(test("wald", "Wald restrictions", m, stat))
}

/// Average direct, indirect and total multipliers for row-standardized weights.
pub fn spatial_multipliers(
    ds: &Dataset,
    w: &Weights,
    rho: f64,
    method: &str,
) -> Result<Value, String> {
    request::validate(ds, w, false)?;
    if w.keys.is_empty() || !rho.is_finite() {
        return Err("Invalid multiplier input".into());
    }
    let mut v = advanced::durbin::impacts(w, rho, &[], &[], &[], 0, method)?;
    v.as_object_mut().unwrap().remove("rows");
    Ok(v)
}

/// OLS residual Moran, LM and WX scores with the same sample checks as a study.
pub fn ols_diagnostics(ds: &Dataset, w: &Weights, y: &str, x: &[String]) -> Result<Value, String> {
    Ok(
        advanced::diagnostics::linear_fit(ds, Some(w), "ols", y, x, &json!({"spat_diag":true}))?
            ["diagnostics"]
            .take(),
    )
}

/// General AK statistic. Z is column-major, inverse is (Z' P_H Z)^-1.
pub fn ak_test(
    ds: &Dataset,
    w: &Weights,
    z: &Matrix,
    u: &[f64],
    inverse: &Matrix,
) -> Result<Value, String> {
    request::validate(ds, w, false)?;
    let k = z.len();
    advanced::check_size(u.len(), k)?;
    if k == 0
        || u.len() != ds.keys.len()
        || z.iter().any(|c| c.len() != u.len())
        || inverse.len() != k
        || inverse.iter().any(|r| r.len() != k)
        || !dot(u, u).is_finite()
        || dot(u, u) <= 0.
        || z.iter().chain(inverse).flatten().any(|v| !v.is_finite())
    {
        return Err("Invalid AK design or covariance".into());
    }
    inference::ak(w, z, u, inverse)
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Restriction {
    r: Matrix,
    q: Vec<f64>,
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Multiplier {
    rho: f64,
    method: String,
    mtol: Option<f64>,
}
impl Multiplier {
    fn run(&self, ds: &Dataset, w: &Weights) -> Result<Value, String> {
        if let Some(t) = self.mtol {
            if self.method != "power" || t <= 0. || !t.is_finite() {
                return Err("Invalid power tolerance".into());
            }
            request::validate(ds, w, false)?;
            let mut v = advanced::durbin::impacts_tol(w, self.rho, &[], &[], &[], 0, "power", t)?;
            v.as_object_mut().unwrap().remove("rows");
            Ok(v)
        } else {
            spatial_multipliers(ds, w, self.rho, &self.method)
        }
    }
}

// The teaching dialog requests the classic estimator, including its original
// diagnostics. Reporting choices never select a different OLS estimator.
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct ReportOptions {
    classic_report: bool,
    covariance: bool,
    white: bool,
}

pub(super) fn classic_report(
    ds: &Dataset,
    w: Option<&Weights>,
    model: &str,
    y: &str,
    x: &[String],
    options: &Value,
) -> Result<Value, String> {
    let opts: ReportOptions = serde_json::from_value(options.clone()).map_err(|e| e.to_string())?;
    if !opts.classic_report
        || !matches!(model, "ols" | "lag" | "error")
        || (opts.white && model != "ols")
    {
        return Err("Check classic regression model and White test".into());
    }
    let request = Request {
        model: Model::parse(model)?,
        weights: w,
        y,
        x,
    };
    let fit = estimate_solver(
        request::prepare_classic(ds, &request)?,
        request.model,
        y,
        x,
        x,
        Controls::default(),
        MoranMode::Classic,
    )?;
    let outcome = request::column(ds, y)?;
    let n = fit.n as f64;
    let mean = outcome.iter().sum::<f64>() / n;
    let ss = outcome.iter().map(|v| (v - mean).powi(2)).sum::<f64>();
    let mut out = serde_json::to_value(&fit).map_err(|e| e.to_string())?;
    if let Some(graph) = w.filter(|_| model == "ols") {
        out["isolates"] = json!(graph.neighbors.iter().filter(|row| row.is_empty()).count());
    }
    out["mean"] = json!(mean);
    out["sd"] = json!((ss / n).sqrt());
    if let Some(f) = fit.diagnostics.iter().find(|d| d["id"] == "f") {
        out["f"] = f["stat"].clone();
        out["fProb"] = f["p"].clone();
    }
    if !opts.white {
        if let Some(tests) = out["diagnostics"].as_array_mut() {
            tests.retain(|test| test["id"] != "white");
        }
    }
    if opts.covariance {
        // OLS covariance uses the design only, including all isolated rows.
        let graph = if model == "ols" { None } else { w };
        attach_covariance(ds, graph, model, y, x, &Value::Null, &mut out)?;
    }
    Ok(out)
}

pub(super) fn attach_covariance(
    ds: &Dataset,
    w: Option<&Weights>,
    model: &str,
    y: &str,
    x: &[String],
    opts: &Value,
    out: &mut Value,
) -> Result<(), String> {
    if out["vm"].is_null() && matches!(model, "ols" | "slx" | "lag" | "error" | "sdm" | "sdem") {
        let cols = if matches!(model, "slx" | "sdm" | "sdem")
            || opts.get("slx_lags").is_some()
            || opts.get("slx_vars").is_some()
        {
            let slx = SlxOptions {
                slx_lags: opts["slx_lags"].as_u64().unwrap_or(1) as usize,
                slx_vars: serde_json::from_value(opts["slx_vars"].clone())
                    .map_err(|e| e.to_string())?,
            };
            extensions::slx_design(ds, w.ok_or("Missing weights")?, y, x, &slx)?
                .0
                .design
        } else {
            request::prepare(
                ds,
                &Request {
                    model: Model::Ols,
                    weights: w,
                    y,
                    x,
                },
            )?
            .design
        };
        let fit: Vec<f64> =
            serde_json::from_value(out["fitted"].clone()).map_err(|e| e.to_string())?;
        let sig = out["sigma2"].as_f64().ok_or("Missing residual variance")?;
        let vm = if matches!(model, "ols" | "slx") {
            advanced::scaled(advanced::least_squares(&cols, &fit)?.inverse, sig)
        } else {
            let k = cols.len();
            advanced::ml_covariance(
                &cols,
                w.ok_or("Missing graph")?,
                out["beta"][k]
                    .as_f64()
                    .ok_or("Missing spatial coefficient")?,
                matches!(model, "lag" | "sdm"),
                &fit,
                sig,
                out["se"][k].as_f64().ok_or("Missing uncertainty")?.powi(2),
            )?
        };
        out["vm"] = json!(vm);
    }
    Ok(())
}

pub(super) fn with_tests(
    ds: &Dataset,
    w: Option<&Weights>,
    model: &str,
    y: &str,
    x: &[String],
    options: &Value,
) -> Result<Value, String> {
    let mut opts = options.clone();
    let map = opts.as_object_mut().ok_or("Expected regression options")?;
    let restriction = map.remove("wald");
    let multiplier = map.remove("multipliers");
    let mut out = fit_with_options(ds, w, model, y, x, &opts)?;
    if let Some(v) = restriction {
        let spec: Restriction = serde_json::from_value(v).map_err(|e| e.to_string())?;
        attach_covariance(ds, w, model, y, x, &opts, &mut out)?;
        let vm: Matrix = serde_json::from_value(out["vm"].clone())
            .map_err(|_| "Wald requires an estimated covariance")?;
        let b: Vec<f64> = serde_json::from_value(out["beta"].clone()).map_err(|e| e.to_string())?;
        let t = wald_test(
            b.get(..vm.len()).ok_or("Unknown covariance order")?,
            &vm,
            &spec.r,
            &spec.q,
        )?;
        out["diagnostics"]
            .as_array_mut()
            .ok_or("No regression diagnostics")?
            .push(t);
    }
    if let Some(v) = multiplier {
        let spec: Multiplier = serde_json::from_value(v).map_err(|e| e.to_string())?;
        out["multipliers"] = spec.run(ds, w.ok_or("Missing graph")?)?;
    }
    Ok(out)
}

#[test]
fn nonzero_wald_restriction() {
    let beta = [1., 2.];
    let vm = vec![vec![2., 0.5], vec![0.5, 3.]];
    let t = wald_test(&beta, &vm, &[vec![1., -1.]], &[1.]).unwrap();
    assert!((t["stat"].as_f64().unwrap() - 1.).abs() < 1e-12);
}

/// spreg's two-fit LR convention. Count the estimated parameters in each fit.
pub fn likelihood_ratio(ll0: f64, k0: usize, ll1: f64, k1: usize) -> Result<Value, String> {
    let stat = 2. * (ll1 - ll0).abs();
    if !stat.is_finite() || k0 == 0 || k1 == 0 {
        return Err("Invalid likelihood or parameter count".into());
    }
    Ok(test(
        "likr",
        "Likelihood ratio",
        k1.saturating_sub(k0).max(1),
        stat,
    ))
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Individual {
    model: String,
    coef: Option<f64>,
}

/// Input CSR is already in the requested scale, including the diagonal for kernels.
pub fn individual_multipliers(
    ds: &Dataset,
    w: &csr::CsrWeights,
    options: &Value,
) -> Result<Value, String> {
    let Individual { model, coef } =
        serde_json::from_value(options.clone()).map_err(|e| e.to_string())?;
    let n = ds.keys.len();
    if n == 0 || n != w.size() {
        return Err("Weights do not match data".into());
    }
    let mut direct = vec![0.; n];
    let mut from = vec![0.; n];
    let mut to = vec![0.; n];
    if model == "lag" {
        let rho = coef.ok_or("Provide rho")?;
        if n > 512 || rho.abs() >= 1. {
            return Err("Individual lag multipliers require |rho| < 1 and at most 512 rows".into());
        }
        let mut a = vec![vec![0.; n]; n];
        for (i, row) in a.iter_mut().enumerate() {
            row[i] = 1.;
        }
        for (i, j, v) in w.entries() {
            a[i][j] -= rho * v
        }
        for (i, row) in advanced::inverse(a)?.iter().enumerate() {
            for (j, &v) in row.iter().enumerate() {
                if i == j {
                    direct[i] = v;
                } else {
                    from[i] += v;
                    to[j] += v;
                }
            }
        }
    } else {
        if !matches!(model.as_str(), "slx" | "kernel" | "power" | "exponential") {
            return Err("Unsupported individual multiplier".into());
        }
        for (i, j, v) in w.entries() {
            let value = match model.as_str() {
                "kernel" if i == j => {
                    direct[i] = v;
                    continue;
                }
                "power" => v.powf(coef.ok_or("Provide decay")?),
                "exponential" => (-v * coef.ok_or("Provide decay")?).exp(),
                _ => v,
            };
            from[i] += value;
            to[j] += value;
        }
    }
    if direct
        .iter()
        .chain(&from)
        .chain(&to)
        .any(|x| !x.is_finite())
    {
        return Err("Nonfinite multiplier".into());
    }
    Ok(json!({"model":model,"keys":ds.keys,"direct":direct,"of_neighbors":from,"on_neighbors":to}))
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Comparison {
    null: FitSpec,
    alternative: FitSpec,
}
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct FitSpec {
    model: String,
    x: Vec<String>,
    #[serde(default)]
    options: Value,
}

pub fn post_estimation(
    ds: &Dataset,
    w: Option<&Weights>,
    model: &str,
    y: Option<&str>,
    x: &[String],
    opts: &Value,
) -> Result<Value, String> {
    match model {
        "ak_test" => {
            #[derive(Deserialize)]
            #[serde(deny_unknown_fields)]
            struct Inputs {
                z: Matrix,
                residuals: Vec<f64>,
                inverse: Matrix,
            }
            let v: Inputs = serde_json::from_value(opts.clone()).map_err(|e| e.to_string())?;
            ak_test(
                ds,
                w.ok_or("AK requires weights")?,
                &v.z,
                &v.residuals,
                &v.inverse,
            )
        }
        "wald_test" => {
            #[derive(Deserialize)]
            #[serde(deny_unknown_fields)]
            struct Inputs {
                beta: Vec<f64>,
                vm: Matrix,
                r: Matrix,
                q: Vec<f64>,
            }
            let v: Inputs = serde_json::from_value(opts.clone()).map_err(|e| e.to_string())?;
            wald_test(&v.beta, &v.vm, &v.r, &v.q)
        }
        "i_multipliers" => {
            let w = w.ok_or("Provide weights")?;
            request::validate(ds, w, false)?;
            let raw = csr::CsrWeights::try_from(w)?;
            let transform = if matches!(opts["model"].as_str(), Some("lag" | "slx")) {
                csr::Transform::RowStandardized
            } else {
                csr::Transform::Original
            };
            individual_multipliers(ds, &raw.transform(transform)?, opts)
        }
        "likelihood_ratio" => {
            let specs: Comparison =
                serde_json::from_value(opts.clone()).map_err(|e| e.to_string())?;
            let estimate = |s: FitSpec| -> Result<(f64, usize, usize), String> {
                let fit =
                    fit_with_options(ds, w, &s.model, y.ok_or("Choose Y")?, &s.x, &s.options)?;
                let k = fit["beta"].as_array().ok_or("Missing coefficients")?.len();
                let n = fit["n"].as_u64().ok_or("Missing sample size")? as usize;
                Ok((
                    fit["loglik"].as_f64().ok_or("Missing log likelihood")?,
                    k - usize::from(matches!(s.model.as_str(), "error" | "sdem")),
                    n,
                ))
            };
            let (l0, k0, n0) = estimate(specs.null)?;
            let (l1, k1, n1) = estimate(specs.alternative)?;
            if n0 != n1 {
                return Err("Model sample sizes differ".into());
            }
            likelihood_ratio(l0, k0, l1, k1)
        }
        "diagnostics" => {
            let mut options = if opts.is_null() {
                json!({})
            } else {
                opts.clone()
            };
            let ids = options
                .as_object_mut()
                .ok_or("Invalid diagnostics")?
                .remove("tests");
            let method = options
                .as_object_mut()
                .unwrap()
                .remove("estimator")
                .unwrap_or(json!("ols"));
            let method = method.as_str().ok_or("Invalid diagnostic estimator")?;
            let y = y.ok_or("Choose Y")?;
            let requested = |id: &str| {
                ids.as_ref()
                    .and_then(Value::as_array)
                    .is_some_and(|a| a.iter().any(|v| v == id))
            };
            if method == "probit" {
                if [
                    "Pinkse_error",
                    "KP_error",
                    "PS_error",
                    "moran_KP",
                    "sp_tests",
                ]
                .iter()
                .any(|s| requested(s))
                {
                    options
                        .as_object_mut()
                        .unwrap()
                        .entry("spat_diag")
                        .or_insert(json!(true));
                }
                if requested("pred_table") || requested("probit_fit") {
                    options["predflag"] = json!(true);
                }
            }
            if method == "ols"
                && options.get("regimes").is_none()
                && options.get("nonspat_diag").is_none()
            {
                options["nonspat_diag"] = json!(true);
            }
            let mut fit = fit_with_options(ds, w, method, y, x, &options)?;
            let mut output = fit["diagnostics"].take();
            if !output.is_array() {
                return Err("No diagnostics for this estimator".into());
            }
            if matches!(method, "ols" | "slx") && options.get("regimes").is_none() {
                let rows = output.as_array_mut().unwrap();
                for (id, key) in [
                    ("r2", "r2"),
                    ("ar2", "adjusted_r2"),
                    ("akaike", "aic"),
                    ("schwarz", "bic"),
                    ("log_likelihood", "loglik"),
                    ("condition_index", "condition"),
                    ("se_betas", "se"),
                ] {
                    if requested(id) && !fit[key].is_null() {
                        rows.push(json!({"id":id,"values":fit[key]}));
                    }
                }
                if requested("t_stat") {
                    let stat = fit["stat"].as_array().ok_or("Missing t statistics")?;
                    let pairs: Vec<_> = stat
                        .iter()
                        .enumerate()
                        .map(|(i, t)| json!([t, fit["p"][i]]))
                        .collect();
                    rows.push(json!({"id":"t_stat","values":pairs}));
                }
            }
            if method == "probit" {
                // Reuse the fitted model's scores and covariance. Selecting
                // a named helper must not re-fit or change the sample.
                let rows = output.as_array_mut().unwrap();
                if requested("probit_lrtest") {
                    let lr = rows
                        .iter()
                        .find(|v| v["id"] == "lr")
                        .ok_or("Missing likelihood ratio")?;
                    rows.push(json!({"id":"probit_lrtest","values":{"L0":fit["loglik_null"],"likr":lr["stat"],"df":lr["df"],"p-value":lr["p"]}}));
                }
                if requested("sp_tests") || requested("moran_KP") {
                    let mut scores = vec![];
                    for id in ["Pinkse_error", "KP_error", "PS_error"] {
                        let row = rows
                            .iter()
                            .find(|v| v["id"] == id)
                            .ok_or("Spatial Probit tests require spat_diag")?;
                        scores.push(json!([row["stat"], row["p"]]));
                    }
                    if requested("sp_tests") {
                        rows.push(json!({"id":"sp_tests","values":scores}));
                    }
                    if requested("moran_KP") {
                        rows.push(json!({"id":"moran_KP","values":scores[1]}));
                    }
                }
                for (id, key) in [
                    ("pred_table", "predtable"),
                    ("probit_fit", "fit"),
                    ("probit_ape", "marginal"),
                    ("mcfad_rho", "mcfadden"),
                ] {
                    if requested(id) {
                        rows.push(json!({"id":id,"values":fit[key]}));
                    }
                }
            }
            if let Some(list) = ids {
                let names: Vec<String> = serde_json::from_value(list).map_err(|e| e.to_string())?;
                let rows = output.as_array_mut().ok_or("Missing diagnostics")?;
                rows.retain(|v| names.iter().any(|id| v["id"] == *id));
                if names.is_empty() || rows.len() != names.len() {
                    return Err("Unknown, unavailable or duplicate diagnostic".into());
                }
            }
            Ok(output)
        }
        "spmultiplier" => {
            let m: Multiplier = serde_json::from_value(opts.clone()).map_err(|e| e.to_string())?;
            m.run(ds, w.ok_or("Provide weights")?)
        }
        _ => Err("Unknown regression diagnostic".into()),
    }
}
