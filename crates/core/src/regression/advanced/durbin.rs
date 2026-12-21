//! Spatially lagged covariates share the linear, IV and GMM estimators.
use super::*;

pub(crate) fn handles(m: &str, o: &Value) -> bool {
    matches!(m, "lag" | "gm_lag")
        || (m == "error" && (o.get("method").is_some() || o.get("epsilon").is_some()))
        || matches!(m, "sdm" | "sdem" | "gm_sdm" | "gns")
        || (m == "error" || gmm::supports(m))
            && ["slx_lags", "slx_vars", "spat_impacts", "mtol"]
                .iter()
                .any(|k| o.get(k).is_some())
}

pub(crate) fn fit(
    ds: &Dataset,
    weights: Option<&Weights>,
    model: &str,
    y: &str,
    x: &[String],
    opts: &Value,
) -> Result<Value, String> {
    fit_split(ds, weights, model, y, x, opts, None)
}

pub(super) enum Split {
    Ml(Matrix, Vec<String>, Vec<f64>),
    Iv(extensions::Design, IvOptions),
}
impl Split {
    pub(super) fn prepare(
        ds: &Dataset,
        w: Option<&Weights>,
        model: &str,
        y: &str,
        x: &[String],
        opts: &Value,
    ) -> Result<Option<Self>, String> {
        let wx = opts.get("slx_lags").is_some() || opts.get("slx_vars").is_some();
        if !matches!(model, "sdm" | "sdem" | "gm_sdm")
            && !(wx && matches!(model, "lag" | "error" | "gm_lag"))
        {
            return Ok(None);
        }
        let graph = w.ok_or("Durbin regimes require weights")?;
        if matches!(model, "gm_sdm" | "gm_lag") {
            let mut o = opts.clone();
            let map = o.as_object_mut().unwrap();
            map.remove("spat_impacts");
            map.remove("mtol");
            if map.get("robust").is_some_and(|v| v == "classic") {
                map.remove("robust");
            }
            map.entry("slx_lags").or_insert(json!(1));
            let iv: IvOptions = serde_json::from_value(o).map_err(|e| e.to_string())?;
            let d = extensions::unprojected(ds, w, IvMethod::GmLag, y, x, &iv)?;
            Ok(Some(Self::Iv(d, iv)))
        } else {
            let wx = extensions::SlxOptions {
                slx_lags: serde_json::from_value(opts.get("slx_lags").cloned().unwrap_or(json!(1)))
                    .map_err(|e| e.to_string())?,
                slx_vars: serde_json::from_value(opts["slx_vars"].clone())
                    .map_err(|e| e.to_string())?,
            };
            let (d, names) = extensions::slx_design(ds, graph, y, x, &wx)?;
            Ok(Some(Self::Ml(d.design, names, d.outcome)))
        }
    }
}

pub(super) fn fit_split(
    ds: &Dataset,
    weights: Option<&Weights>,
    model: &str,
    y: &str,
    x: &[String],
    opts: &Value,
    split: Option<(&Split, &[usize])>,
) -> Result<Value, String> {
    let w = weights.ok_or("Spatial regression requires weights")?;
    let subset = |rows: &[usize], v: &Vec<f64>| rows.iter().map(|&i| v[i]).collect::<Vec<_>>();
    let mut options = if opts.is_null() {
        json!({})
    } else {
        opts.clone()
    };
    let o = options
        .as_object_mut()
        .ok_or("Expected regression options")?;
    let base = match model {
        "sdm" => "lag",
        "sdem" => "error",
        "gm_sdm" => "gm_lag",
        "gns" => "gm_combo",
        v => v,
    };
    let combo = base.starts_with("gm_combo");
    let lag = matches!(base, "lag" | "gm_lag") || combo;
    let diagnostics = if base == "lag" {
        o.remove("spat_diag")
            .map(|v| v.as_bool().ok_or("Expected boolean spat_diag"))
            .transpose()?
            .unwrap_or(true)
    } else {
        o.get("spat_diag").and_then(Value::as_bool).unwrap_or(true)
    };
    let method = o
        .remove("spat_impacts")
        .unwrap_or_else(|| json!(if lag { "simple" } else { "none" }));
    let tol = o
        .remove("mtol")
        .map(|v| {
            v.as_f64()
                .filter(|x| *x > 0. && x.is_finite())
                .ok_or("Invalid impact tolerance")
        })
        .transpose()?;
    if model != base || o.contains_key("slx_vars") {
        o.entry("slx_lags").or_insert(json!(1));
    }
    let order = match o.get("slx_lags") {
        Some(v) => v
            .as_u64()
            .filter(|v| (1..=8).contains(v))
            .ok_or("Invalid spatial lag order")? as usize,
        None => 0,
    };
    let mask: Vec<bool> = match o.get("slx_vars") {
        Some(v) => serde_json::from_value(v.clone()).map_err(|e| e.to_string())?,
        None => vec![true; x.len()],
    };
    if mask.len() != x.len() || !mask.contains(&true) {
        return Err("Select WX terms for the included predictors".into());
    }
    let mut result = if matches!(base, "lag" | "error") {
        let control = Controls::parse(o)?;
        let explicit = control.method != Method::Auto;
        request::validate_graph(
            ds,
            w,
            !explicit,
            explicit && order == 0 && w.numeric.is_some(),
        )?;
        let kind = Model::parse(base)?;
        let (data, names) = if order > 0 {
            let slx = serde_json::from_value(options).map_err(|e| e.to_string())?;
            if let Some((Split::Ml(cols, names, response), rows)) = split {
                let take = |v| subset(rows, v);
                let d = request::Prepared {
                    design: cols.iter().map(take).collect(),
                    outcome: take(response),
                    k: cols.len(),
                    n: rows.len(),
                    weights: Some(w),
                    links: w.neighbors.iter().map(Vec::len).sum(),
                };
                (d, names.clone())
            } else {
                extensions::slx_design(ds, w, y, x, &slx)?
            }
        } else {
            if !o.is_empty() {
                return Err("Unexpected ML options".into());
            }
            let mut data = request::prepare(
                ds,
                &Request {
                    weights: None,
                    y,
                    x,
                    model: Model::Ols,
                },
            )?;
            data.weights = Some(w);
            data.links = w.neighbors.iter().map(Vec::len).sum();
            (
                data,
                std::iter::once("CONSTANT".into())
                    .chain(x.iter().cloned())
                    .collect(),
            )
        };
        if data.n <= data.k + 1 {
            return Err("Insufficient spatial degrees of freedom".into());
        }
        let design = data.design.clone();
        let fit = estimate_solver(data, kind, y, x, &names[1..], control, false)?;
        let vm = ml_covariance(
            &design,
            w,
            fit.beta[design.len()],
            lag,
            &fit.fitted,
            fit.sigma2,
            fit.se[design.len()].powi(2),
        )?;
        let mut v = json!(fit);
        v["vm"] = json!(vm);
        v
    } else if base == "gm_lag" {
        if let Some((Split::Iv(full, iv), rows)) = split {
            let take = |v| subset(rows, v);
            let d = extensions::Design {
                z: full.z.iter().map(take).collect(),
                first: full.first.iter().map(take).collect(),
                outcome: take(&full.outcome),
                names: full.names.clone(),
                instruments: full.instruments.clone(),
                links: w.neighbors.iter().map(Vec::len).sum(),
                projected: vec![],
                diagnostics: vec![],
                warnings: vec![],
            };
            let d = extensions::project(d, IvMethod::GmLag, iv)?;
            json!(extensions::fit_projected(
                ds,
                weights,
                IvMethod::GmLag,
                y,
                x,
                iv,
                d
            )?)
        } else {
            extensions::run(ds, weights, base, y, x, &options)?
        }
    } else {
        gmm::run(ds, w, base, y, x, &options)?
    };
    result["model"] = json!(model);
    if !lag && method != "none" {
        return Err("Impacts require a spatial lag of Y".into());
    }
    if lag {
        let beta: Vec<f64> =
            serde_json::from_value(result["beta"].clone()).map_err(|e| e.to_string())?;
        let ix = beta.len() - 1 - usize::from(combo);
        let rho = beta[ix];
        if diagnostics && order == 1 && mask.iter().all(|v| *v) && !combo && ix == 1 + 2 * x.len() {
            let vm: Matrix =
                serde_json::from_value(result["vm"].clone()).map_err(|e| e.to_string())?;
            let k = x.len();
            common_factor(
                &mut result,
                &beta,
                &vm,
                ix,
                &(1..=k).zip(k + 1..=2 * k).collect::<Vec<_>>(),
            )?;
        }
        attach(
            &mut result,
            w,
            rho,
            &beta[1..],
            x,
            &mask,
            order,
            method,
            tol,
        )?;
    } else if tol.is_some() {
        return Err("mtol requires power impacts".into());
    }
    Ok(result)
}

// Each row of the restriction Jacobian has only three nonzero entries.
pub(super) fn common_factor(
    result: &mut Value,
    beta: &[f64],
    vm: &Matrix,
    ix: usize,
    pairs: &[(usize, usize)],
) -> Result<(), String> {
    let rho = beta[ix];
    let g: Vec<_> = pairs
        .iter()
        .map(|&(i, j)| rho * beta[i] + beta[j])
        .collect();
    let grad: Vec<_> = pairs
        .iter()
        .map(|&(i, j)| [(i, rho), (j, 1.), (ix, beta[i])])
        .collect();
    let a: Matrix = grad
        .iter()
        .map(|row| {
            grad.iter()
                .map(|col| {
                    row.iter()
                        .map(|&(i, x)| x * col.iter().map(|&(j, y)| vm[i][j] * y).sum::<f64>())
                        .sum()
                })
                .collect()
        })
        .collect();
    let stat = dot(&g, &linear(&inverse(a)?, &g));
    if !stat.is_finite() || stat < 0. {
        return Err("Invalid common factor variance".into());
    }
    result["diagnostics"]
        .as_array_mut()
        .ok_or("Missing diagnostics")?
        .push(test("cfh", "Common factor hypothesis", pairs.len(), stat));
    Ok(())
}

pub(in crate::regression) fn impacts(
    w: &Weights,
    rho: f64,
    b: &[f64],
    names: &[String],
    mask: &[bool],
    order: usize,
    method: &str,
) -> Result<Value, String> {
    impacts_tol(w, rho, b, names, mask, order, method, 1e-8)
}
#[allow(clippy::too_many_arguments)]
pub(in crate::regression) fn impacts_tol(
    w: &Weights,
    rho: f64,
    b: &[f64],
    names: &[String],
    mask: &[bool],
    order: usize,
    method: &str,
    tol: f64,
) -> Result<Value, String> {
    if rho.abs() >= 1. {
        return Err("Impacts require |rho| < 1".into());
    }
    let n = w.keys.len();
    let mut adi = 1.;
    let mut power = 0;
    if method != "simple" {
        match method {
            "full" if n > 512 => {
                let (_, score) = lu::Plan::new(w)?.logdet(rho)?;
                adi = 1. - rho * score / n as f64;
            }
            "power" if n > 512 => (adi, power) = lu::power_with_tol(w, rho, tol)?,
            "full" => {
                let mut a = vec![vec![0.; n]; n];
                for (i, ids) in w.neighbors.iter().enumerate() {
                    a[i][i] = 1.;
                    for &j in ids {
                        a[i][j] = if w.numeric.is_some() {
                            -rho * w.weight(i, j)
                        } else {
                            -rho / ids.len() as f64
                        };
                    }
                }
                adi = inverse(a)?
                    .iter()
                    .enumerate()
                    .map(|(i, v)| v[i])
                    .sum::<f64>()
                    / n as f64;
            }
            "power" => {
                // Reproduce spreg.spmultiplier's signed increment stopping rule.
                let mut a = vec![vec![0.; n]; n];
                for (i, ids) in w.neighbors.iter().enumerate() {
                    for &j in ids {
                        a[i][j] = w.weight(i, j);
                    }
                }
                let mut r = rho;
                power = 1;
                loop {
                    power += 1;
                    r *= rho;
                    if power > 4096
                        || power as u64
                            * n as u64
                            * w.neighbors.iter().map(Vec::len).sum::<usize>() as u64
                            > 250_000_000
                    {
                        return Err("Impact series exceeds work limit".into());
                    }
                    for row in &mut a {
                        *row = w.transpose_lag(row);
                    }
                    let d = r * a.iter().enumerate().map(|(i, v)| v[i]).sum::<f64>() / n as f64;
                    adi += d;
                    if d <= tol {
                        break;
                    }
                }
            }
            _ => return Err("Choose simple, full or power impacts".into()),
        }
    }
    let ati = 1. / (1. - rho);
    let mut sums = b[..names.len()].to_vec();
    let mut idx = names.len();
    for _ in 0..order {
        for (v, select) in sums.iter_mut().zip(mask) {
            if *select {
                *v += b[idx];
                idx += 1;
            }
        }
    }
    let rows: Vec<_> = names
        .iter()
        .enumerate()
        .map(|(i, name)| {
            let direct = b[i] * adi;
            let total = sums[i] * ati;
            json!({"name":name,"direct":direct,"indirect":total-direct,"total":total})
        })
        .collect();
    Ok(json!({"method":method,"power":power,"adi":adi,"aii":ati-adi,"ati":ati,"rows":rows}))
}

#[allow(clippy::too_many_arguments)]
pub(super) fn attach(
    result: &mut Value,
    w: &Weights,
    rho: f64,
    beta: &[f64],
    x: &[String],
    mask: &[bool],
    order: usize,
    method: Value,
    tol: Option<f64>,
) -> Result<(), String> {
    if tol.is_some_and(|v| v <= 0. || !v.is_finite()) {
        return Err("Invalid power tolerance".into());
    }
    if method != "none" && !method.is_null() {
        let multi = method == "all" || method.is_array();
        let methods: Vec<String> = if method == "all" {
            vec!["simple".into(), "full".into(), "power".into()]
        } else if multi {
            serde_json::from_value(method).map_err(|e| e.to_string())?
        } else {
            vec![method.as_str().ok_or("Invalid impact method")?.into()]
        };
        if methods.is_empty()
            || methods.len() > 3
            || (tol.is_some() && !methods.iter().any(|m| m == "power"))
        {
            return Err("Check impacts list and power tolerance".into());
        }
        let mut all = json!({});
        for (i, m) in methods.iter().enumerate() {
            if methods[..i].contains(m) {
                return Err("Duplicate impact method".into());
            }
            if !matches!(m.as_str(), "simple" | "power" | "full") {
                return Err("Choose simple, full or power impacts".into());
            }
            // Soft-bound GM fits retain structural estimates only. Validate
            // method names even when the multiplier is undefined.
            if rho.abs() >= 1. {
                continue;
            }
            let v = impacts_tol(w, rho, beta, x, mask, order, m, tol.unwrap_or(1e-8))?;
            if i == 0 {
                result["impacts"] = v.clone();
            }
            all[m] = v;
        }
        if multi && rho.abs() < 1. {
            result["impacts_by_method"] = all;
        }
    } else if tol.is_some() {
        return Err("mtol requires power impacts".into());
    }

    Ok(())
}
