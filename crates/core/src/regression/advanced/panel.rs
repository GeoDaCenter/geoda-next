//! Balanced long panels. All arrays stay in original observation order.
use super::*;
mod random;
use std::collections::{BTreeMap, BTreeSet};

#[derive(Deserialize)]
#[serde(deny_unknown_fields)]
struct Options {
    time: String,
    unit: Option<String>,
    max_iter: Option<usize>,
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
            keys: self.rows.iter().map(|r| w.keys[r[0]].clone()).collect(),
            neighbors: previous
                .into_iter()
                .collect::<Option<_>>()
                .ok_or("Missing panel unit")?,
        };
        Ok((
            Weights {
                keys: w.keys.clone(),
                neighbors,
            },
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
    let opts: Options = serde_json::from_value(options).map_err(|e| e.to_string())?;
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
    let panel = Panel::new(ds, &opts, random::supports(model))?;
    let (n, units, t) = (data.n, panel.rows.len(), panel.periods);
    let (z, response) = (&data.design, &data.outcome);
    if opts.max_iter.is_some() && model != "panel_gm_error_pool" {
        return Err("Maximum updates only apply to pooled GMM".into());
    }
    let pool = model == "panel_pool";
    let re = model == "panel_re";
    let mut names = x.to_vec();
    let mut meta = json!({"units":units,"periods":t,"unit":opts.unit,"time":opts.time,"key_time_suffix":opts.key_time_suffix});
    let mut warnings = vec![];
    let mut extra = json!({});
    let mut links = 0;
    let (beta, vm, predy, u, sigma, df) = if is_spatial(model) {
        let (graph, blocks) = panel.graph(data.weights.ok_or("Spatial panel requires weights")?)?;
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
            )?;
            out["panel"] = meta;
            out["links"] = json!(links);
            return Ok(out);
        }
        if model == "panel_gm_error_pool" {
            let mut out = gmm::run(
                ds,
                &graph,
                "gm_error_het",
                y,
                x,
                &json!({"max_iter":opts.max_iter.unwrap_or(1)}),
            )?;
            out["panel"] = meta;
            return Ok(out);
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
        let fit = spatial_blocks(&design, &outcome, &graph, lag, Some(&blocks))?;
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
        if !fixed {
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
            scaled(inference::inverse_gram(&factor, z.len(), 1.), s),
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
            if units <= z.len() {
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
            let bx: Matrix = z.iter().map(|c| panel.means(c)).collect();
            let (_, _, between) = coefficients(&bx, &panel.means(response))?;
            let mu = between / (units - z.len()) as f64 - se / t as f64;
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
