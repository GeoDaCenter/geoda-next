//! Spatially lagged covariates share the linear, IV and GMM estimators.
use super::*;

pub(crate) fn handles(m: &str, o: &Value) -> bool {
    (matches!(m, "lag" | "error") && o.get("method").is_some())
        || matches!(m, "sdm" | "sdem" | "gm_sdm" | "gns")
        || (matches!(m, "lag" | "error" | "gm_lag") || gmm::supports(m))
            && ["slx_lags", "slx_vars", "spat_impacts"]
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
    let w = weights.ok_or("Spatial regression requires weights")?;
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
    let method = o
        .remove("spat_impacts")
        .unwrap_or_else(|| json!(if lag { "simple" } else { "none" }));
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
        request::validate(ds, w, true)?;
        let kind = Model::parse(base)?;
        let force_lu = match o.remove("method") {
            None => false,
            Some(m) if m == "LU" => true,
            _ => return Err("Choose LU or omit the ML method".into()),
        };
        let (data, names) = if order > 0 {
            let slx = serde_json::from_value(options).map_err(|e| e.to_string())?;
            extensions::slx_design(ds, w, y, x, &slx)?
        } else {
            if !o.is_empty() {
                return Err("Unexpected ML options".into());
            }
            (
                request::prepare(
                    ds,
                    &Request {
                        weights,
                        y,
                        x,
                        model: kind,
                    },
                )?,
                std::iter::once("CONSTANT".into())
                    .chain(x.iter().cloned())
                    .collect(),
            )
        };
        if data.n <= data.k + 1 {
            return Err("Insufficient spatial degrees of freedom".into());
        }
        let design = data.design.clone();
        let fit = estimate_solver(data, kind, y, x, &names[1..], force_lu)?;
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
        extensions::run(ds, weights, base, y, x, &options)?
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
        if order == 1 && mask.iter().all(|v| *v) && !combo && ix == 1 + 2 * x.len() {
            let vm: Matrix =
                serde_json::from_value(result["vm"].clone()).map_err(|e| e.to_string())?;
            let k = x.len();
            let g: Vec<_> = (1..=k).map(|i| rho * beta[i] + beta[i + k]).collect();
            let grad: Matrix = (1..=k)
                .map(|i| {
                    let mut v = vec![0.; vm.len()];
                    v[i] = rho;
                    v[i + k] = 1.;
                    v[ix] = beta[i];
                    v
                })
                .collect();
            let a: Matrix = grad
                .iter()
                .map(|v| {
                    let tmp = linear(&vm, v);
                    grad.iter().map(|u| dot(u, &tmp)).collect()
                })
                .collect();
            let stat = dot(&g, &linear(&inverse(a)?, &g));
            if !stat.is_finite() || stat < 0. {
                return Err("Invalid common factor variance".into());
            }
            result["diagnostics"].as_array_mut().unwrap().push(test(
                "cfh",
                "Common factor hypothesis",
                k,
                stat,
            ));
        }
        if method != "none" {
            result["impacts"] = impacts(
                w,
                rho,
                &beta[1..],
                x,
                &mask,
                order,
                method.as_str().ok_or("Invalid impact method")?,
            )?;
        }
    }
    Ok(result)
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
            "power" if n > 512 => (adi, power) = lu::power(w, rho)?,
            "full" => {
                let mut a = vec![vec![0.; n]; n];
                for (i, ids) in w.neighbors.iter().enumerate() {
                    a[i][i] = 1.;
                    for &j in ids {
                        a[i][j] = -rho / ids.len() as f64;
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
                        a[i][j] = 1. / ids.len() as f64;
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
                    if d <= 1e-8 {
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
