//! Independent regimes. SLX expands exogenous lags before splitting, as in OLS_Regimes.
use super::*;
use crate::dataset::Geometry;
use std::collections::BTreeMap;

fn numbers(r: &Value, key: &str) -> Result<Vec<f64>, String> {
    serde_json::from_value(r[key].clone()).map_err(|_| format!("Invalid group result {key}"))
}

fn covariance(
    ds: &Dataset,
    w: Option<&Weights>,
    model: &str,
    x: &[String],
    r: &Value,
) -> Result<Matrix, String> {
    if r["vm"].is_array() {
        return serde_json::from_value(r["vm"].clone()).map_err(|e| e.to_string());
    }
    let mut design = vec![vec![1.; ds.keys.len()]];
    for name in x {
        design.push(request::column(ds, name)?);
    }
    let sigma = r["sigma2"].as_f64().ok_or("Invalid group variance")?;
    let fitted = numbers(r, "fitted")?;
    if matches!(model, "lag" | "error") {
        let theta = *numbers(r, "beta")?
            .last()
            .ok_or("Missing group spatial coefficient")?;
        let se = *numbers(r, "se")?
            .last()
            .ok_or("Missing group spatial uncertainty")?;
        return ml_covariance(
            &design,
            w.ok_or("Missing graph")?,
            theta,
            model == "lag",
            &fitted,
            sigma,
            se * se,
        );
    }
    let (qr, _, _) = coefficients(&design, &fitted)?;
    Ok(scaled(
        inference::inverse_gram(&qr, design.len(), 1.),
        sigma,
    ))
}

// Wald contrasts against the first regime. The shared reference group
// contributes its covariance to every block of the contrast matrix.
fn chow(beta: &Matrix, vm: &[Matrix], terms: &[usize]) -> Result<f64, String> {
    let k = terms.len();
    let p = (vm.len() - 1) * k;
    let mut l = vec![vec![0.; p]; p];
    let mut d = vec![0.; p];
    for i in 0..p {
        let a = i / k + 1;
        let t = terms[i % k];
        d[i] = beta[a][t] - beta[0][t];
        for j in 0..=i {
            let b = j / k + 1;
            let u = terms[j % k];
            let c = vm[0][t][u] + if a == b { vm[a][t][u] } else { 0. };
            let v = c - dot(&l[i][..j], &l[j][..j]);
            if i == j && !(v > 0.) {
                return Err("Singular Chow contrast".into());
            }
            l[i][j] = if i == j { v.sqrt() } else { v / l[j][j] };
        }
        d[i] = (d[i] - dot(&l[i][..i], &d[..i])) / l[i][i];
    }
    let value = dot(&d, &d);
    if !value.is_finite() {
        return Err("Non-finite Chow statistic".into());
    }
    Ok(value)
}

pub(super) fn run(
    ds: &Dataset,
    w: Option<&Weights>,
    model: &str,
    y: &str,
    x: &[String],
    field: &str,
    opts: &Value,
) -> Result<Value, String> {
    if matches!(model, "ols" | "lag" | "error") && !opts.as_object().is_some_and(|o| o.is_empty()) {
        return Err("Only the regimes field is supported for this estimator".into());
    }
    if y == field || x.iter().any(|v| v == field) {
        return Err("Exclude the regime field from the response and predictors".into());
    }
    let col = ds
        .columns
        .iter()
        .position(|v| v == field)
        .ok_or("Unknown regime field")?;
    let n = ds.keys.len();
    if let Some(graph) = w {
        request::validate(ds, graph, matches!(model, "lag" | "error"))?;
    }
    let mut groups = BTreeMap::<String, Vec<usize>>::new();
    for i in 0..n {
        groups.entry(label(ds.cell(i, col))?).or_default().push(i);
        if groups.len() > 32 {
            return Err("Select 2–32 regimes".into());
        }
    }
    if groups.len() < 2 {
        return Err("At least two regimes required".into());
    }
    let mut groups: Vec<_> = groups.into_iter().collect();
    if groups.iter().all(|(s, _)| s.parse::<i64>().is_ok()) {
        groups.sort_by_key(|(s, _)| s.parse::<i64>().unwrap());
    }
    let slx = if model == "slx" {
        let options = serde_json::from_value(opts.clone()).map_err(|e| e.to_string())?;
        Some(extensions::slx_design(
            ds,
            w.ok_or("SLX requires weights")?,
            y,
            x,
            &options,
        )?)
    } else {
        None
    };
    let mut result = json!({"model":model,"y":y,"x":x,"n":n,"regimes":field,
        "solver":{"method":"Separate regimes"}});
    let mut estimates = Vec::new();
    let mut covariances = Vec::new();
    let mut terms = Vec::new();
    let mut labels = Vec::new();
    let mut warnings = Vec::new();
    let mut summaries = Vec::new();
    let mut links = 0;
    let mut df = 0;
    let mut inv = vec![usize::MAX; n];
    let mut sse = 0.;
    for (key, rows) in &groups {
        let (r, vm) = if let Some((full, names)) = &slx {
            if rows.len() <= full.k {
                return Err(format!("Too few observations in regime {key}"));
            }
            let take = |values: &Vec<f64>| rows.iter().map(|&i| values[i]).collect::<Vec<_>>();
            let design: Matrix = full.design.iter().map(take).collect();
            let outcome = take(&full.outcome);
            let (qr, _, _) = coefficients(&design, &outcome)?;
            let data = request::Prepared {
                design,
                outcome,
                k: full.k,
                n: rows.len(),
                weights: None,
                links: rows.iter().map(|&i| w.unwrap().neighbors[i].len()).sum(),
            };
            let fit = estimate_design(data, Model::Slx, y, x, &names[1..])?;
            let vm = scaled(inference::inverse_gram(&qr, full.k, 1.), fit.sigma2);
            (serde_json::to_value(fit).map_err(|e| e.to_string())?, vm)
        } else {
            for (i, &row) in rows.iter().enumerate() {
                inv[row] = i;
            }
            let sub = Dataset::from_rows(
                0,
                ds.columns.clone(),
                rows.iter().map(|&i| {
                    Ok((
                        ds.keys[i].clone(),
                        Geometry::Empty,
                        (0..ds.columns.len()).map(|j| ds.cell(i, j)).collect(),
                    ))
                }),
            )?;
            let graph = w.map(|g| Weights {
                keys: sub.keys.clone(),
                neighbors: rows
                    .iter()
                    .map(|&i| {
                        g.neighbors[i]
                            .iter()
                            .map(|&j| inv[j])
                            .filter(|&j| j != usize::MAX)
                            .collect()
                    })
                    .collect(),
            });
            for &i in rows {
                inv[i] = usize::MAX;
            }
            let r = fit_with_options(&sub, graph.as_ref(), model, y, x, opts)
                .map_err(|e| format!("Regime {key}: {e}"))?;
            let vm = covariance(&sub, graph.as_ref(), model, x, &r)?;
            (r, vm)
        };
        let beta = numbers(&r, "beta")?;
        if beta.len() * groups.len() > 256 {
            return Err("Separate regressions exceed 256 coefficients".into());
        }
        if terms.is_empty() {
            terms = serde_json::from_value::<Vec<String>>(r["names"].clone())
                .map_err(|e| e.to_string())?;
        }
        if terms.len() != beta.len()
            || vm.is_empty()
            || vm.len() > beta.len()
            || vm.iter().any(|v| v.len() != vm.len())
        {
            return Err("Mismatched regime parameters".into());
        }
        for term in &terms {
            labels.push(format!("{key}_{term}"));
        }
        let group_links = r["links"].as_u64().unwrap_or_default();
        links += group_links;
        df += r["df"].as_u64().ok_or("Missing regime df")?;
        sse += r["sse"].as_f64().ok_or("Missing group SSE")?;
        for msg in r["warnings"].as_array().into_iter().flatten() {
            warnings.push(format!(
                "Regime {key}: {}",
                msg.as_str().unwrap_or_default()
            ));
        }
        summaries.push(
            json!({"label":key,"n":rows.len(),"df":r["df"],"links":group_links,"solver":r["solver"],
            "instruments":r["instruments"],"diagnostics":r["diagnostics"],"sigma2":r["sigma2"]}),
        );
        for name in ["fitted", "residuals", "pred_error", "predy", "e_filtered"] {
            if let Some(values) = r[name].as_array() {
                if values.len() != rows.len() {
                    return Err("Regime row count mismatch".into());
                }
                if result[name].is_null() {
                    result[name] = Value::Array(vec![Value::Null; n]);
                }
                for (&i, v) in rows.iter().zip(values) {
                    result[name][i] = v.clone();
                }
            }
        }
        for name in ["se", "stat", "p"] {
            if result[name].is_null() {
                result[name] = json!([]);
            }
            let values = result[name].as_array_mut().unwrap();
            for i in 0..beta.len() {
                values.push(r[name][i].clone());
            }
        }
        estimates.push(beta);
        covariances.push(vm);
    }
    let k = covariances[0].len();
    let g = groups.len();
    let mut vm = vec![vec![0.; g * k]; g * k];
    for (j, cov) in covariances.iter().enumerate() {
        if cov.len() != k {
            return Err("Inconsistent group covariance".into());
        }
        for (i, row) in cov.iter().enumerate() {
            vm[j * k + i][j * k..(j + 1) * k].copy_from_slice(row);
        }
    }
    let mut diagnostics = Vec::new();
    for (i, name) in terms[..k].iter().enumerate() {
        diagnostics.push(test(
            &format!("chow_{i}"),
            &format!("Chow ({name})"),
            g - 1,
            chow(&estimates, &covariances, &[i])?,
        ));
    }
    diagnostics.push(test(
        "chow_joint",
        "Chow (joint)",
        (g - 1) * k,
        chow(&estimates, &covariances, &(0..k).collect::<Vec<_>>())?,
    ));
    let more = json!({"df":df,"links":links,"groups":summaries,"names":labels,"vm":vm,
        "vm_names":labels.chunks(terms.len()).flat_map(|v|&v[..k]).collect::<Vec<_>>(),
        "beta":estimates.concat(),"diagnostics":diagnostics,"sse":sse,"warnings":warnings});
    result
        .as_object_mut()
        .unwrap()
        .extend(more.as_object().unwrap().clone());
    Ok(result)
}
