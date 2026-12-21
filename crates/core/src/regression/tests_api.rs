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
        if out["vm"].is_null() && matches!(model, "ols" | "slx" | "lag" | "error" | "sdm" | "sdem")
        {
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
        out["multipliers"] =
            spatial_multipliers(ds, w.ok_or("Missing graph")?, spec.rho, &spec.method)?;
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
