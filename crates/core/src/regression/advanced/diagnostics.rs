//! Additional diagnostics are opt-in so classic report keys remain stable.
use super::*;

pub(crate) fn linear_fit(
    ds: &Dataset,
    w: Option<&Weights>,
    model: &str,
    y: &str,
    x: &[String],
    options: &Value,
) -> Result<Value, String> {
    let mut o = options.clone();
    let obj = o.as_object_mut().ok_or("Invalid regression options")?;
    let adjust: Option<bool> = serde_json::from_value(obj.remove("sig2n_k").unwrap_or(Value::Null))
        .map_err(|e| e.to_string())?;
    let robust: Option<Robust> =
        serde_json::from_value(obj.remove("robust").unwrap_or(Value::Null))
            .map_err(|e| e.to_string())?;
    let kernel: Option<Kernel> =
        serde_json::from_value(obj.remove("kernel").unwrap_or(Value::Null))
            .map_err(|e| e.to_string())?;
    let vif: bool = serde_json::from_value(obj.remove("vif").unwrap_or(json!(false)))
        .map_err(|e| e.to_string())?;
    let tests: bool = serde_json::from_value(obj.remove("spat_diag").unwrap_or(json!(false)))
        .map_err(|e| e.to_string())?;
    if (robust == Some(Robust::Hac)) != kernel.is_some() {
        return Err("Only HAC requires kernel settings".into());
    }
    let kind = Model::parse(model)?;
    let (data, names) = if model == "slx" {
        if tests {
            return Err("The WX score tests require an OLS null model".into());
        }
        let opts = serde_json::from_value(o).map_err(|e| e.to_string())?;
        extensions::slx_design(ds, w.ok_or("SLX requires weights")?, y, x, &opts)?
    } else {
        if !obj.is_empty() {
            return Err("Invalid OLS options".into());
        }
        (
            request::prepare(
                ds,
                &Request {
                    model: kind,
                    y,
                    x,
                    weights: w,
                },
            )?,
            std::iter::once("CONSTANT".into())
                .chain(x.iter().cloned())
                .collect(),
        )
    };
    let cols = data.design.clone();
    let fit = estimate_design(data, kind, y, x, &names[1..])?;
    let mut out = json!(fit);
    if vif {
        let inv = least_squares(&cols, &fit.fitted)?.inverse;
        let mut values = vec![];
        for (j, col) in cols.iter().enumerate().skip(1) {
            let mean = col.iter().sum::<f64>() / col.len() as f64;
            let v = inv[j][j] * col.iter().map(|a| (a - mean).powi(2)).sum::<f64>();
            if !(v.is_finite() && v > 0.) {
                return Err("Invalid variance inflation factor".into());
            }
            values.push(json!([v, 1. / v]));
        }
        out["vif"] = json!(values);
    }
    if let Some(adj) = adjust {
        let sigma = fit.sse / if adj { fit.df } else { fit.n } as f64;
        out["sigma2"] = json!(sigma);
        out["solver"]["sig2n_k"] = json!(adj);
        if robust.is_none() {
            let vm = scaled(least_squares(&cols, &fit.fitted)?.inverse, sigma);
            let inf = inference_result(&fit.beta, &vm, Some(fit.df))?;
            for key in ["vm", "stat", "se", "p"] {
                out[key] = inf[key].clone();
            }
        }
    }
    if let Some(method) = robust {
        let inv = least_squares(&cols, &fit.fitted)?.inverse;
        let vm = inference::sandwich(
            inference::influence_columns(&cols, &inv),
            &fit.residuals,
            kernel.as_ref().map(|k| (ds, k)),
            adjust.unwrap_or(true),
        )?;
        let inf = inference_result(&fit.beta, &vm, Some(fit.df))?;
        for key in ["vm", "stat", "se", "p"] {
            out[key] = inf[key].clone();
        }
        out["solver"]["robust"] = json!(method);
        out["solver"]["kernel"] = json!(kernel);
    }
    if tests {
        let w = w.ok_or("WX tests require weights")?;
        let mut terms = cols.clone();
        terms.extend(cols[1..].iter().map(|v| w.lag_vector(v)));
        let aux = least_squares(&terms, &fit.residuals)?;
        let proj = linear(&terms, &aux.beta);
        let wx = dot(&proj, &proj) / fit.ml_sigma2;
        let find = |id: &str| {
            fit.diagnostics
                .iter()
                .find(|v| v["id"] == id)
                .and_then(|v| v["stat"].as_f64())
                .ok_or("Unavailable spatial score")
        };
        let err = find("lmerr")?;
        // With all WX included, W X beta lies in the auxiliary design.
        // Partialling it out leaves the error score as the lag component.
        let joint = wx + err;
        let k = x.len();
        out["diagnostics"].as_array_mut().unwrap().extend([
            test("lmwx", "LM (WX)", k, wx),
            test(
                "rlmwx",
                "Robust LM (WX)",
                k,
                (joint - find("lmlag")?).max(0.),
            ),
            test("lmspdurbin", "LM (Spatial Durbin)", k + 1, joint),
            test("rlmdurlag", "Robust LM (lag given WX)", 1, err),
            test("lmslxerr", "Joint LM (WX and error)", k + 1, joint),
        ]);
    }
    Ok(out)
}

pub(super) fn trace(w: &Weights, variance: Option<&[f64]>) -> f64 {
    let mut t = 0.;
    for (i, row) in w.neighbors.iter().enumerate() {
        let a = 1. / row.len() as f64;
        for &j in row {
            let other = &w.neighbors[j];
            let b = if other.binary_search(&i).is_ok() {
                1. / other.len() as f64
            } else {
                0.
            };
            t += a * (a + b) * variance.map_or(1., |v| v[i] * v[j]);
        }
    }
    t
}
