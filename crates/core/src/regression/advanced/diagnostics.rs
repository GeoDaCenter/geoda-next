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
    let mut flag = |key: &str| {
        obj.remove(key)
            .map(|v| v.as_bool().ok_or("Expected boolean diagnostic flag"))
            .transpose()
    };
    let white = flag("white_test")?;
    let moran = flag("moran")?;
    let general = flag("nonspat_diag")?;
    let spatial = flag("spat_diag")?;
    // Standalone LMtests use the OLS residuals even when HAC suppresses
    // the built-in spatial report. Keep this distinct from spat_diag.
    let standalone = flag("lm_tests")?.unwrap_or(false);
    if standalone && spatial.is_some() {
        return Err("Choose either lm_tests or spat_diag".into());
    }
    if moran == Some(true) && w.is_none() {
        return Err("Residual Moran requires weights".into());
    }
    if general == Some(false) && white == Some(true) {
        return Err("White test requires nonspatial diagnostics".into());
    }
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
    if robust == Some(Robust::Ogmm) {
        return Err("Optimal GMM requires instrumental variables".into());
    }
    if (robust == Some(Robust::Hac)) != kernel.is_some() {
        return Err("Only HAC requires kernel settings".into());
    }
    let kind = Model::parse(model)?;
    let (mut data, names) = if model == "slx" {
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
    // Build WX before suppressing spatial tests. Missing spat_diag retains
    // GeoDa's classic LM report. SLX is never the null model for WX scores.
    let hac = robust == Some(Robust::Hac);
    if (hac && !standalone) || spatial == Some(false) {
        data.weights = None;
    }
    let cols = data.design.clone();
    let fit = estimate_solver(
        data,
        kind,
        y,
        x,
        &names[1..],
        Controls::default(),
        if moran == Some(true) {
            MoranMode::Symmetric
        } else {
            MoranMode::Auto
        },
    )?;
    let mut out = json!(fit);
    out["diagnostics"]
        .as_array_mut()
        .unwrap()
        .retain(|v| match v["id"].as_str() {
            Some("white") => white != Some(false) && general != Some(false),
            Some("moran") => moran != Some(false),
            Some("jb" | "bp" | "kb" | "f") => general != Some(false),
            _ => true,
        });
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
    if hac && !standalone && (spatial == Some(true) || moran == Some(true)) {
        out["warnings"] = json!([extensions::HAC_WARNING]);
    }
    if model == "ols" && (standalone || (spatial == Some(true) && !hac)) {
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

pub(in crate::regression) fn trace(w: &Weights, variance: Option<&[f64]>) -> f64 {
    let mut t = 0.;
    for (i, row) in w.neighbors.iter().enumerate() {
        for &j in row {
            let a = w.weight(i, j);
            t += a * (a + w.weight(j, i)) * variance.map_or(1., |v| v[i] * v[j]);
        }
    }
    t
}
