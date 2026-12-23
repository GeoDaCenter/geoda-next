//! Balanced long panels. All arrays stay in original observation order.
use super::*;
mod bsk;
mod random;
use std::collections::{BTreeMap, BTreeSet};

#[derive(Clone, Deserialize)]
#[serde(deny_unknown_fields)]
struct Options {
    time: String,
    regimes: Option<String>,
    robust: Option<Robust>,
    legacy_state: Option<random::LegacyState>,
    legacy_spectrum: Option<random::Spectrum>,
    #[serde(default)]
    legacy_profile: bool,
    #[serde(default)]
    legacy_portable: bool,
    #[serde(skip)]
    control: Controls,
    #[serde(default)]
    time_effects: bool,
    #[serde(default)]
    spat_diag: bool,
    nonspat_diag: Option<bool>,
    #[serde(default)]
    hausman: bool,
    slx_lags: Option<usize>,
    slx_vars: Option<Vec<bool>>,
    spat_impacts: Option<Value>,
    mtol: Option<f64>,
    unit: Option<String>,
    max_iter: Option<usize>,
    return_last: Option<bool>,
    step1c: Option<bool>,
    #[serde(rename = "BSK_list")]
    bsk: Option<Value>,
    #[serde(default, rename = "GM_BSK")]
    gm_bsk: bool,
    full_weights: Option<bool>,
    #[serde(default)]
    key_time_suffix: bool,
}

pub(super) fn is_spatial(model: &str) -> bool {
    random::supports(model)
        || matches!(
            model,
            "panel_lag_fe" | "panel_error_fe" | "panel_error_pool" | "panel_gm_error_pool"
        )
}

struct Panel {
    rows: Vec<Vec<usize>>,
    unit: Vec<usize>,
    time: Vec<i64>,
    periods: usize,
}
impl Panel {
    fn new(ds: &Dataset, opts: &Options, sorted: bool) -> Result<Self, String> {
        let period = request::column(ds, &opts.time)?;
        if opts.unit.is_some() == opts.key_time_suffix || opts.unit.as_ref() == Some(&opts.time) {
            return Err("Choose distinct panel unit and time identifiers".into());
        }
        let col = opts
            .unit
            .as_ref()
            .map(|field| {
                ds.columns
                    .iter()
                    .position(|v| v == field)
                    .ok_or("Unknown panel unit")
            })
            .transpose()?;
        let mut ids = BTreeMap::new();
        let mut rows: Vec<Vec<usize>> = vec![];
        let mut unit = vec![];
        let mut time = vec![];
        let mut cells = BTreeSet::new();
        let mut times = BTreeSet::new();
        for (i, &v) in period.iter().enumerate() {
            if v.fract() != 0. || v.abs() >= 9007199254740992. {
                return Err("Use complete integer time codes".into());
            }
            let t = v as i64;
            let key = if let Some(c) = col {
                label(ds.cell(i, c))?
            } else {
                ds.keys[i]
                    .strip_suffix(&format!("-{t}"))
                    .filter(|k| !k.is_empty())
                    .ok_or("Expected row keys ending in -<time>")?
                    .to_string()
            };
            let index = *ids.entry(key).or_insert_with(|| {
                rows.push(vec![]);
                rows.len() - 1
            });
            if !cells.insert((index, t)) {
                return Err("Duplicate panel unit and time".into());
            }
            times.insert(t);
            rows[index].push(i);
            unit.push(index);
            time.push(t);
        }
        // The spatial RE error filter uses a triangular solve. Its
        // innovations depend on unit order, so match spreg's sorted input.
        if sorted {
            let mut order: Vec<_> = ids.into_iter().collect();
            if order.iter().all(|(s, _)| s.parse::<i64>().is_ok()) {
                order.sort_by_key(|(s, _)| s.parse::<i64>().unwrap());
            }
            let mut permuted = Vec::with_capacity(rows.len());
            for (new, (_, old)) in order.into_iter().enumerate() {
                for &i in &rows[old] {
                    unit[i] = new;
                }
                permuted.push(std::mem::take(&mut rows[old]));
            }
            rows = permuted;
        }
        let periods = times.len();
        if periods < 2 || rows.len() < 2 || rows.len().checked_mul(periods) != Some(time.len()) {
            return Err("A balanced panel needs one row per unit and period".into());
        }
        Ok(Self {
            rows,
            unit,
            time,
            periods,
        })
    }
    fn means(&self, v: &[f64]) -> Vec<f64> {
        self.rows
            .iter()
            .map(|r| r.iter().map(|&i| v[i]).sum::<f64>() / self.periods as f64)
            .collect()
    }
    fn within(&self, v: &[f64], theta: f64) -> Vec<f64> {
        let means = self.means(v);
        v.iter()
            .zip(&self.unit)
            .map(|(a, &u)| a - theta * means[u])
            .collect()
    }
    fn graph(&self, w: &Weights) -> Result<(Weights, PanelBlocks), String> {
        // Repeated polygons may create spurious links across years.
        let mut neighbors = Vec::new();
        let mut previous = vec![None; self.rows.len()];
        for (i, row) in w.neighbors.iter().enumerate() {
            let ids: Vec<_> = row
                .iter()
                .copied()
                .filter(|&j| self.time[j] == self.time[i])
                .collect();
            if ids.is_empty() {
                return Err("Isolate within a panel period".into());
            }
            let mut units: Vec<_> = ids.iter().map(|&j| self.unit[j]).collect();
            units.sort_unstable();
            if previous[self.unit[i]].as_ref().is_some_and(|v| v != &units) {
                return Err(
                    "Panel weights must have the same unit neighbors in every period".into(),
                );
            }
            previous[self.unit[i]] = Some(units);
            neighbors.push(ids);
        }
        // Each period is a permutation of all unit IDs by construction.
        let mut by_time = BTreeMap::new();
        for (i, &t) in self.time.iter().enumerate() {
            let rows = by_time.entry(t).or_insert_with(|| vec![0; self.rows.len()]);
            rows[self.unit[i]] = i;
        }
        let units = Weights {
            numeric: None,
            keys: self.rows.iter().map(|r| w.keys[r[0]].clone()).collect(),
            neighbors: previous
                .into_iter()
                .collect::<Option<_>>()
                .ok_or("Missing panel unit")?,
        };
        let graph = Weights {
            numeric: None,
            keys: w.keys.clone(),
            neighbors,
        }
        .mapped(w, |i| i)?;
        // A shuffled panel may have a different first observed year per unit.
        let period = by_time.values().next().ok_or("Missing panel period")?;
        let units = units.mapped(&graph, |i| period[i])?;
        if graph.numeric.is_some() {
            for (i, row) in graph.neighbors.iter().enumerate() {
                if row.iter().any(|&j| {
                    (graph.weight(i, j) - units.weight(self.unit[i], self.unit[j])).abs() > 1e-12
                }) {
                    return Err("Panel weights must be constant across time".into());
                }
            }
        }
        Ok((
            graph,
            PanelBlocks {
                units,
                periods: by_time.into_values().collect(),
            },
        ))
    }
}

pub(super) fn run(
    ds: &Dataset,
    data: &request::Prepared,
    model: &str,
    y: &str,
    x: &[String],
    options: Value,
) -> Result<Value, String> {
    let mut options = options;
    let control = if matches!(
        model,
        "panel_lag_fe"
            | "panel_error_fe"
            | "panel_error_pool"
            | "panel_lag_pool"
            | "panel_error_re"
            | "panel_lag_re"
    ) {
        let m = options.as_object_mut().ok_or("Panel options required")?;
        if m.contains_key("method") && !matches!(model, "panel_error_pool" | "panel_lag_pool") {
            return Err("Explicit method requires pooled ML".into());
        }
        Controls::parse(m)?
    } else {
        Controls::default()
    };
    let spatial_defaults = options
        .get("spat_diag")
        .and_then(Value::as_bool)
        .unwrap_or(true);
    let default_hausman = options.get("hausman").is_none();
    let mut opts: Options = serde_json::from_value(options).map_err(|e| e.to_string())?;
    opts.control = control;
    if opts.nonspat_diag.is_some()
        && !matches!(
            model,
            "panel_pool" | "panel_error_pool" | "panel_gm_error_pool"
        )
    {
        return Err("Nonspatial diagnostics require pooled estimation".into());
    }
    if matches!(model, "panel_lag_fe" | "panel_lag_re")
        && opts.spat_impacts.is_none()
        && opts.mtol.is_none()
    {
        opts.spat_impacts = Some(json!("simple"));
    }
    if data.weights.is_some() && opts.bsk.is_none() {
        opts.bsk = match model {
            "panel_pool" if spatial_defaults => Some(json!(["LMJ", "LM1", "LM2"])),
            "panel_re" if spatial_defaults => Some(json!("LMC_spatial")),
            "panel_gm_error_pool" | "panel_error_pool" if opts.nonspat_diag.unwrap_or(true) => {
                Some(json!("LMC_RE"))
            }
            _ => None,
        };
    }
    if model == "panel_re" && default_hausman && data.weights.is_some() {
        opts.hausman = true;
    }
    if [
        opts.legacy_state.is_some(),
        // A portable refit may reuse its graph basis while optimizing
        // lambda and phi again. Never combine a saved fit with a basis.
        opts.legacy_spectrum.is_some() && !opts.legacy_portable,
        opts.legacy_profile,
        opts.legacy_portable,
    ]
    .into_iter()
    .filter(|v| *v)
    .count()
        > 1
    {
        return Err("Choose one legacy RE solver or archive".into());
    }
    if (opts.legacy_profile
        || opts.legacy_portable
        || opts.legacy_state.is_some()
        || opts.legacy_spectrum.is_some())
        && model != "panel_error_re_legacy"
    {
        return Err("Archived spectral state requires Panel_RE_Error".into());
    }
    if x.iter()
        .map(String::as_str)
        .chain([y])
        .any(|v| v == opts.time || Some(v) == opts.unit.as_deref())
    {
        return Err("Exclude the panel identifiers from the model variables".into());
    }
    if opts.full_weights.is_some() && model != "panel_gm_error_re" {
        return Err("Full moment weights require random-effects GMM".into());
    }
    if opts.mtol.is_some() && opts.spat_impacts.is_none() {
        return Err("Power tolerance requires impacts".into());
    }
    if model != "panel_gm_error_pool"
        && (opts.step1c.is_some() || opts.max_iter.is_some() || opts.return_last.is_some())
    {
        return Err("Maximum updates, return_last and step1c require pooled GMM".into());
    }
    // BSK_list selects tests within the requested diagnostic family.
    if (matches!(model, "panel_pool" | "panel_re") && !spatial_defaults)
        || (matches!(model, "panel_error_pool" | "panel_gm_error_pool")
            && opts.nonspat_diag == Some(false))
    {
        opts.bsk = None;
    }
    if opts.gm_bsk && opts.bsk.is_none() {
        return Err("GM_BSK requires BSK_list".into());
    }
    if opts.robust.is_some() && (model != "panel_pool" || opts.robust != Some(Robust::White)) {
        return Err("White covariance requires pooled OLS".into());
    }
    let panel = Panel::new(ds, &opts, random::supports(model))?;
    let (n, t) = (data.n, panel.periods);
    let mut design = data.design.clone();
    let mut names = x.to_vec();
    if opts.time_effects {
        check_size(n, design.len() + t - 1)?;
        for time in panel
            .time
            .iter()
            .copied()
            .collect::<BTreeSet<_>>()
            .into_iter()
            .skip(1)
        {
            names.push(format!("time_{time}"));
            design.push(panel.time.iter().map(|v| f64::from(*v == time)).collect());
        }
    }
    let original = design.len();
    let lagged = opts.slx_lags.unwrap_or(0);
    let mask = opts.slx_vars.clone().unwrap_or_else(|| vec![true; x.len()]);
    if mask.len() != x.len()
        || !mask.contains(&true)
        || (lagged == 0 && (opts.slx_vars.is_some() || opts.slx_lags.is_some()))
        || lagged > 8
    {
        return Err("Choose 1–8 lags and a nonempty predictor mask".into());
    }
    let graph = if let Some(w) = data.weights {
        Some(panel.graph(w)?)
    } else {
        None
    };
    if lagged > 0 {
        let w = &graph.as_ref().ok_or("Panel WX requires weights")?.0;
        check_size(
            n,
            design.len() + lagged * mask.iter().filter(|v| **v).count(),
        )?;
        let mut labels = vec!["CONSTANT".to_string()];
        labels.append(&mut names);
        extensions::append_lags(
            w,
            lagged,
            (1..=x.len()).filter(|i| mask[*i - 1]).collect(),
            &mut labels,
            &mut design,
        )?;
        names = labels.split_off(1);
    }
    if names.iter().collect::<BTreeSet<_>>().len() != names.len() || names.iter().any(|v| v == y) {
        return Err("Ambiguous panel column names".into());
    }
    // GM_KKP expands all regressors including the constant before spatial
    // filtering. The variance components and lambda remain common to all groups.
    let mut kkp = None;
    if let Some(field) = &opts.regimes {
        if model != "panel_gm_error_re"
            || field == y
            || x.contains(field)
            || field == &opts.time
            || opts.unit.as_ref() == Some(field)
            || opts.time_effects
            || lagged > 0
            || opts.bsk.is_some()
            || opts.spat_diag
        {
            return Err(
                "KKP regimes require a separate group column and the original panel design".into(),
            );
        }
        let groups = regimes::partition(ds, field)?;
        let mut terms = vec!["CONSTANT".to_string()];
        terms.append(&mut names);
        let k = terms.len();
        check_size(n, groups.len() * k)?;
        let original = std::mem::take(&mut design);
        for (label, rows) in &groups {
            if rows.len() <= k {
                return Err(format!("Insufficient KKP observations for {label}"));
            }
            for (term, column) in terms.iter().zip(&original) {
                let mut values = vec![0.; n];
                for &i in rows {
                    values[i] = column[i];
                }
                design.push(values);
                names.push(format!("{label}_{term}"));
            }
        }
        let first = names.remove(0);
        kkp = Some((field, groups, terms, first));
    }
    let data = request::Prepared {
        design,
        k: names.len() + 1,
        outcome: data.outcome.clone(),
        n,
        weights: data.weights,
        links: data.links,
    };
    let mut out = estimate(
        ds,
        &panel,
        &data,
        model,
        y,
        &names,
        &opts,
        original,
        graph.as_ref(),
    )?;
    if let Some((field, groups, terms, first)) = kkp {
        out["names"][0] = json!(first);
        out["vm_names"][0] = json!(first);
        out["regimes"] = json!(field);
        out["solver"]["method"] = json!("GM_KKP");
        out["groups"] = json!(groups
            .iter()
            .map(|(label, rows)| json!({"label":label,"n":rows.len()}))
            .collect::<Vec<_>>());
        let b: Vec<f64> = serde_json::from_value(out["beta"].clone()).map_err(|e| e.to_string())?;
        let vm: Matrix = serde_json::from_value(out["vm"].clone()).map_err(|e| e.to_string())?;
        let offsets = (0..groups.len())
            .map(|i| i * terms.len())
            .collect::<Vec<_>>();
        out["diagnostics"] = contrasts(&b, &vm, &offsets, &terms)?;
    }
    if model == "panel_pool" && opts.nonspat_diag == Some(true) {
        let fit = qr(&data.design, &data.outcome, Details::FitOnly)?;
        let mut tests = vec![jarque_bera(&fit.residual, (fit.sse / n as f64).sqrt())];
        heteroskedasticity(&data.design, &fit, true, &mut tests);
        tests.retain(|d| d["id"] != "white");
        out["diagnostics"] = json!(tests);
    }
    if let Some(pair @ (w, blocks)) = &graph {
        out["links"] = json!(w.neighbors.iter().map(Vec::len).sum::<usize>());
        if let Some(list) = &opts.bsk {
            let tests = bsk::run(
                ds, &panel, &data, model, y, &names, &opts, original, pair, &out, list,
            )?;
            if out.get("diagnostics").is_none() {
                out["diagnostics"] = json!([])
            }
            out["diagnostics"]
                .as_array_mut()
                .ok_or("Expected panel diagnostics")?
                .extend(tests);
        }
        if opts.spat_diag {
            panel_scores(&data, w, &mut out)?;
        }
        if let Some(method) = &opts.spat_impacts {
            if !matches!(model, "panel_lag_fe" | "panel_lag_re") {
                return Err("Impacts require a lag model".into());
            }
            let b: Vec<f64> =
                serde_json::from_value(out["beta"].clone()).map_err(|e| e.to_string())?;
            let start = usize::from(model == "panel_lag_re");
            let mut slopes = b[start..start + x.len()].to_vec();
            slopes.extend_from_slice(&b[start + original - 1..start + names.len()]);
            durbin::attach(
                &mut out,
                &blocks.units,
                b[start + names.len()],
                &slopes,
                x,
                &mask,
                lagged,
                method.clone(),
                opts.mtol,
            )?;
        }
    } else if opts.spat_diag || opts.bsk.is_some() || opts.spat_impacts.is_some() {
        return Err("Panel spatial tests require weights".into());
    }
    if opts.hausman {
        let fixed = match model {
            "panel_re" => "panel_fe",
            "panel_lag_re" => "panel_lag_fe",
            "panel_error_re" => "panel_error_fe",
            _ => return Err("Hausman requires matching ML or nonspatial random effects".into()),
        };
        let fe = estimate(
            ds,
            &panel,
            &data,
            fixed,
            y,
            &names,
            &opts,
            original,
            graph.as_ref(),
        )?;
        let size = names.len() + usize::from(model == "panel_lag_re");
        let diff: Vec<_> = (0..size)
            .map(|i| fe["beta"][i].as_f64().unwrap() - out["beta"][i + 1].as_f64().unwrap())
            .collect();
        let field = if model == "panel_lag_re" {
            "varb"
        } else {
            "vm"
        };
        let v: Matrix = (0..size)
            .map(|i| {
                (0..size)
                    .map(|j| {
                        fe[field][i][j].as_f64().unwrap()
                            - out[field][i + 1][j + 1].as_f64().unwrap()
                    })
                    .collect()
            })
            .collect();
        let h = dot(&diff, &linear(&inverse(v)?, &diff));
        if !h.is_finite() {
            return Err("Hausman covariance difference is singular".into());
        }
        out["diagnostics"].as_array_mut().unwrap().push(test(
            "hausman",
            "Hausman FE vs RE",
            size,
            h,
        ));
        if h < 0. {
            if out["warnings"].is_null() {
                out["warnings"] = json!([]);
            }
            out["warnings"].as_array_mut().unwrap().push(json!("Indefinite covariance difference. Do not interpret the negative Hausman statistic."));
        }
    }
    out["panel"]["time_effects"] = json!(opts.time_effects);
    out["panel"]["slx_lags"] = json!(lagged);
    Ok(out)
}

fn estimate(
    ds: &Dataset,
    panel: &Panel,
    data: &request::Prepared,
    model: &str,
    y: &str,
    x: &[String],
    opts: &Options,
    original: usize,
    graph: Option<&(Weights, PanelBlocks)>,
) -> Result<Value, String> {
    let (n, units, t) = (data.n, panel.rows.len(), panel.periods);
    let (z, response) = (&data.design, &data.outcome);
    let mut control = opts.control;
    let pool = model == "panel_pool";
    let re = model == "panel_re";
    let mut names = x.to_vec();
    let mut meta = json!({"units":units,"periods":t,"unit":opts.unit,"time":opts.time,"key_time_suffix":opts.key_time_suffix});
    let mut warnings = vec![];
    let mut extra = json!({});
    let mut links = 0;
    let (beta, vm, predy, u, sigma, df) = if is_spatial(model) {
        let (graph, blocks) = graph.ok_or("Spatial panel requires weights")?;
        links = graph.neighbors.iter().map(Vec::len).sum();
        if random::supports(model) {
            let mut out = random::fit(
                &panel,
                data,
                &graph,
                &blocks,
                model,
                y,
                x,
                opts.full_weights.unwrap_or(false),
                control.epsilon,
                opts.legacy_state.as_ref(),
                opts.legacy_spectrum.as_ref(),
                opts.legacy_profile,
                opts.legacy_portable,
            )?;
            out["panel"] = meta;
            out["links"] = json!(links);
            return Ok(out);
        }
        if model == "panel_gm_error_pool" {
            let expanded;
            let ds = if opts.time_effects || opts.slx_lags.is_some() {
                expanded = super::numeric_table(&ds.keys, y, response, x, &z[1..])?;
                &expanded
            } else {
                ds
            };
            let mut out = gmm::run(
                ds,
                &graph,
                "gm_error_het",
                y,
                x,
                &json!({"max_iter":opts.max_iter.unwrap_or(1),
                    "return_last":opts.return_last, "step1c":opts.step1c.unwrap_or(false)}),
            )?;
            out["panel"] = meta;
            return Ok(out);
        }
        // BaseML_ErrorPooled uses LU even when FULL or ORD is requested.
        // ORD also changes the trace used in the variance of lambda.
        if model == "panel_error_pool" && matches!(control.method, Method::Full | Method::Ord) {
            control.method = Method::Lu;
            warnings.push("Pooled ML error uses sparse LU in place of the requested method.");
        }
        let lag = model == "panel_lag_fe";
        let fixed = model != "panel_error_pool";
        let df = n
            .checked_sub(if fixed {
                units + x.len() + usize::from(lag)
            } else {
                z.len()
            })
            .filter(|&v| v > 0)
            .ok_or("Insufficient panel residual degrees of freedom")?;
        // All within columns have zero mean, including after applying
        // time-invariant weights. Drop the auxiliary intercept for FE only.
        let mut design = vec![vec![1.; n]];
        let outcome = if fixed {
            design.extend(z[1..].iter().map(|c| panel.within(c, 1.)));
            panel.within(response, 1.)
        } else {
            names.insert(0, "CONSTANT".into());
            design.extend_from_slice(&z[1..]);
            response.clone()
        };
        let fit = spatial_solver(&design, &outcome, &graph, lag, Some(&blocks), None, control)?;
        let k = design.len();
        let theta = fit.fit.beta[k];
        if lag && theta.abs() >= 0.99 {
            return Err("Spatial panel requires |rho| < 0.99".into());
        }
        let sigma = fit.fit.sse / n as f64;
        let start = usize::from(fixed);
        let columns = &design[start..];
        let vm = ml_covariance(
            columns,
            &graph,
            theta,
            lag,
            &fit.fitted,
            sigma,
            fit.se[k].powi(2),
        )?;
        let beta = fit.fit.beta[start..].to_vec();
        let mut pred = linear(columns, &beta[..columns.len()]);
        if lag {
            pred = minus(&pred, -theta, &graph.lag_vector(&outcome));
            if opts.hausman {
                let mut info = inverse(vm.clone())?;
                let tr = lu::Exact::new(&blocks.units)?.logdet(theta)?.1 * t as f64;
                info[k - 1][k - 1] += 2. * tr * tr / n as f64;
                extra["varb"] = json!(inverse(info)?);
            }
            extra["reduced"] = json!(fit.fitted);
            extra["reduced_error"] = json!(minus(&outcome, 1., &fit.fitted));
            names.push(format!("W_{y}"));
        } else {
            extra["e_filtered"] = json!(fit.fit.residual);
            names.push("lambda".into());
        }
        let u = minus(&outcome, 1., &pred);
        if fixed {
            extra["within_predy"] = json!(pred);
        }
        extra["loglik"] = json!(fit.loglik);
        if !fixed || units > 512 {
            extra["solver"] = fit.solver;
        }
        let levels = minus(response, 1., &u);
        (beta, vm, levels, u, sigma, df)
    } else if pool {
        names.insert(0, "CONSTANT".into());
        let (factor, b, sse) = coefficients(z, response)?;
        let df = n - b.len();
        let s = sse / df as f64;
        let pred = linear(z, &b);
        let errors = minus(response, 1., &pred);
        (
            b,
            {
                let inv = inference::inverse_gram(&factor, z.len(), 1.);
                if opts.robust.is_some() {
                    inference::sandwich(inference::influence_columns(z, &inv), &errors, None, true)?
                } else {
                    scaled(inv, s)
                }
            },
            pred,
            errors,
            s,
            df,
        )
    } else {
        let within_y = panel.within(response, 1.);
        let within_x: Matrix = z[1..].iter().map(|col| panel.within(col, 1.)).collect();
        if n <= units + x.len() {
            return Err("Insufficient panel residual degrees of freedom".into());
        }
        if re {
            let dummy = if opts.time_effects { t - 1 } else { 0 };
            if units <= z.len() - dummy {
                return Err("Too few units for between regression".into());
            }
            names.insert(0, "CONSTANT".into());
            let varying: Matrix = within_x
                .into_iter()
                .filter(|v| dot(v, v) > n as f64 * 1e-12)
                .collect();
            let e = if varying.is_empty() {
                within_y
            } else {
                let b = least_squares(&varying, &within_y)?.beta;
                minus(&within_y, 1., &linear(&varying, &b))
            };
            let se = dot(&e, &e) / (n - units - varying.len()) as f64;
            let bx: Matrix = z
                .iter()
                .enumerate()
                .filter(|(i, _)| !(original - dummy..original).contains(i))
                .map(|(_, c)| panel.means(c))
                .collect();
            let (_, _, between) = coefficients(&bx, &panel.means(response))?;
            let mu = between / (units - bx.len()) as f64 - se / t as f64;
            if mu < 0. {
                warnings.push("Random-effects variance truncated to zero.");
            }
            let theta = 1. - (se / (se + t as f64 * mu.max(0.))).sqrt();
            if !(0. ..1.).contains(&theta) {
                return Err("Degenerate random-effects variance".into());
            }
            let zx: Matrix = z.iter().map(|c| panel.within(c, theta)).collect();
            let (factor, b, sse) = coefficients(&zx, &panel.within(response, theta))?;
            let sigma = sse / n as f64;
            let pred = linear(z, &b);
            let err = minus(response, 1., &pred);
            meta["theta"] = json!(theta);
            meta["sigma2_mu"] = json!(mu.max(0.));
            meta["sigma2_epsilon"] = json!(se);
            (
                b,
                scaled(inference::inverse_gram(&factor, z.len(), zx[0][0]), sigma),
                pred,
                err,
                sigma,
                n - z.len(),
            )
        } else {
            let ls = least_squares(&within_x, &within_y)?;
            let u = minus(&within_y, 1., &linear(&within_x, &ls.beta));
            let df = n - units - x.len();
            let sigma = dot(&u, &u) / df as f64;
            let pred = minus(response, 1., &u);
            (ls.beta, scaled(ls.inverse, sigma), pred, u, sigma, df)
        }
    };
    if df == 0
        || !sigma.is_finite()
        || sigma <= 0.
        || predy.iter().chain(&u).any(|v| !v.is_finite())
    {
        return Err("Invalid panel fit".into());
    }
    let mut result = inference_result(&beta, &vm, pool.then_some(df))?;
    let more = json!({"names":names,"n":n,"df":df,"panel":meta,"warnings":warnings,"solver":{"method":model},
        "fitted":predy,"residuals":u,"pred_error":u,"sse":dot(&u,&u),"sigma2":sigma});
    result
        .as_object_mut()
        .unwrap()
        .extend(more.as_object().unwrap().clone());
    result
        .as_object_mut()
        .unwrap()
        .extend(extra.as_object().unwrap().clone());
    result["links"] = json!(links);
    Ok(result)
}

fn panel_scores(d: &request::Prepared, w: &Weights, out: &mut Value) -> Result<(), String> {
    let (x, y) = (&d.design, &d.outcome);
    let (_, b, sse) = coefficients(x, y)?;
    let pred = linear(x, &b);
    let u = minus(y, 1., &pred);
    let sig = sse / (d.n - x.len()) as f64;
    let (_, _, r) = coefficients(x, &w.lag_vector(&pred))?;
    let tr = diagnostics::trace(w, None);
    let a = dot(&u, &w.lag_vector(y)) / sig;
    let e = dot(&u, &w.lag_vector(&u)) / sig;
    let j = r / sig + tr;
    if !(j > tr && j.is_finite()) {
        return Err("Degenerate panel lag score".into());
    }
    out["diagnostics"].as_array_mut().unwrap().extend([
        test("panel_LMlag", "Panel LM lag", 1, a * a / j),
        test("panel_LMerror", "Panel LM error", 1, e * e / tr),
        test(
            "panel_rLMlag",
            "Panel robust LM lag",
            1,
            (a - e).powi(2) / (j - tr),
        ),
        test(
            "panel_rLMerror",
            "Panel robust LM error",
            1,
            (e - tr * a / j).powi(2) / (tr * (1. - tr / j)),
        ),
    ]);
    Ok(())
}

// Wide inputs use the same estimator. Expand once in period-major order,
// replicate the unit graph and retain a lossless mapping back to source rows.
#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Wide {
    periods: Vec<i64>,
    y: Vec<String>,
    x: Vec<Vec<String>>,
}
pub(super) fn wide(
    ds: &Dataset,
    w: Option<&Weights>,
    model: &str,
    y: &str,
    x: &[String],
    spec: Value,
    mut opts: Value,
) -> Result<Value, String> {
    let map: Wide = serde_json::from_value(spec).map_err(|e| e.to_string())?;
    let n = ds.keys.len();
    let t = map.periods.len();
    if t < 2
        || map.periods.windows(2).any(|p| p[0] >= p[1])
        || map.y.len() != t
        || x.is_empty()
        || x.len() > 16
        || map.x.len() != x.len()
        || map.x.iter().any(|v| v.len() != t)
        || opts.get("unit").is_some()
        || opts.get("time").is_some()
        || opts.get("key_time_suffix").is_some()
    {
        return Err(
            "Wide panels require increasing periods and one source column per variable per period"
                .into(),
        );
    }
    check_size(n.saturating_mul(t), x.len() + 3)?;
    let mut seen = BTreeSet::new();
    let mut design = vec![];
    for row in std::iter::once(&map.y).chain(&map.x) {
        let mut values = Vec::with_capacity(n * t);
        for c in row {
            if !seen.insert(c) {
                return Err("Duplicate wide panel column".into());
            }
            values.extend(request::column(ds, c)?);
        }
        design.push(values);
    }
    let mut cols = x.to_vec();
    cols.extend(["__unit".into(), "__time".into()]);
    design.push((0..n * t).map(|i| (i % n) as f64).collect());
    design.push((0..n * t).map(|i| map.periods[i / n] as f64).collect());
    let keys: Vec<_> = (0..n * t).map(|i| i.to_string()).collect();
    let long = numeric_table(&keys, y, &design[0], &cols, &design[1..])?;
    let graph = if let Some(w) = w {
        request::validate(ds, w, true)?;
        if w.neighbors.iter().map(Vec::len).sum::<usize>() > 10_000_000 / t {
            return Err("Wide panel graph exceeds 10 million links".into());
        }
        Some(
            Weights {
                numeric: None,
                keys,
                neighbors: (0..n * t)
                    .map(|i| w.neighbors[i % n].iter().map(|j| i / n * n + j).collect())
                    .collect(),
            }
            .mapped(w, |i| i % n)?,
        )
    } else {
        None
    };
    opts["unit"] = json!("__unit");
    opts["time"] = json!("__time");
    let mut out = super::run(&long, graph.as_ref(), model, y, x, &opts)?;
    out["wide"] = json!({"periods":map.periods,"keys":ds.keys,"order":"period-major"});
    for key in ["fitted", "residuals"] {
        let rows: Vec<Vec<_>> = (0..n)
            .map(|i| (0..t).map(|p| out[key][p * n + i].clone()).collect())
            .collect();
        out["wide"][key] = json!(rows);
    }
    Ok(out)
}

#[test]
fn wide_matches_long() {
    let ds = Dataset::from_geojson(include_bytes!(
        "../../../../../tests/reference/phase5-panel.geojson"
    ))
    .unwrap();
    let a = ds.numeric("unit");
    let time = ds.numeric("year");
    let mut rows: Vec<_> = (0..108).collect();
    rows.sort_by_key(|&i| (a[i] as i32, time[i] as i32));
    let wide = Dataset::from_rows(
        0,
        ["y0", "y1", "y2", "a0", "a1", "a2", "b0", "b1", "b2"]
            .iter()
            .map(|s| s.to_string())
            .collect(),
        rows.chunks_exact(3).enumerate().map(|(i, r)| {
            let mut values = vec![];
            for k in ["y", "a", "b"] {
                let v = ds.numeric(k);
                for &idx in r {
                    values.push(json!(v[idx]));
                }
            }
            Ok((i.to_string(), crate::dataset::Geometry::Empty, values))
        }),
    )
    .unwrap();
    let x = ["a".into(), "b".into()];
    let full = fit_with_options(
        &ds,
        None,
        "panel_fe",
        "y",
        &x,
        &json!({"unit":"unit","time":"year","time_effects":true}),
    )
    .unwrap();
    let v=fit_with_options(&wide,None,"panel_fe","y",&x,&json!({"time_effects":true,"wide":{"periods":[2000,2001,2002],"y":["y0","y1","y2"],"x":[["a0","a1","a2"],["b0","b1","b2"]]}})).unwrap();
    for (j, &i) in rows.iter().enumerate() {
        assert!(
            (v["wide"]["fitted"][j / 3][j % 3].as_f64().unwrap()
                - full["fitted"][i].as_f64().unwrap())
            .abs()
                < 1e-9
        );
    }
}
