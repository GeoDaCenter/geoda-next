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
    let iv = matches!(model, "tsls" | "gm_lag" | "gm_sdm");
    let mixed = opts.get("cols2regi").is_some()
        || opts.get("constant_regi").is_some()
        || opts.get("regime_err_sep").is_some()
        || opts.get("regime_lag_sep").is_some();
    if mixed && matches!(model, "slx" | "sdm" | "sdem" | "gm_sdm") && w.is_none() {
        return Err("Spatially lagged covariates require weights".into());
    }
    if y == field || x.iter().any(|v| v == field) {
        return Err("Exclude the regime field from the response and predictors".into());
    }
    if let Some(graph) = w {
        request::validate(ds, graph, matches!(model, "lag" | "error" | "sdm" | "sdem"))?;
    }
    let groups = partition(ds, field)?;
    if mixed && (gmm::supports(model) || iv) {
        let mut options = opts.clone();
        let obj = options.as_object_mut().unwrap();
        let mut settings = serde_json::Map::new();
        for name in [
            "regime_err_sep",
            "regime_lag_sep",
            "cols2regi",
            "constant_regi",
        ] {
            if let Some(v) = obj.remove(name) {
                if v.is_null() {
                    return Err(format!("Invalid joint GMM option: {name}"));
                }
                settings.insert(name.into(), v);
            }
        }
        let args: Shared =
            serde_json::from_value(Value::Object(settings)).map_err(|e| e.to_string())?;
        let combo = model.starts_with("gm_combo") || matches!(model, "gm_lag" | "gm_sdm");
        if !combo && args.regime_lag_sep == Some(true) {
            return Err("Separate spatial lags require a lag or Combo model".into());
        }
        // In the spatial lag/Combo wrappers the lag switch takes precedence.
        let separate = if combo {
            args.regime_lag_sep
        } else {
            args.regime_err_sep
        }
        .unwrap_or(false);
        if combo && separate != args.regime_err_sep.unwrap_or(false) {
            let mut options = opts.clone();
            let obj = options.as_object_mut().unwrap();
            obj.insert("regime_err_sep".into(), json!(separate));
            obj.insert("regime_lag_sep".into(), json!(separate));
            // Normalize once before dispatch so both independent and joint
            // fits expose the same warning.
            let mut result = run(ds, w, model, y, x, field, &options)?;
            result["warnings"]
                .as_array_mut()
                .unwrap()
                .push(json!(format!(
                    "Set regime_err_sep to {separate} to match regime_lag_sep."
                )));
            return Ok(result);
        }
        if gmm::supports(model) && (combo || separate) {
            obj.entry("hard_bound").or_insert(json!(false));
        }
        if ["q", "yend"]
            .iter()
            .filter_map(|k| opts[*k].as_array())
            .flatten()
            .any(|v| v == field)
        {
            return Err(
                "Exclude the regime field from endogenous variables and instruments".into(),
            );
        }
        let varying = match args.constant_regi.as_deref().unwrap_or("many") {
            "one" => false,
            "many" => true,
            _ => return Err("Choose one or many intercepts".into()),
        };
        // Unlike White, HAC couples observations on opposite sides of a
        // regime boundary. Fit a joint IV design even if every slope varies.
        // The spatial lag switch still determines whether rho is local.
        let hac = iv && options["robust"] == "hac";
        let mixed_iv = iv
            && separate
            && (hac || !varying || args.cols2regi.as_ref().is_some_and(|m| m.contains(&false)));
        if separate && !mixed_iv {
            let mut count = x.len() + opts["yend"].as_array().map_or(0, Vec::len);
            if model == "gm_sdm"
                || (iv || gmm::supports(model))
                    && (opts.get("slx_lags").is_some() || opts.get("slx_vars").is_some())
            {
                let order = opts["slx_lags"].as_u64().unwrap_or(1).min(8) as usize;
                count += order
                    * opts["slx_vars"]
                        .as_array()
                        .map_or(x.len(), |mask| mask.iter().filter(|v| **v == true).count());
            }
            let reset_mask =
                combo && !iv && args.cols2regi.as_ref().is_some_and(|m| m.contains(&false));
            if args.cols2regi.as_ref().is_some_and(|m| m.len() != count) {
                return Err("Provide one regime flag per X, WX and endogenous variable".into());
            }
            if !varying || (!combo && args.cols2regi.as_ref().is_some_and(|m| m.contains(&false))) {
                return Err("Separate GMM requires all coefficients to vary".into());
            }
            if options["robust"] == "classic" {
                options.as_object_mut().unwrap().remove("robust");
            }
            if model == "tsls" {
                let obj = options.as_object_mut().unwrap();
                if obj
                    .remove("legacy_tsls")
                    .map(|v| v.as_bool().ok_or("Expected boolean legacy_tsls"))
                    .transpose()?
                    .unwrap_or(false)
                {
                    return run(ds, w, model, y, x, field, &options);
                }
                obj.entry("sig2n_k").or_insert(json!(true));
                let mut iv = extensions::iv_options(obj, IvMethod::Tsls)?;
                if iv.hard_bound.is_some()
                    || iv.robust == Some(Robust::Hac)
                    || iv.yend.iter().chain(&iv.q).any(|v| v == field)
                {
                    return Err(
                        "Check separate TSLS fields and use joint estimation for HAC".into(),
                    );
                }
                let ak = iv.spat_diag;
                iv.spat_diag = false;
                let raw = extensions::unprojected(ds, w, IvMethod::Tsls, y, x, &iv)?;
                return independent(
                    ds,
                    w,
                    model,
                    y,
                    x,
                    field,
                    &options,
                    groups,
                    Some((raw, iv, ak)),
                    None,
                );
            }
            if gmm::supports(model) {
                if model.ends_with("_hom") {
                    options
                        .as_object_mut()
                        .unwrap()
                        .entry("A1")
                        .or_insert(json!("het"));
                }
                let full = if options.get("slx_lags").is_some() {
                    Some(gmm::split_design(
                        ds,
                        w.ok_or("GMM requires weights")?,
                        model,
                        y,
                        x,
                        &options,
                    )?)
                } else {
                    None
                };
                let mut fit = independent(
                    ds,
                    w,
                    model,
                    y,
                    x,
                    field,
                    &options,
                    groups,
                    None,
                    full.as_ref(),
                )?;
                if reset_mask {
                    fit["warnings"].as_array_mut().unwrap().push(json!(
                        "Separate Combo estimates require varying coefficients. Reset cols2regi to all."
                    ));
                }
                return Ok(fit);
            }
            return run(ds, w, model, y, x, field, &options);
        }
        let spec = gmm::Regimes {
            field,
            groups: &groups,
            varying,
            mask: args.cols2regi,
        };
        if iv {
            if model == "gm_sdm" {
                options
                    .as_object_mut()
                    .unwrap()
                    .entry("slx_lags")
                    .or_insert(json!(1));
            }
            let mut fit = joint_iv(ds, w, model, y, x, options, spec, mixed_iv && combo)?;
            if hac && separate {
                fit["warnings"].as_array_mut().unwrap().push(json!(
                    "HAC requires joint estimation. Disabled separate errors and retained cross-regime covariance."
                ));
            } else if mixed_iv && !combo {
                fit["warnings"].as_array_mut().unwrap().push(json!(
                    "Shared TSLS coefficients require joint estimation. Used a pooled variance."
                ));
            }
            return Ok(fit);
        }
        return gmm::estimate(
            ds,
            w.ok_or("Joint GMM requires spatial weights")?,
            model,
            y,
            x,
            &options,
            gmm::Sample::Joint(spec),
        );
    }
    if mixed {
        return shared(ds, w, model, y, x, field, &groups, opts);
    }
    independent(ds, w, model, y, x, field, opts, groups, None, None)
}

fn subgraph(g: &Weights, rows: &[usize], inv: &mut [usize]) -> Result<Weights, String> {
    for (i, &row) in rows.iter().enumerate() {
        inv[row] = i;
    }
    let sub = Weights {
        numeric: None,
        keys: rows.iter().map(|&i| g.keys[i].clone()).collect(),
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
    };
    for &i in rows {
        inv[i] = usize::MAX;
    }
    sub.mapped(g, |i| rows[i])
}

// With shared slopes but varying rho the instrumental regression stays joint.
// Wy and instruments without SLX use the union of the standardized subgraphs.
fn within_groups(w: &Weights, groups: &[(String, Vec<usize>)]) -> Result<Weights, String> {
    let mut group = vec![0; w.keys.len()];
    for (id, (_, rows)) in groups.iter().enumerate() {
        for &i in rows {
            group[i] = id;
        }
    }
    Weights {
        numeric: None,
        keys: w.keys.clone(),
        neighbors: w
            .neighbors
            .iter()
            .enumerate()
            .map(|(i, row)| {
                row.iter()
                    .copied()
                    .filter(|&j| group[i] == group[j])
                    .collect()
            })
            .collect(),
    }
    .mapped(w, |i| i)
}

fn independent(
    ds: &Dataset,
    w: Option<&Weights>,
    model: &str,
    y: &str,
    x: &[String],
    field: &str,
    opts: &Value,
    groups: Vec<(String, Vec<usize>)>,
    tsls: Option<(extensions::Design, IvOptions, bool)>,
    full_gmm: Option<&extensions::Design>,
) -> Result<Value, String> {
    let n = ds.keys.len();
    // spreg constructs WX (also Wy and instruments for GM-SDM) on the
    // original graph. Only the spatial filter and predictions use subgraphs.
    let durbin = durbin::Split::prepare(ds, w, model, y, x, opts)?;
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
        let (r, vm) = if let Some((full, iv, _)) = &tsls {
            // Only the first stage is local. A region may contain islands.
            let local = extensions::project(full.subset(rows, 0), IvMethod::Tsls, iv)?;
            let fit = extensions::fit_projected(ds, None, IvMethod::Tsls, y, x, iv, local)?;
            (json!(fit), fit.vm)
        } else if let Some((full, names)) = &slx {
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
            let graph = w.map(|g| subgraph(g, rows, &mut inv)).transpose()?;
            let r = if let Some(full) = full_gmm {
                gmm::estimate(
                    &sub,
                    graph.as_ref().ok_or("GMM requires weights")?,
                    model,
                    y,
                    x,
                    opts,
                    gmm::Sample::Subset(full, rows),
                )
            } else if gmm::supports(model) && !durbin::handles(model, opts) {
                gmm::estimate(
                    &sub,
                    graph.as_ref().ok_or("GMM requires weights")?,
                    model,
                    y,
                    x,
                    opts,
                    gmm::Sample::Local,
                )
            } else if let Some(full) = &durbin {
                durbin::fit_split(&sub, graph.as_ref(), model, y, x, opts, Some((full, rows)))
            } else if model == "ols"
                && graph
                    .as_ref()
                    .is_some_and(|w| w.neighbors.iter().any(Vec::is_empty))
                && opts["spat_diag"] != true
                && opts["moran"] != true
            {
                let mut fit = fit_with_options(&sub, None, model, y, x, opts)?;
                if fit["warnings"].is_null() {
                    fit["warnings"] = json!([]);
                }
                if let Some(v) = fit["warnings"].as_array_mut() {
                    v.push(json!(
                        "Skipped spatial diagnostics for isolated observations."
                    ));
                }
                Ok(fit)
            } else {
                fit_with_options(&sub, graph.as_ref(), model, y, x, opts)
            }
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
        if r.get("impacts").is_some() {
            let group = summaries.last_mut().unwrap();
            group["impacts"] = r["impacts"].clone();
            if let Some(methods) = r.get("impacts_by_method") {
                group["impacts_by_method"] = methods.clone();
            }
        }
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
    if let Some((mut raw, iv, ak)) = tsls {
        links = raw.links as u64;
        if ak {
            // Build the full block instrument projection for the pooled AK score.
            let graph = w.ok_or("AK diagnostics require weights")?;
            let spec = gmm::Regimes {
                field,
                groups: &groups,
                varying: true,
                mask: None,
            };
            let layout = gmm::joint::Layout::new(spec, &mut raw, iv.yend.len(), false)?;
            let projected = layout.project(&raw.z);
            let inv = least_squares(&projected, &raw.outcome)?.inverse;
            diagnostics.push(inference::ak(
                graph,
                &raw.z,
                &numbers(&result, "residuals")?,
                &inv,
            )?);
        }
    }
    if summaries
        .iter()
        .any(|group| group["solver"]["converged"].is_boolean())
    {
        result["solver"]["converged"] = json!(summaries
            .iter()
            .all(|group| group["solver"]["converged"] == true));
    }
    let more = json!({"df":df,"links":links,"groups":summaries,"names":labels,"vm":vm,
        "vm_names":labels.chunks(terms.len()).flat_map(|v|&v[..k]).collect::<Vec<_>>(),
        "beta":estimates.concat(),"diagnostics":diagnostics,"sse":sse,"warnings":warnings});
    result
        .as_object_mut()
        .unwrap()
        .extend(more.as_object().unwrap().clone());
    Ok(result)
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Shared {
    cols2regi: Option<Vec<bool>>,
    constant_regi: Option<String>,
    regime_err_sep: Option<bool>,
    regime_lag_sep: Option<bool>,
}

fn shared(
    ds: &Dataset,
    w: Option<&Weights>,
    model: &str,
    y: &str,
    x: &[String],
    field: &str,
    groups: &[(String, Vec<usize>)],
    opts: &Value,
) -> Result<Value, String> {
    let original = model;
    let model = match model {
        "slx" => "ols",
        "sdm" => "lag",
        "sdem" => "error",
        m => m,
    };
    let mut options = opts.clone();
    let o = options.as_object_mut().ok_or("Expected regime options")?;
    let slx = if original != model || o.contains_key("slx_lags") || o.contains_key("slx_vars") {
        Some(extensions::SlxOptions {
            slx_lags: serde_json::from_value(o.remove("slx_lags").unwrap_or(json!(1)))
                .map_err(|e| e.to_string())?,
            slx_vars: serde_json::from_value(o.remove("slx_vars").unwrap_or(Value::Null))
                .map_err(|e| e.to_string())?,
        })
    } else {
        None
    };
    let control = if model != "ols" {
        Controls::parse(o)?
    } else {
        Controls::default()
    };
    let cfh = if model == "lag" {
        o.remove("spat_diag")
            .map(|v| v.as_bool().ok_or("Expected boolean spat_diag"))
            .transpose()?
            .unwrap_or(true)
    } else {
        false
    };
    let impacts = o
        .remove("spat_impacts")
        .or_else(|| (model == "lag").then(|| json!("simple")));
    let mtol = o
        .remove("mtol")
        .map(|v| v.as_f64().ok_or("Invalid multiplier tolerance"))
        .transpose()?;
    let inference = if model == "ols" {
        Some(LinearOptions::parse(o)?)
    } else {
        None
    };
    let args: Shared = serde_json::from_value(options).map_err(|e| e.to_string())?;
    let lag = model == "lag";
    if (!lag && impacts.is_some()) || mtol.is_some() && impacts.is_none() {
        return Err("Impacts require a lag model".into());
    }
    if !matches!(model, "lag" | "ols" | "error")
        || args.regime_lag_sep.is_some() && !lag
        || args.regime_err_sep.is_some() && lag
    {
        return Err("Choose OLS or matching spatial ML regime options".into());
    }
    let varying = match args.constant_regi.as_deref().unwrap_or("many") {
        "many" => true,
        "one" => false,
        _ => return Err("Choose one or many intercepts".into()),
    };
    let (d, terms) = if let Some(s) = &slx {
        extensions::slx_design(ds, w.ok_or("WX requires weights")?, y, x, s)?
    } else {
        (
            request::prepare(
                ds,
                &Request {
                    weights: w,
                    model: Model::parse(model)?,
                    x,
                    y,
                },
            )?,
            std::iter::once("CONSTANT".to_string())
                .chain(x.iter().cloned())
                .collect(),
        )
    };
    let mut mask = args
        .cols2regi
        .unwrap_or_else(|| vec![true; terms.len() - 1]);
    if mask.len() + 1 != terms.len() {
        return Err("One regime flag per predictor is required".into());
    }
    mask.insert(0, varying);
    let kr = mask.iter().filter(|v| **v).count();
    if kr == 0 {
        return Err("At least one term must vary by regime".into());
    }
    let sep = args.regime_err_sep.unwrap_or(
        model == "ols"
            && inference
                .as_ref()
                .is_some_and(|i| i.robust != Some(Robust::Hac)),
    );
    // Fully varying OLS uses group-specific residual degrees of freedom.
    // The pooled weighted fit below is only needed for shared coefficients.
    if model == "ols"
        && sep
        && kr == mask.len()
        && inference.as_ref().unwrap().robust.is_none()
        && opts.as_object().unwrap().keys().all(|k| {
            matches!(
                k.as_str(),
                "cols2regi" | "constant_regi" | "regime_err_sep" | "slx_lags" | "slx_vars"
            )
        })
    {
        let mut separate = opts.clone();
        separate
            .as_object_mut()
            .unwrap()
            .retain(|k, _| k.starts_with("slx_"));
        return run(
            ds,
            w,
            if slx.is_some() { "slx" } else { "ols" },
            y,
            x,
            field,
            &separate,
        );
    }
    if args.regime_lag_sep == Some(true) || sep && model == "error" {
        if kr != mask.len() {
            return Err("Independent spatial equations require all coefficients to vary".into());
        }
        let mut separate = opts.clone();
        separate.as_object_mut().unwrap().retain(|k, _| {
            !matches!(
                k.as_str(),
                "cols2regi" | "constant_regi" | "regime_lag_sep" | "regime_err_sep"
            )
        });
        return run(ds, w, original, y, x, field, &separate);
    }

    let n = d.n;
    let k = mask.len() + (groups.len() - 1) * kr;
    check_size(n, k + usize::from(model != "ols"))?;

    let mut indices = vec![];
    let mut names = vec![];
    let mut meta = vec![];
    for (g, (label, rows)) in groups.iter().enumerate() {
        if rows.len() <= kr {
            return Err("Too few rows per regime".into());
        }
        meta.push(json!({"label":label,"n":rows.len()}));
        for (i, v) in mask.iter().enumerate() {
            if *v {
                indices.push((Some(g), i));
                names.push(format!("{label}_{}", terms[i]));
            }
        }
    }
    for (i, v) in mask.iter().enumerate() {
        if !v {
            indices.push((None, i));
            names.push(format!("_Global_{}", terms[i]));
        }
    }
    let expand = |z: &Matrix| -> Matrix {
        indices
            .iter()
            .map(|&(g, i)| {
                if let Some(g) = g {
                    let mut col = vec![0.; n];
                    for &r in &groups[g].1 {
                        col[r] = z[i][r];
                    }
                    col
                } else {
                    z[i].clone()
                }
            })
            .collect()
    };
    let cols = expand(&d.design);
    let mut extra = json!({});
    let (beta, vm, fit, resid, sigma) = if model == "ols" {
        let mut design = cols.clone();
        let mut response = d.outcome.clone();
        let inference = inference.as_ref().unwrap();
        if sep && inference.robust.is_none() {
            let first = least_squares(&cols, &response)?;
            let u = minus(&response, 1., &linear(&cols, &first.beta));
            for (_, rows) in groups {
                if rows.len() <= k {
                    return Err(
                        "Group-weighted regression needs more rows per group than coefficients"
                            .into(),
                    );
                }
                let sd = (rows.iter().map(|&i| u[i] * u[i]).sum::<f64>()
                    / (rows.len()
                        - if inference.adjust.unwrap_or(true) {
                            k
                        } else {
                            0
                        }) as f64)
                    .sqrt();
                if !(sd > 0.) {
                    return Err("No within-regime variance".into());
                }
                for &i in rows {
                    response[i] /= sd;
                    for c in &mut design {
                        c[i] /= sd;
                    }
                }
            }
        }
        let ls = least_squares(&design, &response)?;
        let f = linear(&cols, &ls.beta);
        let u = minus(&d.outcome, 1., &f);
        let e = minus(&response, 1., &linear(&design, &ls.beta));
        let sig = dot(&e, &e)
            / if inference.adjust.unwrap_or(true) {
                n - k
            } else {
                n
            } as f64;
        let mut vm = inference.covariance(ds, &design, &e, ls.inverse, sig)?;
        // Without shared columns the Gram matrix is block diagonal.
        // Only HAC can couple observations in distinct groups.
        if kr == mask.len() && inference.robust != Some(Robust::Hac) {
            for (i, row) in vm.iter_mut().enumerate() {
                for (j, value) in row.iter_mut().enumerate() {
                    if i / kr != j / kr {
                        *value = 0.;
                    }
                }
            }
        }
        (ls.beta, vm, f, u, sig)
    } else {
        let w = w.ok_or("Missing spatial weights")?;
        // Reparameterize the first group dummy as a global intercept for QR.
        let first = if varying { 0 } else { kr * groups.len() };
        let transform = |mut z: Matrix| {
            z[first].fill(1.);
            z.swap(0, first);
            z
        };
        let z = transform(cols.clone());
        // spreg ML_Error_Regimes splits WX after spatial lagging.
        let wx = if lag {
            None
        } else {
            Some(transform(expand(
                &d.design.iter().map(|v| w.lag_vector(v)).collect(),
            )))
        };
        let s = spatial_solver(&z, &d.outcome, w, lag, None, wx.clone(), control)?;
        let theta = s.fit.beta[k];
        let mut map = vec![vec![0.; k + 1]; k + 1];
        for (i, row) in map.iter_mut().enumerate() {
            row[i] = 1.;
        }
        map.swap(0, first);
        if varying {
            for i in 1..groups.len() {
                map[i * kr][0] = 1.;
            }
        }
        let b: Vec<_> = map.iter().map(|v| dot(v, &s.fit.beta)).collect();
        let e = if lag {
            s.fit.residual
        } else {
            let u = minus(&d.outcome, 1., &s.fitted);
            minus(&u, theta, &w.lag_vector(&u))
        };
        let sig = dot(&e, &e) / n as f64;
        let v = if let Some(wx) = wx {
            let filtered: Matrix = z.iter().zip(wx).map(|(a, c)| minus(a, theta, &c)).collect();
            let mut vm = scaled(least_squares(&filtered, &d.outcome)?.inverse, sig);
            for row in &mut vm {
                row.push(0.);
            }
            vm.push(vec![0.; k + 1]);
            vm[k][k] = s.se[k].powi(2);
            vm
        } else {
            ml_covariance(&z, w, theta, true, &s.fitted, sig, s.se[k].powi(2))?
        };
        let vm = map
            .iter()
            .map(|a| {
                let u = linear(&v, a);
                map.iter().map(|b| dot(&u, b)).collect()
            })
            .collect();
        names.push(if lag {
            format!("_Global_W_{y}")
        } else {
            "lambda".into()
        });
        extra["loglik"] = json!(s.loglik);
        (b, vm, s.fitted, e, sig)
    };
    let df = n - k - usize::from(lag);
    let mut result = inference_result(&beta, &vm, (model == "ols").then_some(df))?;
    result
        .as_object_mut()
        .unwrap()
        .extend(extra.as_object().unwrap().clone());
    let more = json!({"model":original,"x":x,"y":y,"n":n,"df":df,"names":names,"vm_names":names,"groups":meta,"regimes":field,"links":d.links,
 "solver":{"method":"Joint regimes","group_variance":sep},"fitted":fit,"pred_error":minus(&d.outcome,1.,&fit),"residuals":resid,"sse":dot(&resid,&resid),"sigma2":sigma});
    result
        .as_object_mut()
        .unwrap()
        .extend(more.as_object().unwrap().clone());
    result["diagnostics"] = contrasts(
        &beta,
        &vm,
        &(0..groups.len()).map(|i| i * kr).collect::<Vec<_>>(),
        &names[..kr],
    )?;
    if let Some(o) = inference {
        o.diagnostics(&mut result, &d.outcome, &cols, &beta, &resid, &fit, w)?;
    }
    if let Some(method) = impacts {
        let selected: Vec<bool> = serde_json::from_value(
            opts.get("slx_vars")
                .cloned()
                .unwrap_or(json!(vec![true; x.len()])),
        )
        .map_err(|e| e.to_string())?;
        let order = opts["slx_lags"]
            .as_u64()
            .unwrap_or(u64::from(slx.is_some())) as usize;
        grouped_impacts(
            &mut result,
            w.unwrap(),
            &beta,
            &names,
            cfh.then_some(&vm),
            groups,
            x,
            &terms,
            &selected,
            order,
            method,
            mtol,
        )?;
    }
    Ok(result)
}

pub(super) fn regional_ols(
    ds: &Dataset,
    w: &Weights,
    y: &str,
    x: &[String],
    field: &str,
    options: &mut Value,
) -> Result<Value, String> {
    let o = options.as_object_mut().unwrap();
    let mut flags = serde_json::Map::new();
    for name in ["spat_diag", "moran"] {
        if let Some(v) = o.remove(name) {
            flags.insert(name.into(), v);
        }
    }
    let ctrl = LinearOptions::parse(&mut flags)?;
    let mut result = run(ds, None, "ols", y, x, field, options)?;
    if ctrl.spat_diag == Some(true) || ctrl.moran == Some(true) {
        let groups = partition(ds, field)?;
        let n = ds.keys.len();
        check_size(n, groups.len() * (x.len() + 1))?;
        let mut z = vec![vec![1.; n]];
        for name in x {
            z.push(request::column(ds, name)?);
        }
        let mut design = vec![];
        for (_, rows) in groups {
            for col in &z {
                let mut c = vec![0.; n];
                for &i in &rows {
                    c[i] = col[i];
                }
                design.push(c);
            }
        }
        let beta = numbers(&result, "beta")?;
        let u = numbers(&result, "residuals")?;
        let pred = numbers(&result, "fitted")?;
        ctrl.diagnostics(
            &mut result,
            &request::column(ds, y)?,
            &design,
            &beta,
            &u,
            &pred,
            Some(w),
        )?;
    }
    Ok(result)
}

fn joint_iv(
    ds: &Dataset,
    w: Option<&Weights>,
    model: &str,
    y: &str,
    x: &[String],
    mut options: Value,
    mut spec: gmm::Regimes<'_>,
    local_rho: bool,
) -> Result<Value, String> {
    let lag = model != "tsls";
    let o = options.as_object_mut().unwrap();
    let impacts = if lag {
        Some(o.remove("spat_impacts").unwrap_or(json!("simple")))
    } else {
        None
    };
    let mtol = if impacts.is_some() {
        o.remove("mtol")
            .map(|v| v.as_f64().ok_or("Invalid multiplier tolerance"))
            .transpose()?
    } else {
        None
    };
    o.entry("sig2n_k").or_insert(json!(!lag));
    if lag {
        o.entry("robust").or_insert(json!("white"));
        if !o.contains_key("kernel") {
            o.entry("spat_diag").or_insert(json!(true));
        }
    }
    if o.get("robust").is_some_and(|m| m == "classic") {
        o.remove("robust");
    }
    let mut opts: IvOptions = serde_json::from_value(options).map_err(|e| e.to_string())?;
    let skip_ak = opts.spat_diag && opts.robust == Some(Robust::Hac);
    if skip_ak {
        opts.spat_diag = false;
    }
    if opts.dwh
        || (!lag && opts.hard_bound.is_some())
        || (opts.robust == Some(Robust::Hac)) != opts.kernel.is_some()
    {
        return Err("Invalid joint IV diagnostic or kernel options".into());
    }
    let groups = spec.groups;
    let block = if local_rho {
        let graph = within_groups(
            w.ok_or("Separate lag coefficients require weights")?,
            groups,
        )?;
        request::validate(ds, &graph, false)?;
        Some(graph)
    } else {
        None
    };
    let design_w = if opts.slx_lags.unwrap_or(0) > 0 {
        w
    } else {
        block.as_ref().or(w)
    };
    let w = block.as_ref().or(w);
    let mut d = extensions::unprojected(
        ds,
        design_w,
        if lag { IvMethod::GmLag } else { IvMethod::Tsls },
        y,
        x,
        &opts,
    )?;
    if skip_ak {
        d.warnings
            .push("Spatial diagnostics disabled for HAC estimation.".into());
    }
    let terms = d.names.clone();
    // Reuse the varying endogenous block for Wy. Keep shared X ahead of it.
    if local_rho {
        if let Some(mask) = spec.mask.as_mut() {
            mask.push(true);
        }
    }
    let layout = gmm::joint::Layout::new(
        spec,
        &mut d,
        opts.yend.len() + usize::from(local_rho),
        lag && !local_rho,
    )?;
    let projected = layout.project(&d.z);
    let LeastSquares { beta, inverse } = least_squares(&projected, &d.outcome)?;
    let (beta, optimal) = if opts.robust == Some(Robust::Ogmm) {
        let fit = inference::optimal(&d.first, &d.z, &d.outcome, &beta)?;
        d.warnings
            .push("Optimal GMM uses homoskedastic residuals for diagnostics".into());
        (fit.beta, Some(fit.inverse))
    } else {
        (beta, None)
    };
    let pred = linear(&d.z, &beta);
    let u = minus(&d.outcome, 1., &pred);
    let n = u.len();
    let k = beta.len();
    let sse = dot(&u, &u);
    let sigma = sse / if opts.sig2n_k { n - k } else { n } as f64;
    let vm = if let Some(vm) = optimal {
        vm
    } else if opts.robust.is_some() {
        inference::sandwich(
            inference::influence_columns(&projected, &inverse),
            &u,
            opts.kernel.as_ref().map(|k| (ds, k)),
            opts.sig2n_k,
        )?
    } else {
        scaled(inverse.clone(), sigma)
    };
    let mut result = inference_result(&beta, &vm, None)?;
    let mut local = vec![];
    let mut fit = pred.clone();
    let mut unavailable = vec![false; n];
    if local_rho {
        let graph = w.unwrap();
        let mut inv = vec![usize::MAX; n];
        for (label, rows) in groups {
            let wy = format!("{label}_W_{y}");
            let pos = d
                .names
                .iter()
                .position(|name| name == &wy)
                .ok_or("Missing local spatial coefficient")?;
            let rho = beta[pos];
            let sub = subgraph(graph, rows, &mut inv)?;
            let mut summary =
                json!({"rho":rho,"links":sub.neighbors.iter().map(Vec::len).sum::<usize>()});
            if rho.abs() >= 1. {
                if opts.hard_bound == Some(true) {
                    return Err(format!("Regime {label}: |rho| must be below 1"));
                }
                // sp_att_reg fills only this group's unavailable predictions
                // with zeros. Other groups still have valid reduced forms.
                for &i in rows {
                    unavailable[i] = true;
                }
                d.warnings.push(format!(
                    "Regime {label}: spatial lag outside bounds. Reduced predictions unavailable."
                ));
                summary["reduced_available"] = json!(false);
            } else {
                let xb = rows.iter().map(|&i| pred[i] - rho * d.z[pos][i]).collect();
                let reduced = extensions::reduced(&sub, xb, rho)?.0;
                for (&i, v) in rows.iter().zip(reduced) {
                    fit[i] = v;
                }
            }
            let selected = opts.slx_vars.clone().unwrap_or_else(|| vec![true; x.len()]);
            let order = opts
                .slx_lags
                .unwrap_or(usize::from(opts.slx_vars.is_some()));
            let count = x.len() + order * selected.iter().filter(|&&b| b).count();
            let slopes = terms[1..=count]
                .iter()
                .map(|term| {
                    let by_group = format!("{label}_{term}");
                    let shared = format!("_Global_{term}");
                    d.names
                        .iter()
                        .position(|n| n == &by_group || n == &shared)
                        .map(|j| beta[j])
                        .ok_or("Missing regime slope")
                })
                .collect::<Result<Vec<_>, _>>()?;
            durbin::attach(
                &mut summary,
                &sub,
                rho,
                &slopes,
                x,
                &selected,
                order,
                impacts.as_ref().unwrap().clone(),
                mtol,
            )?;
            local.push(summary);
        }
    } else if lag && beta[k - 1].abs() >= 1. && opts.hard_bound != Some(true) {
        unavailable.fill(true);
        d.warnings
            .push("Spatial lag outside bounds. Reduced predictions unavailable".into());
    } else if lag {
        fit = extensions::reduced(
            w.unwrap(),
            linear(&d.z[..k - 1], &beta[..k - 1]),
            beta[k - 1],
        )?
        .0;
    }
    let mut prediction_errors = minus(&d.outcome, 1., &fit);
    for (i, &missing) in unavailable.iter().enumerate() {
        if missing {
            fit[i] = 0.;
            prediction_errors[i] = 0.;
        }
    }
    let more = json!({"model":model,"x":x,"y":y,"names":d.names,"instruments":d.instruments,
        "n":n,"df":n-k,"fitted":fit,"predy":pred,"residuals":u,"pred_error":prediction_errors,
        "sse":sse,"sigma2":sigma,"links":d.links,"warnings":d.warnings,"pr2":extensions::pseudo_r2(&d.outcome,&pred)?,
        "solver":{"robust":opts.robust,"sig2n_k":opts.sig2n_k}});
    result
        .as_object_mut()
        .unwrap()
        .extend(more.as_object().unwrap().clone());
    layout.finish(&mut result, &beta, &vm, &d.names)?;
    if local_rho {
        for (group, extra) in result["groups"]
            .as_array_mut()
            .unwrap()
            .iter_mut()
            .zip(local)
        {
            group
                .as_object_mut()
                .unwrap()
                .extend(extra.as_object().unwrap().clone());
        }
    } else if let Some(method) = impacts {
        let selected = opts.slx_vars.clone().unwrap_or_else(|| vec![true; x.len()]);
        grouped_impacts(
            &mut result,
            w.unwrap(),
            &beta,
            &d.names,
            (opts.spat_diag && opts.yend.is_empty()).then_some(&vm),
            groups,
            x,
            &terms,
            &selected,
            opts.slx_lags
                .unwrap_or(usize::from(opts.slx_vars.is_some())),
            method,
            mtol,
        )?;
    }
    if unavailable.contains(&true) {
        result["solver"]["reduced_available"] = json!(false);
        result["pr2_e"] = Value::Null;
    } else if lag {
        result["pr2_e"] = json!(extensions::pseudo_r2(&d.outcome, &fit)?);
    }
    if opts.spat_diag {
        result["diagnostics"]
            .as_array_mut()
            .unwrap()
            .push(inference::ak(
                w.ok_or("AK requires weights")?,
                &d.z,
                &u,
                &inverse,
            )?);
    }
    Ok(result)
}

pub(super) fn partition(ds: &Dataset, field: &str) -> Result<Vec<(String, Vec<usize>)>, String> {
    let col = ds
        .columns
        .iter()
        .position(|v| v == field)
        .ok_or("Unknown regime field")?;
    let n = ds.keys.len();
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
    Ok(groups)
}

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct LinearOptions {
    #[serde(rename = "sig2n_k")]
    adjust: Option<bool>,
    robust: Option<Robust>,
    kernel: Option<Kernel>,
    spat_diag: Option<bool>,
    moran: Option<bool>,
    nonspat_diag: Option<bool>,
    white_test: Option<bool>,
}
impl LinearOptions {
    fn parse(o: &mut serde_json::Map<String, Value>) -> Result<Self, String> {
        let mut m = serde_json::Map::new();
        for key in [
            "sig2n_k",
            "robust",
            "kernel",
            "spat_diag",
            "moran",
            "nonspat_diag",
            "white_test",
        ] {
            if let Some(v) = o.remove(key) {
                m.insert(key.into(), v);
            }
        }
        let args: Self = serde_json::from_value(Value::Object(m)).map_err(|e| e.to_string())?;
        if args.robust == Some(Robust::Ogmm)
            || (args.robust == Some(Robust::Hac)) != args.kernel.is_some()
        {
            return Err("Use White or HAC with its kernel for regime OLS".into());
        }
        Ok(args)
    }
    fn covariance(
        &self,
        ds: &Dataset,
        z: &Matrix,
        e: &[f64],
        inv: Matrix,
        sig: f64,
    ) -> Result<Matrix, String> {
        if self.robust.is_some() {
            inference::sandwich(
                inference::influence_columns(z, &inv),
                e,
                self.kernel.as_ref().map(|k| (ds, k)),
                self.adjust.unwrap_or(true),
            )
        } else {
            Ok(scaled(inv, sig))
        }
    }
    fn diagnostics(
        &self,
        r: &mut Value,
        y: &[f64],
        cols: &Matrix,
        beta: &[f64],
        u: &[f64],
        fit: &[f64],
        w: Option<&Weights>,
    ) -> Result<(), String> {
        let out = r["diagnostics"].as_array_mut().unwrap();
        let spatial = self.spat_diag.unwrap_or(false);
        let moran = self.moran.unwrap_or(false);
        if spatial || moran {
            let f = Fit {
                beta: beta.to_vec(),
                residual: u.to_vec(),
                sse: dot(u, u),
                diag: vec![],
                basis: gmm::joint::orthonormal(cols)?,
            };
            let mut tests = vec![];
            dependence_moments(
                w.ok_or("Spatial diagnostics require weights")?,
                y,
                &f,
                fit,
                &mut tests,
                true,
            );
            out.extend(
                tests
                    .into_iter()
                    .filter(|v| if v["id"] == "moran" { moran } else { spatial }),
            );
        }
        if self.nonspat_diag.unwrap_or(false) || self.white_test.unwrap_or(false) {
            // Group indicators span the intercept. Squaring a dummy leaves it unchanged.
            let n = u.len() as f64;
            let var = dot(u, u) / n;
            let g: Vec<_> = u.iter().map(|v| v * v / var - 1.).collect();
            let total = dot(&g, &g);
            let mut z: Matrix = cols
                .iter()
                .map(|c| c.iter().map(|x| x * x).collect())
                .collect();
            if total > 0. && self.nonspat_diag.unwrap_or(false) {
                out.push(jarque_bera(u, var.sqrt()));
                let b = least_squares(&z, &g)?;
                let ss = dot(&g, &linear(&z, &b.beta)).max(0.);
                out.push(test("bp", "Breusch-Pagan test", z.len() - 1, ss / 2.));
                out.push(test(
                    "kb",
                    "Koenker-Bassett test",
                    z.len() - 1,
                    n * ss / total,
                ));
            }
            if total > 0. && self.white_test.unwrap_or(false) {
                if cols.len() > 32 || u.len().saturating_mul(cols.len().pow(4)) > 200_000_000 {
                    return Err("White auxiliary design too large".into());
                }
                z = cols.clone();
                for (i, c) in cols.iter().enumerate() {
                    for d in &cols[i..] {
                        let col: Vec<_> = c.iter().zip(d).map(|(x, y)| x * y).collect();
                        if col.iter().any(|&x| x != 0.) && !z.contains(&col) {
                            z.push(col);
                        }
                    }
                }
                if let Ok(b) = least_squares(&z, &g) {
                    out.push(test(
                        "white",
                        "White test",
                        z.len() - 1,
                        n * dot(&g, &linear(&z, &b.beta)) / total,
                    ));
                }
            }
        }
        Ok(())
    }
}

// One shared rho means one spatial multiplier, applied to each region's slopes.
fn grouped_impacts(
    result: &mut Value,
    w: &Weights,
    beta: &[f64],
    names: &[String],
    cfh: Option<&Matrix>,
    groups: &[(String, Vec<usize>)],
    x: &[String],
    terms: &[String],
    mask: &[bool],
    order: usize,
    method: Value,
    tol: Option<f64>,
) -> Result<(), String> {
    // A masked Durbin fit can retain impacts without a common-factor
    // restriction. Conversely, turning off impacts must not remove CFH.
    let need_cfh = cfh.is_some() && order == 1 && mask.iter().all(|v| *v);
    if !need_cfh && (method == "none" || method.is_null()) && tol.is_none() {
        return Ok(());
    }
    let mut positions = vec![];
    let mut predictors = vec![];
    let mut slopes = vec![];
    let count = mask.iter().filter(|&&v| v).count();
    for lag in 0..=order {
        let start = if lag == 0 {
            1
        } else {
            1 + x.len() + (lag - 1) * count
        };
        let len = if lag == 0 { x.len() } else { count };
        for (label, _) in groups {
            if lag == 0 {
                predictors.extend(x.iter().map(|s| format!("{label}_{s}")));
            }
            for s in terms
                .get(start..start + len)
                .ok_or("Missing regime slopes")?
            {
                let local = format!("{label}_{s}");
                let global = format!("_Global_{s}");
                let pos = names
                    .iter()
                    .position(|n| n == &local || n == &global)
                    .ok_or_else(|| format!("Missing slope {local}"))?;
                positions.push(pos);
                slopes.push(beta[pos]);
            }
        }
    }
    if let Some(vm) = cfh {
        if need_cfh && positions.iter().all(|&i| !names[i].starts_with("_Global_")) {
            let (left, right) = positions.split_at(predictors.len());
            let pairs: Vec<_> = left.iter().copied().zip(right.iter().copied()).collect();
            durbin::common_factor(result, beta, vm, beta.len() - 1, &pairs)?;
        }
    }
    durbin::attach(
        result,
        w,
        *beta.last().unwrap(),
        &slopes,
        &predictors,
        &mask.repeat(groups.len()),
        order,
        method,
        tol,
    )
}
