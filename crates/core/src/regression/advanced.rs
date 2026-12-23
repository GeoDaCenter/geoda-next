//! Regression families with binary, grouped, nonlinear or longitudinal responses.
use super::*;
use serde::Deserialize;
pub(super) mod diagnostics;
pub(super) mod durbin;
mod nonlinear;
mod panel;
mod regimes;
mod search;
mod systems;

pub(super) fn supports(name: &str) -> bool {
    matches!(
        name,
        "wls" | "gmm_error" | "probit" | "nslx" | "panel_pool" | "panel_fe" | "panel_re"
    ) || panel::is_spatial(name)
        || systems::supports(name)
        || search::supports(name)
}

pub(super) fn run(
    ds: &Dataset,
    w: Option<&Weights>,
    model: &str,
    y: &str,
    x: &[String],
    opts: &Value,
) -> Result<Value, String> {
    let mut options = if opts.is_null() {
        json!({})
    } else {
        opts.clone()
    };
    let obj = options
        .as_object_mut()
        .ok_or("Regression options must be an object")?;
    if model == "wls" {
        if w.is_some() {
            return Err("WLS uses observation_weights, not spatial weights".into());
        }
        return wls(ds, y, x, options);
    }
    if search::supports(model) {
        return search::fit(
            ds,
            w.ok_or("Search requires spatial weights")?,
            model,
            y,
            x,
            options,
        );
    }
    if systems::supports(model) {
        return systems::fit(ds, w, model, y, x, options);
    }
    if model == "gmm_error" {
        // The wrapper accepts this compatibility flag without computing an AK test.
        if obj.remove("spat_diag").is_some_and(|v| !v.is_boolean()) {
            return Err("Expected boolean spat_diag".into());
        }
        let est = obj.remove("estimator").unwrap_or(json!("het"));
        let suffix = match est.as_str() {
            Some("kp98") => "",
            Some("hom") => "_hom",
            Some("het") => "_het",
            _ => return Err("Choose kp98, hom or het".into()),
        };
        let wy: bool = serde_json::from_value(obj.remove("add_wy").unwrap_or(json!(false)))
            .map_err(|e| e.to_string())?;
        let family = if wy {
            "gm_combo"
        } else if obj
            .get("yend")
            .and_then(Value::as_array)
            .is_some_and(|v| !v.is_empty())
        {
            "gm_endog_error"
        } else {
            "gm_error"
        };
        let method = format!("{family}{suffix}");
        let mut v = fit_with_options(ds, w, &method, y, x, &options)?;
        v["model"] = json!(model);
        v["solver"]["estimator"] = json!(method);
        return Ok(v);
    }
    if model.starts_with("panel_") {
        if let Some(spec) = obj.remove("wide") {
            return panel::wide(ds, w, model, y, x, spec, options);
        }
    }
    // KKP expands a single balanced panel, keeping the spatial filter global.
    if model != "panel_gm_error_re" && obj.contains_key("regimes") {
        let group = obj.remove("regimes").unwrap();
        if supports(model) {
            return Err("Choose a cross-sectional linear model for separate regimes".into());
        }
        // New studies follow the spreg defaults. Saved separate fits explicitly
        // opt into the historical mode, including their covariance defaults.
        let mode = obj.remove("regime_mode");
        let specified = [
            "cols2regi",
            "constant_regi",
            "regime_err_sep",
            "regime_lag_sep",
        ]
        .iter()
        .any(|k| obj.contains_key(*k));
        let joint = match mode.as_ref().and_then(Value::as_str) {
            Some("separate") if !specified => false,
            Some("joint")
                if !["regime_err_sep", "regime_lag_sep"]
                    .iter()
                    .any(|k| obj.get(*k) == Some(&Value::Bool(true))) =>
            {
                true
            }
            None if mode.is_none() => {
                !matches!(model, "ols" | "slx") || obj.get("robust").is_some_and(|v| v == "hac")
            }
            _ => return Err("Invalid or conflicting regime mode".into()),
        };
        if matches!(model, "gm_lag" | "gm_sdm")
            && (model == "gm_sdm" || mode.as_ref().is_none_or(|v| v != "separate"))
        {
            obj.entry("robust").or_insert(json!("white"));
        }
        if joint && !specified {
            let key = if matches!(model, "lag" | "sdm") {
                "regime_lag_sep"
            } else {
                "regime_err_sep"
            };
            obj.insert(key.into(), json!(false));
        }
        return regimes::run(
            ds,
            w,
            model,
            y,
            x,
            group.as_str().ok_or("Choose a regime field")?,
            &options,
        );
    }
    if model == "probit" && (obj.contains_key("slx_lags") || obj.contains_key("slx_vars")) {
        let slx = extensions::SlxOptions {
            slx_lags: serde_json::from_value(obj.remove("slx_lags").unwrap_or(json!(1)))
                .map_err(|e| e.to_string())?,
            slx_vars: serde_json::from_value(obj.remove("slx_vars").unwrap_or(Value::Null))
                .map_err(|e| e.to_string())?,
        };
        let (data, names) =
            extensions::slx_design(ds, w.ok_or("Probit WX requires weights")?, y, x, &slx)?;
        if ["name_x", "name_y", "vm", "latex"]
            .iter()
            .any(|key| options.get(key).is_some())
        {
            let labels: Vec<String> = match options.get("name_x") {
                Some(names) => serde_json::from_value(names.clone()).map_err(|e| e.to_string())?,
                None => (1..=x.len()).map(|i| format!("var_{i}")).collect(),
            };
            if labels.len() != x.len() {
                return Err("Expected one Probit label per original predictor".into());
            }
            let mut expanded = labels.clone();
            for lag in 1..=slx.slx_lags {
                let prefix = if lag == 1 {
                    "W".to_string()
                } else {
                    format!("W{lag}")
                };
                for (i, label) in labels.iter().enumerate() {
                    if slx.slx_vars.as_ref().is_none_or(|mask| mask[i]) {
                        expanded.push(format!("{prefix}_{label}"));
                    }
                }
            }
            options["name_x"] = json!(expanded);
        }
        let mut v = nonlinear::probit(&data, options)?;
        v["names"] = json!(names);
        v["model"] = json!(model);
        v["x"] = json!(x);
        v["y"] = json!(y);
        v["links"] = json!(data.links);
        return Ok(v);
    }
    let spatial = panel::is_spatial(model)
        || (matches!(model, "panel_pool" | "panel_re" | "panel_fe") && w.is_some())
        || (model.starts_with("panel_")
            && (options["spat_diag"] == true
                || options.get("slx_lags").is_some()
                || options.get("BSK_list").is_some()))
        || (model == "probit" && options["spat_diag"] == true);
    if !spatial && w.is_some() {
        return Err("This estimator does not accept graph weights".into());
    }
    let data = request::prepare(
        ds,
        &Request {
            model: if spatial { Model::Lag } else { Model::Ols },
            weights: w,
            y,
            x,
        },
    )?;
    let mut out = match model {
        "probit" => nonlinear::probit(&data, options)?,
        "nslx" => nonlinear::nslx(ds, &data, x, options)?,
        _ => panel::run(ds, &data, model, y, x, options)?,
    };
    out["model"] = json!(model);
    out["y"] = json!(y);
    out["x"] = json!(x);
    if out.get("links").is_none() {
        out["links"] = json!(data.links);
    }
    if out.get("names").is_none() {
        let mut names = vec!["CONSTANT".to_owned()];
        names.extend_from_slice(x);
        out["names"] = json!(names);
    }
    Ok(out)
}

// Weighted Newton steps, within transformations and nonlinear derivatives
// need QR without an implicit intercept. Keep the same Householder backend.
pub(super) struct LeastSquares {
    pub(super) beta: Vec<f64>,
    pub(super) inverse: Matrix,
}
pub(super) fn least_squares(x: &[Vec<f64>], y: &[f64]) -> Result<LeastSquares, String> {
    let p = x.len();
    if p == 0 || y.len() <= p {
        return Err("Not enough rows for regression".into());
    }
    let scales: Vec<_> = x.iter().map(|v| norm(v)).collect();
    if scales.iter().any(|s| *s <= 0. || !s.is_finite()) {
        return Err("Zero or invalid regression column".into());
    }
    let mut qr: Matrix = x
        .iter()
        .zip(&scales)
        .map(|(v, s)| v.iter().map(|a| a / s).collect())
        .collect();
    qr.push(y.to_vec());
    crate::ols::factor(&mut qr)?;
    let mut beta = qr.pop().unwrap();
    beta.truncate(p);
    let solve = |v: &mut [f64]| {
        crate::ols::back_substitute(&qr, v);
        for (b, s) in v.iter_mut().zip(&scales) {
            *b /= s;
        }
    };
    solve(&mut beta);
    let mut inverse = vec![vec![0.; p]; p];
    for j in 0..p {
        let mut unit = vec![0.; p];
        unit[j] = 1.;
        solve(&mut unit);
        for (i, row) in inverse.iter_mut().enumerate() {
            for (a, b) in row.iter_mut().zip(&unit) {
                *a += unit[i] * b;
            }
        }
    }
    if beta
        .iter()
        .chain(inverse.iter().flatten())
        .any(|v| !v.is_finite())
    {
        return Err("Unstable regression design".into());
    }
    Ok(LeastSquares { beta, inverse })
}
pub(super) fn scaled(mut m: Matrix, s: f64) -> Matrix {
    for v in m.iter_mut().flatten() {
        *v *= s;
    }
    m
}

fn inference_result(beta: &[f64], vm: &Matrix, t_df: Option<usize>) -> Result<Value, String> {
    let se: Vec<_> = vm.iter().enumerate().map(|(i, r)| r[i].sqrt()).collect();
    let stat: Vec<_> = beta.iter().zip(&se).map(|(a, b)| a / b).collect();
    let p: Vec<_> = stat
        .iter()
        .map(|z| {
            if let Some(df) = t_df {
                let d = df as f64;
                ibeta(d / 2., 0.5, d / (d + z * z))
            } else {
                chi(z * z, 1)
            }
        })
        .collect();
    if se.len() != beta.len()
        || se.iter().any(|v| *v <= 0.)
        || vm
            .iter()
            .flatten()
            .chain(&se)
            .chain(&stat)
            .chain(&p)
            .any(|v| !v.is_finite())
    {
        return Err("Invalid regression uncertainty".into());
    }
    Ok(json!({"beta":beta,"se":se,"stat":stat,"p":p,"vm":vm,"diagnostics":[]}))
}

// Recover full expected-information covariance, including the lag cross
// block. The existing ML solver reports only its diagonal and predictions.
pub(super) fn ml_covariance(
    x: &[Vec<f64>],
    w: &Weights,
    theta: f64,
    lag: bool,
    fitted: &[f64],
    sigma: f64,
    var_theta: f64,
) -> Result<Matrix, String> {
    let z = if lag {
        x.to_vec()
    } else {
        x.iter()
            .map(|c| minus(c, theta, &w.lag_vector(c)))
            .collect()
    };
    let ls = least_squares(&z, &w.lag_vector(fitted))?;
    let mut vm = scaled(ls.inverse, sigma);
    let b = if lag { ls.beta } else { vec![0.; x.len()] };
    let mut last = Vec::new();
    for (i, row) in vm.iter_mut().enumerate() {
        for (a, v) in row.iter_mut().zip(&b) {
            *a += var_theta * b[i] * v;
        }
        last.push(-var_theta * b[i]);
        row.push(-var_theta * b[i]);
    }
    last.push(var_theta);
    vm.push(last);
    Ok(vm)
}

fn label(value: Value) -> Result<String, String> {
    match value {
        Value::Number(n)
            if n.as_f64()
                .is_some_and(|v| v.fract() == 0. && v.abs() < 9007199254740992.) =>
        {
            Ok((n.as_f64().unwrap() as i64).to_string())
        }
        Value::String(s) if !s.trim().is_empty() => Ok(s),
        _ => Err("Use complete integer codes or text labels".into()),
    }
}

#[test]
fn regression_graph_boundaries() {
    use crate::{study::Spec, weights::Contiguity};
    let panel = Dataset::from_geojson(include_bytes!(
        "../../../../tests/reference/phase5-panel.geojson"
    ))
    .unwrap();
    let mut graph = Weights::build(&panel, Contiguity::Rook).unwrap();
    let years = panel.numeric("year");
    let spec=Spec::parse(json!({"model":"panel_lag_fe","y":"y","x":["a","b"],"weights":"active","options":{"unit":"unit","time":"year"}})).unwrap();
    // A symmetric same-period edge lost in only one year changes unit topology.
    let j = *graph.neighbors[0]
        .iter()
        .find(|&&j| years[0] == years[j])
        .unwrap();
    graph.neighbors[0].retain(|&i| i != j);
    graph.neighbors[j].retain(|&i| i != 0);
    assert!(spec
        .run(&panel, Some(&graph))
        .unwrap_err()
        .contains("same unit neighbors"));

    let ds = Dataset::from_geojson(include_bytes!(
        "../../../../tests/reference/phase5-grid.geojson"
    ))
    .unwrap();
    let neighbors = (0..72).map(|i| vec![(i + 36) % 72]).collect();
    let graph = Weights {
        numeric: None,
        keys: ds.keys.clone(),
        neighbors,
    };
    let spec = Spec::parse(
        json!({"model":"lag","y":"y","x":["a","b"],"weights":"active","options":{"regimes":"g","regime_mode":"separate"}}),
    )
    .unwrap();
    assert!(spec
        .run(&ds, Some(&graph))
        .unwrap_err()
        .contains("isolated"));
}

// Pivoted solve for small, potentially nonsymmetric systems.
pub(super) fn inverse(mut a: Matrix) -> Result<Matrix, String> {
    let n = a.len();
    let mut b = vec![vec![0.; n]; n];
    for i in 0..n {
        b[i][i] = 1.;
    }
    for j in 0..n {
        let p = (j..n)
            .max_by(|&i, &k| a[i][j].abs().total_cmp(&a[k][j].abs()))
            .unwrap();
        a.swap(p, j);
        b.swap(p, j);
        let d = a[j][j];
        if !d.is_finite() || d == 0. {
            return Err("Singular information matrix".into());
        }
        for k in 0..n {
            a[j][k] /= d;
            b[j][k] /= d;
        }
        for i in 0..n {
            if i == j {
                continue;
            }
            let c = a[i][j];
            for k in 0..n {
                a[i][k] -= c * a[j][k];
                b[i][k] -= c * b[j][k];
            }
        }
    }
    Ok(b)
}

pub(super) fn numeric_table(
    keys: &[String],
    y: &str,
    response: &[f64],
    x: &[String],
    cols: &[Vec<f64>],
) -> Result<Dataset, String> {
    let mut names = vec![y.to_string()];
    names.extend_from_slice(x);
    Dataset::from_rows(
        0,
        names,
        keys.iter().enumerate().map(|(i, k)| {
            let mut values = vec![json!(response[i])];
            values.extend(cols.iter().map(|v| json!(v[i])));
            Ok((k.clone(), crate::dataset::Geometry::Empty, values))
        }),
    )
}
pub(super) fn check_size(n: usize, k: usize) -> Result<(), String> {
    if k == 0 || n <= k || k > 64 || n > 2_000_000 / k {
        return Err("Expanded design requires positive residual degrees of freedom, at most 64 columns and 2 million cells".into());
    }
    Ok(())
}

// Cross-equation Wald contrasts include the off-diagonal covariance blocks.
pub(super) fn contrasts(
    beta: &[f64],
    vm: &Matrix,
    offsets: &[usize],
    terms: &[String],
) -> Result<Value, String> {
    let mut result = vec![];
    for j in 0..=terms.len() {
        let mut pairs = vec![];
        for &base in &offsets[1..] {
            for i in 0..terms.len() {
                if i == j || j == terms.len() {
                    pairs.push((base + i, offsets[0] + i));
                }
            }
        }
        let d: Vec<_> = pairs.iter().map(|&(a, b)| beta[a] - beta[b]).collect();
        let s: Matrix = pairs
            .iter()
            .map(|&(a, b)| {
                pairs
                    .iter()
                    .map(|&(c, e)| vm[a][c] - vm[a][e] - vm[b][c] + vm[b][e])
                    .collect()
            })
            .collect();
        let stat = dot(&d, &linear(&inverse(s)?, &d));
        if !stat.is_finite() || stat < 0. {
            return Err("Invalid Wald contrast".into());
        }
        let (id, label) = if j == terms.len() {
            ("chow_joint".into(), "joint")
        } else {
            (format!("chow_{j}"), terms[j].as_str())
        };
        result.push(test(&id, &format!("Chow ({label})"), d.len(), stat));
    }
    Ok(json!(result))
}

// Observation weights are unrelated to the spatial graph. Fit in whitened
// coordinates, then return fitted values and residuals in the response units.
// BaseWLS uses pinv(X'WX) with NumPy's 1e-15 relative cutoff.
// Diagonalize the small symmetric Gram matrix, never an n by n matrix.
fn weighted_pinv(z: &Matrix, y: &[f64]) -> Result<(LeastSquares, usize), String> {
    let mut gram: Matrix = z
        .iter()
        .map(|x| z.iter().map(|v| dot(x, v)).collect())
        .collect();
    let basis = crate::lesson_cluster::pca::jacobi(&mut gram, true)?;
    let tol = (0..z.len()).map(|i| gram[i][i]).fold(0., f64::max) * 1e-15;
    let mut inverse = vec![vec![0.; z.len()]; z.len()];
    let mut rank = 0;
    for (i, v) in basis.iter().enumerate() {
        let eig = gram[i][i];
        if eig <= tol {
            continue;
        }
        rank += 1;
        for (row, x) in inverse.iter_mut().zip(v) {
            for (a, b) in row.iter_mut().zip(v) {
                *a += x * b / eig;
            }
        }
    }
    if rank == 0 {
        return Err("No estimable weighted regressors".into());
    }
    let rhs: Vec<_> = z.iter().map(|x| dot(x, y)).collect();
    Ok((
        LeastSquares {
            beta: linear(&inverse, &rhs),
            inverse,
        },
        rank,
    ))
}

fn wls(ds: &Dataset, y: &str, x: &[String], options: Value) -> Result<Value, String> {
    #[derive(Deserialize)]
    #[serde(deny_unknown_fields)]
    struct Options {
        observation_weights: Value,
        sig2n_k: Option<bool>,
        robust: Option<Robust>,
    }
    let opts: Options = serde_json::from_value(options).map_err(|e| e.to_string())?;
    let d = request::prepare(
        ds,
        &Request {
            weights: None,
            model: Model::Ols,
            y,
            x,
        },
    )?;
    let weights: Vec<f64> = if let Some(field) = opts.observation_weights.as_str() {
        request::column(ds, field)?
    } else {
        serde_json::from_value(opts.observation_weights).map_err(|e| e.to_string())?
    };
    if weights.len() != d.n
        || weights.iter().any(|v| !v.is_finite() || *v < 0.)
        || !weights.iter().any(|v| *v > 0.)
    {
        return Err("Expected nonnegative observation weights and sufficient positive rows".into());
    }
    let whiten = |v: &[f64]| {
        v.iter()
            .zip(&weights)
            .map(|(x, w)| x * w.sqrt())
            .collect::<Vec<_>>()
    };
    let z: Matrix = d.design.iter().map(|v| whiten(v)).collect();
    let response = whiten(&d.outcome);
    let (LeastSquares { beta, inverse }, rank, method) = match least_squares(&z, &response) {
        Ok(fit) => (fit, d.k, "Weighted QR"),
        Err(_) => {
            let (fit, rank) = weighted_pinv(&z, &response)?;
            (fit, rank, "Moore-Penrose")
        }
    };
    let pred = linear(&d.design, &beta);
    let u = minus(&d.outcome, 1., &pred);
    let e = whiten(&u);
    let df = d.n - d.k;
    let adjust = opts.sig2n_k.unwrap_or(true);
    let sse = dot(&e, &e);
    let sigma = sse / if adjust { df } else { d.n } as f64;
    let vm = match opts.robust {
        None => scaled(inverse, sigma),
        Some(Robust::White) => {
            inference::sandwich(inference::influence_columns(&z, &inverse), &e, None, adjust)?
        }
        _ => return Err("WLS supports classic or White covariance".into()),
    };
    let mut out = if rank == d.k {
        inference_result(&beta, &vm, Some(df))?
    } else {
        // A minimum-norm solution does not identify individual coefficients.
        // Retain spreg's covariance, suppress misleading t tests.
        let se: Vec<_> = (0..d.k).map(|i| vm[i][i].max(0.).sqrt()).collect();
        if beta
            .iter()
            .chain(vm.iter().flatten())
            .any(|v| !v.is_finite())
        {
            return Err("Invalid weighted pseudoinverse".into());
        }
        json!({"beta":beta,"se":se,"vm":vm,"stat":vec![Value::Null;d.k],"p":vec![Value::Null;d.k],"diagnostics":[],
            "warnings":["Rank-deficient weighted design. Minimum-norm estimates shown without individual t tests."]})
    };
    let mut names = vec!["CONSTANT".to_owned()];
    names.extend_from_slice(x);
    let more = json!({"model":"wls","x":x,"y":y,"names":names,"vm_names":names,"n":d.n,"df":df,"sigma2":sigma,"sse":sse,"fitted":pred,"residuals":u,"pred_error":u,"links":0,"diagnostics":[],"solver":{"method":method,"rank":rank,"sig2n_k":adjust,"robust":opts.robust}});
    out.as_object_mut()
        .unwrap()
        .extend(more.as_object().unwrap().clone());
    Ok(out)
}
