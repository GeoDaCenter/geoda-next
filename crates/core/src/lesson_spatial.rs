//! Volume 1 classroom tools. All rows and brushes use immutable dataset slots.
//! "keys" selects rows to inspect in the summary, never a subset for fitting.
use crate::{
    analysis::{center, distance, km},
    dataset::{Dataset, Geometry},
    lisa,
    theme::Theme,
    weights::{Contiguity, Weights},
};
use serde::Deserialize;
use serde_json::{json, Value};

mod density;

#[derive(Default, Deserialize)]
#[serde(default, rename_all = "camelCase")]
struct Options {
    keys: Option<Vec<String>>,
    scale: Option<f64>,
    classes: Option<usize>,
    k: Option<usize>,
    interval: Option<f64>,
    threshold: Option<f64>,
    radius: Option<f64>,
    min_pts: Option<usize>,
    permutations: Option<usize>,
    seed: Option<u64>,
    alpha: Option<f64>,
}

impl Options {
    fn focus(&self, ds: &Dataset) -> Result<Vec<usize>, String> {
        let Some(keys) = &self.keys else {
            return Ok((0..ds.keys.len().min(3)).collect());
        };
        if keys.is_empty() || keys.len() > ds.keys.len() {
            return Err("Choose at least one row key from the current table".into());
        }
        let mut used = vec![false; ds.keys.len()];
        keys.iter()
            .map(|key| {
                let i = ds
                    .index(key)
                    .ok_or_else(|| format!("Unknown row key: {key}"))?;
                if used[i] {
                    return Err(format!("Duplicate row key: {key}"));
                }
                used[i] = true;
                Ok(i)
            })
            .collect()
    }
}

fn column(ds: &Dataset, name: &str) -> Result<Vec<f64>, String> {
    let v = ds.numeric(name);
    if v.iter().all(|x| x.is_finite()) {
        Ok(v)
    } else {
        Err(format!("Expected complete numeric values in {name}"))
    }
}

fn group(label: &str, slots: &[usize]) -> Value {
    json!({"label": label, "slots":slots})
}

fn matching<T>(values: &[T], keep: impl Fn(&T) -> bool) -> Vec<usize> {
    values
        .iter()
        .enumerate()
        .filter_map(|(i, v)| keep(v).then_some(i))
        .collect()
}

fn mean(x: &[f64]) -> f64 {
    x[0] + x.iter().map(|v| v - x[0]).sum::<f64>() / x.len() as f64
}

fn standardize(mut x: Vec<f64>, sample: bool) -> Result<Vec<f64>, String> {
    let m = mean(&x);
    let ss = x.iter().map(|v| (v - m).powi(2)).sum::<f64>();
    let sd = (ss / (x.len() - usize::from(sample)) as f64).sqrt();
    if !sd.is_finite() || sd <= 0. {
        return Err("Standardization needs a nonconstant variable and finite variance".into());
    }
    for v in &mut x {
        *v = (*v - m) / sd;
    }
    Ok(x)
}

fn rates(
    method: &str,
    ds: &Dataset,
    fields: &[String],
    options: &Options,
) -> Result<Value, String> {
    let scale = options.scale.unwrap_or(1000.);
    if scale <= 0. || !scale.is_finite() {
        return Err("Set a positive rate multiplier".into());
    }
    let rate = |a: &str, b: &str| -> Result<(Vec<f64>, f64), String> {
        let events = column(ds, a)?;
        let base = column(ds, b)?;
        let mut out = Vec::with_capacity(events.len());
        for (i, (&e, &d)) in events.iter().zip(&base).enumerate() {
            if e < 0. || d <= 0. {
                return Err(format!(
                    "Row {} needs nonnegative events and a positive denominator",
                    ds.keys[i]
                ));
            }
            let value = scale * e / d;
            if !value.is_finite() {
                return Err("Rate outside numeric range".into());
            }
            out.push(value);
        }
        let pooled = scale * mean(&events) / mean(&base);
        if !pooled.is_finite() {
            return Err("Pooled rate outside numeric range".into());
        }
        Ok((out, pooled))
    };
    let (mut first, mut pooled) = rate(&fields[0], &fields[1])?;
    if fields.len() == 4 {
        let (second, _) = rate(&fields[2], &fields[3])?;
        let delta: Vec<_> = second.iter().zip(&first).map(|(b, a)| b - a).collect();
        let up = matching(&delta, |v| *v > 0.);
        let same = matching(&delta, |v| *v == 0.);
        let down = matching(&delta, |v| *v < 0.);
        let avg = mean(&delta);
        if !avg.is_finite() {
            return Err("Mean change outside numeric range".into());
        }
        return Ok(json!({
            "metrics":{"上升":up.len(),"持平":same.len(),"下降":down.len(),"平均变化":avg},
            "groups":[group("Increase",&up),group("No change",&same),group("Decrease",&down)],
            "values":delta,"periods":[first,second]
        }));
    }
    if !matches!(method, "rate" | "change") {
        let p = column(ds, &fields[1])?;
        let events = column(ds, &fields[0])?;
        let n = p.len();
        let raw: Vec<_> = (0..n).map(|i| events[i] / p[i]).collect();
        // Empirical Bayes uses the unscaled rate; scale only the final estimate.
        let moments = |rows: &[usize]| {
            let total = rows.iter().map(|&i| p[i]).sum::<f64>();
            let mu = rows.iter().map(|&i| events[i]).sum::<f64>() / total;
            let ss = rows
                .iter()
                .map(|&i| p[i] * (raw[i] - mu) * (raw[i] - mu))
                .sum::<f64>();
            (mu, (ss / total - mu / (total / rows.len() as f64)).max(0.))
        };
        let global = moments(&(0..n).collect::<Vec<_>>());
        let neighbors = if matches!(method, "spatialrate" | "spatialeb") {
            Some(Weights::build(ds, Contiguity::Queen)?.neighbors)
        } else {
            None
        };
        if method == "risk" {
            if global.0 == 0. {
                return Err("Excess risk requires positive total events".into());
            }
            pooled = 1.;
        }
        for i in 0..n {
            let (mu, var) = if let Some(graph) = &neighbors {
                if graph[i].is_empty() {
                    return Err(format!("Row {} has no Queen neighbors", ds.keys[i]));
                }
                let mut hood = vec![i];
                hood.extend_from_slice(&graph[i]);
                moments(&hood)
            } else {
                global
            };
            first[i] = match method {
                "risk" => events[i] / (p[i] * mu),
                "spatialrate" => scale * mu,
                _ => {
                    let denom = var + mu / p[i];
                    let w = if denom > 0. { var / denom } else { 1. };
                    scale * (w * raw[i] + (1. - w) * mu)
                }
            };
            if !first[i].is_finite() {
                return Err("Rate outside numeric range".into());
            }
        }
    }
    // Use exactly the map classifier's treatment of quantile ties.
    let table = Dataset::from_rows(
        0,
        vec!["rate".into()],
        ds.keys
            .iter()
            .zip(&first)
            .map(|(key, v)| Ok((key.clone(), Geometry::Empty, vec![json!(v)]))),
    )?;
    let theme = Theme::new(
        &table,
        "rate",
        "rate",
        "rate",
        "quantile",
        options.classes.unwrap_or(4),
    )?;
    let mut bins = vec![Vec::new(); theme.breaks.len() + 1];
    for (i, v) in first.iter().enumerate() {
        bins[theme.breaks.partition_point(|b| b < v)].push(i);
    }
    let groups: Vec<_> = bins
        .iter()
        .enumerate()
        .map(|(i, b)| group(&format!("Quantile {}", i + 1), b))
        .collect();
    let avg = mean(&first);
    if !avg.is_finite() {
        return Err("Mean rate outside numeric range".into());
    }
    Ok(
        json!({"metrics":{"总体率":pooled,"县均值":avg,"断点":theme.breaks},
        "groups":groups,"values":first}),
    )
}

fn nearest(ds: &Dataset, options: &Options) -> Result<Value, String> {
    let focus = options.focus(ds)?;
    let weights = distance(ds, Some(options.k.unwrap_or(4)), 1.)?;
    let mut metrics = json!({"有向边": weights.neighbors.iter().map(Vec::len).sum::<usize>()});
    let mut groups = Vec::new();
    for i in focus {
        let key = &ds.keys[i];
        if key == "有向边" {
            return Err("This key collides with the link count in the report".into());
        }
        let neighbors = &weights.neighbors[i];
        metrics[key] = json!(neighbors.iter().map(|&j| &ds.keys[j]).collect::<Vec<_>>());
        groups.push(group(&format!("Neighbors of {key}"), neighbors));
    }
    Ok(json!({"metrics":metrics,"groups":groups}))
}

fn correlogram(ds: &Dataset, x: Vec<f64>, options: &Options) -> Result<Value, String> {
    let interval = options.interval.unwrap_or(200.);
    if interval <= 0. || !(2. * interval).is_finite() {
        return Err("Set a positive distance interval in kilometers".into());
    }
    if x.len() > 5000 {
        return Err("Pairwise correlations support up to 5,000 rows".into());
    }
    let z = standardize(x, false)?;
    let points = ds
        .geometries
        .iter()
        .map(center)
        .collect::<Result<Vec<_>, _>>()?;
    let mut sums = [0.; 3];
    let mut counts = [0usize; 3];
    let mut bands = [Vec::new(), Vec::new(), Vec::new()];
    for i in 0..points.len() {
        for j in i + 1..points.len() {
            let d = km(points[i], points[j]);
            let k = usize::from(d >= interval) + usize::from(d >= 2. * interval);
            counts[k] += 1;
            sums[k] += z[i] * z[j];
            if i == 0 {
                bands[k].push(j);
            }
        }
    }
    let values: Vec<_> = sums
        .into_iter()
        .zip(counts)
        .map(|(s, n)| (n > 0).then(|| s / n as f64))
        .collect();
    let groups: Vec<_> = bands
        .iter()
        .enumerate()
        .map(|(k, slots)| group(&format!("Band {} from {}", k + 1, ds.keys[0]), slots))
        .collect();
    Ok(json!({"metrics":{"对数":counts,"相关":values},"groups":groups}))
}

// A row-standardized mean over nonempty Queen neighborhoods.
fn lag(row: &[usize], x: &[f64]) -> f64 {
    row.iter().map(|&j| x[j]).sum::<f64>() / row.len() as f64
}

fn local(ds: &Dataset, field: &str, values: Vec<f64>, options: &Options) -> Result<Value, String> {
    let focus = options.focus(ds)?;
    let sample = focus.iter().map(|&i| values[i]).collect::<Vec<_>>();
    let avg = mean(&values);
    if !avg.is_finite() {
        return Err("Statistic outside numeric range".into());
    }
    Ok(json!({"metrics":{(field):sample},"values":values,"groups":[
        group("Inspected rows",&focus),
        group("Above mean",&matching(&values,|v| *v > avg)),
        group("At or below mean",&matching(&values,|v| *v <= avg))
    ]}))
}

fn contiguity(
    ds: &Dataset,
    method: &str,
    fields: &[String],
    options: &Options,
) -> Result<Value, String> {
    let w = Weights::build(ds, Contiguity::Queen)?;
    let graph = &w.neighbors;
    let x = column(ds, &fields[0])?;
    if method == "joins" {
        let threshold = options.threshold.unwrap_or(54.);
        let joins: Vec<_> = graph
            .iter()
            .enumerate()
            .map(|(i, row)| {
                if x[i] < threshold {
                    0
                } else {
                    row.iter().filter(|&&j| x[j] >= threshold).count()
                }
            })
            .collect();
        let max = *joins.iter().max().unwrap();
        let top = matching(&joins, |j| *j == max);
        let active = matching(&joins, |j| *j > 0);
        let keys: Vec<_> = top.iter().map(|&i| &ds.keys[i]).collect();
        return Ok(
            json!({"metrics":{"无向边":joins.iter().sum::<usize>()/2,"最大值":max,"keys":keys},
            "groups":[group("Maximum joins",&top),group("Connected high values",&active)],"values":joins}),
        );
    }
    if matches!(method, "correction" | "inference") {
        let alpha = options.alpha.unwrap_or(0.05);
        let seed = options.seed.unwrap_or(12345);
        if !(1..=2147483647).contains(&seed) {
            return Err("Choose a seed between 1 and 2147483647".into());
        }
        let permutations = options.permutations.unwrap_or(999);
        let stats = lisa::analyze(ds, &w, &fields[0], permutations, seed, alpha)?;
        let p = stats.p;
        let tested = p.iter().filter(|v| v.is_finite()).count();
        if tested == 0 {
            return Err("No local tests are available".into());
        }
        let raw = matching(&p, |v| *v <= alpha);
        let adjusted = matching(&p, |v| *v <= alpha / tested as f64);
        if method == "inference" {
            // Match GeoDa InferenceSettingsDlg, including the stop on equality.
            let limit = geoda_fdr(&p, alpha);
            let fdr = matching(&p, |v| *v <= limit);
            let values: Vec<_> = p
                .iter()
                .map(|&v| {
                    if !v.is_finite() {
                        0
                    } else if v <= limit {
                        1
                    } else if v <= alpha {
                        2
                    } else {
                        3
                    }
                })
                .collect();
            let mut groups = vec![];
            for (i, label) in ["FDR", "Unadjusted only", "Not significant"]
                .iter()
                .enumerate()
            {
                groups.push(group(label, &matching(&values, |v| *v == i + 1)));
            }
            groups.push(group("Bonferroni", &adjusted));
            groups.push(group("All unadjusted", &raw));
            groups.push(group("Untested", &matching(&values, |v| *v == 0)));
            return Ok(
                json!({"metrics":{"tests":tested,"fdr":limit,"significant":fdr.len(),
                "bonferroni":alpha/tested as f64,"最小可达 p":1./(permutations+1) as f64},
                "groups":groups,"values":values,"probabilities":p}),
            );
        }
        let rest = matching(&p, |v| *v > alpha);
        return Ok(
            json!({"metrics":{"原始":raw.len(),"校正后":adjusted.len(),"最小可达 p":1./(permutations+1) as f64},
            "groups":[group("Unadjusted",&raw),group("Bonferroni",&adjusted),group("Not significant",&rest)],"values":p}),
        );
    }
    if graph.iter().any(Vec::is_empty) {
        return Err(
            "These row averages require at least one Queen neighbor per observation".into(),
        );
    }
    if method == "lagmean" {
        return local(ds, "邻居均值", w.lag(ds, &fields[0])?, options);
    }
    let u = standardize(x, true)?;
    if method == "geary" {
        let values = graph
            .iter()
            .enumerate()
            .map(|(i, row)| {
                row.iter().map(|&j| (u[i] - u[j]).powi(2)).sum::<f64>() / row.len() as f64
            })
            .collect();
        return local(ds, "局部 Geary", values, options);
    }
    let v = standardize(column(ds, &fields[1])?, true)?;
    let values: Vec<_> = graph
        .iter()
        .enumerate()
        .map(|(i, row)| u[i] * lag(row, &v))
        .collect();
    if method == "localproduct" {
        return local(ds, "局部乘积", values, options);
    }
    let reverse: f64 = graph
        .iter()
        .enumerate()
        .map(|(i, row)| v[i] * lag(row, &u))
        .sum();
    let df = (graph.len() - 1) as f64;
    Ok(
        json!({"metrics":{"正向":values.iter().sum::<f64>()/df, "反向":reverse/df},
        "groups":[group("Positive product",&matching(&values,|v| *v > 0.)),
            group("Negative product",&matching(&values,|v| *v < 0.)),
            group("Zero product",&matching(&values,|v| *v == 0.))],
        "values":values}),
    )
}

pub(crate) fn geoda_fdr(p: &[f64], alpha: f64) -> f64 {
    let mut ranked: Vec<_> = p.iter().copied().filter(|v| v.is_finite()).collect();
    ranked.sort_by(f64::total_cmp);
    let mut threshold = alpha / ranked.len() as f64;
    for (i, &p) in ranked.iter().enumerate() {
        let candidate = (i + 1) as f64 * alpha / ranked.len() as f64;
        if p >= candidate {
            break;
        }
        threshold = candidate;
    }
    threshold
}

#[test]
fn geoda_inference_stops_at_first_failure_and_skips_islands() {
    assert_eq!(
        geoda_fdr(&[0.001, 0.02, 0.021, 0.022, f64::NAN], 0.04),
        0.01
    );
    assert_eq!(geoda_fdr(&[0.001, 0.002, 0.1, 0.2], 0.04), 0.02);
}

pub fn run(ds: &Dataset, method: &str, x: &[String], options: &Value) -> Result<Value, String> {
    let arity = match method {
        "rate" | "risk" | "eb" | "spatialrate" | "spatialeb" | "bivariate" | "localproduct"
        | "dbscan" => 2,
        "change" => 4,
        "knn" => 0,
        "lagmean" | "correlogram" | "geary" | "joins" | "correction" | "inference" => 1,
        _ => return Err("Unknown spatial method".into()),
    };
    if x.len() != arity || ds.keys.len() < 2 {
        return Err(format!(
            "Choose {arity} numeric columns and at least two rows"
        ));
    }
    let opts = if options.is_null() {
        Options::default()
    } else {
        serde_json::from_value(options.clone())
            .map_err(|e| format!("Invalid spatial options: {e}"))?
    };
    match method {
        "rate" | "change" | "risk" | "eb" | "spatialrate" | "spatialeb" => {
            rates(method, ds, x, &opts)
        }
        "knn" => nearest(ds, &opts),
        "correlogram" => correlogram(ds, column(ds, &x[0])?, &opts),
        "dbscan" => density::fit(
            &column(ds, &x[0])?,
            &column(ds, &x[1])?,
            opts.radius.unwrap_or(0.16),
            opts.min_pts.unwrap_or(4),
        ),
        _ => contiguity(ds, method, x, &opts),
    }
}

#[cfg(test)]
mod tests;
