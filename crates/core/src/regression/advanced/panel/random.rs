//! Balanced spatial random effects. All vectors stay in dataset order.
//! Factor only the unit graph. No NT-by-NT covariance is formed.
use super::*;
mod error;
mod lag;
mod legacy;
mod moments;
#[derive(Clone, Deserialize)]
#[serde(deny_unknown_fields)]
pub(super) struct Spectrum {
    eigenvalues: Vec<f64>,
    eigenvectors: Matrix,
}
#[derive(Clone, Deserialize)]
#[serde(deny_unknown_fields)]
pub(super) struct LegacyState {
    source: Option<String>,
    lambda: f64,
    phi: f64,
    eigenvectors: Matrix,
}

pub(super) fn supports(model: &str) -> bool {
    matches!(
        model,
        "panel_error_re_legacy" | "panel_error_re" | "panel_lag_re" | "panel_gm_error_re"
    )
}

struct Sample<'a> {
    panel: &'a Panel,
    w: &'a Weights,
    units: &'a Weights,
    x: &'a Matrix,
    y: &'a [f64],
}

struct Estimate {
    beta: Vec<f64>,
    vm: Matrix,
    parameters: Vec<String>,
    extra: Value,
    sigma2: f64,
}

pub(super) fn fit(
    panel: &Panel,
    data: &request::Prepared,
    w: &Weights,
    blocks: &PanelBlocks,
    model: &str,
    y: &str,
    x: &[String],
    full: bool,
    epsilon: Option<f64>,
    archive: Option<&LegacyState>,
    spectrum: Option<&Spectrum>,
    profile: bool,
    portable: bool,
) -> Result<Value, String> {
    let sample = Sample {
        panel,
        w,
        units: &blocks.units,
        x: &data.design,
        y: &data.outcome,
    };
    let n = data.n;
    let lag = model == "panel_lag_re";
    let gm = model == "panel_gm_error_re";
    let Estimate {
        beta,
        vm,
        parameters,
        extra,
        sigma2,
    } = match model {
        "panel_error_re_legacy" => legacy::estimate(&sample, archive, spectrum, profile, portable)?,
        "panel_error_re" => error::estimate(&sample, epsilon)?,
        "panel_lag_re" => lag::estimate(&sample, y, epsilon)?,
        _ => moments::estimate(&sample, full)?,
    };
    let mut names = vec!["CONSTANT".to_owned()];
    names.extend_from_slice(x);
    names.extend(parameters);
    let mut fitted = linear(&data.design, &beta[..data.k]);
    if lag {
        fitted = minus(&fitted, -beta[data.k], &w.lag_vector(sample.y));
    }
    let u = minus(sample.y, 1., &fitted);
    let sse = dot(&u, &u);
    if !sse.is_finite()
        || !sigma2.is_finite()
        || sigma2 <= 0.
        || beta.iter().any(|v| !v.is_finite())
    {
        return Err("Invalid spatial random effects fit".into());
    }
    let mut result = inference_result(&beta[..vm.len()], &vm, None)?;
    if gm {
        for field in ["se", "stat", "p"] {
            result[field]
                .as_array_mut()
                .unwrap()
                .resize(beta.len(), Value::Null);
        }
        result["vm_names"] = json!(&names[..vm.len()]);
    }
    let more = json!({"names":names,"n":n,"df":n-data.k-usize::from(lag),"beta":beta,"fitted":fitted,
        "residuals":u,"pred_error":u,"sse":sse,"sigma2":sigma2});
    result
        .as_object_mut()
        .unwrap()
        .extend(more.as_object().unwrap().clone());
    result
        .as_object_mut()
        .unwrap()
        .extend(extra.as_object().unwrap().clone());
    Ok(result)
}
