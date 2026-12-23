//! SLX and instrumental variables. All designs are column-major with an intercept.
//! We never allocate an n-by-n projection matrix or invert cross products.
use super::*;
use serde::{Deserialize, Serialize};

#[derive(Deserialize)]
#[serde(default, deny_unknown_fields)]
pub struct SlxOptions {
    pub slx_lags: usize,
    pub slx_vars: Option<Vec<bool>>,
}
impl Default for SlxOptions {
    fn default() -> Self {
        Self {
            slx_lags: 1,
            slx_vars: None,
        }
    }
}

#[derive(Clone, Copy, PartialEq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum IvMethod {
    Tsls,
    GmLag,
}

#[derive(Default, Deserialize)]
#[serde(default, deny_unknown_fields)]
pub struct IvOptions {
    pub slx_lags: Option<usize>,
    pub slx_vars: Option<Vec<bool>>,
    pub yend: Vec<String>,
    pub q: Vec<String>,
    pub sig2n_k: bool,
    pub robust: Option<Robust>,
    pub kernel: Option<Kernel>,
    pub spat_diag: bool,
    pub dwh: bool,
    pub hard_bound: Option<bool>,
    pub w_lags: Option<usize>,
    pub lag_q: Option<bool>,
}

/// IV fit statistics use structural errors. For GM_Lag fitted and pred_error
/// are reduced-form like ML Lag. predy and residuals always use observed Z.
#[derive(Serialize)]
pub struct IvEstimates {
    pub model: IvMethod,
    pub y: String,
    pub x: Vec<String>,
    pub names: Vec<String>,
    pub instruments: Vec<String>,
    pub n: usize,
    pub df: usize,
    pub links: usize,
    pub beta: Vec<f64>,
    pub se: Vec<f64>,
    pub vm: Matrix,
    pub stat: Vec<f64>,
    pub p: Vec<f64>,
    pub sigma2: f64,
    pub sse: f64,
    pub pr2: f64,
    pub pr2_e: Option<f64>,
    pub predy: Vec<f64>,
    pub residuals: Vec<f64>,
    pub fitted: Vec<f64>,
    pub pred_error: Vec<f64>,
    pub solver: Value,
    pub diagnostics: Vec<Value>,
    #[serde(skip_serializing_if = "Vec::is_empty")]
    pub warnings: Vec<String>,
}

pub(super) const HAC_WARNING: &str = "Spatial diagnostics disabled for HAC estimation.";

pub(super) fn iv_options(
    obj: &mut serde_json::Map<String, Value>,
    method: IvMethod,
) -> Result<IvOptions, String> {
    if method == IvMethod::GmLag {
        obj.entry("spat_diag").or_insert(json!(true));
    }
    if method == IvMethod::Tsls {
        if !obj.contains_key("robust") && !obj.contains_key("nonspat_diag") {
            obj.entry("dwh").or_insert(json!(true));
        }
        if let Some(flag) = obj.remove("nonspat_diag") {
            if !flag.is_boolean() || obj.get("dwh").is_some_and(|v| v != &flag) {
                return Err("Use matching boolean DWH and nonspat_diag flags".into());
            }
            obj.insert("dwh".into(), flag);
        }
    }
    serde_json::from_value(Value::Object(obj.clone())).map_err(|e| e.to_string())
}

pub(super) fn run(
    ds: &Dataset,
    weights: Option<&Weights>,
    model: &str,
    y: &str,
    x: &[String],
    options: &Value,
) -> Result<Value, String> {
    if !options.is_null() && !options.is_object() {
        return Err("Regression options must be an object".into());
    }
    let mut options = if options.is_null() {
        json!({})
    } else {
        options.clone()
    };
    let out = match model {
        "slx" => {
            let opts = serde_json::from_value(options).map_err(|e| e.to_string())?;
            serde_json::to_value(estimate_slx(
                ds,
                weights.ok_or("SLX requires weights")?,
                y,
                x,
                &opts,
            )?)
        }
        "tsls" | "gm_lag" => {
            let obj = options.as_object_mut().unwrap();
            let method = if model == "tsls" {
                IvMethod::Tsls
            } else {
                IvMethod::GmLag
            };
            // White/HAC change the structural covariance only. spreg also
            // reports the classical auxiliary F in the TSLS summary.
            let default_dwh = method == IvMethod::Tsls
                && !obj.contains_key("nonspat_diag")
                && !obj.contains_key("dwh");
            // The public non-regime spreg constructors route "ogmm" through
            // robust_vm with no kernel. Existing projects request the separate
            // two-step estimator, also used by the regime implementations.
            let mode = obj
                .remove("ogmm_mode")
                .or_else(|| (obj.get("robust") == Some(&json!("ogmm"))).then(|| json!("spreg")));
            let public = match mode.as_ref().and_then(Value::as_str) {
                None if mode.is_none() => false,
                Some(v @ ("spreg" | "optimal")) if obj.get("robust") == Some(&json!("ogmm")) => {
                    v == "spreg"
                }
                _ => return Err("ogmm_mode requires robust ogmm and spreg or optimal".into()),
            };
            let mut opts = iv_options(obj, method)?;
            if public {
                opts.robust = Some(Robust::White);
            }
            if default_dwh && matches!(opts.robust, Some(Robust::White | Robust::Hac)) {
                opts.dwh = true;
            }
            let mut fit = estimate_iv(ds, weights, method, y, x, &opts)?;
            if let Some(mode) = mode {
                fit.solver["robust"] = json!("ogmm");
                fit.solver["ogmm_mode"] = mode;
                if public {
                    fit.solver["covariance"] = json!("white");
                }
            }
            serde_json::to_value(fit)
        }
        _ => return Err("Unknown regression model".into()),
    };
    out.map_err(|e| e.to_string())
}

fn check_size(n: usize, k: usize, instruments: usize) -> Result<(), String> {
    if n <= k || instruments > n {
        return Err("Not enough observations for this regression or instrument matrix".into());
    }
    if k.max(instruments) > 64 || n.saturating_mul(k.max(instruments)) > 2_000_000 {
        return Err("Expanded regression exceeds 64 columns or 2 million design cells".into());
    }
    Ok(())
}

fn check_order(order: usize) -> Result<(), String> {
    if !(1..=8).contains(&order) {
        return Err("Select a spatial lag order from 1 to 8".into());
    }
    Ok(())
}

// Match spreg's order WX1, WX2, W2X1, W2X2. Never lag the intercept.
pub(super) fn append_lags(
    w: &Weights,
    order: usize,
    mut sources: Vec<usize>,
    names: &mut Vec<String>,
    columns: &mut Matrix,
) -> Result<(), String> {
    let original: Vec<_> = sources.iter().map(|&i| names[i].clone()).collect();
    for lag in 1..=order {
        let prefix = if lag == 1 {
            "W".to_owned()
        } else {
            format!("W{lag}")
        };
        for (index, base) in sources.iter_mut().zip(&original) {
            let name = format!("{prefix}_{base}");
            if names.contains(&name) {
                return Err(format!("Duplicate spatial variable name {name}"));
            }
            let values = w.lag_vector(&columns[*index]);
            *index = columns.len();
            columns.push(values);
            names.push(name);
        }
    }
    Ok(())
}

pub fn estimate_slx(
    ds: &Dataset,
    w: &Weights,
    y: &str,
    x: &[String],
    opts: &SlxOptions,
) -> Result<Estimates, String> {
    let (data, names) = slx_design(ds, w, y, x, opts)?;
    estimate_design(data, Model::Slx, y, x, &names[1..])
}

pub(super) fn slx_design<'a>(
    ds: &Dataset,
    w: &'a Weights,
    y: &'a str,
    x: &'a [String],
    opts: &SlxOptions,
) -> Result<(request::Prepared<'a>, Vec<String>), String> {
    let mut data = request::prepare(
        ds,
        &Request {
            model: Model::Slx,
            y,
            x,
            weights: Some(w),
        },
    )?;
    check_order(opts.slx_lags)?;
    let indices = match &opts.slx_vars {
        None => (1..data.k).collect::<Vec<_>>(),
        Some(mask) if mask.len() == x.len() && mask.contains(&true) => {
            (1..data.k).filter(|&j| mask[j - 1]).collect()
        }
        _ => return Err("Select at least one SLX variable with one flag per predictor".into()),
    };
    data.k += indices.len() * opts.slx_lags;
    check_size(data.n, data.k, 0)?;
    let mut names = vec!["CONSTANT".to_owned()];
    names.extend_from_slice(x);
    append_lags(w, opts.slx_lags, indices, &mut names, &mut data.design)?;
    Ok((data, names))
}

pub(super) fn pseudo_r2(y: &[f64], pred: &[f64]) -> Result<f64, String> {
    let (a, ..) = center_scale(y.to_vec(), "the outcome")?;
    let (b, ..) = center_scale(pred.to_vec(), "predictions")?;
    Ok(dot(&a, &b).powi(2).min(1.))
}

// Solve the reduced form by sparse power expansion, with a work limit
// and an explicit failure instead of returning zero predictions at |rho| >= 1.
pub(super) fn reduced(w: &Weights, xb: Vec<f64>, rho: f64) -> Result<(Vec<f64>, usize), String> {
    if rho.abs() >= 1. {
        return Err("Spatial lag requires |rho| < 1 for reduced-form predictions".into());
    }
    if w.numeric.is_none()
        && xb.len() > 512
        && rho.abs() > 0.85
        && w.neighbors.iter().enumerate().all(|(i, row)| {
            !row.is_empty()
                && row
                    .iter()
                    .all(|&j| w.neighbors[j].binary_search(&i).is_ok())
        })
    {
        return lu::conjugate_gradient(w, &xb, rho);
    }
    series(w, xb, rho, 1e-10)
}
pub(super) fn series(
    w: &Weights,
    xb: Vec<f64>,
    rho: f64,
    epsilon: f64,
) -> Result<(Vec<f64>, usize), String> {
    let mut sum = xb.clone();
    let mut term = xb;
    let mut next = vec![0.; sum.len()];
    let limit = (200_000_000 / w.neighbors.iter().map(Vec::len).sum::<usize>()).clamp(100, 100_000);
    for i in 1..=limit {
        w.apply(&term, &mut next);
        for (total, step) in sum.iter_mut().zip(&mut next) {
            *step *= rho;
            *total += *step;
        }
        if norm(&next) <= epsilon {
            return Ok((sum, i));
        }
        std::mem::swap(&mut term, &mut next);
    }
    Err("Spatial lag reduced-form series did not converge within the work limit".into())
}

pub(super) struct Design {
    pub outcome: Vec<f64>,
    pub z: Matrix,
    pub first: Matrix,
    pub projected: Matrix,
    pub names: Vec<String>,
    pub instruments: Vec<String>,
    pub links: usize,
    pub diagnostics: Vec<Value>,
    pub warnings: Vec<String>,
}
impl Design {
    pub(super) fn subset(&self, rows: &[usize], links: usize) -> Self {
        let take = |v: &Vec<f64>| rows.iter().map(|&i| v[i]).collect();
        Self {
            z: self.z.iter().map(take).collect(),
            first: self.first.iter().map(take).collect(),
            outcome: take(&self.outcome),
            names: self.names.clone(),
            instruments: self.instruments.clone(),
            links,
            projected: vec![],
            diagnostics: vec![],
            warnings: vec![],
        }
    }
}
pub(super) fn unprojected(
    ds: &Dataset,
    weights: Option<&Weights>,
    method: IvMethod,
    y: &str,
    x: &[String],
    opts: &IvOptions,
) -> Result<Design, String> {
    let gm = method == IvMethod::GmLag;
    let spatial = if gm {
        Some(weights.ok_or("GM_Lag requires weights")?)
    } else {
        if opts.w_lags.is_some() || opts.lag_q.is_some() {
            return Err("Spatial instrument options require GM_Lag".into());
        }
        None
    };
    if opts.yend.len() > 16
        || opts.q.len() > 16
        || (!gm && opts.yend.is_empty())
        || (opts.yend.is_empty() != opts.q.is_empty())
    {
        return Err(
            "Supply paired endogenous and excluded instrument lists (up to 16 each)".into(),
        );
    }
    let slx = opts.slx_lags.unwrap_or(0);
    let (prepared, mut names) = if slx == 0 {
        if opts.slx_vars.is_some() {
            return Err("Select a positive lag order before choosing WX variables".into());
        }
        (
            request::prepare(
                ds,
                &Request {
                    model: Model::Ols,
                    weights,
                    y,
                    x,
                },
            )?,
            std::iter::once("CONSTANT".to_string())
                .chain(x.iter().cloned())
                .collect(),
        )
    } else {
        slx_design(
            ds,
            weights.ok_or("Spatially lagged X requires weights")?,
            y,
            x,
            &SlxOptions {
                slx_lags: slx,
                slx_vars: opts.slx_vars.clone(),
            },
        )?
    };
    let request::Prepared {
        n,
        links,
        outcome,
        design,
        k,
        ..
    } = prepared;
    let order = opts.w_lags.unwrap_or(1);
    check_order(order)?;
    let lag_q = opts.lag_q.unwrap_or(true);
    let spatial_count = if gm {
        order * (x.len() + if lag_q { opts.q.len() } else { 0 })
    } else {
        0
    };
    let h = k + opts.q.len() + spatial_count;
    let p = k + opts.yend.len() + usize::from(gm);
    if h < p {
        return Err("Underidentified model: insufficient excluded instruments".into());
    }
    check_size(n, p, h)?;
    let mut seen = std::collections::HashSet::new();
    seen.insert(y);
    for name in x.iter().chain(&opts.yend).chain(&opts.q) {
        if !seen.insert(name.as_str()) {
            return Err(format!("Variable used in multiple roles: {name}"));
        }
    }

    if names[x.len() + 1..]
        .iter()
        .any(|c| seen.contains(c.as_str()))
    {
        return Err("Ambiguous lagged covariate name".into());
    }
    let mut instruments = names.clone();
    let mut z = design;
    let mut first = z.clone();
    for col in &opts.q {
        first.push(request::column(ds, col)?);
        instruments.push(col.clone());
    }
    for col in &opts.yend {
        z.push(request::column(ds, col)?);
        names.push(col.clone());
    }
    if let Some(w) = spatial {
        let end = if lag_q { first.len() } else { k };
        if slx == 0 {
            append_lags(w, order, (1..end).collect(), &mut instruments, &mut first)?;
        } else {
            // Exclude WX already included in Z. With external endogenous
            // regressors spreg.set_endog lags W^(slx+1) X once more.
            let mut source = first[1..=x.len()].to_vec();
            let offset = slx + usize::from(!opts.yend.is_empty());
            for _ in 0..offset {
                for v in &mut source {
                    *v = w.lag_vector(v);
                }
            }
            source.extend_from_slice(&first[k..end]);
            for level in 1..=order {
                for (j, col) in source.iter_mut().enumerate() {
                    *col = w.lag_vector(col);
                    let (power, base) = if j < x.len() {
                        (level + offset, &x[j])
                    } else {
                        (level, &opts.q[j - x.len()])
                    };
                    let name = if power == 1 {
                        format!("W_{base}")
                    } else {
                        format!("W{power}_{base}")
                    };
                    if instruments.contains(&name) {
                        return Err("Duplicate instrument".into());
                    }
                    instruments.push(name);
                    first.push(col.clone());
                }
            }
        }
        if instruments[k + opts.q.len()..]
            .iter()
            .any(|name| opts.yend.contains(name) || name == y)
        {
            return Err("Ambiguous spatial instrument name".into());
        }
        let wy = format!("W_{y}");
        if names.contains(&wy) || instruments.contains(&wy) {
            return Err("Ambiguous lagged outcome name".into());
        }
        z.push(w.lag_vector(&outcome));
        names.push(wy);
    }

    Ok(Design {
        outcome,
        z,
        first,
        names,
        instruments,
        links,
        projected: vec![],
        diagnostics: vec![],
        warnings: vec![],
    })
}

pub(super) fn design(
    ds: &Dataset,
    weights: Option<&Weights>,
    method: IvMethod,
    y: &str,
    x: &[String],
    opts: &IvOptions,
) -> Result<Design, String> {
    project(unprojected(ds, weights, method, y, x, opts)?, method, opts)
}

pub(super) fn project(raw: Design, method: IvMethod, opts: &IvOptions) -> Result<Design, String> {
    let Design {
        outcome,
        z,
        first,
        names,
        instruments,
        links,
        ..
    } = raw;
    check_size(outcome.len(), z.len(), first.len())?;
    let n = outcome.len();
    let h = first.len();
    let p = z.len();
    let k = p - opts.yend.len() - usize::from(method == IvMethod::GmLag);
    // Stage one projects only endogenous columns. The included exogenous
    // regressors already lie in the instrument span. Test the incremental
    // rank before rescaling a numerically zero projection to unit length.
    let mut projected = z[..k].to_vec();
    let mut diagnostics = vec![];
    let mut warnings = vec![];
    for j in k..p {
        let (scaled, mean, scale) = center_scale(z[j].clone(), "an endogenous variable")?;
        let stage =
            qr(&first, &scaled, Details::FitOnly).map_err(|e| format!("Instrument matrix: {e}"))?;
        let projection = linear(&first, &stage.beta);
        let unique = qr(&projected, &projection, Details::FitOnly)?;
        if unique.sse.sqrt() <= 64. * n as f64 * f64::EPSILON {
            return Err(format!("Underidentified first stage for {}", names[j]));
        }
        if n > h && stage.sse > 1e-25 {
            let restricted = qr(&z[..k], &scaled, Details::FitOnly)?;
            let ratio = (stage.sse / restricted.sse).min(1.);
            let f = (1. - ratio) * (n - h) as f64 / (ratio * (h - k) as f64);
            let prob = ibeta((n - h) as f64 / 2., (h - k) as f64 / 2., ratio);
            if f.is_finite() && prob.is_finite() {
                if f < 10. {
                    warnings.push(format!("Low first-stage F for {} ({f:.2}). Instruments may be weak. F < 10 is a screening rule only.",names[j]));
                }
                diagnostics.push(json!({"id":format!("first_stage_{j}"),"name":format!("First-stage F ({})",names[j]),"stat":f,"df":format!("{}, {}",h-k,n-h),"p":prob}));
            }
        }
        projected.push(projection.iter().map(|v| mean + scale * v).collect());
    }
    Ok(Design {
        outcome,
        z,
        first,
        projected,
        names,
        instruments,
        links,
        diagnostics,
        warnings,
    })
}

fn dwh(z: &[Vec<f64>], projected: &[Vec<f64>], outcome: &[f64], m: usize) -> Result<Value, String> {
    let (n, p) = (outcome.len(), z.len());
    check_size(n, p + m, 0)?;
    let restricted = coefficients(z, outcome)?.2;
    let mut augmented = z.to_vec();
    augmented.extend_from_slice(&projected[p - m..]);
    let unrestricted = coefficients(&augmented, outcome)?.2;
    let df2 = n - p - m;
    let f = (restricted - unrestricted).max(0.) * df2 as f64 / (m as f64 * unrestricted);
    if !f.is_finite() {
        return Err("Degenerate DWH auxiliary regression".into());
    }
    let pvalue = ibeta(
        df2 as f64 / 2.,
        m as f64 / 2.,
        df2 as f64 / (df2 as f64 + m as f64 * f),
    );
    Ok(
        json!({"id":"dwh","name":"Durbin–Wu–Hausman F","stat":f,"df":format!("{m}, {df2}"),"p":pvalue}),
    )
}

pub fn estimate_iv(
    ds: &Dataset,
    weights: Option<&Weights>,
    method: IvMethod,
    y: &str,
    x: &[String],
    opts: &IvOptions,
) -> Result<IvEstimates, String> {
    let d = design(ds, weights, method, y, x, opts)?;
    fit_projected(ds, weights, method, y, x, opts, d)
}

pub(super) fn fit_projected(
    ds: &Dataset,
    weights: Option<&Weights>,
    method: IvMethod,
    y: &str,
    x: &[String],
    opts: &IvOptions,
    design: Design,
) -> Result<IvEstimates, String> {
    if (opts.robust == Some(Robust::Hac)) != opts.kernel.is_some() {
        return Err("HAC requires a kernel. Other covariance options do not accept one".into());
    }
    let spatial = weights.filter(|_| method == IvMethod::GmLag);
    let Design {
        outcome,
        z,
        projected,
        names,
        instruments,
        links,
        mut diagnostics,
        mut warnings,
        first,
    } = design;
    let n = outcome.len();
    let p = z.len();
    // Stage two uses projected Z for inference and observed Z for residuals.
    let (factor, beta, _) = coefficients(&projected, &outcome)?;

    let (beta, optimal) = if opts.robust == Some(Robust::Ogmm) {
        let fit = inference::optimal(&first, &z, &outcome, &beta)?;
        warnings.push("Optimal GMM uses homoskedastic residuals for diagnostics".into());
        (fit.beta, Some(fit.inverse))
    } else {
        (beta, None)
    };
    let predy = linear(&z, &beta);
    let residuals = minus(&outcome, 1., &predy);
    let sse = dot(&residuals, &residuals);
    let df = n - p;
    let denominator = if opts.sig2n_k { df } else { n };
    let sigma2 = sse / denominator as f64;
    let inverse = std::cell::LazyCell::new(|| inference::inverse_gram(&factor, p, 1.));
    if opts.spat_diag && opts.robust == Some(Robust::Hac) {
        warnings.push(HAC_WARNING.into());
    } else if opts.spat_diag {
        diagnostics.push(inference::ak(
            weights.ok_or("AK diagnostics require spatial weights")?,
            &z,
            &residuals,
            &inverse,
        )?);
    }
    if opts.dwh {
        // Durbin–Wu–Hausman F on the fitted endogenous columns in
        // the augmented structural regression (spreg.diagnostics.dwh).
        if opts.robust.is_some() {
            if method != IvMethod::Tsls || opts.robust == Some(Robust::Ogmm) {
                return Err(
                    "Robust DWH reporting requires TSLS with White or HAC covariance".into(),
                );
            }
            warnings.push("The classical DWH F test assumes homoskedastic errors even when coefficient standard errors are robust.".into());
        }
        let m = opts.yend.len() + usize::from(method == IvMethod::GmLag);
        match dwh(&z, &projected, &outcome, m) {
            Ok(test) => diagnostics.push(test),
            // Perfectly predicted endogenous columns can leave a sound
            // robust IV fit without an identifiable auxiliary regression.
            Err(e) if opts.robust.is_some() => warnings.push(format!("DWH test unavailable. {e}")),
            Err(e) => return Err(e),
        }
    }
    let vm = if let Some(vm) = optimal {
        vm
    } else if opts.robust.is_some() {
        inference::sandwich(
            inference::influence_columns(&projected, &inverse),
            &residuals,
            opts.kernel.as_ref().map(|k| (ds, k)),
            opts.sig2n_k,
        )?
    } else {
        let mut vm = vec![vec![0.; p]; p];
        factor.inverse_columns(|col| {
            for i in 0..p {
                for j in 0..p {
                    vm[i][j] += col[i] * col[j] * sigma2;
                }
            }
        });
        vm
    };
    let se: Vec<_> = (0..p).map(|i| vm[i][i].sqrt()).collect();
    let stat: Vec<_> = beta.iter().zip(&se).map(|(b, s)| b / s).collect();
    let prob: Vec<_> = stat.iter().map(|t| chi(t * t, 1)).collect();
    if !sse.is_finite()
        || se.iter().any(|s| *s <= 0.)
        || beta
            .iter()
            .chain(&se)
            .chain(&stat)
            .chain(&prob)
            .chain(vm.iter().flatten())
            .any(|a| !a.is_finite())
    {
        return Err("Invalid IV estimates or uncertainty".into());
    }
    let pr2 = pseudo_r2(&outcome, &predy)?;
    if spatial.is_none() && opts.hard_bound.is_some() {
        return Err("hard_bound requires GM Lag".into());
    }
    let unstable = spatial.is_some() && beta[p - 1].abs() >= 1. && opts.hard_bound != Some(true);
    let (fitted, pr2_e, iterations) = if unstable {
        (vec![0.; n], None, 0)
    } else if let Some(w) = spatial {
        let (values, it) = reduced(w, linear(&z[..p - 1], &beta[..p - 1]), beta[p - 1])?;
        let r2 = pseudo_r2(&outcome, &values)?;
        (values, Some(r2), it)
    } else {
        (predy.clone(), None, 0)
    };
    let pred_error = if unstable {
        vec![0.; n]
    } else {
        minus(&outcome, 1., &fitted)
    };
    if pred_error.iter().any(|v| !v.is_finite()) {
        return Err("Non-finite prediction error".into());
    }
    let mut solver = json!({"method":"Two-stage QR","approximate":false,"sig2n_k":opts.sig2n_k,"iterations":iterations});
    if unstable {
        solver["reduced_available"] = json!(false);
        let note = "Spatial lag outside bounds. Reduced predictions and impacts unavailable";
        warnings.push(note.into());
        solver["warning"] = json!(note);
    }
    if let Some(r) = opts.robust {
        solver["robust"] = json!(r);
    }
    if let Some(k) = &opts.kernel {
        solver["kernel"] = json!(k);
    }
    Ok(IvEstimates {
        model: method,
        y: y.into(),
        x: x.to_vec(),
        names,
        instruments,
        n,
        df,
        links,
        beta,
        se,
        vm,
        stat,
        p: prob,
        sigma2,
        sse,
        pr2,
        pr2_e,
        predy,
        residuals,
        fitted,
        pred_error,
        solver,
        warnings,
        diagnostics,
    })
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::{csv, study::Spec};

    #[test]
    fn reject_bad_roles_options_and_weights() {
        let ds = Dataset::from_geojson(include_bytes!("../../../../assets/demo/Chicago.geojson"))
            .unwrap();
        let run = |model: &str, weights: &str, options: Value| {
            Spec::parse(json!({"model":model,"x":["unemprt","lt_high"],"y":"medinc","weights":weights,"options":options})).unwrap().run(&ds,None)
        };
        for model in ["slx", "gm_lag"] {
            assert!(run(model, "none", json!({})).is_err());
            assert!(run(model, "active", json!({})).is_err());
        }
        for options in [
            json!([]),
            json!({}),
            json!({"yend":["noveh"]}),
            json!({"q":["noveh"]}),
            json!({"yend":["noveh"],"q":["noveh"]}),
            json!({"yend":["medinc"],"q":["med_rent"]}),
            json!({"yend":["unemprt"],"q":["med_rent"]}),
            json!({"yend":["noveh"],"q":["bad"]}),
            json!({"yend":["noveh"],"q":["med_rent","med_rent"]}),
            json!({"yend":["noveh"],"q":["med_rent"],"w_lags":1}),
        ] {
            assert!(run("tsls", "none", options).is_err());
        }
        for options in [
            json!({"slx_lags":0}),
            json!({"slx_vars":[false,false]}),
            json!({"slx_vars":[true]}),
            json!({"w_lags":2}),
        ] {
            assert!(run("slx", "queen", options).is_err());
        }
        for options in [
            json!({"w_lags":0}),
            json!({"w_lags":9}),
            json!({"q":["noveh"]}),
            json!({"robust":"hac"}),
            json!({"robust":"invalid"}),
        ] {
            assert!(run("gm_lag", "queen", options).is_err());
        }
        assert!(Spec::parse(json!({"model":"gm_lag","w_lags":2})).is_err());
    }

    #[test]
    fn identification_and_scale() {
        let ds=csv::read(b"y,x,e,q,alias,other,nulls\n2,1,1,1,2,6,\n7,1,-1,1,2,2,1\n1,1,1,-1,-2,4,2\n9,1,-1,-1,-2,9,1\n3,-1,1,1,2,1,1\n2,-1,-1,1,2,3,2\n5,-1,1,-1,-2,7,1\n6,-1,-1,-1,-2,2,2\n",&Default::default()).unwrap();
        let fit = |opts: Value| fit_with_options(&ds, None, "tsls", "y", &["x".into()], &opts);
        // The excluded instrument q is orthogonal to e after conditioning on x.
        assert!(fit(json!({"yend":["e"],"q":["q"]}))
            .unwrap_err()
            .contains("Underidentified"));
        assert!(fit(json!({"yend":["other"],"q":["q","alias"]}))
            .unwrap_err()
            .contains("Instrument matrix"));
        assert!(fit(json!({"yend":["e","other"],"q":["q"]}))
            .unwrap_err()
            .contains("Underidentified"));
        assert!(fit(json!({"yend":["other"],"q":["nulls"]})).is_err());
        let a = fit(json!({"yend":["other"],"q":["q"]})).unwrap();
        let b = fit(json!({"yend":["other"],"q":["alias"],"sig2n_k":true})).unwrap();
        assert_eq!(a["beta"], b["beta"]);
        assert!(
            (b["sigma2"].as_f64().unwrap() / a["sigma2"].as_f64().unwrap() - 8. / 5.).abs() < 1e-12
        );
    }

    #[test]
    fn reject_unstable_gm_lag() {
        let ds = Dataset::from_geojson(include_bytes!("../../../../assets/demo/Guerry.geojson"))
            .unwrap();
        let spec=Spec::parse(json!({"model":"gm_lag","x":["Litercy","Wealth"],"y":"Crm_prs","weights":"queen","options":{"w_lags":2,"hard_bound":true}})).unwrap();
        assert!(spec.run(&ds, None).unwrap_err().contains("|rho|"));
        for extra in [
            json!({"w_lags":2}),
            json!({"w_lags":2,"spat_impacts":"all","hard_bound":false}),
        ] {
            let fit = fit_with_options(
                &ds,
                Some(&Weights::build(&ds, crate::weights::Contiguity::Queen).unwrap()),
                "gm_lag",
                "Crm_prs",
                &["Litercy".into(), "Wealth".into()],
                &extra,
            )
            .unwrap();
            assert_eq!(fit["solver"]["reduced_available"], false);
            assert!(
                fit["pr2_e"].is_null()
                    && fit["impacts"].is_null()
                    && fit["impacts_by_method"].is_null()
            );
            assert!(fit["warnings"]
                .as_array()
                .unwrap()
                .iter()
                .any(|v| v.as_str().unwrap().contains("outside bounds")));
        }
    }
}
